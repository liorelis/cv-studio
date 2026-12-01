import { createContext, useContext, type ReactNode } from 'react';
import type { Profile } from '../model/types';
import { UiLang } from '../i18n';
import { fieldHelp, sectionHelp, type HelpKey } from '../help';
import { Help } from './Help';

// ---------- app context ----------
export interface AppApi {
  /** Current browser draft. Legacy consumers use the short name p. */
  p: Profile;
  /** mutate a draft copy; the app saves it */
  update: (fn: (d: Profile) => void) => void;
  go: (step: number, focusId?: string) => void;
  toast: (msg: string, undo?: () => void) => void;
  pages: number;
  setPages: (n: number) => void;
  /** last navigation target; screens with collapsed parts open the matching one */
  focusReq: { id: string; n: number } | null;
  /** Prints (save as PDF) another copy of the CV, such as the version sent with an application. */
  printCv: (cv: Profile, title: string) => void;
}
export const App = createContext<AppApi | null>(null);
export function useApp(): AppApi {
  const a = useContext(App);
  if (!a) throw new Error('App context missing');
  return a;
}

// ---------- form controls ----------
interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: 'text' | 'email' | 'tel' | 'url' | 'month';
  ltr?: boolean;
  placeholder?: string;
  hint?: string;
  full?: boolean;
  area?: boolean;
  rows?: number;
  autoComplete?: string;
  required?: boolean;
}

export function Field(f: FieldProps) {
  const lang = useContext(UiLang);
  const help = fieldHelp(f.id, lang);
  const common = {
    id: f.id,
    value: f.value,
    placeholder: f.placeholder,
    dir: f.ltr ? 'ltr' : undefined,
    className: f.ltr ? 'ltr' : undefined,
    'aria-describedby': f.hint ? `${f.id}-hint` : undefined,
  };
  return (
    <div className={`fld${f.full ? ' full' : ''}`}>
      <div className="field-label">
        <label htmlFor={f.id}>
          {f.label}
          {f.required ? ' *' : ''}
        </label>
        {help && <Help label={f.label} copy={help} />}
      </div>
      {f.area ? (
        <textarea {...common} rows={f.rows ?? 3} onChange={(e) => f.onChange(e.target.value)} />
      ) : (
        <input
          {...common}
          type={f.type ?? 'text'}
          autoComplete={f.autoComplete}
          onChange={(e) => f.onChange(e.target.value)}
        />
      )}
      {f.hint && <small id={`${f.id}-hint`}>{f.hint}</small>}
    </div>
  );
}

export function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          key={o.id}
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Choice({
  on,
  onClick,
  children,
  id,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  id?: string;
}) {
  return (
    <button type="button" id={id} className="choice" aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  );
}

export function Card({
  title,
  children,
  actions,
  id,
  helpKey,
}: {
  title?: string;
  children: ReactNode;
  actions?: ReactNode;
  id?: string;
  helpKey?: HelpKey;
}) {
  const lang = useContext(UiLang);
  return (
    <section className="card" id={id}>
      {(title || actions) && (
        <div className="card-head">
          {title && (
            <div className="card-title-help">
              <h2 className="card-title">{title}</h2>
              {helpKey && <Help label={title} copy={sectionHelp(helpKey, lang)} />}
            </div>
          )}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function ScreenHead({ title, lead }: { title: string; lead?: ReactNode }) {
  return (
    <div className="screen-head">
      <h1>{title}</h1>
      {lead && <p>{lead}</p>}
    </div>
  );
}

export function StepNav({
  back,
  next,
  nextLabel,
  backLabel,
}: {
  back?: () => void;
  next?: () => void;
  nextLabel: string;
  backLabel: string;
}) {
  return (
    <div className="nav">
      {back ? (
        <button type="button" className="btn" onClick={back}>
          {backLabel}
        </button>
      ) : (
        <span />
      )}
      {next && (
        <button type="button" className="btn primary" onClick={next}>
          {nextLabel}
        </button>
      )}
    </div>
  );
}
