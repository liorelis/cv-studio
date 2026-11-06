import { Fragment, useState } from 'react';
import { useT } from '../i18n';
import { polishLine } from '../phrasing/coach';
import type { Lang } from '../model/types';

/** Word-level diff: which words were removed from the original and which were added in the suggestion. */
export function wordDiff(
  a: string,
  b: string,
): { before: { w: string; changed: boolean }[]; after: { w: string; changed: boolean }[] } {
  const A = a.split(/(\s+)/),
    B = b.split(/(\s+)/);
  const L = Array.from({ length: A.length + 1 }, () => new Array<number>(B.length + 1).fill(0));
  for (let i = A.length - 1; i >= 0; i--)
    for (let j = B.length - 1; j >= 0; j--)
      L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const keepA = new Set<number>(),
    keepB = new Set<number>();
  for (let i = 0, j = 0; i < A.length && j < B.length; ) {
    if (A[i] === B[j]) {
      keepA.add(i);
      keepB.add(j);
      i++;
      j++;
    } else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  return {
    before: A.map((w, i) => ({ w, changed: !keepA.has(i) && !!w.trim() })),
    after: B.map((w, j) => ({ w, changed: !keepB.has(j) && !!w.trim() })),
  };
}

/** "Improve wording" for one CV line: original next to a suggestion, changes marked, nothing applied without approval. */
export function LineRewrite({
  text,
  lang,
  onApply,
}: {
  text: string;
  lang: Lang;
  onApply: (next: string) => void;
}) {
  const t = useT();
  const suggestion = polishLine(text, lang);
  const [open, Open] = useState(false);
  const [edit, Edit] = useState<string | null>(null);
  if (!suggestion) return null;
  if (!open)
    return (
      <button type="button" className="btn small ghost" onClick={() => Open(true)}>
        {t('שיפור ניסוח', 'Improve wording')}
      </button>
    );
  const d = wordDiff(text, suggestion);
  return (
    <section className="line-rewrite" aria-label={t('הצעה לניסוח', 'Suggested wording')}>
      <div className="rewrite-compare">
        <div>
          <small>{t('המקור שלכם', 'Your original')}</small>
          <p dir="auto">
            {d.before.map((x, i) =>
              x.changed ? <del key={i}>{x.w}</del> : <Fragment key={i}>{x.w}</Fragment>,
            )}
          </p>
        </div>
        <div>
          <small>{t('ההצעה', 'Suggestion')}</small>
          {edit === null ? (
            <p dir="auto">
              {d.after.map((x, i) =>
                x.changed ? <ins key={i}>{x.w}</ins> : <Fragment key={i}>{x.w}</Fragment>,
              )}
            </p>
          ) : (
            <textarea
              dir="auto"
              rows={3}
              value={edit}
              aria-label={t('עריכת ההצעה', 'Edit the suggestion')}
              onChange={(e) => Edit(e.target.value)}
            />
          )}
        </div>
      </div>
      <small className="muted">
        {t(
          'אותן עובדות, ניסוח ישיר יותר. שום דבר לא משתנה בלי אישור.',
          'Same facts, more direct wording. Nothing changes without your approval.',
        )}
      </small>
      <div className="row">
        <button
          type="button"
          className="btn small primary"
          disabled={edit !== null && !edit.trim()}
          onClick={() => {
            onApply((edit ?? suggestion).trim());
            Open(false);
            Edit(null);
          }}
        >
          {t('אישור', 'Approve')}
        </button>
        {edit === null && (
          <button type="button" className="btn small" onClick={() => Edit(suggestion)}>
            {t('עריכה', 'Edit')}
          </button>
        )}
        <button
          type="button"
          className="btn small ghost"
          onClick={() => {
            Open(false);
            Edit(null);
          }}
        >
          {t('ביטול', 'Cancel')}
        </button>
      </div>
    </section>
  );
}
