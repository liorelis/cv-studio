export function mentions(text: string, term: string) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const prefix = /^[א-ת]/.test(term) ? '[בלכמשוה]?(?:[-־])?' : '';
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${prefix}${escaped}(?![\\p{L}\\p{N}])`, 'iu');
  return text
    .split(/[.\n;!?]/)
    .some(
      (clause) =>
        pattern.test(clause) &&
        !/(?:אין|ללא|לא|no|not|without)\s+(?:לי\s+)?(?:ניסיון\s+ב[-־]?|experience\s+(?:in|with)\s+)?/i.test(
          clause,
        ),
    );
}
