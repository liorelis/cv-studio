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
