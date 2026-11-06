import { ContractionCheck } from '../ui/ContractionCheck';
import { useState } from 'react';
import { useT } from '../i18n';
import type { Bullet, ExperienceItem } from '../model/types';
import { uid } from '../model/defaults';
import { useApp } from '../ui/controls';
import { markFresh } from '../render/fresh';
import { SKILL_GROUPS } from './skills';
import { Help } from '../ui/Help';
import { memoryCues } from './memory';
import { actionLine, STORY_KEYS, storyLines } from './role-story';
import { quickTasks, mentionsLeading, teamSizeLine } from './quick-tasks';
export function RoleStory({ item }: { item: ExperienceItem }) {
  const { p, update, toast } = useApp();
  const t = useT();
  const [draft, Draft] = useState<Bullet[] | null>(null);
  const [allGuide, AllGuide] = useState(false);
  const [selected, Selected] = useState<string[]>([]);
  const [team, Team] = useState('');
  // Projects and volunteering are not jobs: their questions and examples speak about a project, not a role.
  const isProject = item.kind === 'project';
  const isVolunteer = item.kind === 'volunteer';
  const questions = isProject
    ? [
        t('מה הייתה המטרה של הפרויקט?', 'What was the goal of the project?'),
        t('מה עשיתם או בניתם בעצמכם?', 'What did you do or build yourself?'),
        t('באילו כלים השתמשתם, ומה יצא מזה?', 'Which tools did you use, and what came of it?'),
      ]
    : isVolunteer
      ? [
          t('מה עשיתם בהתנדבות?', 'What did you do as a volunteer?'),
          t('למי זה עזר, ואיך?', 'Who did it help, and how?'),
          t('כמה זמן או באיזה היקף?', 'For how long, or at what scale?'),
        ]
      : [
          t('מה היה באחריותכם בתפקיד?', 'What were you responsible for?'),
          t('מה קידמתם, שיניתם או פתרתם שם?', 'What did you move forward, change or resolve?'),
          t('מה הייתה התוצאה או ההיקף של העבודה?', 'What was the outcome or scale of your work?'),
        ];
  const cv = (he: string, en: string) => (p.cvLang === 'en' ? en : he);
  const examples = isProject
    ? [
        cv(
          'אפיינתי ובניתי אתר שעוזר ל...\nהשתמשתי ב־Figma וב־Excel',
          'Specified and built a site that helps...\nUsed Figma and Excel',
        ),
        cv('בניתי את הגרסה הראשונה בעצמי', 'Built the first version myself'),
        cv('כ-30 משתמשים בחודש הראשון', 'About 30 users in the first month'),
      ]
    : [
        cv(
          'ניהלתי את המשמרת וחילקתי משימות לצוות\nטיפלתי בהזמנות מול ספקים',
          'Managed shifts and assigned team tasks\nCoordinated supplier orders',
        ),
        cv(
          'בניתי רשימת בדיקה שעזרה לצוות לעקוב אחר הזמנות',
          'Created a checklist that helped the team track orders',
        ),
        cv(
          'טיפלתי בכ-50 פניות ביום\nניהלתי צוות של 5 עובדים',
          'Handled around 50 enquiries per day\nManaged a team of 5',
        ),
      ];
  const roleCues = memoryCues(item);
  const raw = STORY_KEYS.map((k) => {
    const v = item.answers[k]?.value;
    return typeof v === 'string' ? v : '';
  });
  const rest = raw
    .slice(1)
    .map((v) => v.trim())
    .filter(Boolean);
  const allText = rest.length ? [raw[0].trim(), ...rest].filter(Boolean).join('\n') : raw[0];
  const liveLines = storyLines(item, p.cvLang);
  // For people who do not feel like writing: common tasks for this kind of role, added as a line with one tap. Nothing is added unless chosen.
  const quick = quickTasks(item, p.cvLang).filter((l) => !allText.includes(l));
  const askTeam = mentionsLeading(item.title, allText) && !/צוות של|team of/i.test(allText);
  const addQuick = (line: string) =>
    set((x) => {
      x.answers[STORY_KEYS[0]] = { value: (allText.trim() ? allText.trim() + '\n' : '') + line };
      x.answers[STORY_KEYS[1]] = { value: '' };
      x.answers[STORY_KEYS[2]] = { value: '' };
    });
  const recallText = item.bullets
    .map((b) => b.text)
    .join(' ')
    .toLocaleLowerCase();
  const tools = [
    ...new Set(
      SKILL_GROUPS.flatMap((g) => g.skills)
        .filter((o) =>
          [o.label.he, o.label.en, ...o.aliases].some(
            (l) => l.length > 2 && recallText.includes(l.toLocaleLowerCase()),
          ),
        )
        .map((o) => o.label[p.cvLang]),
    ),
  ].slice(0, 4);
  const leads = /ניהלתי|הובלתי|ניהול צוות|managed|led a team/i.test(recallText);
  const guide = [
    ...questions.map((q, i) => ({
      id: `core-${i}`,
      question: q,
      example: examples[i].split('\n')[0],
    })),
    ...roleCues.slice(0, 4).map((c) => ({
      id: c.id,
      question: c.question[p.uiLang],
      example: c.examples[0]?.[p.cvLang] || '',
    })),
  ];
  const set = (fn: (x: ExperienceItem) => void) =>
    update((d) => {
      const x = d.experience.find((x) => x.id === item.id);
      if (x) fn(x);
    });
  const build = () => {
    const proposals = storyLines(item, p.cvLang).map((x) => ({
      id: uid(),
      text: x.text,
      originalText: x.original !== x.text ? x.original : undefined,
      source: 'phrased' as const,
    }));
    const seen = new Set<string>();
    const existing = item.bullets.map((b) => {
      const text = actionLine(b.text, p.cvLang);
      return { ...b, text, originalText: b.originalText || (text !== b.text ? b.text : undefined) };
    });
    const combined = [...proposals, ...existing].filter((b) => {
      const key = b.text.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    Draft(combined);
    Selected(combined.slice(0, 4).map((b) => b.id));
  };
  return (
    <div className="one-question role-story">
      {draft === null && item.bullets.length > 0 && (
        <section
          className="recall-summary"
          aria-label={t('מה כבר הצלחתם להיזכר', 'What you have already recalled')}
        >
          <b>{t('תראו כמה כבר הצלחתם להיזכר', 'Look how much you have already recalled')}</b>
          <ul>
            <li>
              {t(
                item.bullets.length === 1
                  ? 'שורה אחת בקורות החיים'
                  : `${item.bullets.length} שורות בקורות החיים`,
                item.bullets.length === 1
                  ? '1 line in your CV'
                  : `${item.bullets.length} lines in your CV`,
              )}
            </li>
            {tools.length > 0 && (
              <li>
                {t(
                  `${tools.length === 1 ? 'כלי אחד' : tools.length + ' כלים'}: ${tools.join(', ')}`,
                  `${tools.length} tool${tools.length > 1 ? 's' : ''}: ${tools.join(', ')}`,
                )}
              </li>
            )}
            {leads && <li>{t('ניסיון בניהול או הובלה', 'Leadership experience')}</li>}
          </ul>
          <small>{t('לפי מה שאישרתם בלבד.', 'Based only on what you approved.')}</small>
        </section>
      )}
      {draft === null ? (
        <div className="free-write">
          <div className="free-write-main">
            <div className="field-label">
              <h2>
                {isProject
                  ? t('מה עשיתם בפרויקט?', 'What did you do in this project?')
                  : isVolunteer
                    ? t('מה עשיתם בהתנדבות?', 'What did you do as a volunteer?')
                    : t('מה עשיתם בתפקיד הזה?', 'What did you do in this role?')}
              </h2>
              <Help
                label={
                  isProject
                    ? t('מה עשיתם בפרויקט?', 'What did you do in this project?')
                    : isVolunteer
                      ? t('מה עשיתם בהתנדבות?', 'What did you do as a volunteer?')
                      : t('מה עשיתם בתפקיד הזה?', 'What did you do in this role?')
                }
                copy={{
                  what: t(
                    'כתבו רק מה שעשיתם בפועל, שורה לכל דבר. אפשר לכתוב בצורה גולמית ולא מסודרת.',
                    'Write only what you actually did, one line per item. Rough notes are fine.',
                  ),
                  effect: t(
                    'מהשורות נכין נקודות קצרות לבדיקה. שום ניסוח לא נכנס למסמך לפני אישור.',
                    'We prepare short points for review. Nothing enters the CV before approval.',
                  ),
                  example: examples.join('\n'),
                }}
              />
            </div>
            <p className="muted">
              {t(
                'כתבו חופשי, שורה לכל דבר שעשיתם. השאלות המנחות יכולות לעזור להיזכר.',
                'Write freely, one line per thing you did. The guiding questions can help you remember.',
              )}
            </p>
            <details className="stuck-tip">
              <summary>{t('נתקעתם?', 'Stuck?')}</summary>
              <p>
                {t(
                  'נסו לחשוב איך הייתם מסבירים לעובד חדש מה עושים במשמרת.',
                  'Think about how you would explain the job to someone on their first day.',
                )}
              </p>
              <p>
                {t(
                  'ולא חייבים להציל את החברה מקריסה. גם עבודה יומיומית נחשבת.',
                  'And you do not need to have saved the company. Everyday work counts too.',
                )}
              </p>
            </details>
            <label className="fld">
              <span className="sr">
                {isProject
                  ? t('מה עשיתם בפרויקט', 'What you did in this project')
                  : t('מה עשיתם בתפקיד', 'What you did in this role')}
              </span>
              <textarea
                rows={9}
                maxLength={6000}
                value={allText}
                placeholder={examples[0]}
                onChange={(e) =>
                  set((x) => {
                    x.answers[STORY_KEYS[0]] = { value: e.target.value };
                    x.answers[STORY_KEYS[1]] = { value: '' };
                    x.answers[STORY_KEYS[2]] = { value: '' };
                  })
                }
              />
            </label>
            {askTeam && (
              <div className="quick-lines team-size">
                <label className="fld">
                  <span>
                    {t(
                      'כמה אנשים היו תחת אחריותכם? (לא חובה, רק אם אתם יודעים)',
                      'How many people were you responsible for? (optional, only if you know)',
                    )}
                  </span>
                  <input
                    value={team}
                    maxLength={20}
                    inputMode="text"
                    onChange={(e) => Team(e.target.value)}
                    placeholder={t('למשל: 6 או כ-15', 'For example: 6 or about 15')}
                  />
                </label>
                <button
                  type="button"
                  className="btn small"
                  disabled={!teamSizeLine(team, p.cvLang)}
                  onClick={() => {
                    const line = teamSizeLine(team, p.cvLang);
                    if (line) {
                      addQuick(line);
                      Team('');
                    }
                  }}
                >
                  {t('הוספה כשורה', 'Add as a line')}
                </button>
              </div>
            )}
            {quick.length > 0 && (
              <div className="quick-lines">
                <span>
                  {t(
                    'אין כוח לכתוב? לחצו על מה שעשיתם בתפקיד, וזה יתווסף כשורה. אפשר לערוך אחר כך.',
                    'Not in the mood to write? Tap what you did in this role and it is added as a line. You can edit it later.',
                  )}
                </span>
                <div className="tag-options">
                  {quick.map((l) => (
                    <button type="button" className="btn small" key={l} onClick={() => addQuick(l)}>
                      + {l}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <section
              className="live-role-wording"
              aria-label={t('כך זה ייראה בקורות החיים', 'How this will look in your CV')}
              aria-live="polite"
            >
              <b>{t('כך זה ייראה בקורות החיים', 'How this will look in your CV')}</b>
              {allText.trim() ? (
                liveLines.length ? (
                  <ul>
                    {liveLines.map((line, i) => (
                      <li key={i}>{line.text}</li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    {t(
                      'למה המספר או התוצאה מתייחסים? הוסיפו את הפעולה שעשיתם, למשל: ניהלתי צוות של 5 עובדים.',
                      'What does the number or outcome refer to? Include the action, for example: Managed a team of 5.',
                    )}
                  </p>
                )
              ) : (
                <p className="muted">
                  {t(
                    'הנקודות יופיעו כאן בזמן שאתם כותבים.',
                    'Your points will appear here as you write.',
                  )}
                </p>
              )}
              <small>
                {isProject
                  ? t(
                      'זו טיוטה מהמילים שלכם, בלי השלמת עובדות. השורות נשמרות בקורות החיים כשתסיימו עם הפרויקט, ואפשר לערוך אותן תמיד.',
                      'A draft from your own words, with no invented facts. The lines are saved to your CV when you finish this project, and you can always edit them.',
                    )
                  : isVolunteer
                    ? t(
                        'זו טיוטה מהמילים שלכם, בלי השלמת עובדות. השורות נשמרות בקורות החיים כשתסיימו עם ההתנדבות, ואפשר לערוך אותן תמיד.',
                        'A draft from your own words, with no invented facts. The lines are saved to your CV when you finish this volunteering, and you can always edit them.',
                      )
                    : t(
                        'זו טיוטה מהמילים שלכם, בלי השלמת עובדות. השורות נשמרות בקורות החיים כשתסיימו עם התפקיד, ואפשר לערוך אותן תמיד.',
                        'A draft from your own words, with no invented facts. The lines are saved to your CV when you finish this role, and you can always edit them.',
                      )}
              </small>
            </section>
            {p.goal.role && (
              <p className="note">
                {t('הכיוון שלכם: ', 'Your target: ')}
                <b>{p.goal.role}</b>.{' '}
                {t(
                  'התמקדו באחריות ובתוצאות הרלוונטיות למשרה הזאת.',
                  'Focus on responsibilities and outcomes relevant to this role.',
                )}
              </p>
            )}
            <div className="row">
              <button className="btn" onClick={build}>
                {t('לבחירת הנקודות לקורות החיים', 'Choose the points for my CV')}
              </button>
            </div>
          </div>
          <aside className="guide-questions" aria-labelledby={`gq-${item.id}`}>
            <h3 id={`gq-${item.id}`}>{t('שאלות שיעזרו להיזכר', 'Questions to jog your memory')}</h3>
            <ul>
              {(allGuide ? guide : guide.slice(0, 3)).map((g) => (
                <li key={g.id}>
                  <details>
                    <summary>{g.question}</summary>
                    <p>
                      <span className="guide-example-label">
                        {t('לדוגמה בלבד', 'Example only')}
                      </span>
                      {g.example}
                    </p>
                  </details>
                </li>
              ))}
            </ul>
            {!allGuide && guide.length > 3 && (
              <button type="button" className="text-button" onClick={() => AllGuide(true)}>
                {t(`עוד ${guide.length - 3} שאלות`, `${guide.length - 3} more questions`)}
              </button>
            )}
          </aside>
        </div>
      ) : (
        <section className="proposal-panel">
          <h2>
            {t('נבחר 3-4 נקודות שמספרות מה תרמתם', 'Choose 3-4 points that show your contribution')}
          </h2>
          <p>
            {t(
              'פועל עשייה + מה עשיתי + תוצאה או היקף, רק אם ציינתם אותם. אפשר לבחור גם פחות - לא נשלים עובדות בשביל להגיע למספר נקודות.',
              'Action verb + what I did + outcome or scale, only when supplied. Fewer points are fine; we never fill gaps with invented facts.',
            )}
          </p>
          {draft.length ? (
            draft.map((b, i) => (
              <div key={b.id} className="story-candidate">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={selected.includes(b.id)}
                    onChange={(e) =>
                      Selected((ids) =>
                        e.target.checked ? [...ids, b.id] : ids.filter((id) => id !== b.id),
                      )
                    }
                  />
                  {t(`נקודה ${i + 1}`, `Point ${i + 1}`)}
                </label>
                <textarea
                  aria-label={t(`ניסוח נקודה ${i + 1}`, `Wording for point ${i + 1}`)}
                  value={b.text}
                  onChange={(e) =>
                    Draft(
                      (lines) =>
                        lines?.map((x) => (x.id === b.id ? { ...x, text: e.target.value } : x)) ||
                        null,
                    )
                  }
                />
                <ContractionCheck
                  quiet
                  value={b.text}
                  onReplace={(v) =>
                    Draft(
                      (lines) => lines?.map((x) => (x.id === b.id ? { ...x, text: v } : x)) || null,
                    )
                  }
                />
              </div>
            ))
          ) : (
            <p>
              {t(
                'עדיין אין תיאור שממנו אפשר לבנות נקודות. אפשר לחזור לשאלות, או להמשיך ולכתוב אחר כך.',
                'There is not enough description to build points yet. Return to the questions or continue and write later.',
              )}
            </p>
          )}
          {selected.length > 4 && (
            <p className="note">
              {t(
                'בחרתם יותר מארבע. אפשר לצמצם לנקודות הרלוונטיות ביותר. זו המלצה בלבד.',
                'More than four selected. Consider keeping the most relevant points; this is only a recommendation.',
              )}
            </p>
          )}
          <p className="selection-summary" aria-live="polite">
            {selected.length
              ? t(
                  selected.length === 1
                    ? 'נקודה אחת תיכנס לקורות החיים ותחליף את הרשימה הנוכחית של התפקיד.'
                    : `${selected.length} נקודות ייכנסו לקורות החיים ויחליפו את הרשימה הנוכחית של התפקיד.`,
                  selected.length === 1
                    ? 'One point will go into your CV and replace this role’s current list.'
                    : `${selected.length} points will go into your CV and replace this role’s current list.`,
                )
              : t(
                  'לא נבחרה נקודה. השורות הקיימות של התפקיד יישארו כמו שהן.',
                  'No point selected. This role’s existing lines stay as they are.',
                )}
          </p>
          <div className="row">
            <button
              className="btn primary"
              onClick={() => {
                if (!selected.length) {
                  Draft(null);
                  toast(
                    t(
                      'לא נוספו נקודות. השורות הקיימות נשארו.',
                      'No points added. Existing lines kept.',
                    ),
                  );
                  return;
                }
                markFresh(
                  draft
                    .filter(
                      (b) =>
                        selected.includes(b.id) &&
                        !item.bullets.some((o) => o.text.trim() === b.text.trim()),
                    )
                    .map((b) => b.text),
                );
                set((x) => {
                  x.previousBullets = structuredClone(x.bullets);
                  x.bullets = draft
                    .filter((b) => selected.includes(b.id) && b.text.trim())
                    .map((b) => ({ ...b, text: b.text.trim() }));
                });
                Draft(null);
                const first =
                  item.kind === 'work' &&
                  !p.experience.some(
                    (x) => x.id !== item.id && x.kind === 'work' && x.bullets.length,
                  );
                toast(
                  first
                    ? t(
                        'מעולה, הוספנו את התפקיד הראשון שלכם לקורות החיים. אפשר לערוך אותו בכל שלב.',
                        'Great, your first role is in your CV. You can edit it any time.',
                      )
                    : t(
                        'יפה, עוד עבודה אחת שלא נעלמה מההיסטוריה. אפשר לערוך אותה בכל שלב.',
                        'Nice, one more job that did not vanish from history. You can edit it any time.',
                      ),
                );
              }}
            >
              {selected.length
                ? t('שמירת הנקודות שנבחרו', 'Save selected points')
                : t('המשך בלי להוסיף', 'Continue without adding')}
            </button>
            <button className="btn ghost" onClick={() => Draft(null)}>
              {t('חזרה לתשובות', 'Back to answers')}
            </button>
          </div>
        </section>
      )}
      {item.previousBullets && (
        <button
          className="btn small"
          onClick={() =>
            set((x) => {
              const current = structuredClone(x.bullets);
              x.bullets = structuredClone(x.previousBullets!);
              x.previousBullets = current;
            })
          }
        >
          {t('חזרה לגרסה הקודמת של הנקודות', 'Restore the previous bullet version')}
        </button>
      )}
    </div>
  );
}
