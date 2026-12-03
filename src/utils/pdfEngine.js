import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.js?url';
import { PDFDocument, degrees } from '@cantoo/pdf-lib';
import JSZip from 'jszip';

// Single source of truth: import & re-export all pure PDF-lib functions from pdfCore.js!
import {
  visualToPdfPoint,
  visualRectToPdfDrawSpec,
  parsePageRanges,
  extractFormFields,
  rotatePageInDoc,
  deletePageInDoc,
  movePageInDoc,
  mergePdfDocuments,
  mergeMultiplePdfDocuments,
  extractPagesFromDoc,
  splitAllPagesFromDoc,
  deleteMultiplePages,
  reorderMultiplePages,
  protectPdfWithPassword,
  unlockPdfWithPassword,
  rebuildDocumentWithReplacedPages,
  bakeAndSavePdfCore,
  cropPdfPages,
  rotateAllPagesInDoc,
  insertBlankPageInDoc,
  applySearchableOcrLayerToDoc
} from './pdfCore.js';

export {
  visualToPdfPoint,
  visualRectToPdfDrawSpec,
  parsePageRanges,
  extractFormFields,
  rotatePageInDoc,
  deletePageInDoc,
  movePageInDoc,
  mergePdfDocuments,
  mergeMultiplePdfDocuments,
  extractPagesFromDoc,
  splitAllPagesFromDoc,
  deleteMultiplePages,
  reorderMultiplePages,
  protectPdfWithPassword,
  unlockPdfWithPassword,
  rebuildDocumentWithReplacedPages,
  cropPdfPages,
  rotateAllPagesInDoc,
  insertBlankPageInDoc,
  applySearchableOcrLayerToDoc
};

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

/**
 * Loads a PDF from Uint8Array or ArrayBuffer for rendering via PDF.js.
 * Always slices an independent buffer copy so worker cannot detach caller's memory!
 */
export async function loadPdfForRendering(data, password = undefined) {
  const safeData = new Uint8Array(data).slice(0);
  const loadingTask = pdfjsLib.getDocument({ data: safeData, password });
  return await loadingTask.promise;
}

/**
 * Renders a single page to a canvas element with cancellation support.
 */
export async function renderPage(pdfProxy, pageNumber, canvas, scale = 1.0, onTaskCreated = null) {
  if (!canvas || !pdfProxy) return null;
  const page = await pdfProxy.getPage(pageNumber);
  const viewport = page.getViewport({ scale });

  const outputScale = window.devicePixelRatio || 1;
  canvas.width = Math.floor(viewport.width * outputScale);
  canvas.height = Math.floor(viewport.height * outputScale);
  canvas.style.width = Math.floor(viewport.width) + 'px';
  canvas.style.height = Math.floor(viewport.height) + 'px';

  const context = canvas.getContext('2d');
  context.save();
  context.scale(outputScale, outputScale);

  const renderTask = page.render({ canvasContext: context, viewport });
  if (onTaskCreated) onTaskCreated(renderTask);

  try {
    await renderTask.promise;
  } catch (err) {
    context.restore();
    if (err && err.name === 'RenderingCancelledException') return null;
    throw err;
  }
  context.restore();

  const originalViewport = page.getViewport({ scale: 1 });
  return {
    width: viewport.width,
    height: viewport.height,
    originalWidth: originalViewport.width,
    originalHeight: originalViewport.height
  };
}

/**
 * Extracts all text lines and blocks from a page with their exact coordinates
 */
export async function extractPageTextItems(pdfProxy, pageNumber, scale = 1.0) {
  if (!pdfProxy) return [];
  try {
    const page = await pdfProxy.getPage(pageNumber);
    const viewport = page.getViewport({ scale });
    const textContent = await page.getTextContent();
    const Util = pdfjsLib.Util || {
      transform: (a, b) => [
        a[0] * b[0] + a[2] * b[1],
        a[1] * b[0] + a[3] * b[1],
        a[0] * b[2] + a[2] * b[3],
        a[1] * b[2] + a[3] * b[3],
        a[0] * b[4] + a[2] * b[5] + a[4],
        a[1] * b[4] + a[3] * b[5] + a[5],
      ]
    };

    const items = [];
    for (let i = 0; i < textContent.items.length; i++) {
      const it = textContent.items[i];
      if (!it.str || !it.str.trim()) continue;

      const tx = Util.transform(viewport.transform, it.transform);
      const fontHeight = Math.max(12, Math.sqrt(tx[2] * tx[2] + tx[3] * tx[3]));
      const width = Math.max(it.width * scale, 16);
      const x = tx[4];
      const y = tx[5] - fontHeight;

      items.push({
        id: `extracted_${pageNumber}_${i}`,
        originalStr: it.str,
        str: it.str,
        x: Math.round(x),
        y: Math.round(y),
        width: Math.round(width + 4),
        height: Math.round(fontHeight + 4),
        fontSize: Math.round(fontHeight),
        viewWidth: viewport.width,
        viewHeight: viewport.height
      });
    }
    return items;
  } catch (err) {
    console.error('Error extracting text items from page:', err);
    return [];
  }
}

/**
 * Searches for a query string across all pages of the PDF
 */
export async function searchTextInPdf(pdfProxy, query) {
  if (!pdfProxy || !query || !query.trim()) return [];
  const q = query.trim().toLowerCase();
  const results = [];

  for (let p = 1; p <= pdfProxy.numPages; p++) {
    try {
      const page = await pdfProxy.getPage(p);
      const content = await page.getTextContent();
      const fullText = content.items.map((it) => it.str).join(' ');
      const lower = fullText.toLowerCase();
      let idx = lower.indexOf(q);
      let count = 0;
      let firstSnippet = '';

      while (idx !== -1) {
        if (count === 0) {
          const start = Math.max(0, idx - 30);
          const end = Math.min(fullText.length, idx + q.length + 45);
          firstSnippet =
            (start > 0 ? '...' : '') +
            fullText.slice(start, end).trim() +
            (end < fullText.length ? '...' : '');
        }
        count++;
        idx = lower.indexOf(q, idx + q.length);
      }

      if (count > 0) results.push({ pageNum: p, count, snippet: firstSnippet });
    } catch (err) {
      console.warn(`Search error on page ${p}:`, err);
    }
  }
  return results;
}

/**
 * Generates thumbnail data URL for a page
 */
export async function renderThumbnail(pdfProxy, pageNumber) {
  const page = await pdfProxy.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 0.28 });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext('2d');
  await page.render({ canvasContext: ctx, viewport }).promise;
  return canvas.toDataURL('image/jpeg', 0.8);
}

/**
 * Renders any Unicode / Bengali / Latin multi-line text to high-res PNG image on an offscreen canvas.
 */
export function renderUnicodeTextToPng(
  text,
  fontSize = 16,
  color = '#0f172a',
  fontWeight = 'bold',
  fontStyle = 'normal',
  fontFamily = 'sans'
) {
  try {
    if (typeof document === 'undefined') return null;
    const lines = String(text || '').split('\n');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const scaleFactor = 3;

    const familyMap = {
      sans: '"Kalpurush", "SolaimanLipi", "Segoe UI", Arial, sans-serif',
      serif: '"Georgia", "Times New Roman", "Kalpurush", serif',
      mono: '"Consolas", "Courier New", monospace'
    };
    const resolvedFamily = familyMap[fontFamily] || familyMap.sans;
    const safeFontSize = Math.max(10, Math.round((Number(fontSize) || 16) * scaleFactor));
    const fontStr = `${fontStyle} ${fontWeight} ${safeFontSize}px ${resolvedFamily}`;
    ctx.font = fontStr;

    const lineHeight = Math.ceil(safeFontSize * 1.35);
    let maxWidth = 10;
    for (const line of lines) {
      const m = ctx.measureText(line || ' ');
      if (m.width > maxWidth) maxWidth = Math.ceil(m.width);
    }

    const totalHeight = Math.max(lineHeight * lines.length, 15);
    canvas.width = maxWidth + 16;
    canvas.height = totalHeight + 12;

    const drawCtx = canvas.getContext('2d');
    drawCtx.font = fontStr;
    drawCtx.fillStyle = color || '#0f172a';
    drawCtx.textBaseline = 'top';
    lines.forEach((line, idx) => drawCtx.fillText(line, 4, 4 + idx * lineHeight));

    return {
      dataUrl: canvas.toDataURL('image/png'),
      pixelWidth: (maxWidth + 16) / scaleFactor,
      pixelHeight: (totalHeight + 12) / scaleFactor
    };
  } catch (err) {
    console.error('renderUnicodeTextToPng error:', err);
    return null;
  }
}

function renderHighlighterStrokeToPng(points, color, strokeWidth) {
  if (typeof document === 'undefined' || !points || points.length < 2) return null;
  const pad = Math.ceil(strokeWidth) + 4;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }

  const w = Math.max(4, Math.ceil(maxX - minX + pad * 2));
  const h = Math.max(4, Math.ceil(maxY - minY + pad * 2));
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.strokeStyle = color || '#f59e0b';
  ctx.lineWidth = strokeWidth || 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach((p, idx) => {
    const px = p.x - minX + pad;
    const py = p.y - minY + pad;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  return { dataUrl: canvas.toDataURL('image/png'), x: minX - pad, y: minY - pad, width: w, height: h };
}

export function renderStampToPng(label = 'APPROVED', color = '#dc2626', subtext = '') {
  const canvas = document.createElement('canvas');
  const scale = 3;
  const w = 220 * scale;
  const h = (subtext ? 78 : 58) * scale;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.strokeStyle = color;
  ctx.lineWidth = 4 * scale;
  ctx.beginPath();
  ctx.roundRect(6 * scale, 6 * scale, w - 12 * scale, h - 12 * scale, 10 * scale);
  ctx.stroke();

  ctx.lineWidth = 1.5 * scale;
  ctx.beginPath();
  ctx.roundRect(11 * scale, 11 * scale, w - 22 * scale, h - 22 * scale, 6 * scale);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${22 * scale}px "Segoe UI", Arial, sans-serif`;
  ctx.fillText(label, w / 2, subtext ? h * 0.42 : h / 2);

  if (subtext) {
    ctx.font = `600 ${11 * scale}px "Segoe UI", Arial, sans-serif`;
    ctx.fillText(subtext, w / 2, h * 0.72);
  }

  return canvas.toDataURL('image/png');
}

async function embedImageDataUrl(pdfDoc, dataUrl) {
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
    return await pdfDoc.embedJpg(dataUrl);
  }
  if (!dataUrl.startsWith('data:image/png')) {
    const pngUrl = await new Promise((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        c.getContext('2d').drawImage(img, 0, 0);
        resolve(c.toDataURL('image/png'));
      };
      img.onerror = reject;
      img.src = dataUrl;
    });
    return await pdfDoc.embedPng(pngUrl);
  }
  return await pdfDoc.embedPng(dataUrl);
}

/**
 * Browser-wired bakeAndSavePdf using single-source bakeAndSavePdfCore + destructive redaction
 */
export async function bakeAndSavePdf(pdfBytes, annotationsByPage = {}, formFieldValues = {}) {
  return await bakeAndSavePdfCore(pdfBytes, annotationsByPage, formFieldValues, {
    renderTextToPng: renderUnicodeTextToPng,
    renderHighlighterToPng: renderHighlighterStrokeToPng,
    embedImage: embedImageDataUrl,
    rasterizePages: async (bakedBytes, pageIndexSet) => {
      const proxy = await loadPdfForRendering(bakedBytes);
      const replacedMap = new Map();
      try {
        for (const pageIdx of pageIndexSet) {
          const page = await proxy.getPage(pageIdx + 1);
          const origVp = page.getViewport({ scale: 1 });
          const renderVp = page.getViewport({ scale: 2.0 });
          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(renderVp.width);
          canvas.height = Math.floor(renderVp.height);
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: renderVp }).promise;
          replacedMap.set(pageIdx, {
            pngBytes: canvas.toDataURL('image/png'),
            width: origVp.width,
            height: origVp.height
          });
          canvas.width = 0;
          canvas.height = 0;
        }
      } finally {
        if (typeof proxy.destroy === 'function') await proxy.destroy();
      }
      return replacedMap;
    }
  });
}

export async function exportPagesAsImagesZip(pdfProxy, baseName = 'document', scale = 1.8) {
  if (!pdfProxy) throw new Error('পিডিএফ লোড করা নেই।');
  const zip = new JSZip();
  const total = pdfProxy.numPages;

  for (let p = 1; p <= total; p++) {
    const page = await pdfProxy.getPage(p);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport }).promise;

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const arrBuf = await blob.arrayBuffer();
    zip.file(`${baseName}_page_${p}.png`, new Uint8Array(arrBuf));
    canvas.width = 0;
    canvas.height = 0;
  }

  const zipBytes = await zip.generateAsync({ type: 'uint8array' });
  return { zipBytes, count: total };
}

export async function createPdfFromImages(imageDataUrls = [], options = {}) {
  if (!imageDataUrls.length) throw new Error('কোনো ছবি নির্বাচন করা হয়নি।');
  const {
    pageSize = 'fit', // 'fit' | 'a4' | 'letter'
    orientation = 'portrait', // 'portrait' | 'landscape'
    margin = 0 // 0 | 20 | 40 (points)
  } = options;

  const sizePresets = {
    a4: [595.28, 841.89],
    letter: [612, 792]
  };

  const pdfDoc = await PDFDocument.create();
  for (const dataUrl of imageDataUrls) {
    const image = await embedImageDataUrl(pdfDoc, dataUrl);
    const { width: imgW, height: imgH } = image.scale(1);

    if (pageSize === 'fit' || !sizePresets[pageSize]) {
      const m = Math.max(0, Number(margin) || 0);
      const page = pdfDoc.addPage([imgW + m * 2, imgH + m * 2]);
      page.drawImage(image, { x: m, y: m, width: imgW, height: imgH });
    } else {
      let [pw, ph] = sizePresets[pageSize];
      if (orientation === 'landscape') [pw, ph] = [ph, pw];
      const m = Math.max(0, Number(margin) || 0);
      const maxW = Math.max(20, pw - m * 2);
      const maxH = Math.max(20, ph - m * 2);
      const scale = Math.min(maxW / imgW, maxH / imgH);
      const drawW = imgW * scale;
      const drawH = imgH * scale;
      const x = (pw - drawW) / 2;
      const y = (ph - drawH) / 2;

      const page = pdfDoc.addPage([pw, ph]);
      page.drawImage(image, { x, y, width: drawW, height: drawH });
    }
  }
  return await pdfDoc.save();
}

export async function addWatermarkToDoc(pdfBytes, options = {}) {
  const {
    mode = 'text', // 'text' | 'image'
    text = 'CONFIDENTIAL',
    imageDataUrl = null,
    imageScale = 0.35,
    opacity = 0.25,
    color = '#64748b',
    fontSize = 44,
    angle = 45,
    position = 'center', // 'center' | 'top' | 'bottom' | 'tiled'
    tiled = false
  } = typeof options === 'string' ? { text: options } : options;

  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const isTiled = Boolean(tiled || position === 'tiled');
  const deg = Number(angle) || 0;
  const rad = (deg * Math.PI) / 180;
  const safeOpacity = Math.max(0.05, Math.min(1.0, Number(opacity) || 0.25));

  // Pre-embed image watermark once if mode === 'image'
  let embeddedLogo = null;
  if (mode === 'image' && imageDataUrl) {
    embeddedLogo = await embedImageDataUrl(pdfDoc, imageDataUrl);
  }

  for (const page of pages) {
    const { width, height } = page.getSize();
    let imgToDraw = null;
    let w = 0;
    let h = 0;

    if (mode === 'image' && embeddedLogo) {
      imgToDraw = embeddedLogo;
      const baseScale = Math.max(0.05, Math.min(1.2, Number(imageScale) || 0.35));
      const targetW = width * baseScale * (isTiled ? 0.55 : 1);
      const ratio = targetW / embeddedLogo.width;
      w = targetW;
      h = embeddedLogo.height * ratio;
    } else {
      const rendered = renderUnicodeTextToPng(
        text,
        Number(fontSize) || Math.max(28, Math.round(width / 15)),
        color,
        'bold'
      );
      if (rendered && rendered.dataUrl) {
        imgToDraw = await pdfDoc.embedPng(rendered.dataUrl);
        w = rendered.pixelWidth * (isTiled ? 0.65 : 1);
        h = rendered.pixelHeight * (isTiled ? 0.65 : 1);
      }
    }

    if (!imgToDraw) continue;

    const drawCenteredAt = (cx, cy) => {
      const x = cx - ((w / 2) * Math.cos(rad) - (h / 2) * Math.sin(rad));
      const y = cy - ((w / 2) * Math.sin(rad) + (h / 2) * Math.cos(rad));
      page.drawImage(imgToDraw, { x, y, width: w, height: h, rotate: degrees(deg), opacity: safeOpacity });
    };

    if (isTiled) {
      const cols = 3;
      const rows = 3;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          drawCenteredAt(((c + 0.5) / cols) * width, ((r + 0.5) / rows) * height);
        }
      }
    } else {
      const cx = width / 2;
      let cy = height / 2;
      if (position === 'top') cy = height - h / 2 - 40;
      else if (position === 'bottom') cy = h / 2 + 40;
      drawCenteredAt(cx, cy);
    }
  }

  return await pdfDoc.save();
}

export async function addPageNumbersToDoc(pdfBytes, options = {}) {
  const {
    position = 'bottom-center',
    format = 'page-total',
    fontSize = 11,
    color = '#475569',
    startFrom = 1
  } = typeof options === 'string' ? { position: options } : options;

  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const total = pages.length;

  for (let i = 0; i < total; i++) {
    const page = pages[i];
    const { width, height } = page.getSize();
    const pageNum = i + Number(startFrom || 1);
    const totalEnd = total + Number(startFrom || 1) - 1;

    let label = `${pageNum}`;
    if (format === 'page-total') label = `পৃষ্ঠা ${pageNum} / ${totalEnd}`;
    else if (format === 'english') label = `Page ${pageNum} of ${totalEnd}`;

    const rendered = renderUnicodeTextToPng(label, Number(fontSize) || 11, color, 'normal');
    if (rendered && rendered.dataUrl) {
      const png = await pdfDoc.embedPng(rendered.dataUrl);
      let x = (width - rendered.pixelWidth) / 2;
      if (position.includes('right')) x = width - rendered.pixelWidth - 30;
      else if (position.includes('left')) x = 30;
      let y = 18;
      if (position.includes('top')) y = height - rendered.pixelHeight - 18;

      page.drawImage(png, { x, y, width: rendered.pixelWidth, height: rendered.pixelHeight, opacity: 0.92 });
    }
  }

  return await pdfDoc.save();
}

export async function compressPdfDoc(pdfBytes, level = 'medium', onProgress = null) {
  const originalSize = pdfBytes.byteLength;
  const presets = {
    low: { scale: 1.5, quality: 0.82 },
    medium: { scale: 1.2, quality: 0.62 },
    high: { scale: 0.95, quality: 0.42 }
  };
  const { scale, quality } = presets[level] || presets.medium;

  const proxy = await loadPdfForRendering(pdfBytes);
  try {
    const newDoc = await PDFDocument.create();
    const total = proxy.numPages;

    for (let p = 1; p <= total; p++) {
      if (onProgress) onProgress(Math.round(((p - 1) / total) * 100));
      const page = await proxy.getPage(p);
      const origVp = page.getViewport({ scale: 1 });
      const renderVp = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(renderVp.width);
      canvas.height = Math.floor(renderVp.height);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport: renderVp }).promise;
      const jpgDataUrl = canvas.toDataURL('image/jpeg', quality);
      const jpgImage = await newDoc.embedJpg(jpgDataUrl);

      const newPage = newDoc.addPage([origVp.width, origVp.height]);
      newPage.drawImage(jpgImage, { x: 0, y: 0, width: origVp.width, height: origVp.height });
      canvas.width = 0;
      canvas.height = 0;
    }

    if (onProgress) onProgress(100);
    const compressedBytes = await newDoc.save({ useObjectStreams: true });
    return {
      bytes: compressedBytes,
      originalSize,
      compressedSize: compressedBytes.byteLength,
      isLarger: compressedBytes.byteLength >= originalSize
    };
  } finally {
    if (typeof proxy.destroy === 'function') await proxy.destroy();
  }
}

/**
 * Runs OCR (Bangla / English) using LOCAL bundled Tesseract worker & core (zero CDN script execution!).
 * Traineddata language models are fetched once from tessdata.projectnaptha.com and cached in IndexedDB.
 */
export async function runOcrOnPage(pdfProxy, pageNumber, lang = 'eng+ben', onProgress = null) {
  if (!pdfProxy) throw new Error('পিডিএফ লোড করা নেই।');
  const page = await pdfProxy.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 2.0 });

  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;

  const { createWorker } = await import('tesseract.js');
  const baseUrl = new URL('./tesseract/', window.location.href).href;
  const worker = await createWorker(lang, 1, {
    workerPath: new URL('worker.min.js', baseUrl).href,
    corePath: baseUrl,
    logger: (m) => {
      if (onProgress && m.status === 'recognizing text') {
        onProgress(Math.round((m.progress || 0) * 100), 'টেক্সট শনাক্ত করা হচ্ছে...');
      } else if (onProgress && m.status) {
        onProgress(Math.round((m.progress || 0) * 100), m.status);
      }
    }
  });

  try {
    const { data } = await worker.recognize(canvas);
    const words = Array.isArray(data.words)
      ? data.words.map((w) => ({ text: w.text, bbox: w.bbox }))
      : [];
    return {
      text: data.text || '',
      words,
      viewportWidth: viewport.width,
      viewportHeight: viewport.height
    };
  } finally {
    await worker.terminate();
  }
}

/**
 * Browser helper: loads local NotoSansBengali font + fontkit and embeds an invisible searchable OCR layer
 */
export async function makePageSearchableWithOcr(pdfBytes, pageNumber, ocrResult) {
  let fontBytes = null;
  let fontkitInstance = null;
  try {
    const fontkitMod = await import('@pdf-lib/fontkit');
    fontkitInstance = fontkitMod.default || fontkitMod;
    const fontUrl = new URL('./fonts/NotoSansBengali-Regular.ttf', window.location.href).href;
    const resp = await fetch(fontUrl);
    if (resp.ok) {
      fontBytes = new Uint8Array(await resp.arrayBuffer());
    }
  } catch (err) {
    console.warn('Could not load local Bengali font for OCR layer, falling back to ASCII:', err);
  }

  return await applySearchableOcrLayerToDoc(
    pdfBytes,
    pageNumber,
    ocrResult.words || [],
    ocrResult.viewportWidth || 600,
    ocrResult.viewportHeight || 800,
    fontBytes,
    fontkitInstance
  );
}

export async function createZipArchive(files = []) {
  const zip = new JSZip();
  for (const f of files) {
    if (typeof f.data === 'string' && f.data.startsWith('data:')) {
      const base64 = f.data.split(',')[1];
      zip.file(f.name, base64, { base64: true });
    } else {
      zip.file(f.name, f.data);
    }
  }
  return await zip.generateAsync({ type: 'uint8array' });
}
