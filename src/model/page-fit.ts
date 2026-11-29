import type { Design } from './types';

/** 10.5pt, the smallest template body, stays above 10pt. Never truncate content. */
export const MIN_AUTO_FIT = 0.96;

/** A measured overflow gets one layout change at a time, then must be measured again. */
export function nextPageFit(design: Design, pages: number): Partial<Design> | null {
  if (design.autoFit === false || !Number.isFinite(pages)) return null;
  // Older drafts could have been reduced to 88%. The new automatic mode restores readability.
  if ((design.fit ?? 1) < MIN_AUTO_FIT) return { fit: MIN_AUTO_FIT };
  if (pages <= 1.001) return null;
  if (design.spacing !== 'compact') return { spacing: 'compact' };
  const fit = design.fit ?? 1;
  if (fit <= MIN_AUTO_FIT) return null;
  return { fit: Math.max(MIN_AUTO_FIT, Math.round((fit - 0.02) * 100) / 100) };
}
