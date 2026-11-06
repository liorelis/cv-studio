const EDITOR_KEY = 'cv-studio:editor';
const CHANNEL = 'cv-studio:editor';
let tabId = '';
let channel: BroadcastChannel | null = null;
let active = false;
let localLease = false;
let ready = false;
const listeners = new Set<() => void>();
function identity() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
function emit() {
  listeners.forEach((fn) => fn());
}
function leaseOwner(): string | null {
  try {
    const raw = localStorage.getItem(EDITOR_KEY);
    return raw ? JSON.parse(raw).owner : null;
  } catch {
    return null;
  }
}
function lost() {
  if (active) {
    active = false;
    emit();
  }
}
export function startEditorSession(): void {
  if (ready) return;
  ready = true;
  tabId = identity();
  active = true;
  if (typeof BroadcastChannel !== 'undefined')
    try {
      channel = new BroadcastChannel(CHANNEL);
      channel.onmessage = (event) => {
        const m = event.data;
        if (
          m &&
          m.owner !== tabId &&
          ['claim', 'saved'].includes(m.kind) &&
          (!localLease || leaseOwner() !== tabId)
        )
          lost();
      };
    } catch {}
  try {
    localStorage.setItem(EDITOR_KEY, JSON.stringify({ owner: tabId }));
    localLease = true;
  } catch {}
  if (typeof window !== 'undefined')
    window.addEventListener('storage', (event) => {
      if (event.key === EDITOR_KEY && leaseOwner() !== tabId) lost();
      if (event.key === 'cv-builder:profile' && event.newValue)
        try {
          const r = JSON.parse(event.newValue);
          if (r.writer && r.writer !== tabId && (!localLease || leaseOwner() !== tabId)) lost();
        } catch {}
    });
  channel?.postMessage({ kind: 'claim', owner: tabId });
}
export function ownsEditor(): boolean {
  if (!ready) startEditorSession();
  if (active && localLease && leaseOwner() !== tabId) lost();
  return active;
}
export function editorId(): string {
  if (!ready) startEditorSession();
  return tabId;
}
export function onEditorConflict(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function announceSave(revision: string, updatedAt: number): void {
  if (ownsEditor()) channel?.postMessage({ kind: 'saved', owner: tabId, revision, updatedAt });
}
export function revisionId(): string {
  return identity();
}
export function closeEditorSession(): void {
  channel?.close();
  channel = null;
  ready = false;
  active = false;
  listeners.clear();
}
