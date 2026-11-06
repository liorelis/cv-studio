import { useT } from '../i18n';
import { useApp } from '../ui/controls';
import { companyRoles } from '../model/company-roles';
import { workYearRange } from '../model/dates';
import type { ExperienceItem } from '../model/types';
export function WorkRoles({
  items,
  onEdit,
  onAdd,
  onRemove,
}: {
  items: ExperienceItem[];
  onEdit: (id: string) => void;
  onAdd: (company: ExperienceItem) => void;
  onRemove: (id: string) => void;
}) {
  const t = useT();
  const { p } = useApp();
  return (
    <div className="role-list">
      {companyRoles(items).map((group) => (
        <section
          className="company-role-card"
          key={group.key}
          aria-label={group.name || t('תפקיד', 'Role')}
        >
          {group.name && (
            <div className="company-role-heading">
              <h2>
                <bdi>{group.name}</bdi>
              </h2>
              <button type="button" className="text-button" onClick={() => onAdd(group.items[0])}>
                {t('הוספת תפקיד באותה חברה', 'Add a role at this company')}
              </button>
            </div>
          )}
          {group.items.map((x) => (
            <div className="role-row" key={x.id}>
              <button className="role-card" onClick={() => onEdit(x.id)}>
                <b>
                  <bdi>{x.title || t('תפקיד שטרם הושלם', 'Unfinished role')}</bdi>
                </b>
                <span>
                  {[!group.name ? x.org : '', workYearRange(x.start, x.end, x.current, p.uiLang)]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <small>{t('המשך או עריכה', 'Continue or edit')}</small>
              </button>
              <button
                type="button"
                className="role-delete"
                aria-label={t(`מחיקת ${x.title || 'התפקיד'}`, `Delete ${x.title || 'role'}`)}
                onClick={() => onRemove(x.id)}
              >
                {t('מחיקה', 'Delete')}
              </button>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
