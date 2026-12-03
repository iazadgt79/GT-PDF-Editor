import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts, rgb, degrees } from '@cantoo/pdf-lib';

// Pure logic helpers copied/verified directly against pdfEngine math & @cantoo/pdf-lib behavior
import {
  parsePageRanges,
  visualToPdfPoint,
  visualRectToPdfDrawSpec,
  extractFormFields,
  rotatePageInDoc,
  splitAllPagesFromDoc,
  protectPdfWithPassword,
  unlockPdfWithPassword
} from '../src/utils/pdfCore.js';

test('parsePageRanges parses ranges, singles, duplicates, and clamps out-of-bounds', () => {
  assert.deepEqual(parsePageRanges('1-3, 5, 2, 8-10', 9), [0, 1, 2, 4, 7, 8]);
  assert.deepEqual(parsePageRanges('3-1', 5), [0, 1, 2]);
  assert.deepEqual(parsePageRanges('', 5), []);
  assert.deepEqual(parsePageRanges('0, 99', 5), []);
});

test('visualToPdfPoint maps normalized screen coords accurately for 0, 90, 180, 270 rotations & CropBox', () => {
  const cropBox = { x: 10, y: 20, width: 600, height: 800 };

  // Rotation 0: top-left (0,0) -> (10, 820), bottom-right (1,1) -> (610, 20)
  assert.deepEqual(visualToPdfPoint(0, 0, cropBox, 0), { x: 10, y: 820 });
  assert.deepEqual(visualToPdfPoint(1, 1, cropBox, 0), { x: 610, y: 20 });

  // Rotation 90 CW: visual top-left (0,0) -> unrotated bottom-left (10, 20)
  assert.deepEqual(visualToPdfPoint(0, 0, cropBox, 90), { x: 10, y: 20 });
  assert.deepEqual(visualToPdfPoint(1, 0, cropBox, 90), { x: 10, y: 820 });
  assert.deepEqual(visualToPdfPoint(0, 1, cropBox, 90), { x: 610, y: 20 });

  // Rotation 180: visual top-left (0,0) -> (610, 20)
  assert.deepEqual(visualToPdfPoint(0, 0, cropBox, 180), { x: 610, y: 20 });

  // Rotation 270: visual top-left (0,0) -> (610, 820)
  assert.deepEqual(visualToPdfPoint(0, 0, cropBox, 270), { x: 610, y: 820 });
});

test('visualRectToPdfDrawSpec computes rotated draw spec with swapped visual dimensions on 90° page', () => {
  const cropBox = { x: 0, y: 0, width: 600, height: 800 };
  // On 90° rotated page, visual viewport is 800x600
  const spec = visualRectToPdfDrawSpec(80, 60, 160, 60, 800, 600, cropBox, 90);
  assert.equal(spec.width, 160);
  assert.equal(spec.height, 60);
  assert.equal(spec.rotate.angle, 90);
  assert.equal(spec.x, 120); // v1 = 120/600 = 0.2 -> 0.2 * 600 = 120
  assert.equal(spec.y, 80);  // u0 = 80/800 = 0.1 -> 0.1 * 800 = 80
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

test('protectPdfWithPassword & unlockPdfWithPassword roundtrip cleanly', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 400]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText('Top Secret', { x: 50, y: 200, size: 18, font, color: rgb(0, 0, 0) });
  const bytes = await doc.save();

  const locked = await protectPdfWithPassword(bytes, {
    userPassword: 'my-secret-pass',
    allowPrinting: true,
    allowCopying: false
  });
  assert.ok(locked.byteLength > 0);

  const unlocked = await unlockPdfWithPassword(locked, 'my-secret-pass');
  const reopened = await PDFDocument.load(unlocked);
  assert.equal(reopened.getPageCount(), 1);
});
