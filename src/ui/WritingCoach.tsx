import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import type { ExperienceItem } from '../model/types';
import { uid } from '../model/defaults';
import { confirmedTaskLines, needsDetail, polishLine, taskPrompts } from '../phrasing/coach';
import { useApp } from './controls';

export function WritingCoach({ item }: { item: ExperienceItem }) {
  const { p, update, toast } = useApp();
  const t = useT();
  const prompts = taskPrompts(item);
  const [selected, setSelected] = useState<string[]>([]);
  const [teamSize, setTeamSize] = useState('');
  const [custom, setCustom] = useState('');
  const [preview, setPreview] = useState<string[] | null>(null);
  const [expanded, setExpanded] = useState(false);
  const previewElement = useRef<HTMLDivElement>(null);
  const showingPreview = preview !== null;
  useEffect(() => {
    if (showingPreview) {
      previewElement.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      previewElement.current?.focus({ preventScroll: true });
    }
  }, [showingPreview]);
  const alreadyDetailed = !needsDetail(item);
  const rewriteNotes = !item.bullets.length ? polishLine(item.notes, p.cvLang) : null;
  const open = !alreadyDetailed || expanded;
  const saveLines = (lines: string[]) => {
    const existing = new Set(item.bullets.map((bullet) => bullet.text.trim()));
    const additions = [...new Set(lines.map((line) => line.trim()).filter(Boolean))]
      .filter((line) => !existing.has(line))
      .map((text) => ({ id: uid(), text, source: 'phrased' as const }));
    if (!additions.length) {
      toast(t('השורות האלה כבר קיימות במסמך.', 'These lines are already in your CV.'));
      return;
    }
    update((draft) => {
      const role = draft.experience.find((entry) => entry.id === item.id);
      if (role) role.bullets.push(...additions);
    });
    toast(
      t(
        'הניסוח נוסף לקורות החיים. אפשר לערוך או לבטל.',
        'Wording added to your CV. You can edit or undo.',
      ),
      () =>
        update((draft) => {
          const role = draft.experience.find((entry) => entry.id === item.id);
          if (role)
            role.bullets = role.bullets.filter(
              (bullet) => !additions.some((added) => added.id === bullet.id),
            );
        }),
    );
    setPreview(null);
    setSelected([]);
    setCustom('');
    setTeamSize('');
  };
  return (
    <section
      id={`coach-${item.id}`}
      tabIndex={-1}
      className="writing-coach"
      aria-label={t('עזרה בכתיבת הניסיון', 'Help writing your experience')}
    >
      <div className="coach-heading">
        <div>
          <span className="coach-kicker">
            {t('בואו נהפוך את זה לניסיון שאפשר להבין', 'Let’s make your experience clear')}
          </span>
          <h3>{t('מה עשיתם בפועל בתפקיד הזה?', 'What did you actually do in this role?')}</h3>
        </div>
        {alreadyDetailed && (
          <button
            className="btn small"
            type="button"
            aria-expanded={open}
            onClick={() => setExpanded(!expanded)}
          >
            {open ? t('סגירה', 'Close') : t('עוד עזרה בניסוח', 'More writing help')}
          </button>
        )}
      </div>
      {open && (
        <>
          <p>
            {t(
              'סמנו רק דברים שבאמת עשיתם. נהפוך את הבחירה לשורות שאפשר לבדוק ולערוך לפני שמוסיפים למסמך.',
              'Select only things you actually did. We will turn your choices into lines you can review and edit before adding.',
            )}
          </p>
          {rewriteNotes && (
            <div className="rewrite-offer">
              <small>{t('מהתיאור שכתבתם', 'From your description')}</small>
              <p>{rewriteNotes}</p>
              <button type="button" className="btn small" onClick={() => saveLines([rewriteNotes])}>
                {t('הוספת הניסוח הזה', 'Add this wording')}
              </button>
            </div>
          )}
          <div
            className="coach-tasks"
            role="group"
            aria-label={t('פעולות שביצעתי', 'Tasks I performed')}
          >
            {prompts.map((prompt) => (
              <button
                type="button"
                key={prompt.id}
                aria-pressed={selected.includes(prompt.id)}
                onClick={() => {
                  setSelected((current) =>
                    current.includes(prompt.id)
                      ? current.filter((id) => id !== prompt.id)
                      : [...current, prompt.id],
                  );
                  setPreview(null);
                }}
              >
                <span aria-hidden="true">{selected.includes(prompt.id) ? '✓' : '+'}</span>
                {prompt.label[p.uiLang]}
              </button>
            ))}
          </div>
          {selected.includes('team') && (
            <label className="fld">
              <span>
                {t(
                  'כמה עובדים היו בצוות שניהלתם? (לא חובה)',
                  'How many people did you manage? (optional)',
                )}
              </span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={5}
                value={teamSize}
                onChange={(event) => {
                  setTeamSize(event.target.value);
                  setPreview(null);
                }}
                placeholder={t('מספר אמיתי, אם ידוע לכם', 'A real number, if you know it')}
              />
            </label>
          )}
          <label className="fld">
            <span>
              {t('משהו אחר שעשיתם? אפשר לכתוב גם כאן', 'Did something else? Write it here')}
            </span>
            <input
              type="text"
              maxLength={600}
              value={custom}
              onChange={(event) => {
                setCustom(event.target.value);
                setPreview(null);
              }}
              placeholder={t(
                'למשל: הייתי אחראית על הזמנות מספקים',
                'For example: I was responsible for supplier orders',
              )}
            />
          </label>
          <button
            type="button"
            className="btn primary"
            disabled={!selected.length && !custom.trim()}
            onClick={() =>
              setPreview([
                ...confirmedTaskLines(prompts, selected, p.cvLang, teamSize),
                ...(custom.trim() ? [polishLine(custom, p.cvLang) ?? custom.trim()] : []),
              ])
            }
          >
            {t('הציעו לי ניסוח מהבחירה שלי', 'Suggest wording from my choices')}
          </button>
          {preview && (
            <div className="coach-preview" aria-live="polite" ref={previewElement} tabIndex={-1}>
              <h4>{t('כך זה יכול להופיע בקורות החיים', 'How this could appear in your CV')}</h4>
              <p>
                {t(
                  'אלה הפעולות שאישרתם. אפשר לשנות את הניסוח כאן לפני ההוספה.',
                  'These are the tasks you confirmed. You can edit the wording here before adding it.',
                )}
              </p>
              {preview.map((line, index) => (
                <label className="fld" key={index}>
                  <span>{t(`הצעת ניסוח ${index + 1}`, `Wording suggestion ${index + 1}`)}</span>
                  <textarea
                    rows={2}
                    value={line}
                    maxLength={600}
                    onChange={(event) =>
                      setPreview(
                        (previous) =>
                          previous?.map((value, position) =>
                            position === index ? event.target.value : value,
                          ) ?? null,
                      )
                    }
                  />
                </label>
              ))}
              <div className="row">
                <button
                  type="button"
                  className="btn primary"
                  disabled={!preview.some((line) => line.trim())}
                  onClick={() => saveLines(preview)}
                >
                  {t('מאשרים ומוסיפים לקורות החיים', 'Approve and add to my CV')}
                </button>
                <button type="button" className="btn ghost" onClick={() => setPreview(null)}>
                  {t('חזרה לבחירה', 'Back to choices')}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
