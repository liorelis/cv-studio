import { useState, type CSSProperties } from 'react';
import { useT } from '../i18n';
import { useApp } from './controls';
import { TEMPLATE_LOOK } from '../render/cvStyles';
import type { LineStyle } from '../model/types';

const OPTIONS: LineStyle[] = ['star', 'bar', 'tint', 'semibold', 'color', 'underline'];

/** "Highlight line": six looks with a live sample in the template's colour. Separate from word bold; the text is untouched. */
export function LineStyleMenu({
  text,
  value,
  onChange,
}: {
  text: string;
  value?: LineStyle;
  onChange: (v: LineStyle | undefined) => void;
}) {
  const { p, toast } = useApp();
  const t = useT();
  const [open, Open] = useState(false);
  const look = TEMPLATE_LOOK[p.design.template] ?? TEMPLATE_LOOK.classic;
  const label: Record<LineStyle, string> = {
    star: t('כוכב עדין', 'Subtle star'),
    bar: t('פס צד', 'Side bar'),
    tint: t('רקע עדין', 'Soft background'),
    semibold: t('שורה מודגשת', 'Semibold line'),
    color: t('צבע טקסט', 'Text colour'),
    underline: t('קו תחתון', 'Underline'),
  };
  const sample = text.length > 46 ? `${text.slice(0, 46).replace(/\s+\S*$/, '')}…` : text;
  const set = (v: LineStyle | undefined) => {
    const before = value;
    onChange(v);
    Open(false);
    toast(
      v
        ? t(`השורה מודגשת: ${label[v]}`, `Line highlighted: ${label[v]}`)
        : t('הדגשת השורה הוסרה', 'Line highlight removed'),
      () => onChange(before),
    );
  };
  return (
    <div className="line-style">
      <button
        type="button"
        className={`btn small${value ? ' on' : ''}`}
        aria-expanded={open}
        onClick={() => Open(!open)}
      >
        {value ? `✦ ${label[value]}` : t('הדגשת שורה', 'Highlight line')}
      </button>
      {open && (
        <div
          className="line-style-panel"
          role="group"
          aria-label={t('סגנון הדגשת השורה', 'Line highlight style')}
        >
          <div
            className="line-style-options cv-doc"
            style={
              {
                '--cv-accent': look.accent,
                '--cv-font': look.font,
                '--s': '1',
                padding: 0,
                background: 'transparent',
              } as CSSProperties
            }
          >
            {OPTIONS.map((o) => (
              <button
                type="button"
                key={o}
                className="line-style-option"
                aria-pressed={value === o}
                onClick={() => set(o)}
              >
                <b>{label[o]}</b>
                <ul aria-hidden="true">
                  <li className={`hl-${o}`}>
                    <span dir="auto">{sample}</span>
                  </li>
                </ul>
              </button>
            ))}
          </div>
          <p className="muted">
            {t(
              'הצבע נלקח מהתבנית. "שורה מודגשת" תופיע ב-⁠Word כהדגשה מלאה (Bold), כי ל-⁠Word אין משקל ביניים.',
              'The colour comes from the template. "Semibold line" appears as full bold in Word, which has no in-between weight.',
            )}
          </p>
          <div className="row">
            {value && (
              <button type="button" className="btn small ghost" onClick={() => set(undefined)}>
                {t('הסרת ההדגשה', 'Remove highlight')}
              </button>
            )}
            <button type="button" className="btn small ghost" onClick={() => Open(false)}>
              {t('סגירה', 'Close')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
