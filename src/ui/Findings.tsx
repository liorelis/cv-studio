import { useMemo } from 'react';
import { useL, useT } from '../i18n';
import {
  CATEGORY_LABEL,
  SEVERITY_LABEL,
  diagnose,
  type Category,
  type Finding,
} from '../diagnosis/rules';
import { useApp } from './controls';
import { CapsReview, shoutingFields } from './CapsCheck';
import { ContractionReview, contractionFields } from './ContractionCheck';

const CATS: Category[] = ['completeness', 'achievements', 'relevance', 'consistency', 'clarity'];

export function useFindings(): Finding[] {
  const { p, pages } = useApp();
  return useMemo(() => diagnose(p, pages), [p, pages]);
}

export function Findings({ onPick }: { onPick?: () => void }) {
  const { go, p } = useApp();
  const textIssues = shoutingFields(p).length + contractionFields(p).length;
  const t = useT();
  const l = useL();
  const list = useFindings();
  const count = (s: Finding['sev']) => list.filter((f) => f.sev === s).length;

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="find-head">
        <b>{t('הערות על קורות החיים', 'Notes on your CV')}</b>
        <div className="counts">
          {(['high', 'medium', 'low'] as const).map(
            (s) =>
              count(s) > 0 && (
                <span key={s} className={`pill ${s}`}>
                  {l(SEVERITY_LABEL[s])} {count(s)}
                </span>
              ),
          )}
        </div>
      </div>
      <p className="muted">
        {t(
          'אין כאן ציון. רק מה שחסר או לא ברור, למה זה חשוב, ומה לעשות. לחיצה על הערה תיקח אתכם למקום.',
          'No score here. Only what is missing or unclear, why it matters, and what to do. Click a note to jump there.',
        )}
      </p>
      <CapsReview />
      <ContractionReview />
      {!list.length && !textIssues && (
        <div className="allgood">
          {t(
            'לא מצאנו מה להעיר. קראו את המסמך פעם אחת בקול ושלחו.',
            'Nothing to flag. Read it aloud once, then send it.',
          )}
        </div>
      )}
      {CATS.map((c) => {
        const items = list.filter((f) => f.cat === c);
        if (!items.length) return null;
        return (
          <div key={c}>
            <div className="cat">
              {l(CATEGORY_LABEL[c])} · {items.length}
            </div>
            <ul className="findings">
              {items.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    className="finding"
                    onClick={() => {
                      onPick?.();
                      go(f.step, f.focus);
                    }}
                  >
                    <span className={`bar ${f.sev}`} aria-label={l(SEVERITY_LABEL[f.sev])} />
                    <span>
                      <b>{l(f.title)}</b>
                      {f.where && <small>{f.where}</small>}
                      <small>
                        {l(f.why)} <em>{l(f.action)}</em>
                      </small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
