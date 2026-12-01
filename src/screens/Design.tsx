import { useRef, useState } from 'react';
import { sectionLabel, useT } from '../i18n';
import type { SectionId } from '../model/types';
import { visibleExperience } from '../render/CvDocument';
import type { FontId, Spacing, TemplateId } from '../model/types';
import { backupJSON } from '../model/store';
import { canPrint, inAppBrowser, phoneKind, printPage, safeFileName, saveFile } from '../platform';
import {
  CV_CSS,
  CV_FONTS,
  COLOR_PRESETS,
  FONT_LABEL,
  FONT_STACK,
  TEMPLATE_LOOK,
  accentOf,
  contrastOnWhite,
  headingsBeside,
} from '../render/cvStyles';
import { buildDocx } from '../render/docx';
import { openMyJobs } from '../guided/MyJobs';
import { Card, Choice, ScreenHead, Seg, StepNav, useApp } from '../ui/controls';
import { Findings, useFindings } from '../ui/Findings';
import { OnePage } from '../ui/OnePage';
import { Preview } from '../ui/Preview';
import { SectionOrder } from '../ui/SectionOrder';
import { Feedback } from '../ui/Feedback';
import { trackUsage } from '../usage';
import { NextImprovements } from '../ui/NextImprovements';

const FONTS: FontId[] = ['assistant', 'heebo', 'rubik', 'frank', 'arial'];

/** Square-crops and shrinks a photo so it stays small enough for local drafts and exports. */
async function squarePhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const size = Math.min(360, side);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no-canvas');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(
      img,
      (img.naturalWidth - side) / 2,
      (img.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size,
    );
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A small schematic of each template: name, header rule and sections, drawn in the template's own accent. */
function TemplateThumb({ k, beside, rtl }: { k: TemplateId; beside: boolean; rtl: boolean }) {
  const a = TEMPLATE_LOOK[k].accent;
  const sec = (n: number) => (
    <div className="tt-sec" key={n}>
      <i className="tt-h" style={{ background: a }} />
      <div className="tt-body">
        <i />
        <i />
        <i className="short" />
      </div>
    </div>
  );
  if (k === 'twocol')
    return (
      <div
        className="tpl-thumb tt-twocol"
        dir={rtl ? 'rtl' : 'ltr'}
        aria-hidden="true"
        style={{ ['--tt' as string]: a }}
      >
        <div className="tt-col">
          <i className="tt-name" />
          <i className="tt-contact" />
          <i className="tt-contact" />
          <i className="tt-h" style={{ background: a }} />
          <i className="tt-contact" />
          <i className="tt-contact" />
        </div>
        <div className="tt-maincol">{[0, 1, 2].map(sec)}</div>
      </div>
    );
  return (
    <div
      className={`tpl-thumb tt-${k}${beside ? ' tt-beside' : ''}`}
      dir={rtl ? 'rtl' : 'ltr'}
      aria-hidden="true"
      style={{ ['--tt' as string]: a }}
    >
      <div className="tt-head">
        <i className="tt-name" />
        <i className="tt-contact" />
      </div>
      {[0, 1, 2].map(sec)}
    </div>
  );
}

export function Design({ guided = false }: { guided?: boolean }) {
  const { p, update, go, toast } = useApp();
  const t = useT();
  const findings = useFindings();
  const high = findings.filter((f) => f.sev === 'high').length;
  const [busy, setBusy] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const cvWord = p.cvLang === 'he' ? 'קורות חיים' : 'CV';
  // "Dana Levi CV", or just "CV" when there is no name yet (not "CV CV").
  const base = p.personal.name.trim() ? `${safeFileName(p.personal.name, 40)} ${cvWord}` : cvWord;
  // Downloading is never blocked, but an empty CV gets a clear warning first.
  const noName = !p.personal.name.trim();
  const noContent =
    !p.summary.trim() &&
    !p.experience.some((e) => e.show && (e.title.trim() || e.org.trim())) &&
    !p.education.some((e) => e.show && (e.title.trim() || e.institution.trim())) &&
    !p.skills.length;

  const [pdfNote, PdfNote] = useState<'inapp' | 'ios' | 'android' | null>(null);
  const report = (r: string) => {
    if (r === 'failed')
      toast(t('לא ניתן לשמור קבצים בתצוגה הזו', "Files can't be saved in this view"));
  };
  const pdf = async () => {
    trackUsage('export_pdf');
    if (canPrint() && inAppBrowser()) {
      PdfNote('inapp');
      return;
    }
    if (canPrint()) {
      PdfNote(phoneKind());
      printPage(base);
      return;
    }
    // Inside the Claude preview the print dialog is blocked: hand over a print-ready page instead.
    const html = `<!doctype html><html lang="${p.cvLang}" dir="${p.cvLang === 'he' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${base}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;700&family=Frank+Ruhl+Libre:wght@400;700&family=Heebo:wght@400;500;700&family=Rubik:wght@400;500;700&display=swap">
<style>@page{size:A4;margin:${p.design.fit ? '10mm' : '14mm'} 11mm}body{margin:0;background:#fff}${CV_CSS}.hint{font:14px Arial,sans-serif;background:#FFF6D6;color:#5a4800;padding:10px 14px;margin:16px auto;max-width:760px;border-radius:6px}@media print{.hint{display:none}.cv-doc{padding:0!important}}@media screen{.cv-doc{max-width:794px;margin:0 auto}}</style></head>
<body><p class="hint">${p.uiLang === 'he' ? 'לשמירה כ-⁠PDF: Ctrl+P (במק Cmd+P) ← יעד: שמירה כ-⁠PDF. ההערה הזו לא תודפס.' : "To save as PDF: Ctrl+P (Cmd+P on Mac) → Destination: Save as PDF. This note won't print."}</p>${document.querySelector('.print-root .cv-doc')?.outerHTML ?? ''}</body></html>`;
    report(await saveFile(`${base} (print).html`, html, 'text/html'));
  };
  const docx = async () => {
    trackUsage('export_word');
    setBusy(true);
    try {
      const result = await saveFile(`${base}.docx`, await buildDocx(p));
      report(result);
    } catch {
      toast(
        t('לא הצלחנו ליצור את הקובץ. נסו שוב.', 'Could not create the file. Please try again.'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <ScreenHead
        title={t('עיצוב וייצוא', 'Design and export')}
        lead={t(
          'בחרו מראה, בדקו בתצוגה המקדימה, והורידו.',
          'Pick a look, check the preview, and download.',
        )}
      />
      {!guided && <NextImprovements />}
      <div className="split">
        <div className="stack">
          <OnePage />
          <Card title={t('הורדה', 'Download')} helpKey="export">
            <p className="muted">
              {t(
                'בדיקה אחרונה לפני שקורות החיים יוצאים לעולם.',
                'One last look before your CV heads out into the world.',
              )}
            </p>
            {(noName || noContent) && (
              <div className="note empty-warning" role="status">
                <b>
                  {noName && noContent
                    ? t('קורות החיים עדיין ריקים.', 'Your CV is still empty.')
                    : noName
                      ? t('בקורות החיים עדיין אין שם.', 'Your CV has no name yet.')
                      : t(
                          'בקורות החיים עדיין אין ניסיון, השכלה או כישורים.',
                          'Your CV has no experience, education or skills yet.',
                        )}
                </b>{' '}
                {t(
                  'אפשר להוריד בכל זאת, אבל כדאי להשלים לפני ששולחים למעסיק.',
                  'You can still download it, but complete it before sending it to an employer.',
                )}
                <div className="row">
                  {noName && (
                    <button type="button" className="btn small" onClick={() => go(2, 'f-name')}>
                      {t('הוספת שם', 'Add your name')}
                    </button>
                  )}
                  {noContent && (
                    <button type="button" className="btn small" onClick={() => go(3)}>
                      {t('הוספת ניסיון', 'Add experience')}
                    </button>
                  )}
                </div>
              </div>
            )}
            {high > 0 && (
              <p className="note review-left">
                {t(
                  'יש עוד כמה המלצות בשלב הבדיקה שאפשר לעבור עליהן. אפשר גם להוריד כבר עכשיו.',
                  'There are a few more suggestions in Review you may want to check. You can also download now.',
                )}{' '}
                {p.guide && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() =>
                      update((d) => {
                        d.guide = {
                          ...(d.guide as NonNullable<typeof d.guide>),
                          stage: 6,
                          question: 'review',
                          item: '',
                          edu: '',
                        };
                        d.step = 5;
                      })
                    }
                  >
                    {t('לעבור לבדיקה', 'Go to Review')}
                  </button>
                )}
              </p>
            )}
            <div className="row">
              <button type="button" className="btn primary" onClick={pdf}>
                {t('הורדה כ-⁠PDF', 'Download PDF')}
              </button>
              <button type="button" className="btn" disabled={busy} onClick={docx}>
                {t('הורדה כ-⁠Word', 'Download Word')}
              </button>
              <button
                type="button"
                className="btn ghost"
                onClick={async () =>
                  report(
                    await saveFile(
                      `${safeFileName(p.personal.name || 'cv', 40)}-backup.json`,
                      backupJSON(p),
                      'application/json',
                    ),
                  )
                }
              >
                {t('גיבוי לקובץ', 'Backup file')}
              </button>
            </div>
            <p className="apply-hint">
              {(p.goal.jobTitle || '').trim()
                ? t(
                    `שולחים את זה ל-${p.goal.jobTitle}? סמנו שהגשתם, ויישמר עותק של הגרסה הזאת.`,
                    `Sending this to ${p.goal.jobTitle}? Mark it as applied and this version is kept.`,
                  )
                : t(
                    'רוצים לזכור לאיזו משרה שלחתם איזו גרסה? אפשר לעקוב ב"המשרות שלי".',
                    'Want to remember which version went to which job? Track it in "My jobs".',
                  )}{' '}
              <button
                type="button"
                className="text-button"
                onClick={() => openMyJobs(!!(p.goal.jobTitle || '').trim())}
              >
                {(p.goal.jobTitle || '').trim()
                  ? t('הגשתי למשרה הזאת', 'I applied to this job')
                  : t('המשרות שלי', 'My jobs')}
              </button>
            </p>
            {pdfNote && (
              <div className="pdf-note" role="status">
                {pdfNote === 'inapp' ? (
                  <>
                    <p>
                      {t(
                        'האתר נפתח בתוך אפליקציה (וואטסאפ, אינסטגרם, לינקדאין או פייסבוק), ושם אי אפשר לשמור PDF. פתחו את הקישור ב-Chrome או ב-Safari: בתפריט ⋮ או ••• בוחרים „פתיחה בדפדפן”. הטיוטה לא עוברת לבד, אז לפני כן הורידו גיבוי וטענו אותו שם, או הורידו Word עכשיו.',
                        'This page is open inside an app (WhatsApp, Instagram, LinkedIn or Facebook), which cannot save a PDF. Open the link in Chrome or Safari: in the ⋮ or ••• menu choose “Open in browser”. Your draft does not move by itself, so download a backup and load it there, or download Word now.',
                      )}
                    </p>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        navigator.clipboard
                          ?.writeText(location.origin + '/')
                          .then(() => toast(t('הקישור הועתק', 'Link copied')))
                          .catch(() => {});
                      }}
                    >
                      {t('העתקת קישור לאתר', 'Copy site link')}
                    </button>
                  </>
                ) : pdfNote === 'ios' ? (
                  <p>
                    {t(
                      'באייפון: בחלון ההדפסה לוחצים על כפתור השיתוף (ריבוע עם חץ למעלה) ← „שמירה בקבצים”. הקובץ נשמר כ-⁠PDF. אם החלון לא נפתח, פתחו את האתר ב-Safari.',
                      'On iPhone: in the print window tap Share (square with an up arrow) → “Save to Files”. It saves as a PDF. If no window opens, open the site in Safari.',
                    )}
                  </p>
                ) : (
                  <p>
                    {t(
                      'באנדרואיד: בחלון ההדפסה בוחרים למעלה „שמירה כ-⁠PDF” ולוחצים על סמל ה-⁠PDF. אם החלון לא נפתח, פתחו את האתר ב-Chrome.',
                      'On Android: in the print window choose “Save as PDF” at the top and tap the PDF icon. If no window opens, open the site in Chrome.',
                    )}
                  </p>
                )}
              </div>
            )}
            <details className="print-help">
              <summary>{t('איך שומרים PDF?', 'How do I save a PDF?')}</summary>
              <p className="muted">
                {canPrint()
                  ? t(
                      'בלחיצה על PDF ייפתח חלון הדפסה. ביעד בוחרים „שמירה כ־PDF” ולוחצים „שמירה”. אם מופיעים תאריך או כתובת אתר בשולי הדף, מבטלים את „כותרות עליונות ותחתונות”. מעדיפים בלי חלון הדפסה? הורדה כ־Word נותנת קובץ מוכן בלחיצה.',
                      'PDF opens a print window. Set the destination to “Save as PDF” and press Save. If a date or web address appears in the margins, turn off “Headers and footers”. Prefer no print window? Download Word for a ready file in one click.',
                    )
                  : t(
                      'בתצוגה הזו חלון ההדפסה חסום, לכן תקבלו קובץ מוכן להדפסה. פתחו אותו בדפדפן ושמרו כ-⁠PDF.',
                      'Printing is blocked in this view, so you get a print-ready file. Open it in a browser and save as PDF.',
                    )}
              </p>
            </details>
          </Card>
          <Card title={t('תבנית', 'Template')} helpKey="template">
            <div className="tpl-choices" role="radiogroup" aria-label={t('תבנית', 'Template')}>
              {(['modern', 'teal', 'classic', 'minimal', 'sidebar', 'twocol'] as TemplateId[]).map(
                (k) => {
                  const name =
                    k === 'classic'
                      ? 'Classic Professional'
                      : k === 'modern'
                        ? 'Modern Minimal'
                        : k === 'sidebar'
                          ? 'Side Headings'
                          : k === 'twocol'
                            ? 'Two Column'
                            : k === 'teal'
                              ? 'Teal Accent'
                              : 'Elegant Editorial';
                  const desc =
                    k === 'classic'
                      ? t('רשמי וממורכז', 'Formal, centred')
                      : k === 'modern'
                        ? t('נקי ועדכני', 'Clean and current')
                        : k === 'sidebar'
                          ? t('כותרות בטור צדדי', 'Headings in a side column')
                          : k === 'twocol'
                            ? t('פרטים וכישורים בטור צדדי', 'Details and skills in a side column')
                            : k === 'teal'
                              ? t(
                                  'ממורכז, פס צבע ליד כל כותרת',
                                  'Centred, an accent bar by each heading',
                                )
                              : t('אלגנטי, אות עם סריף', 'Elegant serif type');
                  const on = p.design.template === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      className={`tpl-choice${on ? ' on' : ''}`}
                      onClick={() =>
                        update((d) => {
                          d.design.template = k;
                          delete d.design.headings;
                        })
                      }
                    >
                      <TemplateThumb
                        k={k}
                        rtl={p.cvLang === 'he'}
                        beside={headingsBeside({ template: k, headings: p.design.headings })}
                      />
                      <b>
                        <bdi>{name}</bdi>
                      </b>
                      <small>{desc}</small>
                    </button>
                  );
                },
              )}
            </div>
            {p.design.template !== 'twocol' && (
              <div
                className="heads-toggle"
                role="group"
                aria-label={t('מיקום הכותרות', 'Heading position')}
              >
                <span>{t('כותרות החלקים', 'Section headings')}</span>
                <button
                  type="button"
                  className="btn small"
                  aria-pressed={!headingsBeside(p.design)}
                  onClick={() =>
                    update((d) => {
                      d.design.headings = 'top';
                    })
                  }
                >
                  {t('מעל החלקים', 'Above sections')}
                </button>
                <button
                  type="button"
                  className="btn small"
                  aria-pressed={headingsBeside(p.design)}
                  onClick={() =>
                    update((d) => {
                      d.design.headings = 'side';
                    })
                  }
                >
                  {t('בצד', 'Beside')}
                </button>
              </div>
            )}
            <label className="refs-toggle">
              <input
                type="checkbox"
                checked={!!p.design.icons}
                onChange={(e) =>
                  update((d) => {
                    if (e.target.checked) d.design.icons = true;
                    else delete d.design.icons;
                  })
                }
              />
              {t(
                'אייקונים ליד הטלפון, המייל והקישורים (בתצוגה וב-PDF. ב-Word בלי אייקונים)',
                'Icons next to phone, email and links (preview and PDF; Word stays without icons)',
              )}
            </label>
            <label className="refs-toggle">
              <input
                type="checkbox"
                checked={!!p.design.references}
                onChange={(e) =>
                  update((d) => {
                    if (e.target.checked) d.design.references = true;
                    else delete d.design.references;
                  })
                }
              />
              {p.cvLang === 'he'
                ? t(
                    'להוסיף בסוף: "ממליצים יינתנו לפי דרישה"',
                    'Add at the end: "ממליצים יינתנו לפי דרישה"',
                  )
                : t(
                    'להוסיף בסוף: "References available upon request"',
                    'Add at the end: "References available upon request"',
                  )}
            </label>
          </Card>
          <Card title={t('צבע', 'Colour')}>
            <div
              className="swatches"
              role="group"
              aria-label={t('צבע לשם, לכותרות ולקווים', 'Colour for name, headings and lines')}
            >
              {COLOR_PRESETS.map((c) => (
                <button
                  type="button"
                  key={c}
                  className="swatch"
                  style={{ background: c }}
                  aria-pressed={accentOf(p.design).toUpperCase() === c}
                  aria-label={c}
                  title={c}
                  onClick={() =>
                    update((d) => {
                      d.design.color = c;
                    })
                  }
                />
              ))}
              <label className="swatch swatch-custom" title={t('צבע משלכם', 'Your own colour')}>
                <span className="sr">{t('צבע משלכם', 'Your own colour')}</span>
                <input
                  type="color"
                  value={accentOf(p.design)}
                  onChange={(e) => {
                    const v = e.target.value.toUpperCase();
                    update((d) => {
                      d.design.color = v;
                    });
                  }}
                />
              </label>
            </div>
            <p className="muted">
              {t(
                'הצבע חל על השם, הכותרות והקווים. הטקסט עצמו נשאר שחור.',
                'The colour applies to your name, headings and lines. Body text stays black.',
              )}{' '}
              {p.design.color && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    update((d) => {
                      delete d.design.color;
                    })
                  }
                >
                  {t('חזרה לצבע של התבנית', 'Back to the template colour')}
                </button>
              )}
            </p>
            {contrastOnWhite(accentOf(p.design)) < 4.5 && (
              <p className="note" role="status">
                {t(
                  'הצבע בהיר, ועלול להיות קשה לקריאה או להדפסה. כדאי לבחור גוון כהה יותר.',
                  'This colour is light and may be hard to read or print. Consider a darker shade.',
                )}
              </p>
            )}
          </Card>

          {!guided && (
            <Card title={t('גופן', 'Font')} helpKey="font">
              <div className="choices">
                {(guided ? ([...CV_FONTS] as FontId[]) : FONTS).map((f) => (
                  <Choice
                    key={f}
                    on={p.design.font === f}
                    onClick={() =>
                      update((d) => {
                        d.design.font = f;
                      })
                    }
                  >
                    <span style={{ fontFamily: FONT_STACK[f], fontSize: 17 }}>{FONT_LABEL[f]}</span>
                    <small style={{ fontFamily: FONT_STACK[f] }}>
                      {t('קורות חיים · Curriculum Vitae', 'Curriculum Vitae · קורות חיים')}
                    </small>
                  </Choice>
                ))}
              </div>
              <p className="muted">
                {t(
                  'שלושת הגופנים מותקנים כמעט בכל מחשב עם Office, ולכן קובץ ה-⁠Word נראה אצל המגייסת כמו אצלכם. Aptos ו-Calibri עשויים להיראות קצת אחרת בתצוגה המקדימה אם הם לא מותקנים בדפדפן.',
                  'All three fonts come with almost every Office install, so the Word file looks the same for the recruiter. Aptos and Calibri may look slightly different in the preview if your browser lacks them.',
                )}
              </p>
            </Card>
          )}

          <Card title={t('ריווח', 'Spacing')} helpKey="spacing">
            <div id="design-spacing">
              <Seg
                label={t('ריווח', 'Spacing')}
                value={p.design.spacing}
                onChange={(v: Spacing) =>
                  update((d) => {
                    d.design.spacing = v;
                    d.design.autoFit = false;
                  })
                }
                options={[
                  { id: 'compact', label: t('צפוף', 'Compact') },
                  { id: 'normal', label: t('רגיל', 'Normal') },
                  { id: 'airy', label: t('מרווח', 'Airy') },
                ]}
              />
            </div>
          </Card>
          {p.experience.filter((e) => e.show && e.bullets.some((b) => b.text.trim())).length >
            1 && (
            <Card title={t('תפקידים בשורה מרוכזת', 'Roles as one paragraph')}>
              <p className="muted">
                {t(
                  'תפקיד מסומן יוצג כפסקה אחת: ארגון, תפקיד (שנים): השורות ברצף. חוסך מקום לתפקידים ישנים או פחות רלוונטיים.',
                  'A ticked role prints as one paragraph: Organisation, Role (years): lines in a row. Saves space for older or less relevant roles.',
                )}
              </p>
              <div className="compact-roles">
                {p.experience
                  .filter((e) => e.show && e.bullets.some((b) => b.text.trim()))
                  .map((e) => (
                    <label key={e.id}>
                      <input
                        type="checkbox"
                        checked={!!e.compact}
                        onChange={(ev) =>
                          update((d) => {
                            const x = d.experience.find((y) => y.id === e.id);
                            if (!x) return;
                            if (ev.target.checked) x.compact = true;
                            else delete x.compact;
                          })
                        }
                      />
                      <bdi>
                        {[e.title.trim(), e.org.trim()].filter(Boolean).join(', ') ||
                          t('ללא שם', 'Untitled')}
                      </bdi>
                    </label>
                  ))}
              </div>
            </Card>
          )}
          {(() => {
            // Sections whose items the user can put in their own order (e.g. the main project first).
            const kinds = p.experience.filter((x) => x.show).map((x) => x.kind);
            const lists = (
              ['projects', 'experience', 'military', 'volunteer', 'custom'] as SectionId[]
            )
              .map((s) => ({ s, items: visibleExperience(p, s) }))
              .filter((x) => x.items.length > 1);
            if (!lists.length) return null;
            const place = (items: (typeof lists)[number]['items'], from: number, to: number) =>
              update((d) => {
                const ids = items.map((x) => x.id);
                const [id] = ids.splice(from, 1);
                ids.splice(to, 0, id);
                ids.forEach((id, i) => {
                  const x = d.experience.find((y) => y.id === id);
                  if (x) x.rank = i;
                });
              });
            const byDate = (items: (typeof lists)[number]['items']) =>
              update((d) => {
                for (const it of items) {
                  const x = d.experience.find((y) => y.id === it.id);
                  if (x) delete x.rank;
                }
              });
            return (
              <Card title={t('סדר הפריטים בכל חלק', 'Order of items in each section')}>
                <p className="muted">
                  {t(
                    'כברירת מחדל הכי חדש מופיע ראשון. אפשר להזיז, למשל כדי שהפרויקט המרכזי יופיע ראשון.',
                    'By default the newest comes first. You can move items, for example to put your main project first.',
                  )}
                </p>
                {lists.map(({ s, items }) => (
                  <div className="item-order" key={s}>
                    <h3>
                      {sectionLabel(s, p.cvLang, p.customSectionTitle, p.sectionTitles, kinds)}
                    </h3>
                    <ol>
                      {items.map((e, i) => (
                        <li key={e.id}>
                          <bdi>{[e.title.trim(), e.org.trim()].filter(Boolean).join(', ')}</bdi>
                          <span className="item-order-btns">
                            <button
                              type="button"
                              className="btn ghost"
                              disabled={i === 0}
                              aria-label={t('להזיז למעלה', 'Move up')}
                              onClick={() => place(items, i, i - 1)}
                            >
                              ▲
                            </button>
                            <button
                              type="button"
                              className="btn ghost"
                              disabled={i === items.length - 1}
                              aria-label={t('להזיז למטה', 'Move down')}
                              onClick={() => place(items, i, i + 1)}
                            >
                              ▼
                            </button>
                          </span>
                        </li>
                      ))}
                    </ol>
                    {items.some((x) => typeof x.rank === 'number') && (
                      <button type="button" className="btn ghost" onClick={() => byDate(items)}>
                        {t('חזרה לסדר לפי תאריכים', 'Back to date order')}
                      </button>
                    )}
                  </div>
                ))}
              </Card>
            );
          })()}
          {!guided && (
            <Card title={t('סדר החלקים ומה להציג', 'Section order and visibility')} helpKey="order">
              <SectionOrder />
            </Card>
          )}
          <details className="more-options">
            <summary>
              {t('אפשרויות נוספות: תמונה ומשוב', 'More options: photo and feedback')}
            </summary>
            <Card title={t('תמונה (לא חובה)', 'Photo (optional)')}>
              <p className="muted">
                {t(
                  'בישראל לא מומלץ להוסיף תמונה לקורות החיים. היא תופסת מקום, ועלולה להסיט את תשומת הלב מהניסיון שלכם. כדאי להוסיף רק אם המשרה מבקשת במפורש, למשל בחלק מההתמחויות.',
                  'In Israel a CV photo is not recommended. It takes space and can draw attention away from your experience. Add one only if the job explicitly asks for it, as some internships do.',
                )}
              </p>
              <div className="row photo-row">
                {p.personal.photo && (
                  <img
                    className="photo-thumb"
                    src={p.personal.photo}
                    alt={t('התמונה שבחרתם', 'Your chosen photo')}
                  />
                )}
                <button type="button" className="btn" onClick={() => photoInput.current?.click()}>
                  {p.personal.photo
                    ? t('החלפת התמונה', 'Replace photo')
                    : t('הוספת תמונה בכל זאת', 'Add a photo anyway')}
                </button>
                {p.personal.photo && (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() =>
                      update((d) => {
                        delete d.personal.photo;
                      })
                    }
                  >
                    {t('הסרת התמונה', 'Remove photo')}
                  </button>
                )}
                <input
                  ref={photoInput}
                  hidden
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    try {
                      const photo = await squarePhoto(f);
                      update((d) => {
                        d.personal.photo = photo;
                      });
                    } catch {
                      toast(
                        t(
                          'לא הצלחנו לקרוא את התמונה. נסו קובץ JPG או PNG.',
                          'We could not read that image. Try a JPG or PNG file.',
                        ),
                      );
                    }
                  }}
                />
              </div>
              <p className="muted">
                {t(
                  'התמונה נחתכת לריבוע ונשמרת רק במכשיר שלכם.',
                  'The photo is cropped to a square and saved only on your device.',
                )}
              </p>
            </Card>
            <Feedback />
          </details>
          {!guided && (
            <StepNav
              back={() => go(5)}
              backLabel={t('חזרה לעריכה', 'Back to editing')}
              nextLabel=""
            />
          )}
        </div>
        {!guided && (
          <div className="sticky-side">
            <Card>
              <Preview />
            </Card>
            <Card>
              <Findings />
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
