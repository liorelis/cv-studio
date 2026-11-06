import { useRef, useState } from 'react';
import { sectionLabel, useT } from '../i18n';
import type { SectionId } from '../model/types';
import { useApp } from './controls';

/** Reorder sections (drag, or arrows from the keyboard), switch them on or off, and rename their CV heading. */
export function SectionOrder() {
  const { p, update, toast } = useApp();
  const t = useT();
  const used = p.experience.some((x) => x.kind === 'custom') || !!p.customSectionTitle;
  const order = p.design.order;
  const [editing, Editing] = useState<SectionId | null>(null);
  const [draft, Draft] = useState('');
  const [drag, Drag] = useState<{ from: number; over: number } | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const moveTo = (from: number, to: number) => {
    if (from === to) return;
    update((d) => {
      const [s] = d.design.order.splice(from, 1);
      d.design.order.splice(to, 0, s);
    });
  };
  const toggle = (s: SectionId, on: boolean) =>
    update((d) => {
      d.design.hidden = on ? d.design.hidden.filter((x) => x !== s) : [...d.design.hidden, s];
    });
  const kinds = p.experience.filter((x) => x.show).map((x) => x.kind);
  const cvTitle = (s: SectionId) =>
    sectionLabel(s, p.cvLang, p.customSectionTitle, p.sectionTitles, kinds);
  const defaultTitle = (s: SectionId) =>
    sectionLabel(s, p.cvLang, p.customSectionTitle, undefined, kinds);
  const saveTitle = (s: SectionId) => {
    const value = draft.trim().slice(0, 60);
    const previous = p.sectionTitles?.[s];
    update((d) => {
      const titles = { ...(d.sectionTitles || {}) };
      if (value && value !== defaultTitle(s)) titles[s] = value;
      else delete titles[s];
      d.sectionTitles = Object.keys(titles).length ? titles : undefined;
    });
    Editing(null);
    if ((previous || '') !== (value && value !== defaultTitle(s) ? value : ''))
      toast(t('הכותרת עודכנה במסמך', 'Heading updated in the CV'), () =>
        update((d) => {
          const titles = { ...(d.sectionTitles || {}) };
          if (previous) titles[s] = previous;
          else delete titles[s];
          d.sectionTitles = Object.keys(titles).length ? titles : undefined;
        }),
      );
  };
  // Pointer events cover mouse, touch and pen with one code path.
  const rowAt = (y: number) => {
    const rows = [...(list.current?.querySelectorAll<HTMLElement>('[data-order-index]') || [])];
    let best = drag?.over ?? 0;
    for (const r of rows) {
      const box = r.getBoundingClientRect();
      if (y >= box.top && y <= box.bottom) best = Number(r.dataset.orderIndex);
    }
    if (rows.length && y < rows[0].getBoundingClientRect().top)
      best = Number(rows[0].dataset.orderIndex);
    if (rows.length && y > rows[rows.length - 1].getBoundingClientRect().bottom)
      best = Number(rows[rows.length - 1].dataset.orderIndex);
    return best;
  };
  return (
    <div className="order" ref={list}>
      <p className="muted order-help">
        {t(
          'גררו חלק בעזרת הידית כדי לשנות את הסדר. אפשר גם לשנות את הכותרת שתופיע במסמך.',
          'Drag a section by its handle to reorder it. You can also rename the heading shown in the CV.',
        )}
      </p>
      {order.map((s, i) => {
        if (s === 'custom' && !used) return null;
        const on = !p.design.hidden.includes(s);
        const custom = !!p.sectionTitles?.[s];
        return (
          <div
            key={s}
            data-order-index={i}
            className={`order-row${on ? '' : ' off'}${drag?.from === i ? ' dragging' : ''}${drag && drag.over === i && drag.from !== i ? (drag.from < i ? ' drop-after' : ' drop-before') : ''}`}
          >
            <button
              type="button"
              className="drag-handle"
              aria-label={t(`גרירה: ${cvTitle(s)}`, `Drag: ${cvTitle(s)}`)}
              title={t('גררו כדי לשנות סדר', 'Drag to reorder')}
              onPointerDown={(e) => {
                e.preventDefault();
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                Drag({ from: i, over: i });
              }}
              onPointerMove={(e) => {
                if (drag) Drag({ ...drag, over: rowAt(e.clientY) });
              }}
              onPointerUp={() => {
                if (drag) moveTo(drag.from, drag.over);
                Drag(null);
              }}
              onPointerCancel={() => Drag(null)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowUp' && i > 0) {
                  e.preventDefault();
                  moveTo(i, i - 1);
                }
                if (e.key === 'ArrowDown' && i < order.length - 1) {
                  e.preventDefault();
                  moveTo(i, i + 1);
                }
              }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <g fill="currentColor">
                  <circle cx="5" cy="3" r="1.4" />
                  <circle cx="11" cy="3" r="1.4" />
                  <circle cx="5" cy="8" r="1.4" />
                  <circle cx="11" cy="8" r="1.4" />
                  <circle cx="5" cy="13" r="1.4" />
                  <circle cx="11" cy="13" r="1.4" />
                </g>
              </svg>
            </button>
            <input
              type="checkbox"
              id={`sec-${s}`}
              checked={on}
              onChange={(e) => toggle(s, e.target.checked)}
              aria-label={t(`להציג במסמך: ${cvTitle(s)}`, `Show in CV: ${cvTitle(s)}`)}
            />
            {editing === s ? (
              <form
                className="order-rename"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveTitle(s);
                }}
              >
                <input
                  autoFocus
                  dir="auto"
                  value={draft}
                  maxLength={60}
                  placeholder={defaultTitle(s)}
                  aria-label={t('כותרת החלק במסמך', 'Section heading in the CV')}
                  onChange={(e) => Draft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') Editing(null);
                  }}
                />
                <button type="submit" className="btn small primary">
                  {t('שמירה', 'Save')}
                </button>
                <button type="button" className="btn small ghost" onClick={() => Editing(null)}>
                  {t('ביטול', 'Cancel')}
                </button>
              </form>
            ) : (
              <label htmlFor={`sec-${s}`} dir="auto">
                {cvTitle(s)}
                {custom && (
                  <small className="muted">
                    {' '}
                    ({t('במקום', 'instead of')} {defaultTitle(s)})
                  </small>
                )}
              </label>
            )}
            {editing !== s && (
              <span className="order-actions">
                <button
                  type="button"
                  className="iconbtn"
                  aria-label={t(`שינוי הכותרת ${cvTitle(s)}`, `Rename ${cvTitle(s)}`)}
                  title={t('שינוי הכותרת במסמך', 'Rename heading')}
                  onClick={() => {
                    Draft(cvTitle(s));
                    Editing(s);
                  }}
                >
                  ✎
                </button>
                <button
                  type="button"
                  className="iconbtn"
                  disabled={i === 0}
                  aria-label={t('העברה למעלה', 'Move up')}
                  onClick={() => moveTo(i, i - 1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="iconbtn"
                  disabled={i === order.length - 1}
                  aria-label={t('העברה למטה', 'Move down')}
                  onClick={() => moveTo(i, i + 1)}
                >
                  ↓
                </button>
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
