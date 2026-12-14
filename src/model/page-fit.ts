import type { Design, TemplateId } from './types';

/** Readable floor for body text when fitting automatically. Never truncate content. */
export const MIN_BODY_PT = 10;
/** Body size of each template (cvStyles.ts and docx.ts): Side Headings and Two Column use 10.5pt, the rest 11pt. */
export const BODY_PT: Record<TemplateId, number> = {
  classic: 11,
  modern: 11,
  teal: 11,
  minimal: 11,
  sidebar: 10.5,
  twocol: 10.5,
};
/** The smallest automatic scale for a template: its body text stays at 10pt or more. */
export function minAutoFit(template: TemplateId): number {
  return Math.ceil((MIN_BODY_PT / (BODY_PT[template] ?? 11)) * 100) / 100;
}
/** The smallest automatic scale across all templates (10.5pt templates). */
export const MIN_AUTO_FIT = 0.96;

/** A measured overflow gets one layout change at a time, then must be measured again. */
export function nextPageFit(design: Design, pages: number): Partial<Design> | null {
  if (design.autoFit === false || !Number.isFinite(pages)) return null;
  const min = minAutoFit(design.template);
  // Older drafts could have been reduced below the readable floor. The automatic mode restores readability.
  if ((design.fit ?? 1) < min) return { fit: min };
  if (pages <= 1.001) return null;
  if (design.spacing !== 'compact') return { spacing: 'compact' };
  const fit = design.fit ?? 1;
  if (fit <= min) return null;
  return { fit: Math.max(min, Math.round((fit - 0.02) * 100) / 100) };
}
