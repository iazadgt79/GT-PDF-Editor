import {
  PDFDocument,
  PDFCheckBox,
  PDFTextField,
  PDFDropdown,
  PDFRadioGroup,
  degrees
} from '@cantoo/pdf-lib';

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
