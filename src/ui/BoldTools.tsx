import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import { useT } from '../i18n';
import { ContractionCheck } from './ContractionCheck';
import { useApp } from './controls';
import { displayCvText } from '../model/text';
import {
  displayOffsets,
  emphasisParts,
  honourRange,
  rebaseRanges,
  toggleEmphasis,
} from '../model/emphasis';

/** Bold for one CV text field. Offsets are in the text the CV shows, so preview, PDF and Word bold the same words. */
export function useBold(fieldKey: string, raw: string) {
  const { p, update, toast } = useApp();
  const t = useT();
  const source = displayCvText(raw);
  const style = p.emphasis?.[fieldKey];
  const ranges = rebaseRanges(source, style);
  const covered = (a: number, b: number) => b > a && ranges.some(([x, y]) => x <= a && y >= b);
  const save = (next: { source: string; ranges: [number, number][] } | undefined) =>
    update((d) => {
      d.emphasis ??= {};
      if (next && next.ranges.length) d.emphasis[fieldKey] = next;
      else delete d.emphasis[fieldKey];
    });
  /** a, b are offsets in the displayed text. */
  const toggle = (a: number, b: number) => {
    if (!(b > a) || !source.slice(a, b).trim()) {
      toast(
        t('סמנו קודם מילה או משפט, ואז לחצו B.', 'Select a word or sentence first, then press B.'),
      );
      return;
    }
    const previous = style;
    const removing = covered(a, b);
    save(toggleEmphasis(source, a, b, style ? { source, ranges } : undefined));
    toast(removing ? t('ההדגשה הוסרה', 'Bold removed') : t('הטקסט הודגש', 'Text made bold'), () =>
      save(previous),
    );
  };
  const toggleRaw = (start: number, end: number) => {
    const [a, b] = displayOffsets(raw, start, end);
    toggle(a, b);
  };
  const clear = () => {
    const previous = style;
    save(undefined);
    toast(t('כל ההדגשות בשדה הוסרו', 'All bold in this field removed'), () => save(previous));
  };
  return {
    source,
    ranges,
    has: ranges.length > 0,
    covered,
    toggle,
    toggleRaw,
    clear,
    coveredRaw: (s: number, e: number) => {
      const [a, b] = displayOffsets(raw, s, e);
      return covered(a, b);
    },
  };
}

const isBoldKey = (e: KeyboardEvent | React.KeyboardEvent) =>
  (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'b';

function BoldButton({
  onPress,
  label,
  compact,
}: {
  onPress: () => void;
  label: string;
  compact?: boolean;
}) {
  // mousedown is prevented so the selection in the field is kept when the button is pressed.
  return (
    <button
      type="button"
      className={compact ? 'bold-btn compact' : 'bold-btn'}
      aria-label={label}
      title={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPress}
    >
      <b aria-hidden="true">B</b>
      {!compact && <span>{label}</span>}
    </button>
  );
}

/** Shows the bold words as they will look in the CV, under a plain text field. */
export function BoldPreview({ fieldKey, raw }: { fieldKey: string; raw: string }) {
  const t = useT();
  const { has, source, ranges } = useBold(fieldKey, raw);
  if (!has) return null;
  return (
    <p className="bold-preview" dir="auto">
      <span className="muted">{t('במסמך: ', 'In the CV: ')}</span>
      {emphasisParts(source, { source, ranges }).map((part, i) =>
        part.bold ? <strong key={i}>{part.text}</strong> : <Fragment key={i}>{part.text}</Fragment>,
      )}
    </p>
  );
}

/** B button above (or beside) a textarea/input with the given id, plus Ctrl+B / Cmd+B inside it. */
export function BoldBar({
  fieldKey,
  raw,
  targetId,
  compact,
  children,
}: {
  fieldKey: string;
  raw: string;
  targetId: string;
  compact?: boolean;
  children?: ReactNode;
}) {
  const t = useT();
  const bold = useBold(fieldKey, raw);
  const ref = useRef(bold);
  ref.current = bold;
  const press = () => {
    const el = document.getElementById(targetId) as HTMLTextAreaElement | HTMLInputElement | null;
    if (!el) return;
    ref.current.toggleRaw(el.selectionStart ?? 0, el.selectionEnd ?? 0);
    el.focus();
  };
  useEffect(() => {
    // Listening on the document keeps working when the field re-renders or remounts.
    const onKey = (e: KeyboardEvent) => {
      const f = e.target as HTMLTextAreaElement | null;
      if (f && f.id === targetId && isBoldKey(e)) {
        e.preventDefault();
        ref.current.toggleRaw(f.selectionStart ?? 0, f.selectionEnd ?? 0);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [targetId]);
  const label = t('הדגשה (Ctrl+B)', 'Bold (Ctrl+B)');
  return (
    <div className={compact ? 'bold-bar compact' : 'bold-bar'}>
      <BoldButton onPress={press} label={compact ? label : t('הדגשה', 'Bold')} compact={compact} />
      {!compact && (
        <span className="muted bold-hint">
          {t('סמנו מילה או משפט ולחצו B, או Ctrl+B', 'Select words and press B, or Ctrl+B')}
        </span>
      )}
      {bold.has && (
        <button type="button" className="text-button" onClick={bold.clear}>
          {t('הסרת ההדגשות', 'Remove bold')}
        </button>
      )}
      {children}
    </div>
  );
}

/** A read-only CV line that shows its bold words and lets the person select text in it and press B or Ctrl+B. */
export function BoldLine({
  fieldKey,
  raw,
  className,
  actions,
  onText,
}: {
  fieldKey: string;
  raw: string;
  className?: string;
  actions?: ReactNode;
  onText?: (v: string) => void;
}) {
  const t = useT();
  const bold = useBold(fieldKey, raw);
  const ref = useRef<HTMLParagraphElement>(null);
  const live = useRef(bold);
  live.current = bold;
  const selected = (): [number, number] | null => {
    const el = ref.current,
      s = window.getSelection();
    if (!el || !s || s.isCollapsed || !s.rangeCount) return null;
    const r = s.getRangeAt(0);
    if (!el.contains(r.startContainer) || !el.contains(r.endContainer)) return null;
    const prefix = r.cloneRange();
    prefix.selectNodeContents(el);
    prefix.setEnd(r.startContainer, r.startOffset);
    const a = prefix.toString().length;
    return [a, a + r.toString().length];
  };
  const press = () => {
    const sel = selected();
    if (sel) live.current.toggle(sel[0], sel[1]);
    else live.current.toggle(0, 0);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isBoldKey(e) && selected()) {
        e.preventDefault();
        press();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const label = t('הדגשת הטקסט המסומן (Ctrl+B)', 'Bold the selected text (Ctrl+B)');
  const honour = honourRange(bold.source);
  return (
    <>
      <p ref={ref} dir="auto" className={className}>
        {emphasisParts(bold.source, { source: bold.source, ranges: bold.ranges }).map((part, i) =>
          part.bold ? (
            <strong key={i}>{part.text}</strong>
          ) : (
            <Fragment key={i}>{part.text}</Fragment>
          ),
        )}
      </p>
      <div className="row">
        <BoldButton onPress={press} label={label} compact />
        {honour && !bold.covered(honour[0], honour[1]) && (
          <button
            type="button"
            className="btn small honour-btn"
            title={t('ההישג יודגש במסמך', 'The achievement will be bold in the CV')}
            onClick={() => bold.toggle(honour[0], honour[1])}
          >
            ★ {t('הדגשת ההישג: ', 'Bold the achievement: ')}
            <bdi>{bold.source.slice(honour[0], honour[1])}</bdi>
          </button>
        )}
        {bold.has && (
          <button type="button" className="btn small ghost" onClick={bold.clear}>
            {t('הסרת ההדגשות', 'Remove bold')}
          </button>
        )}
        {actions}
      </div>
      {onText && <ContractionCheck quiet value={raw} onReplace={onText} />}
    </>
  );
}
