import { AnnotationMode, getDocument, GlobalWorkerOptions, OPS, Util } from 'pdfjs-dist/build/pdf.min.mjs';

const MAX_PAGES = 500;
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_TEXT = 1_000_000;
const MAX_LINES = 50_000;
const textOperators = new Set([OPS.showText, OPS.showSpacedText, OPS.nextLineShowText, OPS.nextLineSetSpacingShowText]);
const imageOperators = new Set([
  OPS.paintImageXObject, OPS.paintImageXObjectRepeat, OPS.paintInlineImageXObject,
  OPS.paintInlineImageXObjectGroup, OPS.paintImageMaskXObject, OPS.paintImageMaskXObjectGroup,
  OPS.paintImageMaskXObjectRepeat, OPS.paintSolidColorImageMask
]);
const graphicsOperators = new Set([...imageOperators, OPS.constructPath, OPS.shadingFill]);

function sourceLines(items, viewport, pageNumber) {
  const lines = [];
  let line;
  for (const item of items) {
    if (!item.str?.trim()) {
      if (line && item.str) line.text += ' ';
      if (item.hasEOL) line = undefined;
      continue;
    }
    const [a, b, c, d, x, baseline] = Util.transform(viewport.transform, item.transform);
    const height = Math.hypot(c, d);
    const width = item.width * viewport.scale;
    if (![a, b, x, baseline, width, height].every(Number.isFinite) ||
        item.dir === 'ttb' || a <= 0 || Math.abs(b) > a * 0.1 || width <= 0 || height <= 0) {
      throw new Error(`PDF page ${pageNumber} has rotated or unsupported text. Supply an upright, selectable-text edition.`);
    }
    const gap = line ? x - line.right : 0;
    const sameLine = line && line.direction === item.dir &&
      Math.abs(line.baseline - baseline) <= Math.min(line.height, height) * 0.35 &&
      gap >= -height * 0.4 && gap <= height * 1.25;
    const text = item.str.replace(/\s/gu, ' ');
    if (sameLine) {
      if (gap > height * 0.15 && !line.text.endsWith(' ') && !text.startsWith(' ')) line.text += ' ';
      line.text += text;
      line.right = Math.max(line.right, x + width);
      line.height = Math.max(line.height, height);
    } else {
      const number = lines.length + 1;
      line = { id: `pdf-${pageNumber}-${number}`, page: pageNumber, line: number, text, x,
        right: x + width, baseline, height, direction: item.dir };
      lines.push(line);
    }
    if (item.hasEOL) line = undefined;
  }
  for (const record of lines) record.text = record.text.trim();
  return lines;
}

async function openPdf(file) {
  const assets = new URL('vendor/pdf/', document.baseURI);
  GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', assets).href;
  const task = getDocument({
    data: await file.arrayBuffer(), stopAtErrors: true, isEvalSupported: false,
    cMapUrl: new URL('cmaps/', assets).href, iccUrl: new URL('iccs/', assets).href,
    standardFontDataUrl: new URL('standard_fonts/', assets).href, wasmUrl: new URL('wasm/', assets).href,
  });
  try { return { task, pdf: await task.promise }; }
  catch (error) {
    await task.destroy();
    if (error.name === 'PasswordException') throw new Error('Open an unlocked copy of this PDF.');
    throw error;
  }
}

export async function readPdfBook(file, progress) {
  if (!file.size || file.size > MAX_BYTES) throw new Error('Choose a nonempty PDF of at most 50 MB.');
  const { task, pdf } = await openPdf(file);
  try {
    if (pdf.numPages > MAX_PAGES) throw new Error('Split the PDF into sections of at most 500 pages.');
    const pages = [], records = [];
    let characters = 0;
    for (let number = 1; number <= pdf.numPages; number++) {
      progress(number, pdf.numPages);
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: 1 });
      const [{ items }, { fnArray }] = await Promise.all([page.getTextContent(), page.getOperatorList({ annotationMode: AnnotationMode.DISABLE })]);
      const lines = sourceLines(items, viewport, number);
      const hasGraphics = fnArray.some(op => graphicsOperators.has(op));
      const hasImages = fnArray.some(op => imageOperators.has(op));
      const hasPaintedText = fnArray.some(op => textOperators.has(op));
      if (!lines.length && (hasGraphics || hasPaintedText)) {
        throw new Error(`PDF page ${number} has no selectable text. OCR scanned pages or supply a text edition with descriptions for image-only pages.`);
      }
      characters += lines.reduce((sum, line) => sum + line.text.length, 0);
      if (characters > MAX_TEXT || records.length + lines.length > MAX_LINES) throw new Error('Split this PDF into smaller sections (at most 1,000,000 characters and 50,000 lines each).');
      pages.push({ number, width: viewport.width, height: viewport.height, hasGraphics, hasImages, lines });
      records.push(...lines);
      page.cleanup();
    }
    if (!records.length) throw new Error('This PDF has no selectable text.');
    return { file, pages, records, title: file.name.replace(/\.pdf$/i, '') || 'Braille book' };
  } finally { await task.destroy(); }
}

export function brailleByPage(book, translation) {
  const byId = new Map(translation.records.map(record => [record.source.id, record.translation.braille]));
  return book.pages.map(page => page.lines.map(line => {
    if (!byId.has(line.id)) throw new Error(`Missing translation for PDF page ${line.page}, line ${line.line}.`);
    return byId.get(line.id);
  }));
}

function proofRows(braille, width, height) {
  let layout = { rows: [braille], pitch: Math.min(height / 3.8, width / (braille.length * 2.5)) };
  for (const count of [2, 3]) {
    const pitch = height / (count * 3.8);
    if (pitch <= layout.pitch) break;
    const columns = Math.floor(width / (pitch * 2.5));
    const words = braille.split(/[ \u2800]+/u);
    if (words.some(word => word.length > columns)) continue;
    const rows = [];
    let row = '';
    for (const word of words) {
      if (row && row.length + word.length + 1 > columns) { rows.push(row); row = ''; }
      row = row ? `${row} ${word}` : word;
    }
    rows.push(row);
    if (rows.length <= count) layout = { rows, pitch };
  }
  return layout;
}

function plotLine(context, box, braille) {
  if (!braille.length) return;
  // Word-wrap only within the source text footprint so continuations cannot flow into adjacent artwork.
  const { rows, pitch } = proofRows(braille, box.right - box.x, box.height);
  const top = box.baseline - box.height * 0.75;
  context.fillStyle = '#000';
  context.beginPath();
  rows.forEach((row, rowIndex) => {
    for (let index = 0; index < row.length; index++) {
      const dots = row.charCodeAt(index) - 0x2800;
      if (dots < 0 || dots > 63) continue;
      for (let dot = 0; dot < 6; dot++) {
        if (!(dots & (1 << dot))) continue;
        const x = box.x + (index * 2.5 + (dot >= 3 ? 1.5 : 0.5)) * pitch;
        const y = top + (rowIndex * 3.8 + dot % 3 + 0.5) * pitch;
        context.moveTo(x + pitch * 0.3, y);
        context.arc(x, y, pitch * 0.3, 0, Math.PI * 2);
      }
    }
  });
  context.fill();
}

function canvasBytes(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob.arrayBuffer());
    else reject(new Error('The browser could not render a PDF proof page.'));
  }, 'image/png'));
}

export async function createPdfProof(book, translation, progress) {
  const { PDFDocument } = await import('pdf-lib');
  const proof = await PDFDocument.create();
  proof.setTitle(`${book.title} — visual Braille proof`);
  proof.setSubject('Layout proof for sighted review. Use BRF or PEF for embossing.');
  const pageBraille = brailleByPage(book, translation);
  const { task, pdf } = await openPdf(book.file);
  const canvas = document.createElement('canvas');
  try {
    for (const info of book.pages) {
      progress(info.number, book.pages.length);
      const source = await pdf.getPage(info.number);
      const scale = Math.min(2, 3200 / Math.max(info.width, info.height));
      const viewport = source.getViewport({ scale });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext('2d');
      await source.render({ canvas, canvasContext: context, viewport, annotationMode: AnnotationMode.DISABLE,
        operationsFilter: (index, operators) => !textOperators.has(operators.fnArray[index]) }).promise;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      const translatedLines = pageBraille[info.number - 1];
      info.lines.forEach((line, index) => plotLine(context, line, translatedLines[index]));
      const picture = await proof.embedPng(await canvasBytes(canvas));
      proof.addPage([info.width, info.height]).drawImage(picture, { x: 0, y: 0, width: info.width, height: info.height });
      source.cleanup();
    }
    return new Blob([await proof.save()], { type: 'application/pdf' });
  } finally {
    canvas.width = canvas.height = 0;
    await task.destroy();
  }
}
