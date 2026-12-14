import { EmphasisTools } from './EmphasisTools';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { CvDocument } from '../render/CvDocument';
import { useApp } from './controls';
import { SectionOrder } from './SectionOrder';
import { nextPageFit } from '../model/page-fit';
import { printedPageCount } from '../model/pagination';

// A4 at 96dpi: 794 x 1123 px. Print margins are 14mm top/bottom (≈53px), so
// each printed page holds about 1017px of content.
const PAGE_W = 794;
const MARGIN = 53;

export function Preview() {
  const { p, pages, setPages, update } = useApp();
  // Fitting to one page also narrows the top and bottom margins to 10mm (38px), as in the PDF and Word.
  const margin = p.design.fit ? 38 : MARGIN;
  // A few pixels of safety: printers round line heights up, so a page filled to the last pixel spills.
  const contentH = 1123 - margin * 2 - 4;
  const t = useT();
  const wrap = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(false);
  const [clean, setClean] = useState(false);
  const [scale, setScale] = useState(0.5);
  const [h, setH] = useState(1123);
  const [cutKey, setCuts] = useState('');

  useEffect(() => {
    const mobile = window.matchMedia('(max-width:760px)');
    const sync = () => setZoom(mobile.matches);
    sync();
    mobile.addEventListener('change', sync);
    return () => mobile.removeEventListener('change', sync);
  }, []);

  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    let active = true;
    setFontsReady(false);
    void document.fonts.ready.then(() => {
      if (active) setFontsReady(true);
    });
    return () => {
      active = false;
    };
  }, [p.design.template, p.cvLang]);

  useLayoutEffect(() => {
    const shown = sheet.current?.firstElementChild as HTMLElement | null;
    const real = measure.current?.firstElementChild as HTMLElement | null;
    // A display:none preview has zero-height content. It must never publish a fake one-page count.
    // Measure the fixed-width print copy even while the phone is showing its reading view.
    if (!shown || !real?.offsetHeight || !fontsReady || document.fonts.status !== 'loaded') return;
    // Count pages on a hidden copy without preview placeholders (empty-role bars, empty sections),
    // so the count matches the PDF. Page-break lines are drawn on the visible copy.
    const simulate = (el: HTMLElement) => {
      const full = el.offsetHeight;
      // Simulate the printer: a line or a heading that does not fit moves to the next page,
      // and a heading always stays with the first line under it. Works the same in RTL and LTR,
      // since only vertical positions are measured.
      const base = el.getBoundingClientRect();
      const k = base.height / (full || 1) || 1;
      // Sections that the template keeps whole on one page (Modern: summary, skills, languages, extra) move as one block.
      const whole = el.classList.contains('modern')
        ? '.cv-sec-summary,.cv-sec-skills,.cv-sec-languages,.cv-sec-extra'
        : '';
      const blocks = Array.from(
        el.querySelectorAll<HTMLElement>(
          '.cv-head,.cv-sec>h2,.cv-company-name,.cv-item-head,.cv-note,.cv-doc li,.cv-para,.cv-inline,.cv-sec>p,.cv-sec-body>p,.cv-compact,.cv-refs' +
            (whole ? ',' + whole : ''),
        ),
      )
        .filter((b) => !whole || b.matches(whole) || !b.closest(whole))
        .map((b) => {
          const r = b.getBoundingClientRect();
          return {
            top: (r.top - base.top) / k,
            bottom: (r.bottom - base.top) / k,
            keep: b.matches('.cv-sec>h2,.cv-company-name,.cv-item-head'),
            tail: b.matches('li:last-child') && b.previousElementSibling?.tagName === 'LI',
          };
        })
        .filter((b) => b.bottom > b.top)
        .sort((a, b) => a.top - b.top);
      const cuts: number[] = [];
      let start = margin;
      let end = start + contentH;
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (b.bottom <= end + 1) continue;
        let cut = b.top;
        // Never leave the last line of a role alone at the top of a new page: take the line before it too.
        if (b.tail && i > 0 && blocks[i - 1].top > start) cut = blocks[i - 1].top;
        for (
          let j = blocks.findIndex((x) => x.top >= cut) - 1;
          j >= 0 && blocks[j].keep && blocks[j].top > start && cut - blocks[j].bottom < 40;
          j--
        )
          cut = blocks[j].top;
        if (cut <= start + 1) cut = end;
        cuts.push(cut);
        start = cut;
        end = start + contentH;
        while (b.bottom > end + 1) {
          cuts.push(end);
          start = end;
          end = start + contentH;
        }
      }
      const bottom = blocks.length ? Math.max(...blocks.map((b) => b.bottom)) : full - margin;
      const n = blocks.length
        ? cuts.length + Math.max(0, bottom - start) / contentH
        : Math.max(0, full - margin * 2) / contentH;
      return { n, cuts, full };
    };
    const view = simulate(shown);
    const n = simulate(real).n;
    setPages(n);
    setCuts(n > 1.001 ? view.cuts.map((c) => Math.round(c)).join(',') : '');
    setH(Math.max(1123, Math.ceil(view.full)));
    // Use this render's actual print copy, never the previous global page count.
    // Hidden previews must not drive layout. Wait for fonts before trusting the measurement.
    if (
      !real?.offsetHeight ||
      !wrap.current?.clientWidth ||
      !fontsReady ||
      document.fonts.status !== 'loaded'
    )
      return;
    const next = nextPageFit(p.design, n);
    if (!next) return;
    const timer = setTimeout(() => {
      update((draft) => {
        if (draft.updatedAt !== p.updatedAt) return;
        Object.assign(draft.design, next);
      });
    }, 220);
    return () => clearTimeout(timer);
  });
  useEffect(() => {
    const w = wrap.current;
    if (!w) return;
    const fit = () => setScale(zoom ? 1 : w.clientWidth / PAGE_W);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(w);
    return () => ro.disconnect();
  }, [zoom]);

  // Clicking a role or study in the preview opens it for editing.
  const openEditor = (e: { target: EventTarget | null; preventDefault: () => void }) => {
    if (window.getSelection()?.toString().trim()) return;
    const el = (e.target as HTMLElement | null)?.closest?.(
      '[data-edit-item],[data-edit-edu],[data-edit-section]',
    ) as HTMLElement | null;
    if (!el) return;
    e.preventDefault();
    const item = el.dataset.editItem;
    const edu = el.dataset.editEdu;
    const kind = el.dataset.editKind;
    update((d) => {
      const persona = d.guide?.persona ?? '';
      if (item) {
        const stage = kind === 'work' ? 3 : 5;
        d.guide = { stage, question: 'item-title', item, edu: '', persona };
        d.step = [0, 1, 2, 3, 4, 4, 5, 6][stage];
      } else if (edu) {
        d.guide = { stage: 4, question: 'edu-title', item: '', edu, persona };
        d.step = 4;
      }
      // Summary, skills, languages and the header open their own question too.
      else if (el.dataset.editSection) {
        const target: Record<string, [number, string]> = {
          summary: [6, 'summary'],
          skills: [8, 'skills'],
          languages: [8, 'languages'],
          extra: [5, 'extras'],
          contact: [2, 'contact'],
        };
        const go = target[el.dataset.editSection];
        if (go) {
          d.guide = { stage: go[0], question: go[1], item: '', edu: '', persona };
          d.step = [0, 1, 2, 3, 4, 4, 5, 6, 4][go[0]];
        }
      }
    });
    window.dispatchEvent(new Event('cv-studio:edit'));
  };
  const cutList = cutKey ? cutKey.split(',').map(Number) : [];
  return (
    <div className={`pv${zoom ? ' zoomed' : ''}${clean ? ' clean-view' : ''}`}>
      <div className="pv-bar">
        <b>{t('תצוגה מקדימה', 'Preview')}</b>
        <span className="pages">
          <span className="pv-lang">
            {p.cvLang === 'he' ? t('מסמך בעברית', 'Hebrew CV') : t('מסמך באנגלית', 'English CV')}{' '}
            ·{' '}
          </span>
          {scale > 0.05 && (
            <span className="pv-scale">
              {t(`גודל ${Math.round(scale * 100)}%`, `${Math.round(scale * 100)}% size`)} ·{' '}
            </span>
          )}
          <span
            className="pv-page-count"
            role="status"
            aria-live="polite"
            data-page-count={printedPageCount(pages)}
          >
            {printedPageCount(pages) === 1
              ? t('עמוד אחד', 'One page')
              : t(`${printedPageCount(pages)} עמודים`, `${printedPageCount(pages)} pages`)}
          </span>
        </span>
      </div>
      <p className="muted pv-tip">
        {t(
          'לחצו על כל חלק במסמך, כמו תקציר, תפקיד או כישורים, כדי לפתוח אותו לעריכה בצד.',
          'Click any part of the CV, such as the summary, a role or skills, to edit it on the side.',
        )}
      </p>
      {pages > 1 && pages % 1 > 0 && pages % 1 < 0.15 && p.guide?.stage !== 7 && (
        <p className="note page-tail">
          {t(
            `בעמוד ${Math.ceil(pages)} יש רק מעט תוכן. אפשר לחסוך עמוד: לקצר כמה שורות או כישורים, או לבחור ריווח „צפוף” בשלב העיצוב.`,
            `Page ${Math.ceil(pages)} has very little on it. To save a page, trim a few lines or skills, or choose Compact spacing in Design.`,
          )}
        </p>
      )}
      <div className="pv-actions">
        <details className="order-panel">
          <summary>{t('סדר החלקים ומה להציג', 'Section order and visibility')}</summary>
          <div className="order-panel-body">
            <SectionOrder />
            <small>
              {t(
                'אפשר לשנות בכל שלב. השינוי מופיע מיד במסמך.',
                'Change it at any stage. The CV updates straight away.',
              )}
            </small>
          </div>
        </details>
        <button className="btn small" aria-pressed={clean} onClick={() => setClean(!clean)}>
          {clean ? t('הצגת הסימונים', 'Show marks') : t('הצגה נקייה', 'Clean view')}
        </button>
        <button className="btn small" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
          <span className="mobile-only">
            {zoom ? t('עמוד מלא', 'Fit page') : t('קריאה נוחה', 'Reading view')}
          </span>
          <span className="desktop-only">
            {zoom
              ? t('התאמה לחלון', 'Fit to window')
              : t('גודל אמיתי (100%)', 'Actual size (100%)')}
          </span>
        </button>
        <EmphasisTools />
      </div>
      {p.cvLang === 'en' &&
        /[א-ת]/.test(
          [
            p.summary,
            p.goal.role,
            ...p.experience.flatMap((e) => [e.title, e.org, ...e.bullets.map((b) => b.text)]),
          ].join(' '),
        ) && (
          <p className="note">
            {t(
              'נבחר מסמך באנגלית, אבל חלק מהתוכן עדיין בעברית. בחירת שפה משנה כותרות וכיווניות בלבד. יש לתרגם או לערוך את הטקסט לפני שליחה.',
              'Some content is still in Hebrew. Language selection changes headings and direction only. Translate or edit your text before sending.',
            )}{' '}
            <button
              className="text-button"
              onClick={() =>
                update((d) => {
                  d.cvLang = 'he';
                })
              }
            >
              {t('החזרת המסמך לעברית', 'Switch document to Hebrew')}
            </button>
          </p>
        )}
      {zoom && (
        <p className="zoom-hint">
          <span className="desktop-zoom-hint">
            {t(
              'אפשר לגלול בתוך המסמך לצדדים ולמטה.',
              'Scroll sideways and down within the document.',
            )}
          </span>
          <span className="mobile-reading-hint">
            {t(
              'הטקסט מותאם למסך. ב„עמוד מלא” אפשר לראות את סידור הדף להורדה.',
              'Text fits your screen. Choose Fit page to see the download layout.',
            )}
          </span>
        </p>
      )}
      <div
        className="reading-document"
        onClick={openEditor}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') openEditor(e);
        }}
      >
        <CvDocument profile={p} preview />
      </div>
      <div className="pv-measure" ref={measure} aria-hidden="true">
        <CvDocument profile={p} />
      </div>
      <div
        className="preview-scroll"
        dir={p.cvLang === 'he' ? 'rtl' : 'ltr'}
        tabIndex={0}
        aria-label={t('מסמך קורות החיים, אפשר לגלול בהגדלה', 'CV document, scroll when enlarged')}
      >
        <div className="sheet-wrap" ref={wrap} style={{ height: h * scale }}>
          <div
            className="sheet"
            ref={sheet}
            style={{ transform: `scale(${scale})`, minHeight: h }}
            onClick={openEditor}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') openEditor(e);
            }}
          >
            <CvDocument profile={p} preview />
            {cutList.map((top, k) => (
              <div className="pbreak" key={k} style={{ top }}>
                <span
                  style={
                    p.cvLang === 'he' ? { left: 8, right: 'auto' } : { right: 8, left: 'auto' }
                  }
                >
                  {t(`כאן מתחיל עמוד ${k + 2}`, `Page ${k + 2} starts here`)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
