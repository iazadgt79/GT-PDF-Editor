import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.js?url';
import { PDFDocument, rgb, degrees } from 'pdf-lib';
import { PDFDocument as CantooPDFDocument } from '@cantoo/pdf-lib';
import JSZip from 'jszip';

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

/**
 * Loads a PDF from Uint8Array or ArrayBuffer for rendering via PDF.js.
 * Always slices an independent buffer copy so worker cannot detach caller's memory!
 */
export async function loadPdfForRendering(data, password = undefined) {
  const safeData = new Uint8Array(data).slice(0);
  const loadingTask = pdfjsLib.getDocument({ data: safeData, password });
  const pdfProxy = await loadingTask.promise;
  return pdfProxy;
}

/**
 * Renders a single page to a canvas element
 */
export async function renderPage(pdfProxy, pageNumber, canvas, scale = 1.0) {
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

  await page.render({ canvasContext: context, viewport }).promise;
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
          firstSnippet = (start > 0 ? '...' : '') + fullText.slice(start, end).trim() + (end < fullText.length ? '...' : '');
        }
        count++;
        idx = lower.indexOf(q, idx + q.length);
      }

      if (count > 0) {
        results.push({ pageNum: p, count, snippet: firstSnippet });
      }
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
 * Parses hex color string '#rrggbb' to { r, g, b } 0-1
 */
function hexToRgb01(hex) {
  if (!hex || typeof hex !== 'string') return { r: 0, g: 0, b: 0 };
  let clean = hex.replace('#', '');
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  const num = parseInt(clean, 16);
  if (isNaN(num)) return { r: 0, g: 0, b: 0 };
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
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

    lines.forEach((line, idx) => {
      drawCtx.fillText(line, 4, 4 + idx * lineHeight);
    });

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

/**
 * Renders a professional Stamp badge (e.g. APPROVED, CONFIDENTIAL, PAID, DRAFT) to PNG
 */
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

/**
 * Inspects PDF for interactive form fields
 */
export async function extractFormFields(pdfBytes) {
  if (!pdfBytes || pdfBytes.byteLength === 0) return [];
  try {
    const safeBytes = new Uint8Array(pdfBytes).slice(0);
    const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
    const form = pdfDoc.getForm();
    const fields = form.getFields();

    return fields.map((field) => {
      const name = field.getName();
      const type = field.constructor.name;
      let value = '';
      try {
        if (typeof field.getText === 'function') {
          value = field.getText() || '';
        } else if (typeof field.isChecked === 'function') {
          value = field.isChecked();
        }
      } catch (e) {
        // fallback
      }
      return { name, type, value };
    });
  } catch (err) {
    console.warn('No interactive form fields found or error parsing form:', err);
    return [];
  }
}

/**
 * Rotates a page by 90 degrees
 */
export async function rotatePageInDoc(pdfBytes, pageIndex, clockwise = true) {
  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  if (pageIndex >= 0 && pageIndex < pages.length) {
    const page = pages[pageIndex];
    const currentRot = page.getRotation().angle;
    const delta = clockwise ? 90 : -90;
    const newRot = (currentRot + delta + 360) % 360;
    page.setRotation(degrees(newRot));
  }
  return await pdfDoc.save();
}

/**
 * Deletes a page from the PDF
 */
export async function deletePageInDoc(pdfBytes, pageIndex) {
  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const total = pdfDoc.getPageCount();
  if (total <= 1) {
    throw new Error('একটিমাত্র পৃষ্ঠা থাকা অবস্থায় ডিলিট করা সম্ভব নয়।');
  }
  pdfDoc.removePage(pageIndex);
  return await pdfDoc.save();
}

/**
 * Reorders a page to a new index
 */
export async function movePageInDoc(pdfBytes, fromIndex, toIndex) {
  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const total = pdfDoc.getPageCount();
  if (fromIndex < 0 || fromIndex >= total || toIndex < 0 || toIndex >= total) {
    return pdfBytes;
  }
  const pageIndices = Array.from({ length: total }, (_, i) => i);
  const [removed] = pageIndices.splice(fromIndex, 1);
  pageIndices.splice(toIndex, 0, removed);

  const newDoc = await PDFDocument.create();
  const copiedPages = await newDoc.copyPages(pdfDoc, pageIndices);
  copiedPages.forEach((p) => newDoc.addPage(p));
  return await newDoc.save();
}

/**
 * Merges two PDF documents
 */
export async function mergePdfDocuments(primaryBytes, secondaryBytes) {
  return mergeMultiplePdfDocuments([primaryBytes, secondaryBytes]);
}

/**
 * Merges an arbitrary array of PDF buffers in order
 */
export async function mergeMultiplePdfDocuments(pdfBuffers = []) {
  if (!pdfBuffers.length) {
    throw new Error('মার্জ করার জন্য অন্তত ২টি পিডিএফ ফাইল প্রয়োজন।');
  }
  const mergedDoc = await PDFDocument.create();
  for (const raw of pdfBuffers) {
    const safeBytes = new Uint8Array(raw).slice(0);
    const srcDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
    const copiedPages = await mergedDoc.copyPages(srcDoc, srcDoc.getPageIndices());
    copiedPages.forEach((p) => mergedDoc.addPage(p));
  }
  return await mergedDoc.save();
}

/**
 * Helper to embed a PNG or JPG dataUrl into pdf-lib document
 */
async function embedImageDataUrl(pdfDoc, dataUrl) {
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
    return await pdfDoc.embedJpg(dataUrl);
  }
  // Convert webp or other formats to PNG via canvas if needed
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
 * Bakes all user annotations, edited text, drawings, signatures, images, stamps, whiteouts, and forms into a new valid PDF
 */
export async function bakeAndSavePdf(pdfBytes, annotationsByPage = {}, formFieldValues = {}) {
  if (!pdfBytes || pdfBytes.byteLength === 0) {
    throw new Error('পিডিএফ ডাটা পাওয়া যায়নি। অনুগ্রহ করে ফাইলটি পুনরায় ওপেন করুন।');
  }

  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();

  // 1. Fill Form Fields if modified
  try {
    const form = pdfDoc.getForm();
    for (const [fieldName, val] of Object.entries(formFieldValues)) {
      try {
        const field = form.getField(fieldName);
        if (field) {
          if (typeof field.setText === 'function') {
            field.setText(String(val));
          } else if (typeof field.check === 'function') {
            if (val) field.check();
            else field.uncheck();
          }
        }
      } catch (err) {
        console.warn(`Could not set form field ${fieldName}:`, err);
      }
    }
  } catch (err) {
    // No form in PDF
  }

  // 2. Bake Annotations per page
  for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
    const pageNum = pageIdx + 1;
    const annots = annotationsByPage[pageNum] || [];
    if (!annots.length) continue;

    const page = pages[pageIdx];
    const { width: pWidth, height: pHeight } = page.getSize();

    for (const item of annots) {
      const c = hexToRgb01(item.color || '#0f172a');
      const opacity = item.opacity !== undefined ? Number(item.opacity) : 1.0;

      const viewW = Number(item.viewWidth) > 0 ? Number(item.viewWidth) : pWidth;
      const viewH = Number(item.viewHeight) > 0 ? Number(item.viewHeight) : pHeight;
      const scaleX = pWidth / viewW;
      const scaleY = pHeight / viewH;

      // Standalone new text box
      if (item.type === 'text') {
        const text = String(item.text || '');
        if (!text.trim()) continue;

        try {
          const rendered = renderUnicodeTextToPng(
            text,
            item.fontSize || 16,
            item.color || '#0f172a',
            item.fontWeight || 'bold',
            item.fontStyle || 'normal',
            item.fontFamily || 'sans'
          );
          if (rendered && rendered.dataUrl) {
            const pngImage = await pdfDoc.embedPng(rendered.dataUrl);
            const x = Number(item.x || 0) * scaleX;
            const w = rendered.pixelWidth * scaleX;
            const h = rendered.pixelHeight * scaleY;
            const y = pHeight - ((Number(item.y || 0) + rendered.pixelHeight) * scaleY);

            page.drawImage(pngImage, {
              x: Math.max(0, x),
              y: Math.max(0, y),
              width: Math.max(1, w),
              height: Math.max(1, h),
              opacity
            });
          }
        } catch (e) {
          console.error('[ENGINE] Text embed error:', e);
        }
      } else if (item.type === 'whiteout' || item.type === 'redact' || item.type === 'edited_text') {
        const itemX = Number(item.x || 0);
        const itemY = Number(item.y || 0);
        const itemW = Math.max(10, Number(item.width || 30));
        const itemH = Math.max(10, Number(item.height || 16));

        const x = itemX * scaleX;
        const boxWidth = itemW * scaleX;
        const boxHeight = itemH * scaleY;
        const y = pHeight - ((itemY + itemH) * scaleY);

        page.drawRectangle({
          x: Math.max(0, x - 1),
          y: Math.max(0, y - 1),
          width: boxWidth + 2,
          height: boxHeight + 2,
          color: item.type === 'redact' ? rgb(0, 0, 0) : rgb(1, 1, 1),
          opacity: 1
        });

        const replacement = item.replacementText !== undefined ? item.replacementText : item.text;
        if (replacement && String(replacement).trim()) {
          try {
            const rendered = renderUnicodeTextToPng(
              String(replacement),
              item.fontSize || 14,
              item.color || '#0f172a',
              item.fontWeight || 'normal',
              item.fontStyle || 'normal',
              item.fontFamily || 'sans'
            );
            if (rendered && rendered.dataUrl) {
              const pngImage = await pdfDoc.embedPng(rendered.dataUrl);
              const w = rendered.pixelWidth * scaleX;
              const h = rendered.pixelHeight * scaleY;
              const textY = pHeight - ((itemY + rendered.pixelHeight) * scaleY);

              page.drawImage(pngImage, {
                x: Math.max(0, x + 1),
                y: Math.max(0, textY),
                width: Math.max(1, w),
                height: Math.max(1, h),
                opacity: 1
              });
            }
          } catch (e) {
            console.error('[ENGINE] Edited text embed error:', e);
          }
        }
      } else if (item.type === 'rect') {
        const x = Number(item.x || 0) * scaleX;
        const boxWidth = Number(item.width || 10) * scaleX;
        const boxHeight = Number(item.height || 10) * scaleY;
        const y = pHeight - ((Number(item.y || 0) + Number(item.height || 10)) * scaleY);

        page.drawRectangle({
          x: Math.max(0, x),
          y: Math.max(0, y),
          width: Math.max(1, boxWidth),
          height: Math.max(1, boxHeight),
          borderColor: rgb(c.r, c.g, c.b),
          borderWidth: (Number(item.strokeWidth) || 2) * scaleX,
          color: item.fill ? rgb(c.r, c.g, c.b) : undefined,
          opacity
        });
      } else if (item.type === 'circle') {
        const cx = (Number(item.x || 0) + Number(item.width || 10) / 2) * scaleX;
        const cy = pHeight - ((Number(item.y || 0) + Number(item.height || 10) / 2) * scaleY);
        const rx = (Number(item.width || 10) / 2) * scaleX;
        const ry = (Number(item.height || 10) / 2) * scaleY;

        page.drawEllipse({
          x: Math.max(0, cx),
          y: Math.max(0, cy),
          xScale: Math.max(1, rx),
          yScale: Math.max(1, ry),
          borderColor: rgb(c.r, c.g, c.b),
          borderWidth: (Number(item.strokeWidth) || 2) * scaleX,
          opacity
        });
      } else if (item.type === 'line') {
        const x1 = Number(item.x1 || 0) * scaleX;
        const y1 = pHeight - (Number(item.y1 || 0) * scaleY);
        const x2 = Number(item.x2 || 0) * scaleX;
        const y2 = pHeight - (Number(item.y2 || 0) * scaleY);

        page.drawLine({
          start: { x: x1, y: y1 },
          end: { x: x2, y: y2 },
          thickness: (Number(item.strokeWidth) || 2) * scaleX,
          color: rgb(c.r, c.g, c.b),
          opacity
        });
      } else if (item.type === 'drawing' && Array.isArray(item.points) && item.points.length > 1) {
        const pts = item.points;
        for (let i = 0; i < pts.length - 1; i++) {
          const p1 = pts[i];
          const p2 = pts[i + 1];
          page.drawLine({
            start: { x: Number(p1.x || 0) * scaleX, y: pHeight - (Number(p1.y || 0) * scaleY) },
            end: { x: Number(p2.x || 0) * scaleX, y: pHeight - (Number(p2.y || 0) * scaleY) },
            thickness: (Number(item.strokeWidth) || 2) * scaleX,
            color: rgb(c.r, c.g, c.b),
            opacity: item.isHighlighter ? 0.35 : opacity
          });
        }
      } else if (item.type === 'signature' || item.type === 'image' || item.type === 'stamp') {
        if (item.dataUrl) {
          try {
            const img = await embedImageDataUrl(pdfDoc, item.dataUrl);
            const x = Number(item.x || 0) * scaleX;
            const w = Number(item.width || 120) * scaleX;
            const h = Number(item.height || 60) * scaleY;
            const y = pHeight - ((Number(item.y || 0) + Number(item.height || 60)) * scaleY);

            page.drawImage(img, {
              x: Math.max(0, x),
              y: Math.max(0, y),
              width: Math.max(1, w),
              height: Math.max(1, h),
              opacity
            });
          } catch (e) {
            console.error('[ENGINE] Image/Signature/Stamp embed error:', e);
          }
        }
      }
    }
  }

  return await pdfDoc.save();
}

/**
 * Extracts specific pages (0-based indices) into a new PDF document
 */
export async function extractPagesFromDoc(pdfBytes, pageIndices = []) {
  if (!pageIndices || !pageIndices.length) {
    throw new Error('কোনো পৃষ্ঠা নির্বাচন করা হয়নি।');
  }
  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const srcDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const newDoc = await PDFDocument.create();
  const validIndices = pageIndices.filter((i) => i >= 0 && i < srcDoc.getPageCount());
  if (!validIndices.length) {
    throw new Error('নির্বাচিত পৃষ্ঠা নম্বরগুলো সঠিক নয়।');
  }
  const copiedPages = await newDoc.copyPages(srcDoc, validIndices);
  copiedPages.forEach((p) => newDoc.addPage(p));
  return await newDoc.save();
}

/**
 * Deletes multiple pages at once by 0-based indices
 */
export async function deleteMultiplePages(pdfBytes, indicesToDelete = []) {
  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const srcDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const total = srcDoc.getPageCount();
  const deleteSet = new Set(indicesToDelete);
  const keepIndices = [];
  for (let i = 0; i < total; i++) {
    if (!deleteSet.has(i)) keepIndices.push(i);
  }
  if (!keepIndices.length) {
    throw new Error('সবগুলো পৃষ্ঠা মুছে ফেলা যাবে না। অন্তত ১টি পৃষ্ঠা রাখতে হবে।');
  }
  const newDoc = await PDFDocument.create();
  const copied = await newDoc.copyPages(srcDoc, keepIndices);
  copied.forEach((p) => newDoc.addPage(p));
  return await newDoc.save();
}

/**
 * Reorders pages by a list of 0-based indices
 */
export async function reorderMultiplePages(pdfBytes, newOrderIndices = []) {
  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const srcDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const newDoc = await PDFDocument.create();
  const copied = await newDoc.copyPages(srcDoc, newOrderIndices);
  copied.forEach((p) => newDoc.addPage(p));
  return await newDoc.save();
}

/**
 * Parses page range strings like "1-3, 5, 7-10" into unique 0-based page indices
 */
export function parsePageRanges(rangeStr, totalPages) {
  if (!rangeStr || !rangeStr.trim()) return [];
  const parts = rangeStr.split(',').map((s) => s.trim()).filter(Boolean);
  const indices = new Set();

  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-').map((s) => s.trim());
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      if (!isNaN(start) && !isNaN(end)) {
        const from = Math.max(1, Math.min(start, end));
        const to = Math.min(totalPages, Math.max(start, end));
        for (let p = from; p <= to; p++) indices.add(p - 1);
      }
    } else {
      const num = parseInt(part, 10);
      if (!isNaN(num) && num >= 1 && num <= totalPages) indices.add(num - 1);
    }
  }

  return Array.from(indices).sort((a, b) => a - b);
}

/**
 * Exports all or selected pages as high-quality PNG image data URLs
 */
export async function exportPagesAsImages(pdfProxy, pageIndices = null, scale = 1.8) {
  if (!pdfProxy) return [];
  const total = pdfProxy.numPages;
  const indices = pageIndices && pageIndices.length
    ? pageIndices
    : Array.from({ length: total }, (_, i) => i);

  const images = [];
  for (const idx of indices) {
    const pageNum = idx + 1;
    const page = await pdfProxy.getPage(pageNum);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport }).promise;
    images.push({
      pageNum,
      width: viewport.width,
      height: viewport.height,
      dataUrl: canvas.toDataURL('image/png')
    });
  }
  return images;
}

/**
 * Creates a brand new PDF from a list of image data URLs
 */
export async function createPdfFromImages(imageDataUrls = []) {
  if (!imageDataUrls.length) {
    throw new Error('কোনো ছবি নির্বাচন করা হয়নি।');
  }
  const pdfDoc = await PDFDocument.create();
  for (const dataUrl of imageDataUrls) {
    const image = await embedImageDataUrl(pdfDoc, dataUrl);
    const { width, height } = image.scale(1);
    const page = pdfDoc.addPage([width, height]);
    page.drawImage(image, { x: 0, y: 0, width, height });
  }
  return await pdfDoc.save();
}

/**
 * Adds customizable watermarks across all pages
 */
export async function addWatermarkToDoc(pdfBytes, options = {}) {
  const {
    text = 'CONFIDENTIAL',
    opacity = 0.25,
    color = '#64748b',
    fontSize = 44,
    angle = 45,
    position = 'center' // 'center' | 'top' | 'bottom'
  } = typeof options === 'string' ? { text: options } : options;

  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();

  for (const page of pages) {
    const { width, height } = page.getSize();
    const rendered = renderUnicodeTextToPng(
      text,
      Number(fontSize) || Math.max(28, Math.round(width / 15)),
      color,
      'bold'
    );
    if (rendered && rendered.dataUrl) {
      const png = await pdfDoc.embedPng(rendered.dataUrl);
      const w = rendered.pixelWidth;
      const h = rendered.pixelHeight;
      const x = Math.max(10, (width - w) / 2);
      let y = (height - h) / 2;
      if (position === 'top') y = height - h - 40;
      else if (position === 'bottom') y = 40;

      page.drawImage(png, {
        x,
        y,
        width: w,
        height: h,
        rotate: degrees(Number(angle) || 0),
        opacity: Math.max(0.05, Math.min(1.0, Number(opacity) || 0.25))
      });
    }
  }

  return await pdfDoc.save();
}

/**
 * Adds customizable page numbers across all pages
 */
export async function addPageNumbersToDoc(pdfBytes, options = {}) {
  const {
    position = 'bottom-center',
    format = 'page-total', // 'page-total' | 'number-only' | 'english'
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

      page.drawImage(png, {
        x,
        y,
        width: rendered.pixelWidth,
        height: rendered.pixelHeight,
        opacity: 0.92
      });
    }
  }

  return await pdfDoc.save();
}

/**
 * Compresses PDF by re-encoding pages at controlled DPI and JPEG quality
 */
export async function compressPdfDoc(pdfBytes, level = 'medium', onProgress = null) {
  const originalSize = pdfBytes.byteLength;
  const presets = {
    low: { scale: 1.5, quality: 0.82 },
    medium: { scale: 1.2, quality: 0.62 },
    high: { scale: 0.95, quality: 0.42 }
  };
  const { scale, quality } = presets[level] || presets.medium;

  const proxy = await loadPdfForRendering(pdfBytes);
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
    newPage.drawImage(jpgImage, {
      x: 0,
      y: 0,
      width: origVp.width,
      height: origVp.height
    });
  }

  if (onProgress) onProgress(100);
  const compressedBytes = await newDoc.save({ useObjectStreams: true });
  return {
    bytes: compressedBytes,
    originalSize,
    compressedSize: compressedBytes.byteLength
  };
}

/**
 * Encrypts a PDF with user/owner passwords using @cantoo/pdf-lib
 */
export async function protectPdfWithPassword(pdfBytes, { userPassword, ownerPassword = '', allowPrinting = true, allowCopying = false }) {
  if (!userPassword || !userPassword.trim()) {
    throw new Error('অনুগ্রহ করে একটি পাসওয়ার্ড লিখুন।');
  }
  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await CantooPDFDocument.load(safeBytes, { ignoreEncryption: true });
  pdfDoc.encrypt({
    userPassword: userPassword.trim(),
    ownerPassword: (ownerPassword || userPassword).trim(),
    permissions: {
      printing: allowPrinting ? 'highResolution' : undefined,
      modifying: false,
      copying: allowCopying,
      annotating: false,
      fillingForms: true,
      contentAccessibility: true,
      documentAssembly: false
    }
  });
  return await pdfDoc.save();
}

/**
 * Unlocks a password-protected PDF and returns an unencrypted copy
 */
export async function unlockPdfWithPassword(pdfBytes, password) {
  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await CantooPDFDocument.load(safeBytes, { password: password || '' });
  return await pdfDoc.save();
}

/**
 * Runs offline OCR (Bangla / English) on a specific page using tesseract.js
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
  const worker = await createWorker(lang, 1, {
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
    return data.text || '';
  } finally {
    await worker.terminate();
  }
}

/**
 * Creates a ZIP archive Uint8Array from an array of { name, data (Uint8Array or base64 dataUrl) }
 */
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
