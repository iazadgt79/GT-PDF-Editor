import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.js?url';
import {
  PDFDocument,
  PDFCheckBox,
  PDFTextField,
  PDFDropdown,
  PDFRadioGroup,
  rgb,
  degrees
} from '@cantoo/pdf-lib';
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
 * Renders a single page to a canvas element with cancellation support.
 * Returns { width, height, originalWidth, originalHeight } or null if cancelled.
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
    if (err && err.name === 'RenderingCancelledException') {
      context.restore();
      return null;
    }
    context.restore();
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
 * Maps a normalized visual point (u in [0..1] left->right, v in [0..1] top->bottom)
 * into unrotated PDF page coordinates, accounting for both CropBox offset and /Rotate.
 */
export function visualToPdfPoint(u, v, cropBox, rotationAngle = 0) {
  const rot = ((Number(rotationAngle) % 360) + 360) % 360;
  const { x: cx, y: cy, width: cw, height: ch } = cropBox;

  if (rot === 90) {
    return { x: cx + v * cw, y: cy + u * ch };
  }
  if (rot === 180) {
    return { x: cx + (1 - u) * cw, y: cy + v * ch };
  }
  if (rot === 270) {
    return { x: cx + (1 - v) * cw, y: cy + (1 - u) * ch };
  }
  return { x: cx + u * cw, y: cy + (1 - v) * ch };
}

/**
 * Maps a visual rectangle (x, y, width, height in screen pixels relative to viewWidth x viewHeight)
 * into pdf-lib draw spec { x, y, width, height, rotate } that renders upright on any /Rotate angle.
 */
export function visualRectToPdfDrawSpec(x, y, w, h, viewW, viewH, cropBox, rotationAngle = 0) {
  const rot = ((Number(rotationAngle) % 360) + 360) % 360;
  const safeViewW = Number(viewW) > 0 ? Number(viewW) : cropBox.width;
  const safeViewH = Number(viewH) > 0 ? Number(viewH) : cropBox.height;

  const u0 = Number(x || 0) / safeViewW;
  const v0 = Number(y || 0) / safeViewH;
  const u1 = (Number(x || 0) + Number(w || 0)) / safeViewW;
  const v1 = (Number(y || 0) + Number(h || 0)) / safeViewH;

  // Anchor at visual bottom-left (u0, v1)
  const anchor = visualToPdfPoint(u0, v1, cropBox, rot);
  const visualPageW = rot === 90 || rot === 270 ? cropBox.height : cropBox.width;
  const visualPageH = rot === 90 || rot === 270 ? cropBox.width : cropBox.height;

  return {
    x: anchor.x,
    y: anchor.y,
    width: Math.max(1, (u1 - u0) * visualPageW),
    height: Math.max(1, (v1 - v0) * visualPageH),
    rotate: degrees(rot),
    scaleX: visualPageW / safeViewW,
    scaleY: visualPageH / safeViewH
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
 * Renders a freehand highlighter stroke as a single uniform-opacity PNG (eliminating dark joint overlaps)
 */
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

  return {
    dataUrl: canvas.toDataURL('image/png'),
    x: minX - pad,
    y: minY - pad,
    width: w,
    height: h
  };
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
 * Inspects PDF for interactive form fields using instanceof (minification-safe!)
 */
export async function extractFormFields(pdfBytes, password = undefined) {
  if (!pdfBytes || pdfBytes.byteLength === 0) return [];
  try {
    const safeBytes = new Uint8Array(pdfBytes).slice(0);
    const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true, password });
    const form = pdfDoc.getForm();
    const fields = form.getFields();

    return fields.map((field) => {
      const name = field.getName();
      let type = 'text';
      let value = '';
      let options = [];

      try {
        if (field instanceof PDFCheckBox) {
          type = 'checkbox';
          value = field.isChecked();
        } else if (field instanceof PDFDropdown) {
          type = 'dropdown';
          options = field.getOptions();
          const selected = field.getSelected();
          value = selected && selected.length ? selected[0] : '';
        } else if (field instanceof PDFRadioGroup) {
          type = 'radio';
          options = field.getOptions();
          value = field.getSelected() || '';
        } else if (field instanceof PDFTextField) {
          type = 'text';
          value = field.getText() || '';
        }
      } catch (e) {
        // fallback
      }
      return { name, type, value, options };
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
 * Bakes all user annotations, drawings, signatures, images, stamps, overlays, and forms into a new valid PDF.
 * Accurately handles page /Rotate (0/90/180/270) and CropBox offsets!
 */
export async function bakeAndSavePdf(pdfBytes, annotationsByPage = {}, formFieldValues = {}) {
  if (!pdfBytes || pdfBytes.byteLength === 0) {
    throw new Error('পিডিএফ ডাটা পাওয়া যায়নি। অনুগ্রহ করে ফাইলটি পুনরায় ওপেন করুন।');
  }

  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();

  // 1. Fill Form Fields if modified (minification-safe instanceof)
  try {
    const form = pdfDoc.getForm();
    for (const [fieldName, val] of Object.entries(formFieldValues || {})) {
      try {
        const field = form.getField(fieldName);
        if (!field) continue;
        if (field instanceof PDFCheckBox) {
          if (val) field.check();
          else field.uncheck();
        } else if (field instanceof PDFDropdown || field instanceof PDFRadioGroup) {
          if (val) field.select(String(val));
        } else if (field instanceof PDFTextField) {
          field.setText(String(val ?? ''));
        }
      } catch (err) {
        console.warn(`Could not set form field ${fieldName}:`, err);
      }
    }
  } catch (err) {
    // No form in PDF
  }

  // Track any pages that require true destructive redaction (rasterization)
  const redactedPageIndices = new Set();

  // 2. Bake Annotations per page with full /Rotate + CropBox transform
  for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
    const pageNum = pageIdx + 1;
    const annots = annotationsByPage[pageNum] || [];
    if (!annots.length) continue;

    const page = pages[pageIdx];
    const cropBox = page.getCropBox() || { x: 0, y: 0, ...page.getSize() };
    const rot = ((page.getRotation().angle % 360) + 360) % 360;
    const visualPageW = rot === 90 || rot === 270 ? cropBox.height : cropBox.width;
    const visualPageH = rot === 90 || rot === 270 ? cropBox.width : cropBox.height;

    for (const item of annots) {
      const c = hexToRgb01(item.color || '#0f172a');
      const opacity = item.opacity !== undefined ? Number(item.opacity) : 1.0;
      const viewW = Number(item.viewWidth) > 0 ? Number(item.viewWidth) : visualPageW;
      const viewH = Number(item.viewHeight) > 0 ? Number(item.viewHeight) : visualPageH;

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
            const spec = visualRectToPdfDrawSpec(
              item.x,
              item.y,
              rendered.pixelWidth,
              rendered.pixelHeight,
              viewW,
              viewH,
              cropBox,
              rot
            );
            page.drawImage(pngImage, {
              x: spec.x,
              y: spec.y,
              width: spec.width,
              height: spec.height,
              rotate: spec.rotate,
              opacity
            });
          }
        } catch (e) {
          console.error('[ENGINE] Text embed error:', e);
        }
      } else if (item.type === 'whiteout' || item.type === 'redact' || item.type === 'edited_text') {
        if (item.type === 'redact') redactedPageIndices.add(pageIdx);

        const itemW = Math.max(10, Number(item.width || 30));
        const itemH = Math.max(10, Number(item.height || 16));
        const spec = visualRectToPdfDrawSpec(
          Number(item.x || 0) - 1,
          Number(item.y || 0) - 1,
          itemW + 2,
          itemH + 2,
          viewW,
          viewH,
          cropBox,
          rot
        );

        page.drawRectangle({
          x: spec.x,
          y: spec.y,
          width: spec.width,
          height: spec.height,
          rotate: spec.rotate,
          color: item.type === 'redact' ? rgb(0, 0, 0) : rgb(1, 1, 1),
          opacity: 1
        });

        const replacement = item.replacementText !== undefined ? item.replacementText : item.text;
        if (item.type !== 'redact' && replacement && String(replacement).trim()) {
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
              const tSpec = visualRectToPdfDrawSpec(
                Number(item.x || 0) + 1,
                Number(item.y || 0),
                rendered.pixelWidth,
                rendered.pixelHeight,
                viewW,
                viewH,
                cropBox,
                rot
              );
              page.drawImage(pngImage, {
                x: tSpec.x,
                y: tSpec.y,
                width: tSpec.width,
                height: tSpec.height,
                rotate: tSpec.rotate,
                opacity: 1
              });
            }
          } catch (e) {
            console.error('[ENGINE] Edited text embed error:', e);
          }
        }
      } else if (item.type === 'rect') {
        const spec = visualRectToPdfDrawSpec(
          item.x,
          item.y,
          Math.max(1, Number(item.width || 10)),
          Math.max(1, Number(item.height || 10)),
          viewW,
          viewH,
          cropBox,
          rot
        );
        page.drawRectangle({
          x: spec.x,
          y: spec.y,
          width: spec.width,
          height: spec.height,
          rotate: spec.rotate,
          borderColor: rgb(c.r, c.g, c.b),
          borderWidth: (Number(item.strokeWidth) || 2) * spec.scaleX,
          color: item.fill ? rgb(c.r, c.g, c.b) : undefined,
          opacity
        });
      } else if (item.type === 'circle') {
        const uCenter = (Number(item.x || 0) + Number(item.width || 10) / 2) / viewW;
        const vCenter = (Number(item.y || 0) + Number(item.height || 10) / 2) / viewH;
        const center = visualToPdfPoint(uCenter, vCenter, cropBox, rot);
        const rxVisual = (Number(item.width || 10) / 2) * (visualPageW / viewW);
        const ryVisual = (Number(item.height || 10) / 2) * (visualPageH / viewH);
        const xScale = rot === 90 || rot === 270 ? ryVisual : rxVisual;
        const yScale = rot === 90 || rot === 270 ? rxVisual : ryVisual;

        page.drawEllipse({
          x: center.x,
          y: center.y,
          xScale: Math.max(1, xScale),
          yScale: Math.max(1, yScale),
          borderColor: rgb(c.r, c.g, c.b),
          borderWidth: (Number(item.strokeWidth) || 2) * (visualPageW / viewW),
          opacity
        });
      } else if (item.type === 'line') {
        const start = visualToPdfPoint(Number(item.x1 || 0) / viewW, Number(item.y1 || 0) / viewH, cropBox, rot);
        const end = visualToPdfPoint(Number(item.x2 || 0) / viewW, Number(item.y2 || 0) / viewH, cropBox, rot);

        page.drawLine({
          start,
          end,
          thickness: (Number(item.strokeWidth) || 2) * (visualPageW / viewW),
          color: rgb(c.r, c.g, c.b),
          opacity
        });
      } else if (item.type === 'drawing' && Array.isArray(item.points) && item.points.length > 1) {
        // Render highlighter as a single uniform-opacity PNG so segment joints never darken
        if (item.isHighlighter) {
          const strokePng = renderHighlighterStrokeToPng(item.points, item.color, item.strokeWidth || 14);
          if (strokePng && strokePng.dataUrl) {
            const img = await pdfDoc.embedPng(strokePng.dataUrl);
            const spec = visualRectToPdfDrawSpec(
              strokePng.x,
              strokePng.y,
              strokePng.width,
              strokePng.height,
              viewW,
              viewH,
              cropBox,
              rot
            );
            page.drawImage(img, {
              x: spec.x,
              y: spec.y,
              width: spec.width,
              height: spec.height,
              rotate: spec.rotate,
              opacity: 0.35
            });
          }
        } else {
          const pts = item.points;
          const thickness = (Number(item.strokeWidth) || 2) * (visualPageW / viewW);
          for (let i = 0; i < pts.length - 1; i++) {
            const start = visualToPdfPoint(Number(pts[i].x || 0) / viewW, Number(pts[i].y || 0) / viewH, cropBox, rot);
            const end = visualToPdfPoint(Number(pts[i + 1].x || 0) / viewW, Number(pts[i + 1].y || 0) / viewH, cropBox, rot);
            page.drawLine({
              start,
              end,
              thickness,
              color: rgb(c.r, c.g, c.b),
              opacity
            });
          }
        }
      } else if (item.type === 'signature' || item.type === 'image' || item.type === 'stamp') {
        if (item.dataUrl) {
          try {
            const img = await embedImageDataUrl(pdfDoc, item.dataUrl);
            const spec = visualRectToPdfDrawSpec(
              item.x,
              item.y,
              Math.max(1, Number(item.width || 120)),
              Math.max(1, Number(item.height || 60)),
              viewW,
              viewH,
              cropBox,
              rot
            );
            page.drawImage(img, {
              x: spec.x,
              y: spec.y,
              width: spec.width,
              height: spec.height,
              rotate: spec.rotate,
              opacity
            });
          } catch (e) {
            console.error('[ENGINE] Image/Signature/Stamp embed error:', e);
          }
        }
      }
    }
  }

  let savedBytes = await pdfDoc.save();

  // 3. True Destructive Redaction: if any page had 'redact', rasterize ONLY those pages
  // so underlying text is 100% permanently destroyed and un-extractable!
  if (redactedPageIndices.size > 0 && typeof document !== 'undefined') {
    const proxy = await loadPdfForRendering(savedBytes);
    const flatDoc = await PDFDocument.load(savedBytes.slice(0), { ignoreEncryption: true });
    for (const pageIdx of redactedPageIndices) {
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

      const pngImage = await flatDoc.embedPng(canvas.toDataURL('image/png'));
      flatDoc.removePage(pageIdx);
      const newPage = flatDoc.insertPage(pageIdx, [origVp.width, origVp.height]);
      newPage.drawImage(pngImage, { x: 0, y: 0, width: origVp.width, height: origVp.height });
    }
    if (typeof proxy.destroy === 'function') await proxy.destroy();
    savedBytes = await flatDoc.save();
  }

  return savedBytes;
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
 * O(N) Split All Pages: parses the source PDF ONCE and returns an array of single-page PDF Uint8Arrays
 */
export async function splitAllPagesFromDoc(pdfBytes) {
  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const srcDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const total = srcDoc.getPageCount();
  const outputs = [];
  for (let i = 0; i < total; i++) {
    const singleDoc = await PDFDocument.create();
    const [copied] = await singleDoc.copyPages(srcDoc, [i]);
    singleDoc.addPage(copied);
    outputs.push(await singleDoc.save());
  }
  return outputs;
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
 * Exports all or selected pages as PNG Uint8Array directly into a ZIP archive (memory efficient!)
 */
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

    // Free canvas memory immediately
    canvas.width = 0;
    canvas.height = 0;
  }

  const zipBytes = await zip.generateAsync({ type: 'uint8array' });
  return { zipBytes, count: total };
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
 * Adds customizable watermarks rotated truly around their CENTER across all pages
 */
export async function addWatermarkToDoc(pdfBytes, options = {}) {
  const {
    text = 'CONFIDENTIAL',
    opacity = 0.25,
    color = '#64748b',
    fontSize = 44,
    angle = 45,
    position = 'center'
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
      const deg = Number(angle) || 0;
      const rad = (deg * Math.PI) / 180;

      // Target visual center on the page
      const cx = width / 2;
      let cy = height / 2;
      if (position === 'top') cy = height - h / 2 - 40;
      else if (position === 'bottom') cy = h / 2 + 40;

      // Exact bottom-left anchor so rotating by `deg` keeps the watermark dead-center at (cx, cy)
      const x = cx - ((w / 2) * Math.cos(rad) - (h / 2) * Math.sin(rad));
      const y = cy - ((w / 2) * Math.sin(rad) + (h / 2) * Math.cos(rad));

      page.drawImage(png, {
        x,
        y,
        width: w,
        height: h,
        rotate: degrees(deg),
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
 * Compresses PDF by rasterizing pages at controlled DPI and JPEG quality.
 * Note: Returns `isLarger: true` if rasterization made a text-heavy PDF larger!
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
      newPage.drawImage(jpgImage, {
        x: 0,
        y: 0,
        width: origVp.width,
        height: origVp.height
      });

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
 * Generates a random strong owner password when none is supplied
 */
function generateRandomOwnerPassword() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `owner_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

/**
 * Encrypts a PDF with user/owner passwords using @cantoo/pdf-lib
 */
export async function protectPdfWithPassword(
  pdfBytes,
  { userPassword, ownerPassword = '', allowPrinting = true, allowCopying = false }
) {
  if (!userPassword || !userPassword.trim()) {
    throw new Error('অনুগ্রহ করে একটি পাসওয়ার্ড লিখুন।');
  }
  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  pdfDoc.encrypt({
    userPassword: userPassword.trim(),
    ownerPassword: ownerPassword.trim() || generateRandomOwnerPassword(),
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
  const srcDoc = await PDFDocument.load(safeBytes, { password: password || '' });
  const cleanDoc = await PDFDocument.create();
  const copiedPages = await cleanDoc.copyPages(srcDoc, srcDoc.getPageIndices());
  copiedPages.forEach((p) => cleanDoc.addPage(p));
  return await cleanDoc.save();
}

/**
 * Runs OCR (Bangla / English) on a specific page using tesseract.js.
 * Note: Downloads language traineddata on first use (cached in browser IndexedDB thereafter).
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
