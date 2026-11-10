import {
  EDU_LABEL,
  FIELD_LINKS,
  LEVEL_LABEL,
  LINK_LABEL,
  LINK_LABEL_UI,
  useL,
  useT,
} from '../i18n';
import { newEducation, newLanguage, newLink } from '../model/defaults';
import type { EduKind, LangLevel, LinkType } from '../model/types';
import { Card, Field, ScreenHead, StepNav, useApp } from '../ui/controls';

const ALL_LINKS: LinkType[] = [
  'linkedin',
  'github',
  'gitlab',
  'behance',
  'dribbble',
  'kaggle',
  'portfolio',
  'website',
  'scholar',
  'other',
];

export function Details() {
  const { p, update, go, toast } = useApp();
  const t = useT();
  const l = useL();
  const linkName = (k: LinkType) => (LINK_LABEL_UI[k] ? l(LINK_LABEL_UI[k]!) : LINK_LABEL[k]);
  const suggested = (p.goal.field ? FIELD_LINKS[p.goal.field] : ['linkedin' as LinkType]).filter(
    (k) => !p.links.some((x) => x.type === k),
  );

  const addLink = (type: LinkType) => {
    const n = newLink(type);
    update((d) => {
      d.links.push(n);
    });
    setTimeout(() => document.getElementById(`ln-${n.id}`)?.focus(), 30);
  };

  return (
    <div className="stack narrow">
      <ScreenHead
        title={t('פרטים אישיים ומקצועיים', 'Personal and professional details')}
        lead={t(
          'לא נבקש גיל, תעודת זהות, מצב משפחתי, תמונה או כתובת מלאה. הם לא עוזרים בסינון ולפעמים פוגעים.',
          "We don't ask for age, ID, marital status, a photo or a full address. They don't help screening and can hurt.",
        )}
      />

      <Card title={t('איך יוצרים איתכם קשר', 'How to reach you')} helpKey="contact">
        <div className="fields">
          <Field
            id="f-name"
            label={t('שם מלא', 'Full name')}
            required
            value={p.personal.name}
            autoComplete="name"
            onChange={(v) =>
              update((d) => {
                d.personal.name = v;
              })
            }
          />
          <Field
            id="f-area"
            label={t('אזור מגורים', 'Location')}
            value={p.personal.area}
            placeholder={t('למשל: פתח תקווה או מרכז', 'e.g. Tel Aviv area')}
            hint={t('עיר או אזור מספיקים.', 'A city or region is enough.')}
            onChange={(v) =>
              update((d) => {
                d.personal.area = v;
              })
            }
          />
          <Field
            id="f-phone"
            type="tel"
            ltr
            label={t('טלפון', 'Phone')}
            required
            value={p.personal.phone}
            autoComplete="tel"
            placeholder="050-0000000"
            onChange={(v) =>
              update((d) => {
                d.personal.phone = v;
              })
            }
          />
          <Field
            id="f-email"
            type="email"
            ltr
            label={t('מייל', 'Email')}
            required
            value={p.personal.email}
            autoComplete="email"
            placeholder="name@example.com"
            onChange={(v) =>
              update((d) => {
                d.personal.email = v;
              })
            }
          />
        </div>
      </Card>

      <Card title={t('קישורים מקצועיים', 'Professional links')} helpKey="links">
        <p className="note">
          {t(
            'הקישורים יופיעו בשורת הפרטים ויהיו לחיצים ב-⁠PDF. מומלץ לתחום שלכם:',
            'Links appear in your contact line and are clickable in the PDF. Suggested for your field:',
          )}{' '}
          <b>
            {(p.goal.field ? FIELD_LINKS[p.goal.field] : ['linkedin' as LinkType])
              .map(linkName)
              .join(', ')}
          </b>
        </p>
        {p.links.map((ln) => (
          <div
            key={ln.id}
            className="fields"
            style={{ gridTemplateColumns: 'minmax(0,150px) minmax(0,1fr)' }}
          >
            <label className="fld">
              <span>{t('סוג', 'Type')}</span>
              <select
                value={ln.type}
                onChange={(e) =>
                  update((d) => {
                    d.links.find((x) => x.id === ln.id)!.type = e.target.value as LinkType;
                  })
                }
              >
                {ALL_LINKS.map((k) => (
                  <option key={k} value={k}>
                    {linkName(k)}
                  </option>
                ))}
              </select>
            </label>
            <Field
              id={`ln-${ln.id}`}
              type="url"
              ltr
              label={t('כתובת', 'URL')}
              value={ln.url}
              placeholder="linkedin.com/in/..."
              onChange={(v) =>
                update((d) => {
                  d.links.find((x) => x.id === ln.id)!.url = v;
                })
              }
            />
            <div className="row full" style={{ justifyContent: 'space-between' }}>
              <label className="chk">
                <input
                  type="checkbox"
                  checked={ln.show}
                  onChange={(e) =>
                    update((d) => {
                      d.links.find((x) => x.id === ln.id)!.show = e.target.checked;
                    })
                  }
                />
                {t('להציג בקורות החיים', 'Show on CV')}
              </label>
              <button
                type="button"
                className="btn ghost danger small"
                onClick={() => {
                  const i = p.links.findIndex((x) => x.id === ln.id);
                  update((d) => {
                    d.links.splice(i, 1);
                  });
                  toast(t('הקישור נמחק', 'Link removed'), () =>
                    update((d) => {
                      d.links.splice(i, 0, ln);
                    }),
                  );
                }}
              >
                {t('מחיקה', 'Remove')}
              </button>
            </div>
          </div>
        ))}
        <div className="chips">
          {suggested.map((k) => (
            <button type="button" key={k} className="chip add" onClick={() => addLink(k)}>
              + {linkName(k)}
            </button>
          ))}
          <button type="button" id="add-link" className="chip add" onClick={() => addLink('other')}>
            + {t('קישור אחר', 'Other link')}
          </button>
        </div>
      </Card>

      <Card title={t('השכלה והכשרות', 'Education and training')} helpKey="education">
        <p className="note">
          {t(
            'תואר, תעודה, קורס מקצועי או בגרות. ממוצע רק אם הוא גבוה ואתם בתחילת הדרך.',
            "Degree, certificate, professional course or high school. Grades only if high and you're early in your career.",
          )}
        </p>
        {p.education.map((e) => {
          const set = (fn: (x: typeof e) => void) =>
            update((d) => {
              fn(d.education.find((x) => x.id === e.id)!);
            });
          return (
            <div key={e.id} className="item">
              <div className="item-body" style={{ borderTop: 0 }}>
                <div className="fields">
                  <label className="fld">
                    <span>{t('סוג', 'Type')}</span>
                    <select
                      value={e.kind}
                      onChange={(ev) =>
                        set((x) => {
                          x.kind = ev.target.value as EduKind;
                        })
                      }
                    >
                      {(Object.keys(EDU_LABEL) as EduKind[]).map((k) => (
                        <option key={k} value={k}>
                          {l(EDU_LABEL[k])}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Field
                    id={`ed-${e.id}-title`}
                    label={t('שם התואר / התעודה', 'Degree / certificate')}
                    value={e.title}
                    placeholder={t('B.A. בכלכלה', 'B.A. in Economics')}
                    onChange={(v) =>
                      set((x) => {
                        x.title = v;
                      })
                    }
                  />
                  <Field
                    id={`ed-${e.id}-institution`}
                    label={t('מוסד', 'Institution')}
                    value={e.institution}
                    onChange={(v) =>
                      set((x) => {
                        x.institution = v;
                      })
                    }
                  />
                  <div className="fields">
                    <Field
                      id={`ed-${e.id}-start`}
                      type="month"
                      ltr
                      label={t('התחלה', 'Start')}
                      value={e.start}
                      onChange={(v) =>
                        set((x) => {
                          x.start = v;
                        })
                      }
                    />
                    <Field
                      id={`ed-${e.id}-end`}
                      type="month"
                      ltr
                      label={t('סיום / צפי', 'End / expected')}
                      value={e.end}
                      onChange={(v) =>
                        set((x) => {
                          x.end = v;
                        })
                      }
                    />
                  </div>
                  <Field
                    id={`ed-${e.id}-note`}
                    full
                    label={t('פרט בולט (לא חובה)', 'Highlight (optional)')}
                    value={e.note}
                    placeholder={t('פרויקט גמר, הצטיינות, התמחות', 'Final project, honors, major')}
                    onChange={(v) =>
                      set((x) => {
                        x.note = v;
                      })
                    }
                  />
                </div>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <label className="chk">
                    <input
                      type="checkbox"
                      checked={e.show}
                      onChange={(ev) =>
                        set((x) => {
                          x.show = ev.target.checked;
                        })
                      }
                    />
                    {t('להציג בקורות החיים', 'Show on CV')}
                  </label>
                  <button
                    type="button"
                    className="btn ghost danger small"
                    onClick={() => {
                      const i = p.education.findIndex((x) => x.id === e.id);
                      update((d) => {
                        d.education.splice(i, 1);
                      });
                      toast(t('נמחק', 'Removed'), () =>
                        update((d) => {
                          d.education.splice(i, 0, e);
                        }),
                      );
                    }}
                  >
                    {t('מחיקה', 'Remove')}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        <div className="row">
          <button
            type="button"
            id="add-edu"
            className="btn"
            onClick={() => {
              const n = newEducation('degree');
              update((d) => {
                d.education.push(n);
              });
              setTimeout(() => document.getElementById(`ed-${n.id}-title`)?.focus(), 30);
            }}
          >
            + {t('תואר או תעודה', 'Degree or certificate')}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const n = newEducation('course');
              update((d) => {
                d.education.push(n);
              });
              setTimeout(() => document.getElementById(`ed-${n.id}-title`)?.focus(), 30);
            }}
          >
            + {t('קורס או הכשרה', 'Course or training')}
          </button>
        </div>
      </Card>

      <Card title={t('שפות', 'Languages')} helpKey="languages">
        {p.languages.map((lg) => (
          <div
            key={lg.id}
            className="fields"
            style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr) auto', alignItems: 'end' }}
          >
            <Field
              id={`lg-${lg.id}`}
              label={t('שפה', 'Language')}
              value={lg.name}
              onChange={(v) =>
                update((d) => {
                  d.languages.find((x) => x.id === lg.id)!.name = v;
                })
              }
            />
            <label className="fld">
              <span>{t('רמה', 'Level')}</span>
              <select
                value={lg.level}
                onChange={(e) =>
                  update((d) => {
                    d.languages.find((x) => x.id === lg.id)!.level = e.target.value as LangLevel;
                  })
                }
              >
                {(Object.keys(LEVEL_LABEL) as LangLevel[]).map((k) => (
                  <option key={k} value={k}>
                    {LEVEL_LABEL[k][p.cvLang]}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="iconbtn"
              aria-label={t('מחיקה', 'Remove')}
              onClick={() =>
                update((d) => {
                  d.languages = d.languages.filter((x) => x.id !== lg.id);
                })
              }
            >
              ✕
            </button>
          </div>
        ))}
        <div className="row">
          <button
            type="button"
            id="add-lang"
            className="btn"
            onClick={() => {
              const n = newLanguage();
              update((d) => {
                d.languages.push(n);
              });
              setTimeout(() => document.getElementById(`lg-${n.id}`)?.focus(), 30);
            }}
          >
            + {t('שפה', 'Language')}
          </button>
          {!p.languages.length && (
            <button
              type="button"
              className="btn ghost"
              onClick={() =>
                update((d) => {
                  d.languages.push(
                    { ...newLanguage(p.cvLang === 'he' ? 'עברית' : 'Hebrew'), level: 'native' },
                    { ...newLanguage(p.cvLang === 'he' ? 'אנגלית' : 'English'), level: 'good' },
                  );
                })
              }
            >
              {t('הוספת עברית ואנגלית', 'Add Hebrew and English')}
            </button>
          )}
        </div>
      </Card>

      <StepNav
        back={() => go(1)}
        next={() => go(3)}
        backLabel={t('חזרה', 'Back')}
        nextLabel={t('המשך לניסיון', 'Continue to experience')}
      />
    </div>
  );
}
