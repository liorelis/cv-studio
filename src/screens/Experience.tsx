import { useEffect, useState } from 'react';
import { KIND_LABEL, useL, useT } from '../i18n';
import { dateRange } from '../model/dates';
import { newExperience, uid } from '../model/defaults';
import type { ExperienceItem, ItemKind } from '../model/types';
import { suggestionsFor } from '../phrasing/phrase';
import type { Question } from '../questions/bank';
import { cascadeClear, handledQuestions, openQuestions } from '../questions/engine';
import { Bullets } from '../ui/Bullets';
import { Card, Field, ScreenHead, StepNav, useApp } from '../ui/controls';
import { Help } from '../ui/Help';
import { questionHelp, sectionHelp } from '../help';

const KINDS: ItemKind[] = ['work', 'military', 'national', 'volunteer', 'project'];

export function Experience() {
  const { p, update, go, toast, focusReq } = useApp();
  const t = useT();
  const l = useL();
  const idFromFocus = (id?: string) => id?.match(/^(?:x|b|q)-([a-z0-9]+)-/)?.[1];
  const [open, setOpen] = useState<string | null>(() => {
    const f = idFromFocus(focusReq?.id);
    return f && p.experience.some((e) => e.id === f) ? f : (p.experience[0]?.id ?? null);
  });
  useEffect(() => {
    const f = idFromFocus(focusReq?.id);
    if (f && p.experience.some((e) => e.id === f)) setOpen(f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusReq]);
  const entry = p.goal.stage === 'entry';
  const noWork = !p.experience.some((e) => e.kind === 'work');

  const add = (kind: ItemKind) => {
    const n = newExperience(kind);
    update((d) => {
      d.experience.push(n);
    });
    setOpen(n.id);
    setTimeout(() => document.getElementById(`x-${n.id}-title`)?.focus(), 40);
  };
  const remove = (e: ExperienceItem) => {
    const i = p.experience.findIndex((x) => x.id === e.id);
    update((d) => {
      d.experience.splice(i, 1);
    });
    toast(t('נמחק', 'Removed'), () =>
      update((d) => {
        d.experience.splice(i, 0, e);
      }),
    );
  };

  const addButtons = (
    <div className="row">
      {(entry
        ? (['project', 'military', 'national', 'volunteer', 'work'] as ItemKind[])
        : KINDS
      ).map((k) => (
        <button
          type="button"
          key={k}
          id={k === 'work' ? 'add-work' : undefined}
          className={`btn${(!entry && k === 'work') || (entry && k === 'project') ? ' primary' : ''}`}
          onClick={() => add(k)}
        >
          + {l(KIND_LABEL[k])}
        </button>
      ))}
    </div>
  );

  return (
    <div className="stack narrow">
      <ScreenHead
        title={t('ניסיון', 'Experience')}
        lead={t(
          'הוסיפו כל תפקיד בנפרד. אחרי הפרטים הבסיסיים נשאל כמה שאלות המשך, לפי התפקיד והתחום. על כל שאלה אפשר לדלג.',
          'Add each role separately. After the basics we ask a few follow-up questions based on the role and field. Every question can be skipped.',
        )}
      />
      <div className="writing-assist">
        <div className="field-label">
          <b>{t('מהתשובות שלכם, לניסוח של קורות חיים', 'From your answers to CV wording')}</b>
          <Help
            label={t('איך עוזרים בניסוח?', 'How does phrasing help work?')}
            copy={sectionHelp('phrasing', p.uiLang)}
          />
        </div>
        <p>
          {t(
            'התשובות יכולות להפוך להצעות ניסוח בהמשך העמוד. בודקים, עורכים ומוסיפים רק מה שמתאים. סימן השאלה ליד כל שאלה מסביר למה שואלים ומה יופיע במסמך.',
            'Answers can become phrasing suggestions further down this page. Review, edit and add only what fits. The question mark beside each question explains why we ask and how the answer is used.',
          )}
        </p>
      </div>

      {entry && noWork && (
        <Card title={t('אין עדיין ניסיון תעסוקתי? זה בסדר', "No work experience yet? That's fine")}>
          <p className="note">
            {t(
              'בתחילת הדרך קורות החיים נשענים על השכלה, פרויקטים, שירות צבאי או לאומי, התנדבות ויכולות מעשיות. הוסיפו את מה שיש, ונשאל עליהם את השאלות שהופכות אותם לניסיון.',
              "Early on, a CV leans on education, projects, military or national service, volunteering and practical skills. Add what you have and we'll ask the questions that turn it into experience.",
            )}
          </p>
          <div className="row">
            <button type="button" className="btn" onClick={() => go(2, 'add-edu')}>
              {t('הוספת השכלה', 'Add education')}
            </button>
          </div>
        </Card>
      )}

      {p.experience.map((e) => (
        <ItemCard
          key={e.id}
          item={e}
          open={open === e.id}
          onToggle={() => setOpen(open === e.id ? null : e.id)}
          onRemove={() => remove(e)}
        />
      ))}

      <Card
        title={
          p.experience.length
            ? t('עוד משהו?', 'Anything else?')
            : t('מה להוסיף קודם?', 'What to add first?')
        }
      >
        {addButtons}
      </Card>
      <StepNav
        back={() => go(2)}
        next={() => go(4)}
        backLabel={t('חזרה', 'Back')}
        nextLabel={t('המשך', 'Continue')}
      />
    </div>
  );
}

function ItemCard({
  item,
  open,
  onToggle,
  onRemove,
}: {
  item: ExperienceItem;
  open: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const { p, update, focusReq } = useApp();
  const t = useT();
  const l = useL();
  const set = (fn: (x: ExperienceItem) => void) =>
    update((d) => {
      const x = d.experience.find((y) => y.id === item.id);
      if (x) fn(x);
    });
  const isService = item.kind === 'military' || item.kind === 'national';
  const qs = openQuestions(item, p);
  const done = handledQuestions(item, p);
  const sugg = suggestionsFor(item, p.cvLang);
  const [showAll, setShowAll] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const visible = showAll ? qs : qs.slice(0, 3);
  const headline =
    [item.title, item.org].filter((s) => s.trim()).join(' | ') || t('פריט חדש', 'New item');

  return (
    <div className="item">
      <button type="button" className="item-head" aria-expanded={open} onClick={onToggle}>
        <strong>{headline}</strong>
        <span className="row" style={{ gap: 6 }}>
          <span className="tag">{l(KIND_LABEL[item.kind])}</span>
          <span className="tag">
            {dateRange(item.start, item.end, item.current, p.uiLang) ||
              t('בלי תאריכים', 'No dates')}
          </span>
          <span aria-hidden="true">{open ? '▴' : '▾'}</span>
        </span>
      </button>
      {open && (
        <div className="item-body">
          <div className="fields">
            <label className="fld">
              <span>{t('סוג', 'Type')}</span>
              <select
                id={`x-${item.id}-kind`}
                value={item.kind}
                onChange={(ev) =>
                  set((x) => {
                    x.kind = ev.target.value as ItemKind;
                  })
                }
              >
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {l(KIND_LABEL[k])}
                  </option>
                ))}
              </select>
            </label>
            <Field
              id={`x-${item.id}-title`}
              required
              label={
                item.kind === 'project' ? t('שם הפרויקט', 'Project name') : t('תפקיד', 'Title')
              }
              value={item.title}
              onChange={(v) =>
                set((x) => {
                  x.title = v;
                })
              }
            />
            <Field
              id={`x-${item.id}-org`}
              required={item.kind !== 'project'}
              label={
                isService
                  ? t('יחידה / חיל / מסגרת', 'Unit / branch / organization')
                  : item.kind === 'project'
                    ? t('במסגרת (לא חובה)', 'Context (optional)')
                    : t('חברה / ארגון', 'Company / organization')
              }
              value={item.org}
              onChange={(v) =>
                set((x) => {
                  x.org = v;
                })
              }
            />
            <Field
              id={`x-${item.id}-loc`}
              label={t('עיר (לא חובה)', 'City (optional)')}
              value={item.location}
              onChange={(v) =>
                set((x) => {
                  x.location = v;
                })
              }
            />
            <Field
              id={`x-${item.id}-start`}
              type="month"
              ltr
              required
              label={t('התחלה', 'Start')}
              value={item.start}
              onChange={(v) =>
                set((x) => {
                  x.start = v;
                })
              }
            />
            <div className="fld">
              {!item.current ? (
                <Field
                  id={`x-${item.id}-end`}
                  type="month"
                  ltr
                  label={t('סיום', 'End')}
                  value={item.end}
                  onChange={(v) =>
                    set((x) => {
                      x.end = v;
                    })
                  }
                />
              ) : (
                <span>{t('סיום', 'End')}</span>
              )}
              <label className="chk">
                <input
                  type="checkbox"
                  checked={item.current}
                  onChange={(ev) =>
                    set((x) => {
                      x.current = ev.target.checked;
                    })
                  }
                />
                {t('עד היום', 'Current')}
              </label>
            </div>
            <Field
              id={`x-${item.id}-notes`}
              full
              area
              rows={3}
              label={t('במילים שלכם: מה עשיתם שם?', 'In your own words: what did you do there?')}
              hint={t(
                'לא חובה ולא יודפס. לפי מה שתכתבו כאן נבחר אילו שאלות לשאול, ונדלג על מה שכבר כתבתם.',
                'Optional and not printed. We use it to choose questions and skip what you already said.',
              )}
              value={item.notes}
              onChange={(v) =>
                set((x) => {
                  x.notes = v;
                })
              }
            />
          </div>
          {item.notes.trim() && (
            <div className="row">
              <button
                type="button"
                className="btn small"
                onClick={() =>
                  set((x) => {
                    const have = new Set(x.bullets.map((y) => y.text.trim()));
                    for (const line of x.notes
                      .split(/\n+|(?<=[.!?])\s+/)
                      .map((y) => y.trim().replace(/[.\s]+$/, ''))
                      .filter(Boolean)) {
                      if (!have.has(line))
                        x.bullets.push({ id: uid(), text: line, source: 'user' });
                    }
                  })
                }
              >
                {t('הוספת התיאור כשורות בקורות החיים', 'Add this description as CV lines')}
              </button>
              <span className="muted">
                {t('כמו שכתבתם. אפשר לערוך אחר כך.', 'As written. You can edit later.')}
              </span>
            </div>
          )}

          <div className="stack" style={{ gap: 8 }}>
            <b>{t('נבנה יחד את תיאור הניסיון', 'Let’s build your experience description')}</b>
            <Bullets item={item} />
          </div>

          {(qs.length > 0 || done.length > 0) && (
            <details
              className="optional-questions"
              open={
                focusReq?.id.startsWith(`q-${item.id}-`) ||
                focusReq?.id === `x-${item.id}-questions`
                  ? true
                  : undefined
              }
            >
              <summary>
                {t(
                  'רוצים להעמיק? עוד שאלות שיעזרו להיזכר',
                  'Want to go further? More questions to help you remember',
                )}
              </summary>
              <div className="qs" id={`x-${item.id}-questions`}>
                <b>{t('שאלות המשך', 'Follow-up questions')}</b>
                {visible.map((q) => (
                  <QuestionCard key={q.id} q={q} item={item} />
                ))}
                {qs.length > 3 && !showAll && (
                  <button
                    type="button"
                    className="btn ghost small"
                    onClick={() => setShowAll(true)}
                  >
                    {t(`עוד ${qs.length - 3} שאלות`, `${qs.length - 3} more questions`)}
                  </button>
                )}
                {!qs.length && (
                  <p className="muted">
                    {t('אין עוד שאלות לתפקיד הזה.', 'No more questions for this role.')}
                  </p>
                )}
                {done.length > 0 && (
                  <button
                    type="button"
                    className="btn ghost small"
                    onClick={() => setShowDone(!showDone)}
                  >
                    {showDone
                      ? t('הסתרת תשובות', 'Hide answers')
                      : t(`התשובות שלכם (${done.length})`, `Your answers (${done.length})`)}
                  </button>
                )}
                {showDone &&
                  done.map(({ q, answer }) => (
                    <div className="q done" key={q.id}>
                      <span>
                        {l(q.text)}{' '}
                        <b>
                          {answer.skipped
                            ? t('דילגתם', 'skipped')
                            : answer.value === true
                              ? t('כן', 'Yes')
                              : answer.value === false
                                ? t('לא', 'No')
                                : String(answer.value)}
                        </b>
                      </span>
                      <button
                        type="button"
                        className="btn ghost small"
                        onClick={() =>
                          set((x) => {
                            delete x.answers[q.id];
                          })
                        }
                      >
                        {t('שינוי', 'Change')}
                      </button>
                    </div>
                  ))}
              </div>
            </details>
          )}

          {sugg.length > 0 && (
            <div className="sugg">
              <div className="field-label">
                <b>{t('הצעות לניסוח מהתשובות שלכם', 'Suggested wording from your answers')}</b>
                <Help
                  label={t('הצעות לניסוח', 'Phrasing suggestions')}
                  copy={sectionHelp('phrasing', p.uiLang)}
                />
              </div>
              <p className="muted">
                {t(
                  'רק מה שכתבתם, בניסוח של קורות חיים. הוסיפו מה שמתאים; אחר כך אפשר לערוך.',
                  'Only what you wrote, phrased for a CV. Add what fits; you can edit later.',
                )}
              </p>
              {sugg.map((s) => (
                <div className="sugg-line" key={s.id}>
                  <span>{s.text}</span>
                  <span className="row">
                    <button
                      type="button"
                      className="btn small primary"
                      onClick={() =>
                        set((x) => {
                          x.bullets.push({
                            id: uid(),
                            text: s.text,
                            source: 'phrased',
                            origin: s.id,
                          });
                        })
                      }
                    >
                      {t('הוספה', 'Add')}
                    </button>
                    <button
                      type="button"
                      className="btn small ghost"
                      onClick={() =>
                        set((x) => {
                          x.declined.push(s.id);
                        })
                      }
                    >
                      {t('לא מתאים', 'Not right')}
                    </button>
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="row" style={{ justifyContent: 'space-between' }}>
            <label className="chk">
              <input
                type="checkbox"
                checked={item.show}
                onChange={(ev) =>
                  set((x) => {
                    x.show = ev.target.checked;
                  })
                }
              />
              {t('להציג בקורות החיים', 'Show on CV')}
            </label>
            <button type="button" className="btn ghost danger small" onClick={onRemove}>
              {t('מחיקת הפריט', 'Delete item')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function QuestionCard({ q, item }: { q: Question; item: ExperienceItem }) {
  const { p, update } = useApp();
  const t = useT();
  const l = useL();
  const [v, setV] = useState('');
  const set = (fn: (x: ExperienceItem) => void) =>
    update((d) => {
      const x = d.experience.find((y) => y.id === item.id);
      if (x) fn(x);
    });
  const answer = (value: string | boolean) =>
    set((x) => {
      x.answers[q.id] = { value };
      if (value === false) cascadeClear(x, q.id);
    });
  const skip = () =>
    set((x) => {
      x.answers[q.id] = { skipped: true };
    });
  const fid = `q-${item.id}-${q.id.replace(/\./g, '-')}`;
  return (
    <div className="q">
      <div className="field-label">
        <label className="q-text" htmlFor={q.type !== 'yesno' ? fid : undefined}>
          {l(q.text)}
        </label>
        <Help label={l(q.text)} copy={questionHelp(q, item.kind, p.uiLang, p.cvLang)} />
      </div>
      {q.hint && <span className="q-hint">{l(q.hint)}</span>}
      {q.type === 'yesno' ? (
        <div className="row">
          <button type="button" className="btn small" onClick={() => answer(true)}>
            {t('כן', 'Yes')}
          </button>
          <button type="button" className="btn small" onClick={() => answer(false)}>
            {t('לא', 'No')}
          </button>
          <button type="button" className="btn small ghost" onClick={skip}>
            {t('דילוג', 'Skip')}
          </button>
        </div>
      ) : (
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input
            id={fid}
            type="text"
            value={v}
            placeholder={q.placeholder ? l(q.placeholder) : ''}
            style={{ flex: 1 }}
            onChange={(e) => setV(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && v.trim()) {
                e.preventDefault();
                answer(v.trim());
              }
            }}
          />
          <button
            type="button"
            className="btn small primary"
            disabled={!v.trim()}
            onClick={() => answer(v.trim())}
          >
            {t('שמירה', 'Save')}
          </button>
          <button type="button" className="btn small ghost" onClick={skip}>
            {t('דילוג', 'Skip')}
          </button>
        </div>
      )}
    </div>
  );
}
