// CV document styles. Kept as a string so the same CSS is used for the on-screen
// preview, the browser's print-to-PDF, and the standalone HTML export.

import type { FontId, Spacing } from '../model/types';

export const FONT_STACK: Record<FontId, string> = {
  assistant: "'Assistant', Arial, Helvetica, sans-serif",
  heebo: "'Heebo', Arial, Helvetica, sans-serif",
  rubik: "'Rubik', Arial, Helvetica, sans-serif",
  frank: "'Frank Ruhl Libre', 'Times New Roman', serif",
  arial: 'Arial, Helvetica, sans-serif',
  // Office fonts: Word uses them directly; the browser preview/PDF falls back to a metric-compatible font when missing.
  aptos: "Aptos, 'Aptos Display', Calibri, Carlito, Arial, sans-serif",
  calibri: 'Calibri, Carlito, Arial, sans-serif',
};
export const FONT_LABEL: Record<FontId, string> = {
  assistant: 'Assistant',
  heebo: 'Heebo',
  rubik: 'Rubik',
  frank: 'Frank Ruhl Libre',
  arial: 'Arial',
  aptos: 'Aptos',
  calibri: 'Calibri',
};
export const SPACING_SCALE: Record<Spacing, number> = { compact: 0.78, normal: 1, airy: 1.25 };

/** The three styles: each template sets its own colour and font, used by preview, PDF and Word alike. */
export const TEMPLATE_LOOK = {
  classic: { accent: '#1B365D', font: 'Arial, Helvetica, sans-serif', word: 'Arial' },
  modern: {
    accent: '#1F4E79',
    font: "Aptos, Calibri, 'Segoe UI', Arial, sans-serif",
    word: 'Aptos',
  },
  /** Centred header, teal accents, a teal bar beside each heading (Calibri). */
  teal: {
    accent: '#2A8A8C',
    font: "Calibri, Carlito, 'Segoe UI', Arial, sans-serif",
    word: 'Calibri',
  },
  minimal: { accent: '#6B1D2F', font: "Georgia, 'Times New Roman', serif", word: 'Georgia' },
  twocol: { accent: '#2D4A6B', font: 'Arial, Helvetica, sans-serif', word: 'Arial' },
  sidebar: {
    accent: '#1A3F7A',
    font: "Calibri, Carlito, 'Segoe UI', Arial, sans-serif",
    word: 'Calibri',
  },
} as const;
/** The colour actually used: the person's choice, otherwise the template's. */
export const accentOf = (d: { template: keyof typeof TEMPLATE_LOOK; color?: string }) =>
  d.color && /^#[0-9a-fA-F]{6}$/.test(d.color)
    ? d.color
    : (TEMPLATE_LOOK[d.template] ?? TEMPLATE_LOOK.classic).accent;
/** Headings in a side column: chosen explicitly, or the Side Headings template's default. */
export const headingsBeside = (d: { template: string; headings?: 'top' | 'side' }) =>
  d.template !== 'twocol' && (d.headings ? d.headings === 'side' : d.template === 'sidebar');
/** Two Column: these sections sit in the side column with the name and contact details; the rest fill the main column. */
export const SIDE_SECTIONS = ['skills', 'languages', 'extra'];
/** Two Column: when the main column is long (many work lines), education moves to the side column
 * too, so the side column does not end halfway down the page with empty space under it. */
export function sideSectionsFor(p: {
  experience: { show: boolean; bullets: { text: string }[] }[];
  education: { show: boolean }[];
}): string[] {
  const lines = p.experience
    .filter((e) => e.show)
    .reduce((n, e) => n + 1 + e.bullets.filter((b) => b.text.trim()).length, 0);
  const edu = p.education.filter((e) => e.show).length;
  return lines > 12 && edu > 0 && edu <= 3 ? [...SIDE_SECTIONS, 'education'] : SIDE_SECTIONS;
}
/** Side Headings: the heading column is as wide as the longest word in the headings (11pt bold), so the text starts right after it. */
export function sideColumnPt(labels: string[], fit = 1): number {
  const w = (ch: string) =>
    /[A-Z0-9]/.test(ch) ? 0.66 : /[\u0590-\u05FF]/.test(ch) ? 0.6 : /[a-z]/.test(ch) ? 0.6 : 0.4;
  const longest = Math.max(
    0,
    ...labels
      .flatMap((l) => l.toUpperCase().split(/\s+/))
      .map((word) => [...word].reduce((a, ch) => a + w(ch), 0)),
  );
  return Math.round(Math.min(150, Math.max(58, longest * 11 * fit + 6)));
}
/** Ready colours for the design step; all dark enough to read on white. */
export const COLOR_PRESETS = [
  '#1B365D',
  '#007ACC',
  '#6B1D2F',
  '#000000',
  '#2E4A62',
  '#1D6B6B',
  '#2F5D3A',
  '#5F5389',
];
/** Contrast against white (WCAG), for a gentle warning on very light colours. */
export function contrastOnWhite(hex: string): number {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return 1.05 / (L + 0.05);
}
/** Name and heading colours offered in the design step. */
export const INK = { black: '#000000', bluegray: '#2E4A62' } as const;
/** Fonts offered in the design step: safe on any computer that opens the Word file. */
export const CV_FONTS = ['arial', 'aptos', 'calibri'] as const;
export const ACCENTS = ['#1F3A5F', '#1D6B6B', '#7A2E3A', '#2F5D3A', '#3A3F45', '#8A5A12'];

const CV_CSS_RAW = `
.cv-doc{font-family:var(--cv-font);color:#000;background:#fff;font-size:var(--cv-body,11pt);line-height:1.42;padding:14mm 11mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.cv-doc *{box-sizing:border-box}
.cv-doc a{color:inherit;text-decoration:none}
.cv-head{margin-bottom:calc(10pt*var(--s))}
.cv-name{font-size:var(--cv-name,22pt);font-weight:700;line-height:1.12;margin:0}
.cv-target{font-size:12.5pt;color:#4f4f4f;margin-top:2pt}
.cv-contact{font-size:9.5pt;margin-top:6pt;display:flex;flex-wrap:wrap;gap:2pt 0;color:#2b2b2b}
.cv-sep{color:#9aa3ac;padding:0 7pt}
.cv-sec{margin-top:calc(12pt*var(--s))}
.cv-sec>h2{font-size:var(--cv-h,10.5pt);font-weight:700;letter-spacing:.08em;text-transform:uppercase;margin:0 0 calc(6pt*var(--s));padding-bottom:2pt;break-after:avoid;page-break-after:avoid}
.cv-item{margin-bottom:calc(8pt*var(--s))}
.cv-item-head,.cv-company-name{break-after:avoid;page-break-after:avoid}
.cv-doc li,.cv-note{break-inside:avoid;page-break-inside:avoid}
.cv-doc li:last-child:not(:first-child){break-before:avoid;page-break-before:avoid}
.cv-item:last-child{margin-bottom:0}
.cv-item-head{display:flex;justify-content:space-between;align-items:baseline;gap:12pt}
.cv-item-title{min-width:0}
.cv-company-name{font:inherit;font-weight:700;margin:9pt 0 5pt;break-after:avoid}
.cv-company-group>.cv-item{padding-inline-start:10pt;border-inline-start:1pt solid #d6d6d6}
/* Role title first, dates at the far end of the same line: the usual CV layout, no gap in the middle */
.cv-work-head{justify-content:space-between;gap:12pt}
.cv-doc .cv-work-head .cv-dates{order:2;flex:0 0 auto;color:#111}
.cv-work-head .cv-item-title{order:1;flex:1}
.cv-item-title b{font-weight:700}
.cv-dates{white-space:nowrap;color:#5c5c5c;font-size:9.5pt;font-variant-numeric:tabular-nums}
.cv-doc ul{margin:calc(3pt*var(--s)) 0 0;padding-inline-start:1.15em}
.cv-doc .cv-para{margin:calc(3pt*var(--s)) 0 0}.cv-doc .cv-paras .cv-para+.cv-para{margin-top:calc(5pt*var(--s))}
/* A new workplace starts with a light rule and a little air, so it is clear where the previous one ends. */
.cv-doc .cv-new-company{margin-top:calc(5pt*var(--s));padding-top:calc(7pt*var(--s));border-top:1px solid #dfe3e8}
.cv-doc .cv-compact+.cv-compact.cv-new-company{margin-top:calc(3pt*var(--s));padding-top:0;border-top:0}
.cv-doc li{margin-bottom:calc(2pt*var(--s))}/* An English line inside a Hebrew CV keeps its own direction, so its full stop and brackets land in the right place. Alignment stays with the document. */.cv-doc[dir=rtl] li,.cv-doc[dir=rtl] .cv-para,.cv-doc[dir=rtl] .cv-compact p,.cv-doc[dir=rtl] .cv-note,.cv-doc[dir=rtl] .cv-sec-summary p{unicode-bidi:plaintext;text-align:right}
.cv-doc p{margin:0}
.cv-note{color:#3c3c3c;margin-top:1pt}
.cv-skills-groups{display:block}
.cv-doc p.cv-skill-group{line-height:1.5;overflow-wrap:anywhere}
.cv-doc p.cv-skill-group+p.cv-skill-group{margin-top:5pt}
.cv-skill-group strong{font-weight:700}
.cv-inline{display:flex;flex-wrap:wrap;gap:2pt 0}
.cv-placeholder{color:#b5b5b5}

.cv-doc.classic .cv-head{text-align:center}
.cv-doc.classic .cv-contact{justify-content:center}
.cv-doc.classic .cv-sec>h2{border-bottom:1px solid var(--cv-accent);color:var(--cv-accent)}
.cv-doc.classic .cv-name{color:var(--cv-accent)}
.cv-doc.classic .cv-name{letter-spacing:.01em}

.cv-doc.modern{color:#1d1d1f;line-height:1.4;orphans:3;widows:3}
/* Header: the name leads; one hairline under the header, nothing else decorative. */
.cv-doc.modern .cv-head{border-bottom:.75pt solid #cfd5dc;padding-bottom:calc(8pt*var(--s));margin-bottom:calc(12pt*var(--s))}
.cv-doc.modern .cv-name{color:var(--cv-name-color,#111827);font-size:var(--cv-name,24pt);font-weight:700;letter-spacing:-.01em;line-height:1.08}
.cv-doc.modern .cv-target{font-size:12pt;color:var(--cv-accent);font-weight:600;margin-top:3pt}
.cv-doc.modern .cv-contact{font-size:9.5pt;color:#4b5563;margin-top:5pt}
.cv-doc.modern .cv-sep{color:#b8c0ca;padding:0 6pt}
/* Sections: weight, size and colour carry the hierarchy. */
.cv-doc.modern .cv-sec{margin-top:calc(14pt*var(--s))}
.cv-doc.modern .cv-sec>h2{color:var(--cv-accent);font-size:var(--cv-h,11pt);font-weight:700;letter-spacing:.09em;margin-bottom:calc(6pt*var(--s));padding-bottom:0}
/* Roles: organisation bold, role clear but lighter, dates grey at the far end. */
.cv-doc.modern .cv-item{margin-bottom:calc(9pt*var(--s))}
.cv-doc.modern .cv-item-title b{font-weight:400;color:#1d1d1f}
.cv-doc.modern .cv-org{font-weight:700;color:#111827}
.cv-doc.modern .cv-dash{color:#9aa3ad}
.cv-doc.modern .cv-role{font-weight:600;color:#1f2937}
.cv-doc.modern .cv-doc .cv-dates,.cv-doc.modern .cv-dates,.cv-doc.modern .cv-work-head .cv-dates{color:#6b7280;font-size:9.5pt}
.cv-doc.modern .cv-note{color:#4b5563}
.cv-doc.modern ul{margin-top:calc(3pt*var(--s))}
.cv-doc.modern li{margin-bottom:calc(1.5pt*var(--s))}
/* Several roles at one company: company once, roles stacked under it to show progression. */
.cv-doc.modern .cv-company-name{font-size:11pt;color:#111827;margin:calc(9pt*var(--s)) 0 calc(4pt*var(--s))}
.cv-doc.modern .cv-company-group>.cv-item{border-inline-start:1pt solid color-mix(in srgb,var(--cv-accent) 30%,#fff);padding-inline-start:9pt;margin-bottom:calc(6pt*var(--s))}
/* Education: degree, institution, dates and details clearly apart. */
.cv-doc.modern .cv-sec-education .cv-item-title>span{color:#374151}
/* Skills: compact category lines, readable lists. */
.cv-doc.modern p.cv-skill-group{line-height:1.45}
.cv-doc.modern p.cv-skill-group strong{color:#111827}
.cv-doc.modern p.cv-skill-group+p.cv-skill-group{margin-top:3pt}
/* Page breaks: a role keeps its first two lines; short sections stay whole; no line split across pages. */
.cv-doc.modern .cv-item ul li:nth-child(2){break-before:avoid;page-break-before:avoid}
.cv-doc.modern .cv-sec-summary,.cv-doc.modern .cv-sec-skills,.cv-doc.modern .cv-sec-languages,.cv-doc.modern .cv-sec-extra{break-inside:avoid;page-break-inside:avoid}
.cv-doc.modern .cv-company-name{break-after:avoid;page-break-after:avoid}

.cv-doc.minimal .cv-head{margin-bottom:calc(20pt*var(--s));text-align:start}
/* Minimal keeps its airy gaps, but they follow the spacing choice like every other template, so Compact and fitting work here too. */
.cv-doc.minimal .cv-sec{margin-top:calc(20pt*var(--s))}
.cv-doc.minimal .cv-name{color:var(--cv-accent);font-size:var(--cv-name,26pt);font-weight:700;letter-spacing:.01em}
.cv-doc.minimal .cv-sec>h2{border:0;border-bottom:.5pt solid var(--cv-accent);color:var(--cv-accent);letter-spacing:.14em;font-weight:700}
.cv-doc.minimal .cv-dates{font-style:italic}.cv-doc .cv-compact p{margin:0}.cv-doc .cv-compact+.cv-compact{margin-top:calc(3pt*var(--s))}
.cv-doc.minimal .cv-item{margin-bottom:calc(12pt*var(--s))}
.cv-doc li.hl-star{list-style:none}
.cv-doc li.hl-star::before{content:'✦';color:var(--cv-accent);display:inline-block;width:1.15em;margin-inline-start:-1.15em;font-size:.85em;speak:never}
.cv-doc li.hl-bar{border-inline-start:2pt solid var(--cv-accent);padding-inline-start:5pt}
.cv-doc li.hl-tint{background:color-mix(in srgb,var(--cv-accent) 9%,#fff);border-radius:2pt;padding-inline:3pt}
.cv-doc li.hl-semibold{font-weight:600}
.cv-doc li.hl-color{color:var(--cv-accent)}
.cv-doc li.hl-underline>span{text-decoration:underline;text-underline-offset:2pt;text-decoration-thickness:.6pt}
/* Side headings: heading in a narrow column beside its content, thick rule under the header, thin rules between sections */
.cv-doc.sidebar{font-size:var(--cv-body,10.5pt);line-height:1.3}
.cv-doc.sidebar .cv-head{border-bottom:2.5pt solid var(--cv-accent);padding-bottom:calc(6pt*var(--s));margin-bottom:0}
.cv-doc.sidebar .cv-name{color:var(--cv-accent);font-size:var(--cv-name,26pt);font-weight:700;letter-spacing:-.01em;line-height:1.05}
.cv-doc.sidebar .cv-target{color:#1f1f1f;font-weight:700;font-size:12pt;margin-top:3pt}
.cv-doc.sidebar .cv-contact{font-size:10pt;color:#1f1f1f;margin-top:4pt}
.cv-doc.sidebar .cv-sep{padding:0 6pt;color:#1f1f1f}
.cv-doc.sidebar .cv-sep::after{content:'|'}.cv-doc.sidebar .cv-sep{font-size:0}.cv-doc.sidebar .cv-sep::after{font-size:10pt}
.cv-doc.sidebar .cv-sec>h2{color:var(--cv-accent);font-size:var(--cv-h,11pt);letter-spacing:0;line-height:1.15}
.cv-doc.sidebar .cv-dates{font-weight:700;color:#1f1f1f}
/* Roles under one employer are indented with a line, so it is clear they belong to it. */.cv-doc.sidebar .cv-company-group>.cv-item{border:0;border-inline-start:1pt solid color-mix(in srgb,var(--cv-accent) 35%,#fff);padding-inline-start:9pt}
.cv-doc.sidebar .cv-item{margin-bottom:calc(5pt*var(--s))}.cv-doc.sidebar .cv-company-name{margin:0 0 3pt}.cv-doc.sidebar li{margin-bottom:1pt}
.cv-doc.sidebar:not(.heads-side) .cv-sec{margin-top:0;border-top:.75pt solid var(--cv-accent);padding:calc(6pt*var(--s)) 0}
.cv-doc.sidebar:not(.heads-side) .cv-head+.cv-sec{border-top:0}
.cv-doc.sidebar:not(.heads-side) .cv-sec>h2{border:0;padding:0;margin:0 0 calc(4pt*var(--s))}
/* Headings beside the sections, any template: one grid, the heading column as wide as the longest heading word */
.cv-doc.heads-side{display:grid;grid-template-columns:min-content 1fr;align-content:start}
.cv-doc.heads-side>.cv-head{grid-column:1/-1}
.cv-doc.heads-side .cv-sec{display:contents}
.cv-doc.heads-side .cv-sec>h2,.cv-doc.heads-side .cv-sec-body{border:0;border-top:.75pt solid var(--cv-accent);padding-top:calc(6pt*var(--s));padding-bottom:calc(6pt*var(--s));margin:0}
.cv-doc.heads-side .cv-sec>h2{grid-column:1;align-self:start;padding-inline-end:8pt;padding-inline-start:0;break-after:auto;page-break-after:auto}
.cv-doc.heads-side .cv-sec-body{grid-column:2;min-width:0}
.cv-doc.heads-side .cv-head+.cv-sec>h2,.cv-doc.heads-side .cv-head+.cv-sec>.cv-sec-body{border-top:0}
.cv-doc.heads-side .cv-sec>.cv-editing-tag{display:none}
.cv-doc.heads-side .cv-sec.cv-editing>.cv-sec-body{background:#F6F3FB;outline:2px solid #5F5389;outline-offset:3pt;border-radius:3pt}
/* Two Column: name, contact, skills and languages in a side column; experience and education in the main column */
.cv-doc.twocol{display:grid;grid-template-columns:31% minmax(0,1fr);align-items:stretch;font-size:var(--cv-body,10.5pt);line-height:1.35}
.cv-doc.twocol .cv-side{padding:12pt;background:color-mix(in srgb,var(--cv-accent) 8%,#fff);border-radius:3pt;min-width:0;overflow-wrap:anywhere}
.cv-doc.twocol .cv-main{padding-inline-start:14pt;min-width:0}
.cv-doc.twocol .cv-head{border:0;padding:0;margin:0 0 calc(10pt*var(--s));text-align:start}
.cv-doc.twocol .cv-name{font-size:var(--cv-name,24pt);line-height:1.08;font-weight:700;color:var(--cv-name-color,var(--cv-accent))}
.cv-doc.twocol .cv-target{font-size:11.5pt;font-weight:700;margin-top:4pt;color:#1f1f1f}
.cv-doc.twocol .cv-contact{display:flex;flex-direction:column;gap:3pt;font-size:10pt;margin-top:8pt;color:#1f1f1f}
.cv-doc.twocol .cv-contact .cv-sep,.cv-doc.twocol .cv-side .cv-inline .cv-sep{display:none}
.cv-doc.twocol .cv-side .cv-inline{display:flex;flex-direction:column;gap:2pt}/* Phone, email and links line up on the reading side, also when they are LTR text in a Hebrew CV. */.cv-doc.twocol .cv-contact,.cv-doc.twocol .cv-side .cv-inline{align-items:flex-start}/* In the narrow side column a title and its dates stack instead of squeezing the title. */.cv-doc.twocol .cv-side .cv-item-head{display:flex;flex-direction:column;align-items:flex-start;gap:1pt}.cv-doc.twocol .cv-side .cv-item-head .cv-dates{order:2}.cv-doc.twocol .cv-side .cv-item-title{min-width:0;overflow-wrap:normal;word-break:normal}
.cv-doc.twocol .cv-sec{margin-top:calc(10pt*var(--s))}
.cv-doc.twocol .cv-main>.cv-sec:first-child{margin-top:0}
.cv-doc.twocol .cv-sec>h2{color:var(--cv-accent);font-size:var(--cv-h,11pt);letter-spacing:.06em;border:0;border-bottom:1pt solid var(--cv-accent);padding-bottom:2pt;margin:0 0 calc(6pt*var(--s))}
/* Fit to one page: top and bottom margins narrow from 14mm to 10mm */
.cv-doc .cv-contact-item{display:inline-flex;align-items:center;gap:3pt;margin-inline-end:9pt;white-space:nowrap}.cv-doc .cv-icon{width:1.05em;height:1.05em;color:var(--cv-accent);flex:0 0 auto}.cv-doc.twocol .cv-contact-item{margin:0}.cv-doc .cv-refs{margin:10pt 0 0;font-size:10pt;color:#555;grid-column:1/-1}.cv-doc[dir=ltr] .cv-refs{font-style:italic}.cv-doc.tight{padding-top:10mm;padding-bottom:10mm}
/* Skill rows: same line spacing as the text, and a gap that tightens with Compact spacing. Doubled class to outrank the template rules above. */
.cv-doc.cv-doc p.cv-skill-group{line-height:inherit}.cv-doc.cv-doc p.cv-skill-group+p.cv-skill-group{margin-top:calc(3pt*var(--s))}
.cv-doc.has-ink .cv-name,.cv-doc.has-ink .cv-sec>h2{color:var(--cv-ink)}
.cv-doc.has-ink.classic .cv-sec>h2{border-bottom-color:var(--cv-ink)}
.cv-doc.has-ink.modern .cv-head{border-bottom-color:var(--cv-ink)}
@media(prefers-reduced-motion:no-preference){.cv-doc li{animation:cv-line-in .25s ease-out}@keyframes cv-line-in{from{opacity:.3;transform:translateY(3px)}to{opacity:1;transform:none}}}
.cv-doc .cv-head.has-photo{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:14pt;align-items:center;text-align:start}
.cv-doc .cv-head.has-photo>*:not(.cv-photo){grid-column:2}
.cv-photo{grid-column:1;grid-row:1/span 4;width:2.6cm;height:2.6cm;object-fit:cover;border-radius:4pt;display:block}
/* Teal Accent: centred header with a short accent rule, headings with an accent bar, employers in the accent colour. */
.cv-doc.teal{color:#1f2933;line-height:1.38}
.cv-doc.teal .cv-head{text-align:center;margin-bottom:calc(10pt*var(--s))}
.cv-doc.teal .cv-name{color:var(--cv-name-color,#1F3A4D);font-size:var(--cv-name,22pt);font-weight:700;letter-spacing:.005em;line-height:1.1}
.cv-doc.teal .cv-target{color:var(--cv-accent);font-size:12pt;font-weight:400;margin-top:3pt}
.cv-doc.teal .cv-target::after{content:'';display:block;width:16pt;height:1.2pt;background:var(--cv-accent);margin:5pt auto 0}
.cv-doc.teal .cv-contact{justify-content:center;font-size:9.5pt;color:#6b7280;margin-top:6pt}
.cv-doc.teal .cv-sep{font-size:0;padding:0}
.cv-doc.teal .cv-sep::before{content:'|';font-size:9.5pt;color:#c9ced4;padding:0 7pt}
.cv-doc.teal .cv-contact a{color:var(--cv-accent)}
.cv-doc.teal .cv-sec{margin-top:calc(11pt*var(--s))}
.cv-doc.teal .cv-sec>h2{color:#1F3A4D;font-size:var(--cv-h,12.5pt);font-weight:700;letter-spacing:0;text-transform:none;border-inline-start:2.6pt solid var(--cv-accent);border-bottom:.6pt solid #e3e7eb;padding:0 0 2pt;padding-inline-start:6pt;margin-bottom:calc(5pt*var(--s))}
.cv-doc.teal .cv-org,.cv-doc.teal .cv-company-name{color:var(--cv-accent);font-weight:600}
.cv-doc.teal .cv-company-name{font-size:10.5pt;margin:calc(6pt*var(--s)) 0 calc(2pt*var(--s))}
.cv-doc.teal .cv-company-group>.cv-item{border:0;border-inline-start:1pt solid color-mix(in srgb,var(--cv-accent) 30%,#fff);padding-inline-start:9pt}
.cv-doc.teal .cv-role{font-weight:700;color:#1F3A4D}
.cv-doc.teal .cv-dash{font-size:0}
.cv-doc.teal .cv-dash::before{content:'|';font-size:10pt;color:#c9ced4;padding:0 7pt}
.cv-doc.teal .cv-dates{color:#6b7280;font-size:9.5pt;font-weight:400}
.cv-doc.teal .cv-item{margin-bottom:calc(6pt*var(--s))}
.cv-doc.teal li::marker{color:var(--cv-accent)}
.cv-doc.teal .cv-sec-projects .cv-role{color:var(--cv-accent);font-weight:600}
.cv-doc.teal .cv-sec-projects .cv-dash::before{content:'';padding:0 3pt}
.cv-doc.teal .cv-sec-projects .cv-org{color:#6b7280;font-weight:400}
.cv-doc.teal p.cv-skill-group strong{color:#1F3A4D}
.cv-doc.teal .cv-sec-summary,.cv-doc.teal .cv-sec-skills,.cv-doc.teal .cv-sec-languages{break-inside:avoid;page-break-inside:avoid}
/* Fitting to one page: lines sit a little closer (as in the Word file), after spacing and before any smaller text. Doubled class to outrank each template's own line height. */
.cv-doc.cv-doc.tight{line-height:1.3}
/* Hebrew is never letter-spaced: spaced letters read badly and come out of the PDF as single letters, which job sites cannot read. */
.cv-doc[lang=he] .cv-sec>h2,.cv-doc[lang=he] .cv-name{letter-spacing:0}
`;
/** Fit to one page: every text size in pt is scaled by --f (1 unless the person asked to fit). */
export const CV_CSS = CV_CSS_RAW.replace(
  /font-size:([^;}]*\dpt[^;}]*)/g,
  (_m, v: string) => `font-size:calc((${v}) * var(--f,1))`,
);
