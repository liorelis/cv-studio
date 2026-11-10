import { useEffect, useState } from 'react';
import { useT } from '../i18n';
import { useApp } from './controls';
import { emphasisFields, rawToShown, setFieldText, toggleEmphasis } from '../model/emphasis';
import { ContractionCheck } from './ContractionCheck';
export function EmphasisTools() {
  const { p, update, toast } = useApp(),
    t = useT();
  const fields = emphasisFields(p);
  const [open, Open] = useState(false),
    [key, Key] = useState('');
  const [selection, Selection] = useState<{
    key: string;
    source: string;
    start: number;
    end: number;
  } | null>(null);
  const field = fields.find((x) => x.key === key) || fields[0];
  const valid =
    selection &&
    field &&
    selection.key === field.key &&
    selection.source === field.text &&
    selection.end > selection.start
      ? selection
      : null;
  const active =
    !!valid &&
    p.emphasis?.[valid.key]?.source === valid.source &&
    p.emphasis[valid.key].ranges.some(([a, b]) => a <= valid.start && b >= valid.end);
  useEffect(() => {
    const capture = () => {
      const s = window.getSelection();
      if (!s || s.isCollapsed || !s.rangeCount) return;
      const r = s.getRangeAt(0);
      const node = r.commonAncestorContainer;
      const el = (
        node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement
      ) as Element | null;
      const field = el?.closest<HTMLElement>('[data-cv-field]');
      if (
        !field ||
        !field.closest('.preview-scroll,.reading-document') ||
        !field.contains(r.startContainer) ||
        !field.contains(r.endContainer)
      )
        return;
      const prefix = r.cloneRange();
      prefix.selectNodeContents(field);
      prefix.setEnd(r.startContainer, r.startOffset);
      const start = prefix.toString().length;
      const source = field.textContent || '';
      Key(field.dataset.cvField || '');
      Selection({
        key: field.dataset.cvField || '',
        source,
        start,
        end: start + r.toString().length,
      });
      Open(true);
    };
    document.addEventListener('selectionchange', capture);
    return () => document.removeEventListener('selectionchange', capture);
  }, []);
  const apply = () => {
    if (!valid) return;
    const previous = p.emphasis?.[valid.key];
    const style = toggleEmphasis(valid.source, valid.start, valid.end, previous);
    update((d) => {
      d.emphasis ??= {};
      if (style.ranges.length) d.emphasis[valid.key] = style;
      else delete d.emphasis[valid.key];
    });
    toast(t('ההדגשה עודכנה', 'Emphasis updated'), () =>
      update((d) => {
        d.emphasis ??= {};
        if (previous) d.emphasis[valid.key] = previous;
        else delete d.emphasis[valid.key];
      }),
    );
  };
  return (
    <section
      className="emphasis-tools"
      aria-label={t('הדגשת מילים במסמך', 'Emphasize text in the CV')}
    >
      <button type="button" className="btn small" aria-expanded={open} onClick={() => Open(!open)}>
        {t('הדגשת מילים במסמך', 'Emphasize words')}
      </button>
      {open && (
        <div className="emphasis-panel">
          <p>
            {t(
              'בחרו קטע וסמנו בו את המילים הרצויות. אפשר גם לסמן ישירות במסמך. ההדגשה נשמרת ומופיעה גם ב-⁠PDF וב-⁠Word.',
              'Choose a passage and select words, or select them directly in the CV. Emphasis is saved and included in PDF and Word.',
            )}
          </p>
          {field ? (
            <>
              <label className="fld">
                <span>{t('באיזה קטע להדגיש?', 'Which passage?')}</span>
                <select
                  value={field.key}
                  onChange={(e) => {
                    Key(e.target.value);
                    Selection(null);
                  }}
                >
                  {fields.map((x) => (
                    <option value={x.key} key={x.key}>
                      {x.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="fld">
                <span>
                  {t(
                    'אפשר לערוך כאן את הנוסח, ולסמן מילים להדגשה',
                    'Edit the wording here, and select words to emphasize',
                  )}
                </span>
                <textarea
                  dir="auto"
                  rows={4}
                  value={field.raw}
                  onChange={(e) => {
                    const v = e.target.value;
                    update((d) => setFieldText(d, field.key, v));
                    Selection(null);
                  }}
                  onSelect={(e) => {
                    const el = e.currentTarget;
                    const [a, b] = rawToShown(field.raw, el.selectionStart, el.selectionEnd);
                    Selection({ key: field.key, source: field.text, start: a, end: b });
                  }}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
                      e.preventDefault();
                      apply();
                    }
                  }}
                />
              </label>
              <ContractionCheck
                quiet
                value={field.raw}
                onReplace={(v) => update((d) => setFieldText(d, field.key, v))}
              />
              <label className="fld">
                <span>
                  {t('או כתבו את המילים המדויקות להדגשה', 'Or type the exact words to emphasize')}
                </span>
                <input
                  type="text"
                  dir="auto"
                  placeholder={t(
                    'למשל: המשפט שחשוב לכם להבליט',
                    'For example: a phrase you want to highlight',
                  )}
                  onChange={(e) => {
                    const value = e.target.value;
                    const start = field.text.indexOf(value);
                    Selection(
                      value && start >= 0
                        ? { key: field.key, source: field.text, start, end: start + value.length }
                        : null,
                    );
                  }}
                />
              </label>
              <small>
                {t(
                  'בהקלדת מילים יודגש המופע הראשון שלהן בקטע. לסימון מופע אחר אפשר לבחור אותו בתיבה שמעל.',
                  'Typing targets the first occurrence in the passage. Select in the box above to target another occurrence.',
                )}
              </small>
              {valid && (
                <p className="emphasis-selection">
                  {t('נבחר: ', 'Selected: ')}
                  <bdi>{valid.source.slice(valid.start, valid.end)}</bdi>
                </p>
              )}
              <div className="row">
                <button
                  type="button"
                  className="btn"
                  aria-pressed={active}
                  disabled={!valid}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={apply}
                >
                  <b>B</b>{' '}
                  {active
                    ? t('ביטול ההדגשה בסימון', 'Remove bold from selection')
                    : t('הדגשת הטקסט המסומן', 'Bold selected text')}
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={!p.emphasis?.[field.key]}
                  onClick={() => {
                    const previous = p.emphasis?.[field.key];
                    update((d) => {
                      if (d.emphasis) delete d.emphasis[field.key];
                    });
                    toast(t('ההדגשות בקטע הוסרו', 'Passage emphasis cleared'), () =>
                      update((d) => {
                        d.emphasis ??= {};
                        if (previous) d.emphasis[field.key] = previous;
                      }),
                    );
                  }}
                >
                  {t('ניקוי ההדגשות בקטע', 'Clear passage emphasis')}
                </button>
              </div>
              <small>
                {t(
                  'שינוי כאן משנה גם את השורה עצמה. ההדגשה נשמרת על המילים שנשארו.',
                  'Edits here change the line itself. Bold stays on the words that remain.',
                )}
              </small>
            </>
          ) : (
            <p>
              {t(
                'הוסיפו תקציר או תיאור תפקיד כדי להדגיש בו מילים.',
                'Add a summary or role description to emphasize words.',
              )}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
