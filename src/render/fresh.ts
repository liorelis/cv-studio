// Lines the user approved moments ago, so the preview can mark them briefly.
// Preview only: nothing here is saved, exported or printed.
const fresh = new Map<string, number>();
const WINDOW_MS = 8000;
const key = (text: string) => text.trim().replace(/\s+/g, ' ');
export function markFresh(texts: string[]) {
  const now = Date.now();
  for (const t of texts) if (t.trim()) fresh.set(key(t), now);
}
export function isFresh(text: string) {
  const at = fresh.get(key(text));
  if (at === undefined) return false;
  if (Date.now() - at > WINDOW_MS) {
    fresh.delete(key(text));
    return false;
  }
  return true;
}
