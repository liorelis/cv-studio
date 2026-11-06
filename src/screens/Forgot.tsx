import { useState } from 'react';
import { KIND_LABEL, useL, useT } from '../i18n';
import { newEducation, newExperience, uid } from '../model/defaults';
import type { ForgotAnswer, Profile } from '../model/types';
import { fill, tidy } from '../phrasing/phrase';
import { FORGOT_TOPICS, type ForgotTopic } from '../phrasing/rules';
import { ScreenHead, StepNav, useApp } from '../ui/controls';
import { Help } from '../ui/Help';

const splitList = (s: string) =>
  s
    .split(/[,،;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);

export function Forgot() {
  const { p, go } = useApp();
  const t = useT();
  return (
    <div className="stack narrow">
      <ScreenHead
        title={t('דברים שאולי שכחתם', 'Things you may have forgotten')}
        lead={t(
          'אנשים נוטים לשכוח דווקא את מה שהכי מעניין מגייסות. כל נושא כאן הוא רק תזכורת לבדוק, לא הנחה שעשיתם אותו. מה שלא רלוונטי, סמנו "לא".',
          'People tend to forget exactly what recruiters find most interesting. Each topic is just a prompt to check, not an assumption that you did it. Mark "No" if it doesn\'t apply.',
        )}
      />
      <div className="forgot">
        {FORGOT_TOPICS.map((tp) => (
          <Topic key={tp.id} tp={tp} a={p.forgot[tp.id]} />
        ))}
      </div>
      <StepNav
        back={() => go(3)}
        next={() => go(5)}
        backLabel={t('חזרה', 'Back')}
        nextLabel={t('המשך לכתיבה ועריכה', 'Continue to writing')}
      />
    </div>
  );
}

function preview(tp: ForgotTopic, detail: string, lang: Profile['cvLang']): string {
  return tidy(fill(tp.tpl[lang], () => detail.trim()) ?? detail, lang);
}

function Topic({ tp, a }: { tp: ForgotTopic; a?: ForgotAnswer }) {
  const { p, update, toast } = useApp();
  const t = useT();
  const l = useL();
  const [detail, setDetail] = useState(a?.detail ?? '');
  const roles = p.experience.filter((e) => e.title.trim() || e.org.trim());
  const [target, setTarget] = useState(a?.target ?? roles[0]?.id ?? '');
  const setA = (patch: Partial<ForgotAnswer>) =>
    update((d) => {
      d.forgot[tp.id] = { ...(d.forgot[tp.id] ?? { status: 'skip' }), ...patch };
    });

  const apply = () => {
    const text = detail.trim();
    if (!text) return;
    // Build new objects outside the state updater so undo refers to exactly what was added.
    const line = preview(tp, text, p.cvLang);
    const proj = { ...newExperience('project'), title: text };
    const course = { ...newEducation('course'), title: text };
    const bullet = { id: uid(), text: line, source: 'phrased' as const, origin: `f.${tp.id}` };
    const role = p.experience.find((e) => e.id === target);
    const have = new Set(p.skills.map((s) => s.toLowerCase()));
    const skills = splitList(text).filter((s) => !have.has(s.toLowerCase()));
    update((d) => {
      if (tp.mode === 'skills') d.skills.push(...skills);
      else if (tp.mode === 'project') d.experience.push(proj);
      else if (tp.mode === 'course') d.education.push(course);
      else if (role) d.experience.find((e) => e.id === role.id)?.bullets.push(bullet);
      else d.extra.push(line);
      d.forgot[tp.id] = { status: 'yes', detail: text, target, added: true };
    });
    toast(t('נוסף', 'Added'), () =>
      update((d) => {
        if (tp.mode === 'skills') d.skills = d.skills.filter((s) => !skills.includes(s));
        else if (tp.mode === 'project') d.experience = d.experience.filter((e) => e.id !== proj.id);
        else if (tp.mode === 'course') d.education = d.education.filter((e) => e.id !== course.id);
        else if (role) {
          const r = d.experience.find((e) => e.id === role.id);
          if (r) r.bullets = r.bullets.filter((y) => y.id !== bullet.id);
        } else {
          const i = d.extra.lastIndexOf(line);
          if (i >= 0) d.extra.splice(i, 1);
        }
        d.forgot[tp.id] = { status: 'yes', detail: text, target, added: false };
      }),
    );
  };

  const status = a?.status;
  return (
    <div className="ft" id={`ft-${tp.id}`}>
      <div className="ft-top">
        <div className="card-title-help">
          <b>{l(tp.text)}</b>
          <Help
            label={l(tp.text)}
            copy={{
              what: l(tp.hint),
              effect:
                tp.mode === 'skills'
                  ? t(
                      'אחרי לחיצה על הוספה, הכלים ייכנסו לסעיף כישורים.',
                      'After you click Add, these tools enter the Skills section.',
                    )
                  : tp.mode === 'course'
                    ? t(
                        'אחרי לחיצה על הוספה, ייווצר פריט בסעיף השכלה והכשרות. אפשר לערוך אותו במסך הפרטים.',
                        'After you click Add, an Education item is created. You can edit it on the details screen.',
                      )
                    : tp.mode === 'project'
                      ? t(
                          'אחרי לחיצה על הוספה, ייווצר פרויקט. במסך הניסיון תוכלו להוסיף לו תאריכים, פרטים ושורות.',
                          'After you click Add, a Project item is created. Add its dates, details and lines on the experience screen.',
                        )
                      : t(
                          'אחרי לחיצה על הוספה, שורת הניסוח תצורף לתפקיד שתבחרו, או לסעיף נוסף אם לא בחרתם תפקיד. כן לבדו אינו מוסיף דבר למסמך.',
                          'After you click Add, the line goes under your chosen role, or Additional if none is selected. Yes alone does not add anything to the document.',
                        ),
              example: tp.tpl[p.cvLang].replace('{detail}', tp.placeholder[p.cvLang]),
            }}
          />
        </div>
        <div className="row">
          <button
            type="button"
            className="btn small"
            aria-pressed={status === 'yes'}
            style={
              status === 'yes'
                ? { borderColor: 'var(--accent)', background: 'var(--accent-soft)' }
                : undefined
            }
            onClick={() => setA({ status: 'yes' })}
          >
            {t('כן', 'Yes')}
          </button>
          <button
            type="button"
            className="btn small"
            aria-pressed={status === 'no'}
            style={
              status === 'no'
                ? { borderColor: 'var(--accent)', background: 'var(--accent-soft)' }
                : undefined
            }
            onClick={() => setA({ status: 'no' })}
          >
            {t('לא', 'No')}
          </button>
          <button
            type="button"
            className="btn small ghost"
            aria-pressed={status === 'skip'}
            onClick={() => setA({ status: 'skip' })}
          >
            {t('לא בטוח/ה', 'Not sure')}
          </button>
        </div>
      </div>
      {status === 'yes' &&
        (a?.added ? (
          <div className="row">
            <span className="muted">
              ✓ {t('נוסף לקורות החיים:', 'Added to your CV:')} {a.detail}
            </span>
          </div>
        ) : (
          <>
            <span className="q-hint">{l(tp.hint)}</span>
            {tp.mode === 'line' && (
              <label className="fld">
                <span>{t('לאיזה תפקיד זה שייך?', 'Which role does it belong to?')}</span>
                <select value={target} onChange={(e) => setTarget(e.target.value)}>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {[r.title, r.org].filter(Boolean).join(' | ')} ({l(KIND_LABEL[r.kind])})
                    </option>
                  ))}
                  <option value="">
                    {t('כללי (חלק "נוסף")', 'General ("Additional" section)')}
                  </option>
                </select>
              </label>
            )}
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <input
                type="text"
                id={`ft-${tp.id}-detail`}
                value={detail}
                placeholder={l(tp.placeholder)}
                style={{ flex: 1 }}
                aria-label={l(tp.text)}
                onChange={(e) => setDetail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    apply();
                  }
                }}
              />
              <button
                type="button"
                className="btn small primary"
                disabled={!detail.trim()}
                onClick={apply}
              >
                {t('הוספה', 'Add')}
              </button>
            </div>
            {tp.mode === 'line' && detail.trim() && (
              <span className="muted">
                {t('ייכנס כך:', 'Will appear as:')} <b>{preview(tp, detail, p.cvLang)}</b>
              </span>
            )}
          </>
        ))}
    </div>
  );
}
