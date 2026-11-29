/** The editor keeps fractional page usage for fitting tips; the badge counts physical pages. */
export function printedPageCount(usage: number): number {
  return Number.isFinite(usage) ? Math.max(1, Math.ceil(usage - 0.001)) : 1;
}
