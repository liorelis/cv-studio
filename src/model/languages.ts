import type { LanguageItem, Lang } from './types';
const names: Record<string, [string, string]> = {
  he: ['עברית', 'Hebrew'],
  en: ['אנגלית', 'English'],
  ar: ['ערבית', 'Arabic'],
  ru: ['רוסית', 'Russian'],
  fr: ['צרפתית', 'French'],
  es: ['ספרדית', 'Spanish'],
  am: ['אמהרית', 'Amharic'],
};
export function languageKey(name: string): string {
  const clean = name.trim().normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ');
  return (
    Object.entries(names).find(
      ([key, labels]) => key === clean || labels.some((s) => s.toLocaleLowerCase() === clean),
    )?.[0] || clean
  );
}
export function languageLabel(name: string, lang: Lang): string {
  return names[languageKey(name)]?.[lang === 'he' ? 0 : 1] || name.trim();
}
export function uniqueLanguages(items: LanguageItem[]): LanguageItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = languageKey(item.name);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
