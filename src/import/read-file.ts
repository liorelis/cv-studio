import type { Lang } from '../model/types';
import { IMPORT_LIMIT, ImportError, parseExistingCv, type CvImport } from './existing-cv';
import { linesToImport, textToLines, type SourceLine } from './cv-text';

/** PDF and Word files are read on the device. 10 MB covers CVs with photos. */
export const FILE_LIMIT = 10 * 1024 * 1024;

export type ImportSource = 'auto' | 'chat';

const looksLikeJson = (text: string) => /^\s*(?:```(?:json)?\s*)?\{/.test(text);

/** Sorted lines (from a PDF, Word or a paste) to a checked import. */
export function fromLines(lines: SourceLine[], uiLang: Lang): CvImport {
  if (!lines.some((l) => l.text.trim())) throw new ImportError('scan');
  const draft = linesToImport(lines);
  try {
    return parseExistingCv(JSON.stringify(draft), uiLang);
  } catch (error) {
    // The reader only moves text that is in the document, so a failed check means it could not
    // make sense of the layout; the chat route is still available.
    if (error instanceof ImportError && error.code === 'empty') throw new ImportError('nothing');
    throw new ImportError('read');
  }
}

/** Pasted text: the JSON from a chat or a backup, or the plain text of a CV. */
export function fromPaste(text: string, uiLang: Lang): { result: CvImport; source: ImportSource } {
  if (looksLikeJson(text)) return { result: parseExistingCv(text, uiLang), source: 'chat' };
  if (text.length > IMPORT_LIMIT) throw new ImportError('large');
  return { result: fromLines(textToLines(text), uiLang), source: 'auto' };
}

export async function fromFile(
  file: File,
  uiLang: Lang,
): Promise<{ result: CvImport; source: ImportSource }> {
  const name = file.name.toLowerCase();
  if (/\.json$/.test(name)) {
    if (file.size > IMPORT_LIMIT) throw new ImportError('large');
    return { result: parseExistingCv(await file.text(), uiLang), source: 'chat' };
  }
  if (/\.(txt|md)$/.test(name)) return fromPaste(await file.text(), uiLang);
  if (/\.doc$/.test(name)) throw new ImportError('doc');
  if (/\.(jpe?g|png|heic|webp|gif)$/.test(name)) throw new ImportError('image');
  const pdf = /\.pdf$/.test(name) || file.type === 'application/pdf';
  const docx = /\.docx$/.test(name);
  if (!pdf && !docx) throw new ImportError('type');
  if (file.size > FILE_LIMIT) throw new ImportError('big');
  const bytes = new Uint8Array(await file.arrayBuffer());
  let lines: SourceLine[];
  try {
    if (docx) {
      const { docxLines } = await import('./docx-text');
      lines = await docxLines(bytes);
    } else {
      if (typeof DecompressionStream === 'undefined') throw new ImportError('browser');
      const { pdfLines } = await import('./pdf-text');
      lines = await pdfLines(bytes);
    }
  } catch (error) {
    if (error instanceof ImportError) throw error;
    const message = error instanceof Error ? error.message : '';
    throw new ImportError(message === 'encrypted' ? 'locked' : 'read');
  }
  return { result: fromLines(lines, uiLang), source: 'auto' };
}
