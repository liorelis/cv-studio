import { newExperience } from './defaults';
import { byRecency } from './dates';
import type { ExperienceItem } from './types';
export const companyKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
export interface CompanyRoles {
  key: string;
  name: string;
  items: ExperienceItem[];
}
/** Group work roles only. Keep every role, date and bullet intact. */
export function companyRoles(items: ExperienceItem[]): CompanyRoles[] {
  const groups = new Map<string, CompanyRoles>();
  for (const item of [...items].sort(byRecency)) {
    const name = item.org.trim();
    const key = item.kind === 'work' && name ? 'company:' + companyKey(name) : 'item:' + item.id;
    const group = groups.get(key);
    if (group) group.items.push(item);
    else groups.set(key, { key, name: item.kind === 'work' ? name : '', items: [item] });
  }
  return [...groups.values()];
}
export function newCompanyRole(company: ExperienceItem): ExperienceItem {
  const role = newExperience('work');
  role.org = company.org.trim();
  role.location = company.location;
  role.companyDescription = company.companyDescription;
  return role;
}
export function afterRoleTitle(item: ExperienceItem): string {
  return item.kind === 'work' && item.org.trim() ? 'start' : 'org';
}
