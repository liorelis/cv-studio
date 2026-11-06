import { BoldBar, BoldPreview } from '../ui/BoldTools';
import { ContractionCheck } from '../ui/ContractionCheck';
import { useState } from 'react';
import { EDU_LABEL, KIND_LABEL, useL, useT } from '../i18n';
import { byRecency, dateRange } from '../model/dates';
import { skillSuggestions, summaryDraft } from '../phrasing/phrase';
import { AutoText } from '../ui/AutoText';
import { Bullets } from '../ui/Bullets';
import { Card, ScreenHead, StepNav, useApp } from '../ui/controls';
import { Findings } from '../ui/Findings';
import { Preview } from '../ui/Preview';
import { SectionOrder } from '../ui/SectionOrder';
import { NextImprovements } from '../ui/NextImprovements';

export function Edit() {
  const { p, update, go } = useApp();
  const t = useT();
  const l = useL();
  const [skill, setSkill] = useState('');
  const [extra, setExtra] = useState('');
  const [draft, setDraft] = useState<string | null>(null);
  const skillSugg = skillSuggestions(p);
  const exp = [...p.experience].sort(byRecency);

  const addSkills = (raw: string) => {
    const items = raw
      .split(/[,،;\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!items.length) return;
    update((d) => {
      const have = new Set(d.skills.map((s) => s.toLowerCase()));
      for (const s of items)
        if (!have.has(s.toLowerCase())) {
          d.skills.push(s);
          have.add(s.toLowerCase());
        }
    });
    setSkill('');
  };

  return (
    <div className="stack">
      <ScreenHead
        title={t('כתיבה ועריכה', 'Write and edit')}
        lead={t(
          'לא צריך לכתוב לבד. ליד כל תפקיד תמצאו עזרה בבחירת תחומי אחריות והצעות לניסוח. רק מה שתאשרו ייכנס למסמך.',
          'You do not have to write alone. Each role has help choosing responsibilities and wording suggestions. Only what you approve enters your CV.',
        )}
      />
      <NextImprovements />
      <div className="split">
        <div className="stack">
          <Card title={t('תקציר', 'Summary')} helpKey="summary">
            <p className="note">
              {t(
                '2-3 משפטים: מי אתם מקצועית, כמה ניסיון ובמה, ומה הכי רלוונטי למשרה.',
                '2-3 sentences: who you are professionally, how much experience in what, and what is most relevant to the job.',
              )}
            </p>
            <BoldBar fieldKey="summary" raw={p.summary} targetId="summary" />
            <textarea
              id="summary"
              rows={4}
              value={p.summary}
              aria-label={t('תקציר', 'Summary')}
              onChange={(e) =>
                update((d) => {
                  d.summary = e.target.value;
                })
              }
            />
            <BoldPreview fieldKey="summary" raw={p.summary} />
            <ContractionCheck
              value={p.summary}
              onReplace={(v) =>
                update((d) => {
                  d.summary = v;
                })
              }
            />
            <div className="row">
              <button type="button" className="btn small" onClick={() => setDraft(summaryDraft(p))}>
                {t('טיוטה מתוך הנתונים שלכם', 'Draft from your data')}
              </button>
              <span className="muted">{p.summary.length} / 350</span>
            </div>
            {draft !== null && (
              <div className="sugg">
                {draft ? (
                  <span>{draft}</span>
                ) : (
                  <span>
                    {t(
                      'אין עדיין מספיק נתונים לטיוטה. הוסיפו ניסיון, השכלה או כישורים.',
                      'Not enough data yet. Add experience, education or skills.',
                    )}
                  </span>
                )}
                <p className="muted">
                  {t(
                    'הטיוטה בנויה רק מתאריכים, תפקידים וכישורים שהזנתם. הוסיפו בעצמכם את מה שמייחד אתכם.',
                    'Built only from dates, titles and skills you entered. Add what makes you stand out yourself.',
                  )}
                </p>
                <div className="row">
                  {draft && (
                    <button
                      type="button"
                      className="btn small primary"
                      onClick={() => {
                        update((d) => {
                          d.summary = draft;
                        });
                        setDraft(null);
                      }}
                    >
                      {t('שימוש בטיוטה', 'Use this draft')}
                    </button>
                  )}
                  <button type="button" className="btn small ghost" onClick={() => setDraft(null)}>
                    {t('סגירה', 'Close')}
                  </button>
                </div>
              </div>
            )}
          </Card>

          {exp.map((e) => (
            <Card
              key={e.id}
              title={[e.title, e.org].filter((s) => s.trim()).join(' | ') || l(KIND_LABEL[e.kind])}
              actions={
                <span className="row">
                  <span className="muted">{dateRange(e.start, e.end, e.current, p.uiLang)}</span>
                  <button
                    type="button"
                    className="btn ghost small"
                    onClick={() => go(3, `x-${e.id}-title`)}
                  >
                    {t('פרטים ושאלות', 'Details and questions')}
                  </button>
                </span>
              }
            >
              <label className="chk">
                <input
                  type="checkbox"
                  checked={e.show}
                  onChange={(ev) =>
                    update((d) => {
                      d.experience.find((x) => x.id === e.id)!.show = ev.target.checked;
                    })
                  }
                />
                {t('להציג בקורות החיים', 'Show on CV')}
              </label>
              {e.show && <Bullets item={e} />}
            </Card>
          ))}

          {p.education.length > 0 && (
            <Card
              title={t('השכלה', 'Education')}
              actions={
                <button type="button" className="btn ghost small" onClick={() => go(2, 'add-edu')}>
                  {t('עריכת פרטים', 'Edit details')}
                </button>
              }
            >
              {p.education.map((d) => (
                <label key={d.id} className="chk">
                  <input
                    type="checkbox"
                    checked={d.show}
                    onChange={(ev) =>
                      update((x) => {
                        x.education.find((y) => y.id === d.id)!.show = ev.target.checked;
                      })
                    }
                  />
                  {d.title || l(EDU_LABEL[d.kind])}
                  {d.institution ? ` | ${d.institution}` : ''}
                </label>
              ))}
            </Card>
          )}

          <Card title={t('כישורים', 'Skills')} helpKey="skills">
            <p className="note">
              {t(
                'רק מה שתוכלו להראות בראיון. מערכות סינון מחפשות כאן מילים מהמודעה.',
                "Only what you can demonstrate in an interview. Screening systems look for the ad's words here.",
              )}
            </p>
            <div className="chips">
              {p.skills.map((s, i) => (
                <span className="chip" key={s + i}>
                  {s}
                  <button
                    type="button"
                    aria-label={t(`הסרת ${s}`, `Remove ${s}`)}
                    onClick={() =>
                      update((d) => {
                        d.skills.splice(i, 1);
                      })
                    }
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <input
                id="skill-input"
                type="text"
                value={skill}
                style={{ flex: 1 }}
                placeholder={t(
                  'הקלידו כישור ולחצו Enter, או כמה מופרדים בפסיק',
                  'Type a skill and press Enter, or several separated by commas',
                )}
                onChange={(e) => setSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSkills(skill);
                  }
                }}
              />
              <button
                type="button"
                className="btn small"
                disabled={!skill.trim()}
                onClick={() => addSkills(skill)}
              >
                {t('הוספה', 'Add')}
              </button>
            </div>
            {skillSugg.length > 0 && (
              <div className="stack" style={{ gap: 6 }}>
                <span className="muted">
                  {t('מופיעים בתשובות שלכם:', 'Mentioned in your answers:')}
                </span>
                <div className="chips">
                  {skillSugg.map((s) => (
                    <button type="button" key={s} className="chip add" onClick={() => addSkills(s)}>
                      + {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </Card>

          <Card title={t('נוסף', 'Additional')} helpKey="extra">
            <p className="note">
              {t(
                'פרסים, פעילות, פרויקטים קטנים. רק אם זה מחזק את המועמדות.',
                'Awards, activities, small projects. Only if it strengthens your application.',
              )}
            </p>
            {p.extra.map((x, i) => (
              <div className="bullet" key={i}>
                <AutoText
                  value={x}
                  aria-label={t(`שורה ${i + 1}`, `Line ${i + 1}`)}
                  onChange={(e) =>
                    update((d) => {
                      d.extra[i] = e.target.value.replace(/\n/g, ' ');
                    })
                  }
                />
                <div className="ctl">
                  <button
                    type="button"
                    className="iconbtn"
                    aria-label={t('מחיקה', 'Delete')}
                    onClick={() =>
                      update((d) => {
                        d.extra.splice(i, 1);
                      })
                    }
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
            <div className="bullet">
              <input
                id="extra"
                type="text"
                value={extra}
                placeholder={t('שורה חדשה', 'New line')}
                onChange={(e) => setExtra(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && extra.trim()) {
                    e.preventDefault();
                    update((d) => {
                      d.extra.push(extra.trim());
                    });
                    setExtra('');
                  }
                }}
              />
              <button
                type="button"
                className="btn small"
                disabled={!extra.trim()}
                onClick={() => {
                  update((d) => {
                    d.extra.push(extra.trim());
                  });
                  setExtra('');
                }}
              >
                {t('הוספה', 'Add')}
              </button>
            </div>
          </Card>

          <Card title={t('סדר החלקים ומה להציג', 'Section order and visibility')} helpKey="order">
            <SectionOrder />
          </Card>
          <StepNav
            back={() => go(4)}
            next={() => go(6)}
            backLabel={t('חזרה', 'Back')}
            nextLabel={t('המשך לעיצוב וייצוא', 'Continue to design and export')}
          />
        </div>
        <div className="sticky-side">
          <Card>
            <Findings />
          </Card>
          <Card>
            <Preview />
          </Card>
        </div>
      </div>
    </div>
  );
}
