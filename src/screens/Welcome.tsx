import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { newProfile } from '../model/defaults';
import { backupJSON, clearProfile, parseBackup } from '../model/store';
import { safeFileName, saveFile } from '../platform';
import { Seg, useApp } from '../ui/controls';
import { defaultContent } from '../site-content';

export function Welcome() {
  const { p, update, go, toast } = useApp();
  const t = useT();
  const file = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [content, setContent] = useState(defaultContent);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/content', { signal: controller.signal })
      .then(async (response) => {
        if (response.ok) setContent({ ...defaultContent, ...(await response.json()) });
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const started = !!(p.personal.name || p.goal.role || p.experience.length || p.education.length);

  const importFile = async (selected: File) => {
    try {
      const profile = parseBackup(await selected.text());
      update((draft) => Object.assign(draft, profile));
      toast(t('הגיבוי נטען', 'Backup loaded'));
    } catch {
      toast(
        t(
          'לא הצלחנו לקרוא את הגיבוי. בחרו קובץ גיבוי שנשמר מהאתר.',
          'Could not read the backup. Choose a backup file saved from this site.',
        ),
      );
    }
  };

  return (
    <div className="welcome-page">
      <div className="welcome-hero">
        <div className="welcome-intro">
          <p className="eyebrow">{t('קורות חיים, צעד־צעד', 'Your CV, one step at a time')}</p>
          <h1>{t(content.titleHe, content.titleEn)}</h1>
          <p className="welcome-lead">
            {t(
              'כמה שאלות על מה שעשיתם, קצת סדר ועיצוב שמתאים לכם. בסוף - קורות חיים שאפשר לשלוח.',
              'A few questions about what you have done, a little organising, and a design that feels like you. Then, a CV ready to send.',
            )}
          </p>
          <div className="welcome-start">
            <div className="start-heading">
              <b>
                {started
                  ? t('הטיוטה שלכם מחכה', 'Your draft is here')
                  : t('באיזו שפה נכתוב?', 'Which language shall we use?')}
              </b>
              <span>{t('חינם. בלי הרשמה.', 'Free. No sign-up.')}</span>
            </div>
            <Seg
              label={t('שפת קורות החיים', 'CV language')}
              value={p.cvLang}
              onChange={(value) =>
                update((draft) => {
                  draft.cvLang = value;
                })
              }
              options={[
                { id: 'he', label: 'עברית' },
                { id: 'en', label: 'English' },
              ]}
            />
            <button type="button" className="btn primary start-button" onClick={() => go(1)}>
              <span>
                {started
                  ? t('ממשיכים עם הטיוטה', 'Continue your draft')
                  : t('בואו נתחיל', 'Let’s get started')}
              </span>
              <span aria-hidden="true">{t('←', '→')}</span>
            </button>
            <p className="start-hint">
              {t(
                'אפשר לעצור ולחזור. הטיוטה נשמרת במכשיר הזה.',
                'Take a break whenever you like. Your draft stays on this device.',
              )}
            </p>
            <button type="button" className="text-button" onClick={() => file.current?.click()}>
              {t('יש לכם גיבוי? טוענים אותו כאן', 'Have a backup? Load it here')}
            </button>
            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const selected = event.target.files?.[0];
                if (selected) importFile(selected);
                event.target.value = '';
              }}
            />
            {started && (
              <details className="draft-options">
                <summary>{t('אפשרויות נוספות לטיוטה', 'More draft options')}</summary>
                <div className="stack">
                  <button
                    type="button"
                    className="text-button"
                    onClick={async () => {
                      const result = await saveFile(
                        `${safeFileName(p.personal.name || 'cv')}-backup.json`,
                        backupJSON(p),
                        'application/json',
                      );
                      if (result === 'failed')
                        toast(t('לא ניתן לשמור קבצים כאן', 'Files cannot be saved here'));
                    }}
                  >
                    {t('שמירת גיבוי לקובץ', 'Save a backup file')}
                  </button>
                  {!confirmReset ? (
                    <button
                      type="button"
                      className="text-button danger"
                      onClick={() => setConfirmReset(true)}
                    >
                      {t('התחלה מחדש', 'Start over')}
                    </button>
                  ) : (
                    <div className="row">
                      <span>{t('למחוק את הטיוטה?', 'Delete this draft?')}</span>
                      <button
                        type="button"
                        className="btn small"
                        onClick={async () => {
                          await clearProfile();
                          const fresh = newProfile();
                          fresh.uiLang = p.uiLang;
                          update((draft) => Object.assign(draft, fresh));
                          setConfirmReset(false);
                        }}
                      >
                        {t('כן, למחוק', 'Yes, delete')}
                      </button>
                      <button
                        type="button"
                        className="btn ghost small"
                        onClick={() => setConfirmReset(false)}
                      >
                        {t('ביטול', 'Cancel')}
                      </button>
                    </div>
                  )}
                </div>
              </details>
            )}
          </div>
        </div>
        <div className="sample-scene">
          <p className="sample-caption">
            {t('מתשובות פשוטות, למסמך מסודר.', 'From simple answers to a clear CV.')}
          </p>
          <div className="sample-paper" lang={p.uiLang} dir={p.uiLang === 'he' ? 'rtl' : 'ltr'}>
            <div className="sample-person">
              <span className="sample-initial" aria-hidden="true">
                {t('י', 'I')}
              </span>
              <div>
                <h2>{t('ישראל ישראלי', 'Israel Israeli')}</h2>
                <p>{t('רכזת פרויקטים ותפעול', 'Project & Operations Coordinator')}</p>
              </div>
            </div>
            <p className="sample-contact">
              {t('תל אביב', 'Tel Aviv')} <span>·</span> name@example.com
            </p>
            <section>
              <h3>{t('קצת עליי', 'Profile')}</h3>
              <p>
                {t(
                  'אוהבת להפוך משימות מורכבות לתהליכים פשוטים. ניסיון בתיאום פרויקטים, עבודה עם צוותים ושיפור השירות.',
                  'Turning complex tasks into clear processes. Experience coordinating projects, working with teams and improving service.',
                )}
              </p>
            </section>
            <section>
              <h3>{t('ניסיון תעסוקתי', 'Experience')}</h3>
              <div className="sample-job">
                <b>{t('רכזת פרויקטים', 'Project Coordinator')}</b>
                <span>2023-2026</span>
              </div>
              <p className="sample-company">{t('חברה לדוגמה', 'Example Company')}</p>
              <ul>
                <li>
                  {t(
                    'תיאום בין צוותי עבודה ומעקב אחר לוחות זמנים.',
                    'Coordinated teams and tracked project schedules.',
                  )}
                </li>
                <li>
                  {t(
                    'בניית תהליך קליטה מסודר לעובדים חדשים.',
                    'Created an onboarding process for new team members.',
                  )}
                </li>
              </ul>
            </section>
            <section>
              <h3>{t('השכלה', 'Education')}</h3>
              <b>{t('תואר ראשון בניהול', 'BA in Management')}</b>
              <p>{t('המכללה האקדמית · 2019-2022', 'Academic College · 2019-2022')}</p>
            </section>
            <section>
              <h3>{t('כלים ושפות', 'Skills & languages')}</h3>
              <p>
                {t(
                  'Excel · ניהול משימות · עברית · אנגלית',
                  'Excel · Task management · Hebrew · English',
                )}
              </p>
            </section>
            <div className="sample-footnote">
              {t(
                'דוגמה להמחשה · את התוכן והעיצוב אתם בוחרים',
                'Illustrative example · Your content, your design',
              )}
            </div>
          </div>
          <span className="sample-note">
            {t('הניסיון שלכם, במילים שלכם.', 'Your experience, in your own words.')}
          </span>
        </div>
      </div>
      <section className="welcome-how" aria-labelledby="how-title">
        <h2 id="how-title">
          {t('לא צריך לדעת מאיפה להתחיל.', 'You do not have to know where to start.')}
        </h2>
        <ol>
          {[
            [
              t('נזכרים יחד', 'Remember'),
              t(
                'שאלות על העבודה, הלימודים וכל מה שעשיתם בדרך.',
                'Questions about work, studies and everything along the way.',
              ),
            ],
            [
              t('נותנים לזה מילים', 'Put it into words'),
              t(
                'בונים טיוטה מהתשובות שלכם. כל שורה נשארת לעריכה.',
                'Build a draft from your answers. Every line is yours to edit.',
              ),
            ],
            [
              t('מסדרים ושולחים', 'Make it yours'),
              t(
                'בוחרים מראה ומורידים ל־Word או שומרים כ־PDF.',
                'Choose a design, download Word or save as PDF.',
              ),
            ],
          ].map(([title, description], index) => (
            <li key={title}>
              <span className="how-number">0{index + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section className="welcome-purpose">
        <span className="eyebrow">{t('למה בנינו את זה', 'Why we built this')}</span>
        <div>
          <h2>
            {t(
              'מה שעשיתם חשוב יותר מכמה טוב אתם כותבים קורות חיים.',
              'What you have done matters more than how well you write a CV.',
            )}
          </h2>
          <p>{t(content.missionHe, content.missionEn)}</p>
          <p>{t(content.helpHe, content.helpEn)}</p>
        </div>
      </section>
    </div>
  );
}
