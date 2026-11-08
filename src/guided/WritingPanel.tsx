import { joinWrappedLines } from '../model/text';
import { BoldLine } from '../ui/BoldTools';
import { LineRewrite } from '../ui/LineRewrite';
import { LineStyleMenu } from '../ui/LineStyleMenu';
import { useEffect, useRef, useState } from 'react';
import { uid } from '../model/defaults';
import type { ExperienceItem } from '../model/types';
import { useApp } from '../ui/controls';
import { useT } from '../i18n';
import { Help } from '../ui/Help';
import { RoleStory } from './RoleStory';
import { markFresh } from '../render/fresh';
import { memoryCues } from './memory';
import { meaningIssues, type MeaningIssue } from '../phrasing/facts';
import { privatePrompt, rewrite, sameWording, needsConcreteTask } from './writing';

function Diff({ from, to }: { from: string; to: string }) {
  const old = from.split(/\s+/),
    next = to.split(/\s+/);
  return (
    <div className="compare">
      <div>
        <b>מקור / Original</b>
        <p>
          {old.map((w, i) => (
            <span key={i} className={!next.includes(w) ? 'removed' : ''}>
              {w}{' '}
            </span>
          ))}
        </p>
      </div>
      <div>
        <b>הצעה / Suggestion</b>
        <p>
          {next.map((w, i) => (
            <span key={i} className={!old.includes(w) ? 'added' : ''}>
              {w}{' '}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
export function Writing({ item }: { item: ExperienceItem }) {
  const { p, update, toast } = useApp();
  const t = useT();
  const [mode, M] = useState<'questions' | 'rewrite' | 'chat'>('questions');
  const [q, Q] = useState(0);
  const [answer, A] = useState('');
  const [source, S] = useState('');
  const [proposal, P] = useState<string | null>(null);
  const [target, T] = useState('');
  const [edit, E] = useState(false);
  const [prompt, Prompt] = useState('');
  const [response, R] = useState('');
  const [verified, V] = useState(false);
  const [follow, F] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const showingProposal = proposal !== null;
  useEffect(() => {
    top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [q, mode, showingProposal]);
  const set = (fn: (x: ExperienceItem) => void) =>
    update((d) => {
      const x = d.experience.find((x) => x.id === item.id);
      if (x) fn(x);
    });
  const cancel = () => {
    P(null);
    E(false);
    F(false);
    V(false);
  };
  const requestOffer = (raw: string, id = '', isRewrite = mode === 'rewrite') => {
    const original = raw.trim();
    const replacement = rewrite(original, p.cvLang);
    S(original);
    T(id);
    E(false);
    P(null);
    if (
      needsConcreteTask(original) ||
      (isRewrite && (!replacement || sameWording(original, replacement)))
    ) {
      F(true);
      A('');
      return;
    }
    F(false);
    P(replacement || original);
  };
  const issues = proposal === null ? [] : meaningIssues(source, proposal);
  const issueLabels: Record<MeaningIssue, string> = {
    numbers: t('מספרים או אחוזים השתנו', 'Numbers or percentages changed'),
    qualifiers: t('הסתייגות כמו מעל או בערך השתנתה', 'A qualifier such as over or around changed'),
    negation: t('מילות שלילה השתנו', 'Negation changed'),
    responsibility: t(
      'השתתפות או סיוע הוחלפו באחריות או הובלה',
      'Participation or assistance became responsibility or leadership',
    ),
  };
  const unchanged = proposal !== null && sameWording(source, proposal);
  const followQuestion = /פרויקט|projects/i.test(source)
    ? t('אילו פרויקטים ניהלת ובאיזה היקף?', 'Which projects did you manage, and at what scale?')
    : t(
        'מה הייתה משימה אחת שבאמת עשית בתפקיד?',
        'What is one specific task you actually performed?',
      );
  const approve = () => {
    if (!proposal?.trim()) return;
    if (meaningIssues(source, proposal).length) {
      P(null);
      F(true);
      A('');
      return;
    }
    markFresh([proposal]);
    set((x) => {
      if (target) {
        const b = x.bullets.find((b) => b.id === target);
        if (b) {
          b.originalText ??= b.text;
          b.text = proposal.trim();
        }
      } else
        x.bullets.push({
          id: uid(),
          text: proposal.trim(),
          originalText: source && source.trim() !== proposal.trim() ? source : undefined,
          source: 'phrased',
        });
    });
    cancel();
    A('');
    R('');
    toast(t('הניסוח אושר ונוסף למסמך', 'Wording approved and added'));
  };
  const cues = memoryCues(item);
  const currentCue = cues[q % cues.length];
  const example = currentCue.examples[0]?.[p.cvLang] || '';
  return (
    <div className="writing-workspace" ref={top}>
      <label className="mobile-writing-picker">
        <span>{t('איך נעזור בכתיבה?', 'How can we help with writing?')}</span>
        <select
          value={mode}
          onChange={(e) => {
            M(e.target.value as typeof mode);
            cancel();
            Prompt(privatePrompt(p, item, ''));
          }}
        >
          <option value="questions">{t('לענות על שאלות', 'Answer questions')}</option>
          <option value="chat">{t('לשפר בצ׳אט שלי', 'Use my chat')}</option>
        </select>
      </label>
      <div className="writing-modes" aria-label={t('בחירת עזרה בכתיבה', 'Choose writing help')}>
        {[
          ['questions', t('1 · לענות על שאלות', '1 · Answer questions')],
          ['chat', t('2 · לשפר בצ׳אט שלי', '2 · Use my chat')],
        ].map(([id, label]) => (
          <button
            type="button"
            className="btn"
            aria-pressed={mode === id}
            key={id}
            onClick={() => {
              M(id as typeof mode);
              cancel();
              Prompt(privatePrompt(p, item, ''));
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {!proposal && !follow && mode === 'questions' && <RoleStory item={item} />}
      {!proposal && !follow && mode === 'rewrite' && (
        <div className="one-question">
          <h2>{t('איזו שורה נרצה לשפר?', 'Which line shall we improve?')}</h2>
          <p>
            {t(
              'בחרו שיפור ניסוח ליד שורה, או כתבו שורה חדשה למטה.',
              'Choose Improve wording next to a line, or write a new line below.',
            )}
          </p>
          <label className="fld">
            <span>{t('שורה לשיפור', 'Line to improve')}</span>
            <textarea
              value={answer}
              onChange={(e) => A(e.target.value)}
              placeholder={t('למשל: ניהלתי פרויקטים', 'For example: I managed projects')}
            />
          </label>
          <button
            className="btn primary"
            disabled={!answer.trim()}
            onClick={() => requestOffer(answer, '', true)}
          >
            {t('שיפור ניסוח', 'Improve wording')}
          </button>
        </div>
      )}
      {follow && (
        <section className="one-question clarification-panel">
          <h2>{followQuestion}</h2>
          <p className="muted">
            {t(
              'לא נציג את אותו משפט בתור שיפור. כדי לנסח משהו מועיל חסרה לנו דוגמה אמיתית ממה שעשית.',
              'We will not present the same sentence as an improvement. A real example of your work will help us make it useful.',
            )}
          </p>
          <p>
            <b>{t('כתבת: ', 'You wrote: ')}</b>
            {source}
          </p>
          <div className="memory-examples">
            <b>
              {t(
                'דוגמאות שיעזרו להיזכר - לא עובדות עליך:',
                'Examples to jog your memory - not facts about you:',
              )}
            </b>
            <ul>
              {currentCue.examples.map((x, i) => (
                <li key={i}>{x[p.uiLang]}</li>
              ))}
            </ul>
            <p>
              {t(
                'אפשר לכתוב למשל מה בדקת, הכנת, תיאמת או למי עזרת. מספר הוא לא חובה.',
                'Describe something you checked, prepared, coordinated or someone you helped. Numbers are optional.',
              )}
            </p>
          </div>
          <label className="fld">
            <span>{t('המשימה שעשיתי בפועל', 'The task I actually performed')}</span>
            <textarea
              value={answer}
              placeholder={t('למשל: ', 'For example: ') + example}
              maxLength={600}
              onChange={(e) => A(e.target.value)}
            />
          </label>
          <div className="row">
            <button
              className="btn primary"
              disabled={!answer.trim() || sameWording(answer, source) || needsConcreteTask(answer)}
              onClick={() => {
                S(answer.trim());
                P(rewrite(answer, p.cvLang) || answer.trim());
                F(false);
              }}
            >
              {t('ניסוח מהפרטים שהוספתי', 'Use my added details')}
            </button>
            <button className="btn ghost" onClick={cancel}>
              {t('ביטול', 'Cancel')}
            </button>
          </div>
        </section>
      )}
      {!proposal && mode === 'chat' && (
        <div className="one-question">
          <h2>{t('לשפר עם הצ׳אט שלכם', 'Improve with your own chat')}</h2>
          <p>
            {t(
              'שם, טלפון ומייל מוסרים מהפרומפט כברירת מחדל. אפשר לבדוק ולערוך לפני העתקה. לא נשלח דבר אוטומטית.',
              'Your name, phone and email are removed by default. Review before copying. Nothing is sent automatically.',
            )}
          </p>
          <label className="fld">
            <span>{t('פרומפט לעריכה ולהעתקה', 'Editable prompt')}</span>
            <textarea rows={7} value={prompt} onChange={(e) => Prompt(e.target.value)} />
          </label>
          <div className="row">
            <button
              className="btn"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(prompt);
                  toast(t('הפרומפט הועתק', 'Prompt copied'));
                } catch {
                  toast(t('אפשר לסמן ולהעתיק ידנית', 'Select the prompt and copy it manually'));
                }
              }}
            >
              {t('העתקת פרומפט', 'Copy prompt')}
            </button>
            <a href="https://chatgpt.com/" target="_blank" rel="noreferrer">
              ChatGPT ↗
            </a>
            <a href="https://claude.ai/" target="_blank" rel="noreferrer">
              Claude ↗
            </a>
          </div>
          <p className="muted">
            {t(
              'צ׳אט חיצוני עלול להוסיף עובדות. בדקו שכל פרט נכון לפני אישור. השימוש בצ׳אט חיצוני כפוף לתנאים ולמגבלות שלו. אין צורך במינוי בתשלום באתר הזה.',
              'External chats have their own terms and limits. This site needs no paid subscription.',
            )}
          </p>
          <label className="fld">
            <span>{t('הדביקו כאן את התשובה מהצ׳אט', 'Paste the chat response here')}</span>
            <textarea
              value={response}
              onChange={(e) => R(e.target.value)}
              placeholder={t(
                'כאן מדביקים את הניסוח שקיבלתם',
                'Paste the wording you received here',
              )}
            />
          </label>
          <button
            className="btn primary"
            disabled={!response.trim()}
            onClick={() => {
              S(
                [
                  item.notes,
                  ...Object.values(item.answers).map((a) =>
                    typeof a.value === 'string' ? a.value : '',
                  ),
                  ...item.bullets.map((b) => b.text),
                ]
                  .filter(Boolean)
                  .join('\n'),
              );
              P(response.trim());
              T('chat');
              V(false);
            }}
          >
            {t('השוואה לפני אישור', 'Compare before approval')}
          </button>
        </div>
      )}
      {proposal !== null && (
        <section
          className="proposal-panel"
          aria-label={
            unchanged ? t('טיוטה להוספה', 'Draft to add') : t('השוואת ניסוחים', 'Compare wording')
          }
        >
          <h2>
            {unchanged
              ? t('טיוטה מתוך מה שאישרתם', 'A draft from what you confirmed')
              : t('זה הניסוח המוצע. מתאים לכם?', 'Does this wording work for you?')}
          </h2>
          {unchanged ? (
            <>
              <p dir="auto" className="draft-line">
                {proposal}
              </p>
              <p className="muted">
                {t(
                  'זה הניסוח שנבחר, ללא שינוי אוטומטי. אפשר לערוך או להוסיף פרטים לפני ההוספה.',
                  'This is your selected wording, without an automatic rewrite. Edit or add details before adding it.',
                )}
              </p>
            </>
          ) : (
            <Diff from={source} to={proposal} />
          )}
          {mode === 'rewrite' && proposal === source && (
            <p className="muted">
              {t(
                'אין שינוי אוטומטי בטקסט הזה. אפשר לערוך או לענות על שאלה כדי לדייק.',
                'There is no automatic rewrite for this text. Edit it or add detail through a question.',
              )}
            </p>
          )}
          {issues.length > 0 && (
            <section className="meaning-warning" role="status" aria-live="polite">
              <b>
                {t('כדאי לבדוק שינוי במשמעות לפני אישור', 'Review factual changes before approval')}
              </b>
              <ul>
                {issues.map((issue) => (
                  <li key={issue}>{issueLabels[issue]}</li>
                ))}
              </ul>
              <p>
                {target === 'chat'
                  ? t(
                      'השוו למקור. אפשר לערוך את ההצעה. אישור מחייב לבדוק במפורש את ההבדלים שסומנו.',
                      'Compare with the source and edit if needed. Approval requires explicitly checking the flagged differences.',
                    )
                  : t(
                      'ההצעה אינה מוכנה לאישור. תקנו את הנוסח או חזרו להוסיף מידע אמיתי.',
                      'This proposal cannot be approved yet. Correct it or return to add genuine information.',
                    )}
              </p>
            </section>
          )}
          {edit && (
            <label className="fld">
              <span>{t('עריכת ההצעה', 'Edit suggestion')}</span>
              <textarea
                value={proposal}
                onChange={(e) => {
                  P(e.target.value);
                  V(false);
                }}
              />
            </label>
          )}
          {target === 'chat' && (
            <label className="check">
              <input type="checkbox" checked={verified} onChange={(e) => V(e.target.checked)} />
              {issues.length
                ? t(
                    'בדקתי את ההבדלים שסומנו וכל פרט בנוסח המאושר נכון',
                    'I reviewed the flagged differences and every fact in the approved wording is correct',
                  )
                : t(
                    'בדקתי שכל העובדות והמספרים מופיעים במידע שסיפקתי',
                    'I checked every fact and number against my source information',
                  )}
            </label>
          )}
          <div className="row">
            <button
              className="btn primary"
              disabled={!proposal.trim() || (target === 'chat' ? !verified : issues.length > 0)}
              onClick={() => {
                if (target === 'chat') {
                  const texts = joinWrappedLines(proposal)
                    .split('\n')
                    .map((s) => s.replace(/^[-•*]\s*/, '').trim())
                    .filter(Boolean);
                  markFresh(texts);
                  set((x) =>
                    x.bullets.push(
                      ...texts
                        .filter((s) => !x.bullets.some((b) => b.text === s))
                        .map((text) => ({ id: uid(), text, source: 'phrased' as const })),
                    ),
                  );
                  cancel();
                  R('');
                  toast(
                    t(
                      'השורות שאישרת נוספו. המקור נשמר.',
                      'Approved lines added. Original lines retained.',
                    ),
                  );
                } else approve();
              }}
            >
              {t('אישור', 'Approve')}
            </button>
            <button className="btn" onClick={() => E(!edit)}>
              {t('עריכה', 'Edit')}
            </button>
            <button className="btn ghost" onClick={cancel}>
              {t('ביטול', 'Cancel')}
            </button>
          </div>
        </section>
      )}
      {item.bullets.length > 0 && (
        <details className="approved-lines" open>
          <summary>
            {t('השורות שאישרתם למסמך', 'Your approved CV lines')} ({item.bullets.length})
          </summary>
          {item.bullets.map((b, i) => (
            <article key={b.id} id={`b-${item.id}-${i}`} className="approved-line">
              <BoldLine
                fieldKey={`bullet:${item.id}:${b.id}`}
                raw={b.text}
                onText={(v) =>
                  set((x) => {
                    const line = x.bullets.find((y) => y.id === b.id);
                    if (line) line.text = v;
                  })
                }
                actions={
                  <>
                    <LineStyleMenu
                      text={b.text}
                      value={b.style}
                      onChange={(v) =>
                        set((x) => {
                          const line = x.bullets.find((y) => y.id === b.id);
                          if (line) {
                            if (v) line.style = v;
                            else delete line.style;
                          }
                        })
                      }
                    />
                    <LineRewrite
                      text={b.text}
                      lang={p.cvLang}
                      onApply={(next) => {
                        const previous = b.text;
                        set((x) => {
                          const line = x.bullets.find((v) => v.id === b.id);
                          if (line) {
                            line.originalText ??= previous;
                            line.text = next;
                          }
                        });
                        toast(t('הניסוח עודכן. אפשר לבטל.', 'Wording updated. You can undo.'), () =>
                          set((x) => {
                            const line = x.bullets.find((v) => v.id === b.id);
                            if (line) line.text = previous;
                          }),
                        );
                      }}
                    />
                    {b.originalText && (
                      <button
                        className="btn small ghost"
                        onClick={() =>
                          set((x) => {
                            const line = x.bullets.find((v) => v.id === b.id);
                            if (line) {
                              line.text = line.originalText!;
                              delete line.originalText;
                            }
                          })
                        }
                      >
                        {t('חזרה למקור', 'Restore original')}
                      </button>
                    )}
                    <button
                      className="btn small ghost"
                      onClick={() => {
                        set((x) => {
                          x.bullets = x.bullets.filter((x) => x.id !== b.id);
                        });
                        toast(t('השורה הוסרה', 'Line removed'), () =>
                          set((x) => {
                            x.bullets.splice(i, 0, b);
                          }),
                        );
                      }}
                    >
                      {t('הסרה', 'Remove')}
                    </button>
                  </>
                }
              />
            </article>
          ))}
        </details>
      )}
    </div>
  );
}
