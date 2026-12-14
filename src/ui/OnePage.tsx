import { useEffect, useState } from 'react';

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
import { minAutoFit } from '../model/page-fit';

/** Usable height of an A4 page in the preview (1123px minus the 14mm margins), and a typical line. */
const PAGE_BODY = 1017;
const LINE = 21;
type Tip = { key: string; text: string; act?: { label: string; run: () => void } };

/** One-page preference and optional, explicitly chosen content edits. */
export function OnePage() {
  const { p, pages, update, toast } = useApp();
  const t = useT();
  const fit = p.design.fit ?? 1;
  const minFit = minAutoFit(p.design.template);
  const [tails, setTails] = useState<Tail[]>([]);
  useEffect(() => {
    const id = setTimeout(() => setTails(pages > 1.001 ? findTails() : []), 300);
    return () => clearTimeout(id);
  }, [pages, p]);
  const control = (
    <section className="one-page" aria-label={t('התאמה לעמוד אחד', 'Fit on one page')}>
      <label>
        <input
          type="checkbox"
          checked={p.design.autoFit !== false}
          onChange={(e) => {
            const enabled = e.target.checked;
            update((d) => {
              d.design.autoFit = enabled;
              if (!enabled) {
                delete d.design.fit;
                d.design.spacing = 'normal';
              }
            });
          }}
        />{' '}
        {t('התאמה אוטומטית לעמוד אחד', 'Automatically fit to one page')}
      </label>
      <p className="muted">
        {t(
          'קודם מצמצמים רווחים ושוליים, ואז מקטינים מעט את הטקסט, אבל לא פחות מ-10 נקודות. שום תוכן לא נמחק. אם עדיין לא נכנס, משאירים יותר מעמוד אחד ומראים מה אפשר לקצר.',
          'Spacing and margins are tightened first, then text is reduced slightly, never below 10pt. No content is removed. If it still does not fit, additional pages are kept and you see what could be shortened.',
        )}
      </p>
      {fit < 1 && (
        <small>
          {t(
            `גודל הטקסט כרגע: ${Math.round(fit * 100)}% מהמקור.`,
            `Current text size: ${Math.round(fit * 100)}% of the original.`,
          )}
        </small>
      )}
    </section>
  );
  if (pages <= 1.001) return control;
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
    <>
      {control}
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
        {p.design.autoFit !== false && fit <= minFit + 0.001 && (
          <p className="muted">
            {t(
              'הגענו לגבול ההתאמה ששומר על טקסט קריא. המסמך ימשיך לעמוד נוסף, וכל התוכן נשמר. אפשר לקצר ידנית לפי ההמלצות.',
              'The readable fitting limit has been reached. The CV continues onto another page with all content intact. You can shorten it manually using the suggestions.',
            )}
          </p>
        )}
        {tips.length > 0 && (
          <>
            {fit > minFit + 0.001 && (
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
    </>
  );
}
