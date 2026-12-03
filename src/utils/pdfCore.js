import {
  PDFDocument,
  PDFCheckBox,
  PDFTextField,
  PDFDropdown,
  PDFRadioGroup,
  StandardFonts,
  rgb,
  degrees
} from '@cantoo/pdf-lib';

/**
 * Parses hex color string '#rrggbb' to { r, g, b } 0-1
 */
export function hexToRgb01(hex) {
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
 * Maps a normalized visual point (u in [0..1] left->right, v in [0..1] top->bottom)
 * into unrotated PDF page coordinates, accounting for both CropBox offset and /Rotate.
 */
export function visualToPdfPoint(u, v, cropBox, rotationAngle = 0) {
  const rot = ((Number(rotationAngle) % 360) + 360) % 360;
  const { x: cx, y: cy, width: cw, height: ch } = cropBox;

  if (rot === 90) return { x: cx + v * cw, y: cy + u * ch };
  if (rot === 180) return { x: cx + (1 - u) * cw, y: cy + v * ch };
  if (rot === 270) return { x: cx + (1 - v) * cw, y: cy + (1 - u) * ch };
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
      } catch {
        // fallback
      }
      return { name, type, value, options };
    });
  } catch (err) {
    console.warn('No interactive form fields found or error parsing form:', err);
    return [];
  }
}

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

export async function mergePdfDocuments(primaryBytes, secondaryBytes) {
  return mergeMultiplePdfDocuments([primaryBytes, secondaryBytes]);
}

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

export async function reorderMultiplePages(pdfBytes, newOrderIndices = []) {
  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const srcDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const newDoc = await PDFDocument.create();
  const copied = await newDoc.copyPages(srcDoc, newOrderIndices);
  copied.forEach((p) => newDoc.addPage(p));
  return await newDoc.save();
}

/**
 * Rebuilds a brand-new PDFDocument replacing specified page indices with flat PNG images.
 * Because pages are copied into a FRESH PDFDocument, zero orphaned content streams from
 * replaced/redacted pages can survive in the output binary!
 *
 * @param {Uint8Array} sourcePdfBytes
 * @param {Map<number, { pngBytes: Uint8Array|string, width: number, height: number }>} replacedPagesMap
 */
export async function rebuildDocumentWithReplacedPages(sourcePdfBytes, replacedPagesMap) {
  const safeBytes = new Uint8Array(sourcePdfBytes).slice(0);
  const srcDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const cleanDoc = await PDFDocument.create();
  const total = srcDoc.getPageCount();

  for (let i = 0; i < total; i++) {
    if (replacedPagesMap.has(i)) {
      const { pngBytes, width, height } = replacedPagesMap.get(i);
      const pngImage = await cleanDoc.embedPng(pngBytes);
      const newPage = cleanDoc.addPage([width, height]);
      newPage.drawImage(pngImage, { x: 0, y: 0, width, height });
    } else {
      const [copied] = await cleanDoc.copyPages(srcDoc, [i]);
      cleanDoc.addPage(copied);
    }
  }

  return await cleanDoc.save();
}

/**
 * Core annotation & form baker (works in browser with canvas hooks AND in pure Node unit tests!)
 */
export async function bakeAndSavePdfCore(pdfBytes, annotationsByPage = {}, formFieldValues = {}, hooks = {}) {
  if (!pdfBytes || pdfBytes.byteLength === 0) {
    throw new Error('পিডিএফ ডাটা পাওয়া যায়নি। অনুগ্রহ করে ফাইলটি পুনরায় ওপেন করুন।');
  }

  const {
    renderTextToPng = null,
    renderHighlighterToPng = null,
    embedImage = async (doc, dataUrl) => doc.embedPng(dataUrl),
    rasterizePages = null
  } = hooks;

  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  let fallbackFont = null;

  // 1. Fill Form Fields (minification-safe instanceof)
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
  } catch {
    // No form in PDF
  }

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

      if (item.type === 'text') {
        const text = String(item.text || '');
        if (!text.trim()) continue;
        const rendered = renderTextToPng
          ? renderTextToPng(
              text,
              item.fontSize || 16,
              item.color || '#0f172a',
              item.fontWeight || 'bold',
              item.fontStyle || 'normal',
              item.fontFamily || 'sans'
            )
          : null;

        if (rendered && rendered.dataUrl) {
          const pngImage = await pdfDoc.embedPng(rendered.dataUrl);
          const spec = visualRectToPdfDrawSpec(item.x, item.y, rendered.pixelWidth, rendered.pixelHeight, viewW, viewH, cropBox, rot);
          page.drawImage(pngImage, {
            x: spec.x,
            y: spec.y,
            width: spec.width,
            height: spec.height,
            rotate: spec.rotate,
            opacity
          });
        } else {
          // Pure-Node / ASCII fallback when canvas is unavailable (e.g. unit tests)
          if (!fallbackFont) fallbackFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
          const fontSz = Number(item.fontSize || 16);
          const spec = visualRectToPdfDrawSpec(item.x, item.y, fontSz * text.length * 0.6, fontSz * 1.2, viewW, viewH, cropBox, rot);
          page.drawText(text, {
            x: spec.x,
            y: spec.y,
            size: fontSz * spec.scaleY,
            font: fallbackFont,
            color: rgb(c.r, c.g, c.b),
            rotate: spec.rotate,
            opacity
          });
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
          const rendered = renderTextToPng
            ? renderTextToPng(
                String(replacement),
                item.fontSize || 14,
                item.color || '#0f172a',
                item.fontWeight || 'normal',
                item.fontStyle || 'normal',
                item.fontFamily || 'sans'
              )
            : null;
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
        if (item.isHighlighter && renderHighlighterToPng) {
          const strokePng = renderHighlighterToPng(item.points, item.color, item.strokeWidth || 14);
          if (strokePng && strokePng.dataUrl) {
            const img = await pdfDoc.embedPng(strokePng.dataUrl);
            const spec = visualRectToPdfDrawSpec(strokePng.x, strokePng.y, strokePng.width, strokePng.height, viewW, viewH, cropBox, rot);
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
            page.drawLine({ start, end, thickness, color: rgb(c.r, c.g, c.b), opacity });
          }
        }
      } else if (item.type === 'signature' || item.type === 'image' || item.type === 'stamp') {
        if (item.dataUrl) {
          const img = await embedImage(pdfDoc, item.dataUrl);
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
        }
      }
    }
  }

  let savedBytes = await pdfDoc.save();

  // 3. Truly Destructive Redaction: rebuild into a BRAND-NEW PDFDocument so ZERO orphaned streams remain!
  if (redactedPageIndices.size > 0 && rasterizePages) {
    const replacedMap = await rasterizePages(savedBytes, redactedPageIndices);
    savedBytes = await rebuildDocumentWithReplacedPages(savedBytes, replacedMap);
  }

  return savedBytes;
}

function generateRandomOwnerPassword() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `owner_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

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

export async function unlockPdfWithPassword(pdfBytes, password) {
  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const srcDoc = await PDFDocument.load(safeBytes, { password: password || '' });
  const cleanDoc = await PDFDocument.create();
  const copiedPages = await cleanDoc.copyPages(srcDoc, srcDoc.getPageIndices());
  copiedPages.forEach((p) => cleanDoc.addPage(p));
  return await cleanDoc.save();
}

/**
 * Crops one or all pages by visual percentage margins (topPct, bottomPct, leftPct, rightPct in 0..45)
 * Properly accounts for page /Rotate and existing CropBox.
 */
export async function cropPdfPages(pdfBytes, options = {}) {
  const {
    topPct = 0,
    bottomPct = 0,
    leftPct = 0,
    rightPct = 0,
    scope = 'all', // 'all' | 'current'
    pageIndex = 0
  } = options;

  const t = Math.max(0, Math.min(45, Number(topPct) || 0)) / 100;
  const b = Math.max(0, Math.min(45, Number(bottomPct) || 0)) / 100;
  const l = Math.max(0, Math.min(45, Number(leftPct) || 0)) / 100;
  const r = Math.max(0, Math.min(45, Number(rightPct) || 0)) / 100;

  if (t + b >= 0.9 || l + r >= 0.9) {
    throw new Error('ক্রপ মার্জিন খুব বেশি হয়ে গেছে।');
  }

  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const indices = scope === 'current' ? [pageIndex] : pages.map((_, idx) => idx);

  for (const idx of indices) {
    if (idx < 0 || idx >= pages.length) continue;
    const page = pages[idx];
    const box = page.getCropBox() || { x: 0, y: 0, ...page.getSize() };
    const rot = ((page.getRotation().angle % 360) + 360) % 360;

    // Map visual (u0..u1, v0..v1) corners into unrotated PDF coords
    const p1 = visualToPdfPoint(l, t, box, rot);
    const p2 = visualToPdfPoint(1 - r, 1 - b, box, rot);
    const newX = Math.min(p1.x, p2.x);
    const newY = Math.min(p1.y, p2.y);
    const newW = Math.max(20, Math.abs(p2.x - p1.x));
    const newH = Math.max(20, Math.abs(p2.y - p1.y));

    page.setCropBox(newX, newY, newW, newH);
  }

  return await pdfDoc.save();
}

/**
 * Rotates all pages by 90 degrees CW or CCW
 */
export async function rotateAllPagesInDoc(pdfBytes, clockwise = true) {
  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const delta = clockwise ? 90 : -90;
  for (const page of pdfDoc.getPages()) {
    const cur = page.getRotation().angle;
    page.setRotation(degrees((cur + delta + 360) % 360));
  }
  return await pdfDoc.save();
}

/**
 * Inserts a blank A4 (or matching size) page into the document
 */
export async function insertBlankPageInDoc(pdfBytes, afterIndex = null) {
  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const refSize = pages.length > 0 ? pages[Math.min(pages.length - 1, Math.max(0, afterIndex ?? pages.length - 1))].getSize() : { width: 595.28, height: 841.89 };
  const insertPos = afterIndex === null || afterIndex === undefined ? pages.length : Math.min(pages.length, Math.max(0, afterIndex + 1));
  pdfDoc.insertPage(insertPos, [refSize.width, refSize.height]);
  return await pdfDoc.save();
}

/**
 * Embeds an invisible searchable OCR text layer onto a specific page.
 * Supports Unicode/Bengali via @pdf-lib/fontkit when fontBytes are supplied, or StandardFonts.Helvetica for ASCII.
 */
export async function applySearchableOcrLayerToDoc(
  pdfBytes,
  pageNumber,
  words = [],
  ocrWidth = 600,
  ocrHeight = 800,
  fontBytes = null,
  fontkitInstance = null
) {
  const safeBytes = new Uint8Array(pdfBytes).slice(0);
  const pdfDoc = await PDFDocument.load(safeBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const pageIdx = pageNumber - 1;
  if (pageIdx < 0 || pageIdx >= pages.length) {
    throw new Error('সঠিক পৃষ্ঠা নম্বর পাওয়া যায়নি।');
  }

  let font;
  if (fontBytes && fontkitInstance) {
    pdfDoc.registerFontkit(fontkitInstance);
    font = await pdfDoc.embedFont(fontBytes, { subset: true });
  } else {
    font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  }

  const page = pages[pageIdx];
  const cropBox = page.getCropBox() || { x: 0, y: 0, ...page.getSize() };
  const rot = ((page.getRotation().angle % 360) + 360) % 360;

  for (const w of words) {
    const rawText = String(w.text || '').trim();
    if (!rawText || !w.bbox) continue;

    // If using StandardFonts.Helvetica (no Unicode font), strip non-Latin chars so pdf-lib never crashes
    const text = fontBytes && fontkitInstance ? rawText : rawText.replace(/[^\x20-\x7E]/g, '').trim();
    if (!text) continue;

    const bx = Number(w.bbox.x0 || 0);
    const by = Number(w.bbox.y0 || 0);
    const bw = Math.max(4, Number(w.bbox.x1 || 0) - bx);
    const bh = Math.max(6, Number(w.bbox.y1 || 0) - by);

    const spec = visualRectToPdfDrawSpec(bx, by, bw, bh, ocrWidth, ocrHeight, cropBox, rot);
    const fontSize = Math.max(5, Math.min(72, spec.height * 0.85));

    try {
      page.drawText(text, {
        x: spec.x,
        y: spec.y,
        size: fontSize,
        font,
        color: rgb(0, 0, 0),
        rotate: spec.rotate,
        opacity: 0
      });
    } catch {
      // Skip unencodable glyph cleanly
    }
  }

  return await pdfDoc.save();
}
