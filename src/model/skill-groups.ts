/** Presentation only: retain explicit categories without repeating them for every skill. */
export interface SkillGroup {
  label: string;
  skills: string[];
}
/** "Data and Analytics: SQL" -> {label:'Data and Analytics', text:'SQL'}. */
export const splitSkill = (text: string): { label: string; text: string } | null => {
  const match = text.match(/^([^:：]{1,60})[:：]\s*(.+)$/u);
  return match ? { label: match[1].trim(), text: match[2].trim() } : null;
};
export const joinSkill = (label: string, text: string) =>
  label.trim() ? `${label.trim()}: ${text.trim()}` : text.trim();
/** sections: headings the person created, in their order; a skill filed under one is always grouped, even alone. */
export function groupSkills(skills: string[], sections: string[] = []): SkillGroup[] {
  const split = splitSkill;
  const key = (label: string) => label.toLocaleLowerCase().replace(/\s+/g, ' ');
  const counts = new Map<string, number>();
  for (const skill of skills) {
    const part = split(skill);
    if (part) counts.set(key(part.label), (counts.get(key(part.label)) || 0) + 1);
  }
  const known =
    /^(business(?:\s*&\s*operations)?|systems(?:\s*&\s*data)?|enterprise systems|data\s*&\s*analytics|academic experience|technical(?: skills)?|professional(?: skills)?|כלים(?:\s*ומערכות)?|כישורים(?:\s*מקצועיים)?|ידע אקדמי|מערכות(?:\s*ונתונים)?)$/i;
  const groups = new Map<string, SkillGroup>();
  for (const skill of skills) {
    if (!skill.trim()) continue;
    const part = split(skill);
    const own = new Set(sections.map(key));
    const categorized =
      part &&
      (own.has(key(part.label)) ||
        (counts.get(key(part.label)) || 0) > 1 ||
        known.test(part.label));
    const label = categorized ? part.label : '';
    const id = key(label);
    const text = categorized ? part.text : skill.trim();
    const group = groups.get(id);
    if (group) group.skills.push(text);
    else groups.set(id, { label, skills: [text] });
  }
  const order = sections.map(key);
  const rank = (g: SkillGroup) => {
    const i = order.indexOf(key(g.label));
    return i < 0 ? order.length + (g.label ? 0 : 1) : i;
  };
  return [...groups.values()]
    .map((g, i) => ({ g, i }))
    .sort((a, b) => rank(a.g) - rank(b.g) || a.i - b.i)
    .map((x) => x.g);
}

// Interpersonal and work-style skills. Everything else (tools, systems, professional know-how) is "technical".
const PERSONAL =
  /communication|team ?work|team player|interpersonal|leadership|problem[- ]solving|time management|attention to detail|adaptab|flexib|creativ|multi-?task|critical thinking|presentation|negotiation|empathy|patience|reliab|responsib|independen|self[- ]motivat|quick learn|fast learn|collaboration|coordination|feedback|stakeholder|customer orientation|service orientation|work under pressure|organi[sz]ation|initiative|תקשורת|עבודת צוות|עבודה בצוות|יחסי אנוש|מנהיגות|פתרון בעיות|ניהול זמן|סדר וארגון|יכולת ארגון|יסודיות|תשומת לב|יצירתיות|גמישות|עמידה בלחץ|ריבוי משימות|אחריות|אמינות|יוזמה|למידה עצמית|יכולת למידה|הקשבה|אמפתיה|סבלנות|משמעת|שירותיות|ראש גדול|עצמאות|הצגת מידע|משא ומתן|תיאום|מתן וקבלת משוב|עבודה מול/i;

/** Skills as they print. When none are in groups yet and the list mixes both kinds, split them into
 * "Technical skills" and "Personal skills". Groups the person made themselves are never changed. */
export function displaySkillGroups(
  skills: string[],
  sections: string[] = [],
  lang: 'he' | 'en' = 'en',
): SkillGroup[] {
  const groups = groupSkills(skills, sections);
  if (groups.length !== 1 || groups[0].label || groups[0].skills.length < 4) return groups;
  const personal = groups[0].skills.filter((x) => PERSONAL.test(x));
  const technical = groups[0].skills.filter((x) => !PERSONAL.test(x));
  if (!personal.length || !technical.length) return groups;
  return [
    { label: lang === 'he' ? 'כישורים מקצועיים' : 'Technical skills', skills: technical },
    { label: lang === 'he' ? 'כישורים אישיים' : 'Personal skills', skills: personal },
  ];
}
