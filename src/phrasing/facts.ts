const numericTokens = (s: string) =>
  s.match(/(?<![\p{L}\p{N}])[-+−]?\d+(?:[,.]\d+)*(?:\s*%)?/gu) || [];
function numericFactsPreserved(source: string, candidate: string): boolean {
  if (JSON.stringify(numericTokens(source)) !== JSON.stringify(numericTokens(candidate)))
    return false;
  const qualifiers = (s: string) =>
    [
      ...s.matchAll(
        /(?:מעל|יותר מ[-־]?|לפחות|עד|פחות מ[-־]?|כ[-־]|בערך|בקירוב|למעלה מ[-־]?|over|more than|at least|up to|under|about|around|approximately)\s*\d+(?:[,.]\d+)*/gi,
      ),
    ].map((m) =>
      m[0]
        .toLowerCase()
        .replace(/^(?:בערך|בקירוב|כ[-־]|about|around|approximately)\s*/, 'approx:')
        .replace(/\s|־/g, (c) => (c === '־' ? '-' : '')),
    );
  return JSON.stringify(qualifiers(source)) === JSON.stringify(qualifiers(candidate));
}

export type MeaningIssue = 'numbers' | 'qualifiers' | 'negation' | 'responsibility';
const negations = (text: string) =>
  [...text.matchAll(/(?<![\p{L}])(?:לא|ללא|בלי|אין|not|no|without)(?![\p{L}])/giu)]
    .map((m) => m[0].toLowerCase())
    .sort();
const participation =
  /(?:השתתפתי|השתתפות|עזרתי|סייעתי|סיוע|היינו\s+חלק|הייתי\s+חלק|(?<![\p{L}])(?:participated|assisted|helped|contributed|supported|part of)(?![\p{L}]))/iu;
const leadership =
  /(?:הובלתי|ניהלתי|הובלת|ניהול|אחראי(?:ת)?\s+על|אחריות\s+על|(?<![\p{L}])(?:led|managed|owned|responsible for|in charge of)(?![\p{L}]))/iu;
/** Conservative guard, not a semantic verifier. Ambiguous changes require user review. */
export function meaningIssues(source: string, candidate: string): MeaningIssue[] {
  const issues: MeaningIssue[] = [];
  if (JSON.stringify(numericTokens(source)) !== JSON.stringify(numericTokens(candidate)))
    issues.push('numbers');
  else if (!numericFactsPreserved(source, candidate)) issues.push('qualifiers');
  if (JSON.stringify(negations(source)) !== JSON.stringify(negations(candidate)))
    issues.push('negation');
  if (participation.test(source) && !participation.test(candidate) && leadership.test(candidate))
    issues.push('responsibility');
  return issues;
}
export function meaningPreserved(source: string, candidate: string): boolean {
  return meaningIssues(source, candidate).length === 0;
}

export function factsPreserved(source: string, candidate: string): boolean {
  return meaningPreserved(source, candidate);
}
