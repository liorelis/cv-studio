import { useEffect, useRef, useState } from 'react';

type Tail = { text: string; item?: string; kind?: string; skills?: boolean };
/** Lines in the preview whose last row holds only a word or two: shortening them by a few words saves a whole row. */
function findTails(): Tail[] {
  // Several previews can be mounted (one may be hidden); measure the one that is laid out.
  const doc = [...document.querySelectorAll<HTMLElement>('.sheet .cv-doc')].find(
    (d) => d.getBoundingClientRect().width > 0,
  );
  if (!doc) return [];
  const out: Tail[] = [];
  doc
    .querySelectorAll<HTMLElement>(
      'li, p.cv-skill-group, .cv-sec-summary > p, .cv-sec-summary .cv-sec-body > p',
    )
    .forEach((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const rects = [...r.getClientRects()].filter((x) => x.width > 1);
      if (!rects.length) return;
      const tops = [...new Set(rects.map((x) => Math.round(x.top)))].sort((a, b) => a - b);
      if (tops.length < 2) return;
      const last = tops[tops.length - 1];
      const lastW = rects
        .filter((x) => Math.round(x.top) === last)
        .reduce((a, x) => a + x.width, 0);
      if (lastW > el.getBoundingClientRect().width * 0.2) return;
      const host = el.closest<HTMLElement>('[data-edit-item]');
      out.push({
        text: (el.textContent || '').trim(),
        item: host?.dataset.editItem,
        kind: host?.dataset.editKind,
        skills: el.classList.contains('cv-skill-group'),
      });
    });
  return out;
}
import { useT } from '../i18n';
import { useApp } from './controls';
import type { Profile } from '../model/types';

/** Usable height of an A4 page in the preview (1123px minus the 14mm margins), and a typical line. */
const PAGE_BODY = 1017;
const LINE = 21;
/** Smallest text scale the automatic fit may use: 11pt body becomes about 9.6pt. */
const MIN_FIT = 0.88;

type Tip = { key: string; text: string; act?: { label: string; run: () => void } };

/** Helps fit the CV on one page without shrinking the text: tighter spacing, then concrete, reversible trims. */
export function OnePage() {
  const { p, pages, update, toast } = useApp();
  const t = useT();
  const [fitting, setFitting] = useState<null | {
    spacing: Profile['design']['spacing'];
    fit?: number;
  }>(null);
  const latest = useRef(pages);
  latest.current = pages;
  const fit = p.design.fit ?? 1;
  const [tails, setTails] = useState<Tail[]>([]);
  useEffect(() => {
    const id = setTimeout(() => setTails(pages > 1.001 ? findTails() : []), 300);
    return () => clearTimeout(id);
  }, [pages, p]);
  // One step at a time: compact spacing first, then the text a little smaller, until the preview counts one page.
  useEffect(() => {
    if (!fitting) return;
    const id = setTimeout(() => {
      const before = fitting;
      const undo = () =>
        update((d) => {
          d.design.spacing = before.spacing;
          if (before.fit) d.design.fit = before.fit;
          else delete d.design.fit;
        });
      if (latest.current <= 1.001) {
        setFitting(null);
        toast(t('נכנס לעמוד אחד. אפשר לבטל.', 'It fits on one page. You can undo.'), undo);
        return;
      }
      if (p.design.spacing !== 'compact') {
        update((d) => {
          d.design.spacing = 'compact';
        });
        return;
      }
      if (fit > MIN_FIT + 0.001) {
        update((d) => {
          d.design.fit = Math.max(MIN_FIT, Math.round((fit - 0.02) * 100) / 100);
        });
        return;
      }
      setFitting(null);
      toast(
        t(
          'הגענו לגודל המינימלי שעדיין נוח לקריאה, ועדיין לא נכנס. הקיצורים למטה יסגרו את הפער.',
          'This is the smallest comfortable size and it still does not fit. The trims below will close the gap.',
        ),
        undo,
      );
    }, 220);
    return () => clearTimeout(id);
  }, [fitting, pages, fit, p.design.spacing]);
  if (pages <= 1.001)
    return p.design.fit && !fitting ? (
      <section className="one-page" aria-label={t('התאמה לעמוד אחד', 'Fit on one page')}>
        <p>
          {t(
            `הטקסט הוקטן ל-${Math.round(fit * 100)}% כדי להיכנס לעמוד אחד.`,
            `Text scaled to ${Math.round(fit * 100)}% to fit one page.`,
          )}{' '}
          <button
            type="button"
            className="text-button"
            onClick={() =>
              update((d) => {
                delete d.design.fit;
              })
            }
          >
            {t('לגודל הרגיל', 'Back to normal size')}
          </button>
        </p>
      </section>
    ) : null;
  const over = Math.max(1, Math.round(((pages - 1) * PAGE_BODY) / LINE));
  const persona = p.guide?.persona ?? '';
  const openWriting = (id: string, kind: string) =>
    update((d) => {
      const stage = kind === 'work' ? 3 : 5;
      d.guide = { stage, question: 'item-writing', item: id, edu: '', persona };
      d.step = [0, 1, 2, 3, 4, 4, 5, 6][stage];
    });
  const open = (stage: number, question: string) =>
    update((d) => {
      d.guide = { stage, question, item: '', edu: '', persona };
      d.step = [0, 1, 2, 3, 4, 4, 5, 6, 4][stage];
    });
  const hide = (id: string, name: string) => {
    update((d) => {
      const x = d.experience.find((y) => y.id === id);
      if (x) x.show = false;
    });
    toast(
      t(
        `"${name}" הוסתר מהמסמך. הוא נשמר בטיוטה.`,
        `"${name}" hidden from the CV. It stays in your draft.`,
      ),
      () =>
        update((d) => {
          const x = d.experience.find((y) => y.id === id);
          if (x) x.show = true;
        }),
    );
  };

  const tips: Tip[] = [];
  const shown = p.experience.filter((e) => e.show);
  // Names go in a bidi isolate so an English role does not scramble a Hebrew sentence.
  const label = (e: Profile['experience'][number]) =>
    `\u2068${[e.title.trim(), e.org.trim()].filter(Boolean).join(', ') || t('ללא שם', 'Untitled')}\u2069`;
  for (const e of shown) {
    const n = e.bullets.filter((b) => b.text.trim()).length;
    if (n > 4)
      tips.push({
        key: `b-${e.id}`,
        text: t(
          `בתפקיד ${label(e)} יש ${n} שורות. בדרך כלל 3-4 החזקות מספיקות.`,
          `"${label(e)}" has ${n} lines. The strongest 3-4 are usually enough.`,
        ),
        act: { label: t('לבחור שורות', 'Choose lines'), run: () => openWriting(e.id, e.kind) },
      });
  }
  if (tails.length)
    tips.unshift({
      key: 'tails',
      text: t(
        `${tails.length === 1 ? 'שורה אחת גולשת' : `${tails.length} שורות גולשות`} לשורה נוספת בגלל מילה או שתיים. קיצור קטן בכל אחת חוסך שורה שלמה: ${tails
          .slice(0, 3)
          .map(
            (x) =>
              `\u2068"${x.text.length > 48 ? x.text.slice(0, 48).replace(/\s+\S*$/, '') + '…' : x.text}"\u2069`,
          )
          .join(', ')}`,
        `${tails.length} line${tails.length === 1 ? '' : 's'} spill onto an extra row by a word or two. Trimming each a little saves a full row: ${tails
          .slice(0, 3)
          .map(
            (x) =>
              `"${x.text.length > 48 ? x.text.slice(0, 48).replace(/\s+\S*$/, '') + '…' : x.text}"`,
          )
          .join(', ')}`,
      ),
      act: tails[0].item
        ? {
            label: t('לערוך את הראשונה', 'Edit the first'),
            run: () => openWriting(tails[0].item!, tails[0].kind || 'work'),
          }
        : tails[0].skills
          ? { label: t('לכישורים', 'Go to skills'), run: () => open(8, 'skills') }
          : { label: t('לתקציר', 'Go to summary'), run: () => open(6, 'summary') },
    });
  // Older roles (not the most recent one) can print as a single paragraph instead of a bullet list.
  const condensable = shown
    .filter(
      (e) => e.kind === 'work' && !e.compact && e.bullets.filter((b) => b.text.trim()).length > 1,
    )
    .slice(1);
  if (condensable.length) {
    const e = condensable[0];
    tips.push({
      key: `c-${e.id}`,
      text: t(
        `אפשר להציג את ${label(e)} כפסקה אחת מרוכזת במקום רשימה. חוסך כמה שורות, והתוכן נשאר.`,
        `"${label(e)}" can print as one compact paragraph instead of a list. Saves a few lines; the content stays.`,
      ),
      act: {
        label: t('לשורה מרוכזת', 'Make compact'),
        run: () => {
          update((d) => {
            const x = d.experience.find((y) => y.id === e.id);
            if (x) x.compact = true;
          });
          toast(
            t(
              'התפקיד מוצג כפסקה מרוכזת. אפשר לשנות בשלב העיצוב.',
              'The role now prints as one paragraph. You can change this in Design.',
            ),
            () =>
              update((d) => {
                const x = d.experience.find((y) => y.id === e.id);
                if (x) delete x.compact;
              }),
          );
        },
      },
    });
  }
  const year = new Date().getFullYear();
  const ended = (e: Profile['experience'][number]) =>
    e.current ? year : parseInt((e.end.match(/\d{4}/) || ['0'])[0], 10);
  const old = shown.filter((e) => e.kind === 'work' && ended(e) && year - ended(e) >= 10);
  for (const e of old)
    tips.push({
      key: `o-${e.id}`,
      text: t(
        `התפקיד ${label(e)} הסתיים לפני יותר מעשר שנים. אפשר להסתיר אותו, או להשאיר שורה אחת.`,
        `"${label(e)}" ended over ten years ago. Hide it, or keep a single line.`,
      ),
      act: { label: t('להסתיר', 'Hide'), run: () => hide(e.id, label(e)) },
    });
  const extras = shown.filter((e) => ['project', 'volunteer'].includes(e.kind));
  if (extras.length > 2)
    tips.push({
      key: 'extras',
      text: t(
        `יש ${extras.length} פרויקטים והתנדבויות. כדאי להשאיר את 2 הרלוונטיים ביותר למשרה.`,
        `${extras.length} projects and volunteering entries. Keep the 2 most relevant to the role.`,
      ),
    });
  if (p.summary.trim().length > 380)
    tips.push({
      key: 'sum',
      text: t(
        'התקציר ארוך. שניים-שלושה משפטים מספיקים.',
        'The summary is long. Two or three sentences are enough.',
      ),
      act: { label: t('לקצר', 'Shorten'), run: () => open(6, 'summary') },
    });
  if (p.skills.length > 15)
    tips.push({
      key: 'sk',
      text: t(
        `יש ${p.skills.length} כישורים. 10-15 הרלוונטיים ביותר מספיקים.`,
        `${p.skills.length} skills listed. The 10-15 most relevant are enough.`,
      ),
      act: { label: t('לבחור כישורים', 'Choose skills'), run: () => open(8, 'skills') },
    });
  if (p.extra.filter((x) => x.trim()).length > 3)
    tips.push({
      key: 'ex',
      text: t(
        'בחלק "מידע נוסף" יש כמה שורות. אפשר לקצר או להשאיר רק את מה שקשור למשרה.',
        'The additional information section has several lines. Trim it to what matters for the role.',
      ),
      act: { label: t('לערוך', 'Edit'), run: () => open(5, 'extras') },
    });

  return (
    <section className="one-page" aria-label={t('להכניס לעמוד אחד', 'Fit on one page')}>
      <p>
        <b>
          {over <= 3
            ? t('כמעט בעמוד אחד.', 'Almost one page.')
            : t(
                `המסמך יוצא כ-${pages.toFixed(1)} עמודים.`,
                `The CV runs to about ${pages.toFixed(1)} pages.`,
              )}
        </b>{' '}
        {over <= 3
          ? t(
              `רק ${over === 1 ? 'שורה אחת גולשת' : `${over} שורות גולשות`} לעמוד השני. מספיק לקצר אותן, לא צריך למלא את כל העמוד.`,
              `Only ${over} line${over === 1 ? ' spills' : 's spill'} onto page 2. Trim just that; the page does not need to be full.`,
            )
          : t(
              `כדי שלא יעבור עמוד אחד, צריך לקצר בערך ${over} שורות.`,
              `To fit one page, free up about ${over} lines.`,
            )}
      </p>
      {fit <= MIN_FIT + 0.001 && (
        <p className="muted">
          {t(
            'הרווחים כבר צפופים והטקסט כבר הוקטן ל-88%. מכאן רק קיצור תוכן יעזור:',
            'Spacing is compact and the text is already at 88%. From here, only trimming content helps:',
          )}
        </p>
      )}
      {fit > MIN_FIT + 0.001 && (
        <div className="row">
          <button
            type="button"
            className="btn small primary"
            disabled={!!fitting}
            onClick={() => setFitting({ spacing: p.design.spacing, fit: p.design.fit })}
          >
            {fitting
              ? t('מתאים…', 'Fitting…')
              : t('להכניס לעמוד אחד אוטומטית', 'Fit to one page automatically')}
          </button>
        </div>
      )}
      <small>
        {t(
          'האתר מצמצם קודם את הרווחים, ואז מקטין מעט את הטקסט, עד 88%. התוכן לא משתנה.',
          'Spacing is tightened first, then the text is reduced slightly, down to 88%. Your content does not change.',
        )}
      </small>
      {tips.length > 0 && (
        <>
          {fit > MIN_FIT + 0.001 && (
            <p className="muted">
              {p.design.spacing === 'compact'
                ? t(
                    'הריווח כבר צפוף. מה שעוד אפשר לקצר:',
                    'Spacing is already compact. What else can go:',
                  )
                : t('ואם עדיין לא נכנס:', 'If it still does not fit:')}
            </p>
          )}
          <ul className="one-page-tips">
            {tips.slice(0, 6).map((x) => (
              <li key={x.key}>
                <span>{x.text}</span>
                {x.act && (
                  <button type="button" className="text-button" onClick={x.act.run}>
                    {x.act.label}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {!tips.length && p.design.spacing === 'compact' && (
        <p className="muted">
          {t(
            'אין כאן משהו ברור לקצר. אפשר לקצר שורות ארוכות לשורה אחת, או להסתיר חלק פחות רלוונטי ב"סדר החלקים".',
            'Nothing obvious to cut. Shorten long lines to one line each, or hide a less relevant section in Section order.',
          )}
        </p>
      )}
    </section>
  );
}
