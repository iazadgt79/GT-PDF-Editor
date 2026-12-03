import { Document, Packer, Paragraph, TextRun, HeadingLevel, PageBreak } from 'docx';
import * as XLSX from 'xlsx';

/**
 * Pure helper: groups positioned text items ({ str, x, y, width, fontSize })
 * into ordered visual lines sorted top-to-bottom, left-to-right.
 */
export function groupTextItemsIntoLines(items = [], yTolerance = 6) {
  if (!Array.isArray(items) || !items.length) return [];

  const valid = items
    .filter((it) => it && typeof it.str === 'string' && it.str.trim().length > 0)
    .map((it) => ({
      str: it.str,
      x: Number(it.x || 0),
      y: Number(it.y || 0),
      width: Number(it.width || 0),
      fontSize: Number(it.fontSize || 12)
    }));

  if (!valid.length) return [];

  // Sort by Y ascending (top-to-bottom), then X ascending (left-to-right)
  valid.sort((a, b) => (Math.abs(a.y - b.y) <= yTolerance ? a.x - b.x : a.y - b.y));

  const lines = [];
  for (const item of valid) {
    const lastLine = lines[lines.length - 1];
    if (lastLine && Math.abs(lastLine.y - item.y) <= yTolerance) {
      lastLine.items.push(item);
      lastLine.maxFontSize = Math.max(lastLine.maxFontSize, item.fontSize);
    } else {
      lines.push({
        y: item.y,
        maxFontSize: item.fontSize,
        items: [item]
      });
    }
  }

  return lines.map((line) => {
    line.items.sort((a, b) => a.x - b.x);
    let text = '';
    let prevEnd = null;
    for (const it of line.items) {
      if (prevEnd !== null) {
        const gap = it.x - prevEnd;
        if (gap > Math.max(3, it.fontSize * 0.2)) {
          text += ' ';
        }
      }
      text += it.str;
      prevEnd = it.x + (it.width > 0 ? it.width : it.str.length * it.fontSize * 0.5);
    }
    return {
      y: line.y,
      fontSize: line.maxFontSize,
      text: text.replace(/\s+/g, ' ').trim()
    };
  }).filter((l) => l.text.length > 0);
}

/**
 * Pure helper: groups positioned text items into 2D table rows (string[][])
 * by clustering Y coordinates into rows and splitting cells whenever horizontal X-gap
 * exceeds a column threshold.
 */
export function groupTextItemsIntoTableRows(items = [], yTolerance = 6, colGapMultiplier = 1.6) {
  if (!Array.isArray(items) || !items.length) return [];

  const valid = items
    .filter((it) => it && typeof it.str === 'string' && it.str.trim().length > 0)
    .map((it) => ({
      str: it.str.trim(),
      x: Number(it.x || 0),
      y: Number(it.y || 0),
      width: Number(it.width || 0),
      fontSize: Number(it.fontSize || 12)
    }));

  if (!valid.length) return [];

  valid.sort((a, b) => (Math.abs(a.y - b.y) <= yTolerance ? a.x - b.x : a.y - b.y));

  const rawRows = [];
  for (const item of valid) {
    const lastRow = rawRows[rawRows.length - 1];
    if (lastRow && Math.abs(lastRow.y - item.y) <= yTolerance) {
      lastRow.items.push(item);
    } else {
      rawRows.push({ y: item.y, items: [item] });
    }
  }

  return rawRows.map((row) => {
    row.items.sort((a, b) => a.x - b.x);
    const cells = [];
    let currentCell = '';
    let prevEnd = null;

    for (const it of row.items) {
      const estWidth = it.width > 0 ? it.width : it.str.length * it.fontSize * 0.52;
      if (prevEnd !== null) {
        const gap = it.x - prevEnd;
        const colThreshold = Math.max(14, it.fontSize * colGapMultiplier);
        if (gap >= colThreshold) {
          cells.push(currentCell.trim());
          currentCell = it.str;
        } else {
          currentCell += (gap > 2 ? ' ' : '') + it.str;
        }
      } else {
        currentCell = it.str;
      }
      prevEnd = it.x + estWidth;
    }
    if (currentCell.trim()) cells.push(currentCell.trim());
    return cells;
  }).filter((r) => r.length > 0);
}

/**
 * Pure builder: creates a real Microsoft Word (.docx) Uint8Array from per-page line arrays
 */
export async function buildWordDocxFromPages(pagesLines = []) {
  const children = [];

  pagesLines.forEach((lines, pageIdx) => {
    if (pageIdx > 0) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }

    if (!lines || lines.length === 0) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: `[পৃষ্ঠা ${pageIdx + 1} — কোনো টেক্সট পাওয়া যায়নি]`, italics: true, color: '888888' })]
        })
      );
      return;
    }

    // Compute median font size on page to detect headings automatically
    const sizes = lines.map((l) => l.fontSize || 12).sort((a, b) => a - b);
    const medianSize = sizes[Math.floor(sizes.length / 2)] || 12;

    for (const line of lines) {
      const isHeading = line.fontSize >= medianSize * 1.35 && line.text.length <= 120;
      children.push(
        new Paragraph({
          heading: isHeading ? HeadingLevel.HEADING_2 : undefined,
          spacing: { after: isHeading ? 160 : 100 },
          children: [
            new TextRun({
              text: line.text,
              bold: isHeading,
              size: Math.max(18, Math.min(48, Math.round((line.fontSize || 12) * 1.6)))
            })
          ]
        })
      );
    }
  });

  const doc = new Document({
    sections: [{ properties: {}, children }]
  });

  if (typeof Packer.toArrayBuffer === 'function') {
    return new Uint8Array(await Packer.toArrayBuffer(doc));
  }
  if (typeof Packer.toBlob === 'function') {
    const blob = await Packer.toBlob(doc);
    return new Uint8Array(await blob.arrayBuffer());
  }
  const buf = await Packer.toBuffer(doc);
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

/**
 * Pure builder: creates a real Microsoft Excel (.xlsx) Uint8Array from per-page 2D row arrays
 */
export function buildExcelXlsxFromPages(pagesRows = [], combineIntoSingleSheet = false) {
  const wb = XLSX.utils.book_new();

  const applyColWidths = (ws, rows) => {
    const colWidths = [];
    for (const r of rows) {
      r.forEach((cell, cIdx) => {
        const len = String(cell || '').length;
        colWidths[cIdx] = Math.min(55, Math.max(colWidths[cIdx] || 10, len + 3));
      });
    }
    ws['!cols'] = colWidths.map((wch) => ({ wch }));
  };

  if (combineIntoSingleSheet) {
    const allRows = [];
    pagesRows.forEach((rows, idx) => {
      if (idx > 0 && rows.length > 0) allRows.push([]);
      rows.forEach((r) => allRows.push(r));
    });
    const ws = XLSX.utils.aoa_to_sheet(allRows.length ? allRows : [['কোনো টেক্সট পাওয়া যায়নি']]);
    applyColWidths(ws, allRows);
    XLSX.utils.book_append_sheet(wb, ws, 'All_Pages');
  } else {
    pagesRows.forEach((rows, idx) => {
      const data = rows && rows.length ? rows : [[`পৃষ্ঠা ${idx + 1} — কোনো টেক্সট পাওয়া যায়নি`]];
      const ws = XLSX.utils.aoa_to_sheet(data);
      applyColWidths(ws, data);
      XLSX.utils.book_append_sheet(wb, ws, `Page_${idx + 1}`);
    });
  }

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new Uint8Array(out);
}

/**
 * Extracts raw positioned text items from a PDF.js page (scale = 1)
 */
async function extractPageRawItems(pdfProxy, pageNum) {
  const page = await pdfProxy.getPage(pageNum);
  const viewport = page.getViewport({ scale: 1 });
  const textContent = await page.getTextContent();

  return textContent.items
    .filter((it) => it && it.str && it.str.trim())
    .map((it) => {
      const tx = it.transform || [1, 0, 0, 1, 0, 0];
      const fontSize = Math.max(8, Math.hypot(tx[2], tx[3]) || Math.abs(tx[0]) || 12);
      const x = tx[4];
      const y = viewport.height - tx[5];
      return {
        str: it.str,
        x,
        y,
        width: it.width || 0,
        fontSize
      };
    });
}

/**
 * Converts a loaded PDF.js document into a Microsoft Word (.docx) Uint8Array
 */
export async function convertPdfToWordDocx(pdfProxy, onProgress = null) {
  if (!pdfProxy) throw new Error('পিডিএফ লোড করা নেই।');
  const total = pdfProxy.numPages;
  const pagesLines = [];
  let totalLines = 0;

  for (let p = 1; p <= total; p++) {
    if (onProgress) onProgress(Math.round(((p - 1) / total) * 90));
    const items = await extractPageRawItems(pdfProxy, p);
    const lines = groupTextItemsIntoLines(items);
    totalLines += lines.length;
    pagesLines.push(lines);
  }

  const bytes = await buildWordDocxFromPages(pagesLines);
  if (onProgress) onProgress(100);
  return { bytes, pageCount: total, totalLines };
}

/**
 * Converts a loaded PDF.js document into a Microsoft Excel (.xlsx) Uint8Array
 */
export async function convertPdfToExcelXlsx(pdfProxy, { combineSheets = false } = {}, onProgress = null) {
  if (!pdfProxy) throw new Error('পিডিএফ লোড করা নেই।');
  const total = pdfProxy.numPages;
  const pagesRows = [];
  let totalRows = 0;

  for (let p = 1; p <= total; p++) {
    if (onProgress) onProgress(Math.round(((p - 1) / total) * 90));
    const items = await extractPageRawItems(pdfProxy, p);
    const rows = groupTextItemsIntoTableRows(items);
    totalRows += rows.length;
    pagesRows.push(rows);
  }

  const bytes = buildExcelXlsxFromPages(pagesRows, combineSheets);
  if (onProgress) onProgress(100);
  return { bytes, pageCount: total, totalRows };
}

/**
 * Applies document scanner visual enhancement filters to a captured photo/image dataUrl.
 * Modes: 'original' | 'magic' (document white-balance + contrast) | 'grayscale' | 'bw' (crisp threshold)
 */
export async function applyScanFilterToDataUrl(dataUrl, filterMode = 'magic') {
  if (filterMode === 'original' || typeof document === 'undefined') return dataUrl;

  return await new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        if (filterMode === 'grayscale') {
          const boosted = Math.min(255, Math.max(0, (lum - 128) * 1.2 + 135));
          data[i] = data[i + 1] = data[i + 2] = boosted;
        } else if (filterMode === 'bw') {
          const v = lum > 152 ? 255 : 0;
          data[i] = data[i + 1] = data[i + 2] = v;
        } else if (filterMode === 'magic') {
          // Document scanner magic: brighten light paper background toward pure white, keep dark ink crisp
          const contrast = 1.38;
          const brightness = 18;
          let nr = (r - 128) * contrast + 128 + brightness;
          let ng = (g - 128) * contrast + 128 + brightness;
          let nb = (b - 128) * contrast + 128 + brightness;
          if (lum > 185) {
            nr = Math.min(255, nr + 25);
            ng = Math.min(255, ng + 25);
            nb = Math.min(255, nb + 25);
          }
          data[i] = Math.min(255, Math.max(0, nr));
          data[i + 1] = Math.min(255, Math.max(0, ng));
          data[i + 2] = Math.min(255, Math.max(0, nb));
        }
      }

      ctx.putImageData(imageData, 0, 0);
      resolve(canvas.toDataURL('image/jpeg', 0.9));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}
