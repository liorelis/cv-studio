// File saving and printing. On the real site these are plain browser features.
// When the app runs inside a Claude artifact preview, the frame blocks direct
// downloads and the print dialog, so we route saves through the artifact's
// downloads capability instead. Nothing else in the app knows about this.

interface ClaudeRuntime {
  use: (name: string) => Promise<unknown>;
}
interface Downloads {
  save: (r: { filename: string; data: Blob | string }) => Promise<unknown>;
}

const claude = (): ClaudeRuntime | undefined =>
  (globalThis as unknown as { claude?: ClaudeRuntime }).claude;

export const inArtifact = (): boolean => typeof claude()?.use === 'function';
export const canPrint = (): boolean => !inArtifact();

const ua = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent);
/** Browsers inside WhatsApp, Instagram, Facebook, LinkedIn or TikTok ignore window.print(). */
export const inAppBrowser = (): boolean =>
  /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|WhatsApp|Line\/|musical_ly|Bytedance|TikTok|; wv\)/i.test(
    ua(),
  );
export const phoneKind = (): 'ios' | 'android' | null =>
  /iPhone|iPad|iPod/i.test(ua()) ||
  (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1 && /Macintosh/.test(ua()))
    ? 'ios'
    : /Android/i.test(ua())
      ? 'android'
      : null;

export type SaveResult = 'saved' | 'declined' | 'failed';

export async function saveFile(
  filename: string,
  data: Blob | string,
  mime = 'application/octet-stream',
): Promise<SaveResult> {
  const c = claude();
  if (c?.use) {
    try {
      const d = (await c.use('downloads')) as Downloads | null;
      if (!d) return 'failed';
      await d.save({ filename, data });
      return 'saved';
    } catch (e) {
      return (e as { code?: string })?.code === 'declined' ? 'declined' : 'failed';
    }
  }
  let url: string | undefined;
  let anchor: HTMLAnchorElement | undefined;
  try {
    const blob = typeof data === 'string' ? new Blob([data], { type: mime }) : data;
    url = URL.createObjectURL(blob);
    anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    return 'saved';
  } catch {
    return 'failed';
  } finally {
    // Cleanup is needed even when creating, attaching or clicking the link fails.
    anchor?.remove();
    if (url) {
      const objectUrl = url;
      // Keep the URL alive briefly so the browser can start reading the download.
      setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
    }
  }
}

/** Prints the page. `title` becomes the suggested PDF file name ("Dana Levi CV"), then the page title is restored. */
export function printPage(title?: string): void {
  const previous = document.title;
  if (title) document.title = title;
  try {
    window.print();
  } finally {
    // Some browsers read the title after print() returns, so restore it a moment later.
    if (title) setTimeout(() => (document.title = previous), 1000);
  }
}

/** A file name without characters systems reject, at most `max` characters, cut between words when possible
 * (60 Hebrew characters stay far below the 255-byte limit of macOS and Windows). */
export function safeFileName(s: string, max = 60): string {
  const clean = s
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= max) return clean || 'CV';
  const cut = clean.slice(0, max + 1);
  const space = cut.lastIndexOf(' ');
  return (space > max / 2 ? cut.slice(0, space) : clean.slice(0, max)).trim() || 'CV';
}
