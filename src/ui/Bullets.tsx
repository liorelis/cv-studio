import { useState } from 'react';
import { useT } from '../i18n';
import { uid } from '../model/defaults';
import type { ExperienceItem } from '../model/types';
import { AutoText } from './AutoText';
import { BoldBar, BoldPreview } from './BoldTools';
import { ContractionCheck } from './ContractionCheck';
import { useApp } from './controls';
import { Help } from './Help';
import { WritingCoach } from './WritingCoach';
import { polishLine } from '../phrasing/coach';

/** Editable list of CV lines for one role. */
export function Bullets({ item }: { item: ExperienceItem }) {
  const { p, update, toast } = useApp();
  const t = useT();
  const [draft, setDraft] = useState('');
  const set = (fn: (x: ExperienceItem) => void) =>
    update((d) => {
      const x = d.experience.find((e) => e.id === item.id);
      if (x) fn(x);
    });

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    set((x) => {
      x.bullets.push({ id: uid(), text, source: 'user' });
    });
    setDraft('');
  };
  const move = (i: number, dir: -1 | 1) =>
    set((x) => {
      const [b] = x.bullets.splice(i, 1);
      x.bullets.splice(i + dir, 0, b);
    });
  const remove = (i: number) => {
    const b = item.bullets[i];
    set((x) => {
      x.bullets.splice(i, 1);
      if (b.origin && !x.declined.includes(b.origin)) x.declined.push(b.origin);
    });
    toast(t('השורה נמחקה', 'Line deleted'), () =>
      set((x) => {
        x.bullets.splice(i, 0, b);
        x.declined = x.declined.filter((o) => o !== b.origin);
      }),
    );
  };

  return (
    <div className="bullets">
      <WritingCoach item={item} />
      <div className="field-label">
        <span className="muted">
          {t(
            'כל שורה מתארת אחריות או הישג אחד',
            'Each line describes one responsibility or achievement',
          )}
        </span>
        <Help
          label={t('איך כותבים שורה בקורות החיים?', 'How do I write a CV line?')}
          copy={{
            what: t(
              'התחילו בפעולה שביצעתם, הוסיפו מה היה באחריותכם ומה יצא מכך אם ידוע. אין צורך להמציא מספרים.',
              'Start with an action you performed, add what you were responsible for and the result if known. Do not invent numbers.',
            ),
            effect: t(
              'הניסוח לא משתנה בלי אישור. כשיש שיפור ישיר אפשרי הוא מוצג מתחת לשורה. כדי להוסיף פרטים, סמנו בעזרה למעלה מה עשיתם בפועל ואשרו את ההצעות.',
              'Wording never changes without approval. A supported direct improvement appears below the line. To add detail, select your real tasks in the writing helper above and approve the suggestions.',
            ),
            example: t(
              'תיאמתי הזמנות מול ספקים ועקבתי אחר מועדי האספקה',
              'Coordinated supplier orders and tracked delivery dates',
            ),
          }}
        />
      </div>
      {item.bullets.map((b, i) => (
        <div className="bullet-editor" key={b.id}>
          <div className="bullet">
            <AutoText
              id={`b-${item.id}-${i}`}
              value={b.text}
              aria-label={t(`שורה ${i + 1}`, `Line ${i + 1}`)}
              onChange={(e) =>
                set((x) => {
                  x.bullets[i].text = e.target.value.replace(/\n/g, ' ');
                })
              }
            />
            <div className="ctl">
              <BoldBar
                fieldKey={`bullet:${item.id}:${b.id}`}
                raw={b.text}
                targetId={`b-${item.id}-${i}`}
                compact
              />
              <button
                type="button"
                className="iconbtn"
                disabled={i === 0}
                aria-label={t('העברה למעלה', 'Move up')}
                onClick={() => move(i, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                className="iconbtn"
                disabled={i === item.bullets.length - 1}
                aria-label={t('העברה למטה', 'Move down')}
                onClick={() => move(i, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                className="iconbtn"
                aria-label={t('מחיקה', 'Delete')}
                onClick={() => remove(i)}
              >
                ✕
              </button>
            </div>
          </div>
          <BoldPreview fieldKey={`bullet:${item.id}:${b.id}`} raw={b.text} />
          <ContractionCheck
            quiet
            value={b.text}
            onReplace={(v) =>
              set((x) => {
                x.bullets[i].text = v;
              })
            }
          />
          {polishLine(b.text, p.cvLang) && (
            <div className="rewrite-offer">
              <small>{t('אפשר לנסח בצורה ישירה יותר', 'A more direct way to phrase this')}</small>
              <p>{polishLine(b.text, p.cvLang)}</p>
              <div className="row">
                <button
                  type="button"
                  className="btn small"
                  onClick={() => {
                    const previous = b.text;
                    const replacement = polishLine(previous, p.cvLang);
                    if (!replacement) return;
                    set((role) => {
                      const bullet = role.bullets.find((line) => line.id === b.id);
                      if (bullet) bullet.text = replacement;
                    });
                    toast(t('הניסוח הוחלף. אפשר לבטל.', 'Wording updated. You can undo.'), () =>
                      set((role) => {
                        const bullet = role.bullets.find((line) => line.id === b.id);
                        if (bullet) bullet.text = previous;
                      }),
                    );
                  }}
                >
                  {t('החלפת המשפט בניסוח הזה', 'Replace the sentence with this wording')}
                </button>
                <span className="muted">
                  {t(
                    'כדי להוסיף תוכן אמיתי, סמנו למעלה מה עשיתם בפועל.',
                    'To add meaningful detail, select your actual tasks above.',
                  )}
                </span>
              </div>
            </div>
          )}
        </div>
      ))}
      <label className="fld">
        <span>{t('או הוסיפו שורה משלכם', 'Or add your own line')}</span>
        <div className="bullet">
          <input
            type="text"
            id={`b-${item.id}-new`}
            value={draft}
            placeholder={t(
              'הוסיפו שורה משלכם: פועל + מה עשיתם + מה יצא מזה',
              'Add your own line: verb + what you did + what came of it',
            )}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
          />
          <button type="button" className="btn small" onClick={add} disabled={!draft.trim()}>
            {t('הוספה', 'Add')}
          </button>
        </div>
      </label>
    </div>
  );
}
