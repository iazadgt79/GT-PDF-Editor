import fs from 'fs';
import path from 'path';

const targetDir = path.resolve('public/tesseract');
fs.mkdirSync(targetDir, { recursive: true });

const filesToCopy = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd.wasm.js', 'tesseract-core-simd.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core.wasm.js', 'tesseract-core.wasm.js']
];

for (const [src, destName] of filesToCopy) {
  const resolvedSrc = path.resolve(src);
  if (fs.existsSync(resolvedSrc)) {
    fs.copyFileSync(resolvedSrc, path.join(targetDir, destName));
  }
}

console.log('[copy-tesseract] Local Tesseract worker & core assets copied to public/tesseract/');
