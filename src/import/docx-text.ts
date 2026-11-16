import JSZip from 'jszip';
import type { SourceLine } from './cv-text';

const decode = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&');

/**
 * Reads the paragraphs of a Word (.docx) file in order, with the hints the CV reader uses:
 * bold, size, heading styles, list bullets, and tabs or table cells that share a row.
 * Runs in the browser; the file is not uploaded anywhere.
 */
export async function docxLines(data: ArrayBuffer | Uint8Array): Promise<SourceLine[]> {
  const zip = await JSZip.loadAsync(data);
  const doc = zip.file('word/document.xml');
  if (!doc) throw new Error('docx');
  const parts: string[] = [];
  for (const name of Object.keys(zip.files)
    .filter((n) => /^word\/header\d*\.xml$/.test(n))
    .sort())
    parts.push(await zip.file(name)!.async('string'));
  parts.push(await doc.async('string'));
  const out: SourceLine[] = [];
  let row = 0;
  for (const xml of parts) readXml(xml, out, () => row++);
  return out;
}

function readXml(xml: string, out: SourceLine[], nextRow: () => number) {
  // Text boxes are written twice (DrawingML and a VML fallback); read only the first.
  xml = xml.replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, '');
  interface Para {
    runs: { text: string; bold: boolean; size: number }[];
    heading: boolean;
    bullet: boolean;
    row: number;
  }
  const stack: Para[] = [];
  let runBold = false,
    runSize = 0,
    inPPr = false;
  let trRow: number | null = null;
  let firstInCell = false;
  const re =
    /<(\/?)(w:p|w:r|w:t|w:tab|w:br|w:cr|w:b|w:sz|w:pStyle|w:numPr|w:pPr|w:tr|w:tc|w:delText|w:instrText)\b([^>]*?)(\/?)>/g;
  for (let m; (m = re.exec(xml));) {
    const [, close, tag, attrs, self] = m;
    const p = stack[stack.length - 1];
    const val = attrs.match(/w:val="([^"]*)"/)?.[1];
    switch (tag) {
      case 'w:p':
        if (close) {
          const done = stack.pop();
          if (!done) break;
          emit(done);
        } else if (!self) {
          stack.push({ runs: [], heading: false, bullet: false, row: -1 });
          if (trRow !== null && firstInCell) {
            stack[stack.length - 1].row = trRow;
            firstInCell = false;
          }
        }
        break;
      case 'w:pPr':
        inPPr = !close && !self;
        break;
      case 'w:r':
        if (!close) {
          runBold = false;
          runSize = 0;
        }
        break;
      case 'w:b':
        // Only run formatting counts; the paragraph mark's own formatting (inside pPr) does not.
        if (!close && !inPPr)
          runBold = val === undefined || val === '1' || val === 'true' || val === 'on';
        break;
      case 'w:sz':
        if (!close && val && !inPPr) runSize = Number(val) / 2;
        break;
      case 'w:pStyle':
        if (p && val && /heading|title|כותרת/i.test(val)) p.heading = true;
        if (p && val && /list|bullet/i.test(val)) p.bullet = true;
        break;
      case 'w:numPr':
        if (p && !close) p.bullet = true;
        break;
      case 'w:tab':
        if (p && !close && !inPPr) p.runs.push({ text: '\t', bold: runBold, size: runSize });
        break;
      case 'w:br':
      case 'w:cr':
        if (p && !close) p.runs.push({ text: '\n', bold: runBold, size: runSize });
        break;
      case 'w:t':
        if (!close && !self && p) {
          const end = xml.indexOf('</w:t>', re.lastIndex);
          if (end < 0) break;
          p.runs.push({ text: decode(xml.slice(re.lastIndex, end)), bold: runBold, size: runSize });
          re.lastIndex = end + 6;
        }
        break;
      case 'w:delText':
      case 'w:instrText':
        if (!close && !self) {
          const end = xml.indexOf(`</${tag}>`, re.lastIndex);
          if (end >= 0) re.lastIndex = end;
        }
        break;
      case 'w:tr':
        trRow = close ? null : nextRow();
        break;
      case 'w:tc':
        if (!close) firstInCell = true;
        break;
    }
  }
  function emit(p: Para) {
    const text = p.runs.map((r) => r.text).join('');
    const chars = p.runs.filter((r) => r.text.trim());
    const letters = chars.reduce((n, r) => n + r.text.length, 0);
    const bold =
      letters > 0 &&
      chars.filter((r) => r.bold).reduce((n, r) => n + r.text.length, 0) > letters / 2;
    const size = Math.max(0, ...chars.map((r) => r.size));
    for (const line of text.split('\n')) {
      const row = p.row >= 0 ? p.row : nextRow();
      for (const part of line.split(/\t+/)) {
        if (!part.trim()) continue;
        out.push({ text: part.trim(), bold, size, row, heading: p.heading, bullet: p.bullet });
      }
    }
  }
}
