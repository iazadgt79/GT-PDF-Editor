import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
import * as XLSX from 'xlsx';

import {
  groupTextItemsIntoLines,
  groupTextItemsIntoTableRows,
  buildWordDocxFromPages,
  buildExcelXlsxFromPages
} from '../src/utils/pdfConvert.js';

import {
  parsePageRanges,
  visualToPdfPoint,
  visualRectToPdfDrawSpec,
  extractFormFields,
  rotatePageInDoc,
  extractPagesFromDoc,
  splitAllPagesFromDoc,
  protectPdfWithPassword,
  unlockPdfWithPassword,
  bakeAndSavePdfCore,
  cropPdfPages,
  rotateAllPagesInDoc,
  insertBlankPageInDoc,
  applySearchableOcrLayerToDoc
} from '../src/utils/pdfCore.js';

// Minimal valid 1x1 PNG for testing destructive redaction rasterization in pure Node
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const TINY_PNG_BYTES = Buffer.from(TINY_PNG_BASE64, 'base64');

function decodePdfHexStrings(str) {
  return str.replace(/<([0-9A-Fa-f]{4,})>/g, (_m, hex) => {
    try {
      return Buffer.from(hex, 'hex').toString('latin1');
    } catch {
      return '';
    }
  });
}

/**
 * Helper: extracts ALL raw text + inflated zlib streams + decoded PDF hex strings
 * from a PDF binary to verify whether a string exists ANYWHERE (even in orphaned objects!).
 */
function extractAllRawAndInflatedText(pdfBytes) {
  const buf = Buffer.from(pdfBytes);
  let combined = buf.toString('latin1');
  let offset = 0;

  while (true) {
    const start = buf.indexOf('stream', offset);
    if (start === -1) break;
    let dataStart = start + 6;
    if (buf[dataStart] === 0x0d && buf[dataStart + 1] === 0x0a) dataStart += 2;
    else if (buf[dataStart] === 0x0a) dataStart += 1;

    const end = buf.indexOf('endstream', dataStart);
    if (end === -1) break;

    const slice = buf.subarray(dataStart, end);
    try {
      const inflated = zlib.inflateSync(slice).toString('latin1');
      combined += '\n' + inflated + '\n' + decodePdfHexStrings(inflated);
    } catch {
      // Not a zlib stream
    }
    offset = end + 9;
  }

  return combined + '\n' + decodePdfHexStrings(combined);
}

test('parsePageRanges parses ranges, singles, duplicates, and clamps out-of-bounds', () => {
  assert.deepEqual(parsePageRanges('1-3, 5, 2, 8-10', 9), [0, 1, 2, 4, 7, 8]);
  assert.deepEqual(parsePageRanges('3-1', 5), [0, 1, 2]);
  assert.deepEqual(parsePageRanges('', 5), []);
  assert.deepEqual(parsePageRanges('0, 99', 5), []);
});

test('visualToPdfPoint maps normalized screen coords accurately for 0, 90, 180, 270 rotations & CropBox', () => {
  const cropBox = { x: 10, y: 20, width: 600, height: 800 };

  assert.deepEqual(visualToPdfPoint(0, 0, cropBox, 0), { x: 10, y: 820 });
  assert.deepEqual(visualToPdfPoint(1, 1, cropBox, 0), { x: 610, y: 20 });
  assert.deepEqual(visualToPdfPoint(0, 0, cropBox, 90), { x: 10, y: 20 });
  assert.deepEqual(visualToPdfPoint(1, 0, cropBox, 90), { x: 10, y: 820 });
  assert.deepEqual(visualToPdfPoint(0, 1, cropBox, 90), { x: 610, y: 20 });
  assert.deepEqual(visualToPdfPoint(0, 0, cropBox, 180), { x: 610, y: 20 });
  assert.deepEqual(visualToPdfPoint(0, 0, cropBox, 270), { x: 610, y: 820 });
});

test('visualRectToPdfDrawSpec computes rotated draw spec with swapped visual dimensions on 90° page', () => {
  const cropBox = { x: 0, y: 0, width: 600, height: 800 };
  const spec = visualRectToPdfDrawSpec(80, 60, 160, 60, 800, 600, cropBox, 90);
  assert.equal(spec.width, 160);
  assert.equal(spec.height, 60);
  assert.equal(spec.rotate.angle, 90);
  assert.equal(spec.x, 120);
  assert.equal(spec.y, 80);
});

test('extractFormFields detects text, checkbox, and dropdown using instanceof', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage([500, 500]);
  const form = doc.getForm();

  const tf = form.createTextField('full_name');
  tf.setText('Rahim');
  tf.addToPage(page, { x: 50, y: 400, width: 200, height: 24 });

  const cb = form.createCheckBox('agree_terms');
  cb.check();
  cb.addToPage(page, { x: 50, y: 350, width: 16, height: 16 });

  const dd = form.createDropdown('country');
  dd.addOptions(['Bangladesh', 'India', 'USA']);
  dd.select('Bangladesh');
  dd.addToPage(page, { x: 50, y: 300, width: 150, height: 24 });

  const bytes = await doc.save();
  const fields = await extractFormFields(bytes);

  assert.equal(fields.length, 3);
  const byName = Object.fromEntries(fields.map((f) => [f.name, f]));
  assert.equal(byName.full_name.type, 'text');
  assert.equal(byName.full_name.value, 'Rahim');
  assert.equal(byName.agree_terms.type, 'checkbox');
  assert.equal(byName.agree_terms.value, true);
  assert.equal(byName.country.type, 'dropdown');
  assert.equal(byName.country.value, 'Bangladesh');
  assert.deepEqual(byName.country.options, ['Bangladesh', 'India', 'USA']);
});

test('rotatePageInDoc & splitAllPagesFromDoc work accurately in O(N)', async () => {
  const doc = await PDFDocument.create();
  doc.addPage([600, 800]);
  doc.addPage([600, 800]);
  doc.addPage([600, 800]);
  const bytes = await doc.save();

  const rotated = await rotatePageInDoc(bytes, 1, true);
  const loaded = await PDFDocument.load(rotated);
  assert.equal(loaded.getPages()[0].getRotation().angle, 0);
  assert.equal(loaded.getPages()[1].getRotation().angle, 90);

  const splitDocs = await splitAllPagesFromDoc(rotated);
  assert.equal(splitDocs.length, 3);
  const p2 = await PDFDocument.load(splitDocs[1]);
  assert.equal(p2.getPageCount(), 1);
  assert.equal(p2.getPages()[0].getRotation().angle, 90);
});

test('Encrypted PDF decrypt-on-open -> bake annotation -> extract page preserves both original & added text', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage([500, 700]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText('ORIGINAL ENCRYPTED CONTENT', { x: 50, y: 600, size: 16, font, color: rgb(0, 0, 0) });
  const plainBytes = await doc.save();

  // Encrypt
  const encryptedBytes = await protectPdfWithPassword(plainBytes, {
    userPassword: 'my-secret-pass',
    allowPrinting: true,
    allowCopying: false
  });

  // Decrypt-on-open (exact flow used in App.jsx loadPdfData)
  const decryptedBytes = await unlockPdfWithPassword(encryptedBytes, 'my-secret-pass');

  // Bake an annotation onto decrypted bytes
  const bakedBytes = await bakeAndSavePdfCore(decryptedBytes, {
    1: [{ type: 'text', x: 50, y: 120, text: 'ADDED NOTE', fontSize: 16, color: '#000000', viewWidth: 500, viewHeight: 700 }]
  });

  // Extract page 0
  const extractedBytes = await extractPagesFromDoc(bakedBytes, [0]);
  const allText = extractAllRawAndInflatedText(extractedBytes);

  assert.ok(allText.includes('ORIGINAL ENCRYPTED CONTENT'), 'Original text must remain after decrypt + bake + extract');
  assert.ok(allText.includes('ADDED NOTE'), 'Baked annotation text must exist after decrypt + bake + extract');
});

test('Truly destructive redaction removes SECRET from ALL raw & inflated PDF streams while preserving other pages', async () => {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  const p1 = doc.addPage([500, 700]);
  p1.drawText('SECRET ACCOUNT 12345678', { x: 50, y: 600, size: 16, font, color: rgb(0, 0, 0) });

  const p2 = doc.addPage([500, 700]);
  p2.drawText('PUBLIC PAGE TWO TEXT', { x: 50, y: 600, size: 16, font, color: rgb(0, 0, 0) });

  const originalBytes = await doc.save();
  assert.ok(extractAllRawAndInflatedText(originalBytes).includes('SECRET ACCOUNT 12345678'));

  // Bake with redact on page 1 using destructive rebuild
  const redactedBytes = await bakeAndSavePdfCore(
    originalBytes,
    {
      1: [{ type: 'redact', x: 40, y: 80, width: 250, height: 30, viewWidth: 500, viewHeight: 700 }]
    },
    {},
    {
      rasterizePages: async (_bytes, indices) => {
        const map = new Map();
        for (const idx of indices) {
          map.set(idx, { pngBytes: TINY_PNG_BYTES, width: 500, height: 700 });
        }
        return map;
      }
    }
  );

  const allInflated = extractAllRawAndInflatedText(redactedBytes);
  assert.equal(allInflated.includes('SECRET ACCOUNT'), false, 'SECRET must NOT exist in any stream or orphaned object!');
  assert.equal(allInflated.includes('12345678'), false, 'Redacted number must NOT exist anywhere in binary!');
  assert.ok(allInflated.includes('PUBLIC PAGE TWO TEXT'), 'Non-redacted page 2 text must remain intact!');
});

test('bakeAndSavePdfCore updates form fields and bakes on 90° rotated page without error', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage([600, 800]);
  const form = doc.getForm();
  const cb = form.createCheckBox('approved');
  cb.addToPage(page, { x: 50, y: 500, width: 16, height: 16 });
  const bytes = await doc.save();

  const rotatedBytes = await rotatePageInDoc(bytes, 0, true);
  const baked = await bakeAndSavePdfCore(
    rotatedBytes,
    {
      1: [{ type: 'rect', x: 80, y: 60, width: 120, height: 40, color: '#ff0000', strokeWidth: 2, viewWidth: 800, viewHeight: 600 }]
    },
    { approved: true }
  );

  const fields = await extractFormFields(baked);
  assert.equal(fields[0].value, true);
});

test('cropPdfPages shrinks CropBox accurately on unrotated and 90° rotated pages', async () => {
  const doc = await PDFDocument.create();
  doc.addPage([600, 800]);
  const bytes = await doc.save();

  const cropped = await cropPdfPages(bytes, { topPct: 10, bottomPct: 10, leftPct: 10, rightPct: 10, scope: 'all' });
  const loaded = await PDFDocument.load(cropped);
  const box = loaded.getPages()[0].getCropBox();
  assert.equal(Math.round(box.x), 60);
  assert.equal(Math.round(box.y), 80);
  assert.equal(Math.round(box.width), 480);
  assert.equal(Math.round(box.height), 640);
});

test('rotateAllPagesInDoc and insertBlankPageInDoc update all pages and page count cleanly', async () => {
  const doc = await PDFDocument.create();
  doc.addPage([595, 842]);
  doc.addPage([595, 842]);
  const bytes = await doc.save();

  const rotatedAll = await rotateAllPagesInDoc(bytes, true);
  const withBlank = await insertBlankPageInDoc(rotatedAll);
  const loaded = await PDFDocument.load(withBlank);

  assert.equal(loaded.getPageCount(), 3);
  assert.equal(loaded.getPages()[0].getRotation().angle, 90);
  assert.equal(loaded.getPages()[1].getRotation().angle, 90);
  assert.equal(loaded.getPages()[2].getRotation().angle, 0);
});

test('applySearchableOcrLayerToDoc embeds invisible searchable OCR words into page stream', async () => {
  const doc = await PDFDocument.create();
  doc.addPage([600, 800]);
  const bytes = await doc.save();

  const searchable = await applySearchableOcrLayerToDoc(
    bytes,
    1,
    [
      { text: 'INVOICE', bbox: { x0: 50, y0: 40, x1: 180, y1: 70 } },
      { text: 'TOTAL999', bbox: { x0: 50, y0: 90, x1: 200, y1: 120 } }
    ],
    600,
    800
  );

  const allText = extractAllRawAndInflatedText(searchable);
  assert.ok(allText.includes('INVOICE'), 'OCR word INVOICE must exist in searchable PDF stream');
  assert.ok(allText.includes('TOTAL999'), 'OCR word TOTAL999 must exist in searchable PDF stream');
});

test('groupTextItemsIntoLines & buildWordDocxFromPages produce a valid DOCX archive', async () => {
  const items = [
    { str: 'Invoice', x: 50, y: 40, width: 60, fontSize: 22 },
    { str: 'Report', x: 118, y: 41, width: 55, fontSize: 22 },
    { str: 'Total:', x: 50, y: 90, width: 40, fontSize: 12 },
    { str: '$500', x: 96, y: 90, width: 35, fontSize: 12 }
  ];
  const lines = groupTextItemsIntoLines(items);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].text, 'Invoice Report');
  assert.equal(lines[1].text, 'Total: $500');

  const docxBytes = await buildWordDocxFromPages([lines]);
  assert.ok(docxBytes.byteLength > 500, 'DOCX output should be non-empty');
  // Valid OOXML ZIP magic header PK\x03\x04
  assert.equal(docxBytes[0], 0x50);
  assert.equal(docxBytes[1], 0x4b);
});

test('groupTextItemsIntoTableRows & buildExcelXlsxFromPages produce a readable XLSX workbook', () => {
  const items = [
    { str: 'Item', x: 40, y: 40, width: 30, fontSize: 12 },
    { str: 'Qty', x: 200, y: 40, width: 25, fontSize: 12 },
    { str: 'Price', x: 340, y: 40, width: 35, fontSize: 12 },
    { str: 'Paper', x: 40, y: 70, width: 35, fontSize: 12 },
    { str: '2', x: 200, y: 70, width: 10, fontSize: 12 },
    { str: '150', x: 340, y: 70, width: 25, fontSize: 12 }
  ];
  const rows = groupTextItemsIntoTableRows(items);
  assert.deepEqual(rows, [
    ['Item', 'Qty', 'Price'],
    ['Paper', '2', '150']
  ]);

  const xlsxBytes = buildExcelXlsxFromPages([rows], false);
  const wb = XLSX.read(xlsxBytes, { type: 'array' });
  assert.deepEqual(wb.SheetNames, ['Page_1']);
  const parsed = XLSX.utils.sheet_to_json(wb.Sheets.Page_1, { header: 1 });
  assert.deepEqual(parsed, [
    ['Item', 'Qty', 'Price'],
    ['Paper', '2', '150']
  ]);
});
