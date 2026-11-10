import { useState } from 'react';
import { useT } from '../i18n';
import { Help } from '../ui/Help';
import { useApp } from '../ui/controls';
import { displayCvText } from '../model/text';
import { groupSkills, joinSkill, splitSkill } from '../model/skill-groups';

const key = (s: string) =>
  s
    .trim()
    .replace(/\s*&\s*/g, ' and ')
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase();
export const SUGGESTED_SECTIONS = {
  en: [
    'Technical Skills',
    'Systems and Tools',
    'Data and Analytics',
    'Business and Operations',
    'Leadership and Management',
    'Core Competencies',
    'Academic Experience',
  ],
  he: [
    'כישורים מקצועיים',
    'כלים ומערכות',
    'נתונים וניתוח',
    'ניהול ותפעול',
    'הובלה וניהול',
    'כישורי ליבה',
    'ידע אקדמי',
  ],
};

/** The person's sections: their own list first, then categories already used in the skills. */
export function currentSections(skills: string[], own: string[] = []): string[] {
  const detected = groupSkills(skills, own)
    .map((g) => g.label)
    .filter(Boolean);
  const out: string[] = [];
  for (const s of [...own, ...detected]) if (!out.some((x) => key(x) === key(s))) out.push(s);
  return out;
}

/** Selected skills, grouped into sections the person chooses. Stored as "Section: Skill", so backups and older drafts stay compatible. */
export function SkillSections() {
  const { p, update, toast } = useApp();
  const t = useT();
  const [adding, Adding] = useState('');
  const [renaming, Renaming] = useState<{ from: string; to: string } | null>(null);
  // Sections: the person's own list first, then any category already used in the skills (e.g. from an import).
  const detected = groupSkills(p.skills, p.skillSections)
    .map((g) => g.label)
    .filter(Boolean);
  const sections: string[] = [];
  for (const s of [...(p.skillSections || []), ...detected])
    if (!sections.some((x) => key(x) === key(s))) sections.push(s);
  const sectionOf = (skill: string) => {
    const part = splitSkill(skill);
    return part && sections.some((x) => key(x) === key(part.label))
      ? sections.find((x) => key(x) === key(part.label))!
      : '';
  };
  const textOf = (skill: string) => (sectionOf(skill) ? splitSkill(skill)!.text : skill);
  const saveSections = (list: string[]) =>
    update((d) => {
      d.skillSections = list.length ? list : undefined;
    });
  const withUndo = (message: string, change: () => void) => {
    const before = {
      skills: [...p.skills],
      sections: p.skillSections ? [...p.skillSections] : undefined,
    };
    change();
    toast(message, () =>
      update((d) => {
        d.skills = before.skills;
        d.skillSections = before.sections;
      }),
    );
  };
  const addSection = (name: string) => {
    const clean = name.replace(/[:：]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!clean) return;
    if (sections.some((x) => key(x) === key(clean))) {
      toast(t('הקבוצה כבר קיימת', 'That section already exists'));
      return;
    }
    saveSections([...sections, clean]);
    Adding('');
  };
  const move = (index: number, to: string) =>
    update((d) => {
      const s = d.skills[index];
      if (s === undefined) return;
      d.skills[index] = joinSkill(to, textOf(s));
      if (!d.skillSections?.length) d.skillSections = [...sections];
    });
  const rename = (from: string, to: string) => {
    const clean = to.replace(/[:：]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    Renaming(null);
    if (!clean || clean === from) return;
    withUndo(t('שם הקבוצה עודכן', 'Section renamed'), () =>
      update((d) => {
        d.skills = d.skills.map((s) => (sectionOf(s) === from ? joinSkill(clean, textOf(s)) : s));
        d.skillSections = sections.map((x) => (x === from ? clean : x));
      }),
    );
  };
  const removeSection = (name: string) =>
    withUndo(
      t(
        'הקבוצה הוסרה. הכישורים שבה נשארו, בלי קבוצה.',
        'Section removed. Its skills stay, without a section.',
      ),
      () =>
        update((d) => {
          d.skills = d.skills.map((s) => (sectionOf(s) === name ? textOf(s) : s));
          const rest = sections.filter((x) => x !== name);
          d.skillSections = rest.length ? rest : undefined;
        }),
    );
  const order = (i: number, dir: -1 | 1) => {
    const list = [...sections];
    const [x] = list.splice(i, 1);
    list.splice(i + dir, 0, x);
    saveSections(list);
  };
  const remove = (index: number) => {
    const s = p.skills[index];
    update((d) => {
      d.skills.splice(index, 1);
    });
    toast(t('הכישור הוסר', 'Skill removed'), () =>
      update((d) => {
        d.skills.splice(index, 0, s);
      }),
    );
  };
  const lang = p.cvLang;
  const suggestions = SUGGESTED_SECTIONS[lang].filter(
    (s) => !sections.some((x) => key(x) === key(s)),
  );
  const groups: { name: string; items: { skill: string; index: number }[] }[] = [
    ...sections.map((name) => ({ name, items: [] as { skill: string; index: number }[] })),
    { name: '', items: [] },
  ];
  p.skills.forEach((skill, index) => {
    const g = groups.find((x) => x.name === sectionOf(skill))!;
    g.items.push({ skill, index });
  });
  const chip = ({ skill, index }: { skill: string; index: number }) => (
    <li className="skill-chip" key={index + skill}>
      <span className="skill-chip-text" dir="auto">
        {displayCvText(textOf(skill))}
      </span>
      {sections.length > 0 && (
        <select
          aria-label={t(`קבוצה עבור ${textOf(skill)}`, `Section for ${textOf(skill)}`)}
          value={sectionOf(skill)}
          onChange={(e) => move(index, e.target.value)}
        >
          {sections.map((s) => (
            <option key={s} value={s}>
              {displayCvText(s)}
            </option>
          ))}
          <option value="">{t('בלי קבוצה', 'No section')}</option>
        </select>
      )}
      <button
        type="button"
        className="skill-chip-remove"
        aria-label={t(`הסרת ${textOf(skill)}`, `Remove ${textOf(skill)}`)}
        onClick={() => remove(index)}
      >
        ×
      </button>
    </li>
  );
  return (
    <section
      className="selected-skills skill-sections"
      aria-label={t('הכישורים שבחרתי', 'Selected skills')}
    >
      <div className="field-label">
        <b>
          {t(
            p.skills.length === 1 ? 'כישור אחד נבחר' : `בחרתם ${p.skills.length} כישורים`,
            `${p.skills.length} skill${p.skills.length === 1 ? '' : 's'} selected`,
          )}
        </b>
        <Help
          label={t('איך עובדים עם קבוצות והדבקה?', 'How do sections and pasting work?')}
          copy={{
            what: t(
              'קבוצה היא כותרת קטנה בתוך חלק הכישורים, למשל "כלים ומערכות". ליד כל כישור בוחרים לאיזו קבוצה הוא שייך. אפשר להדביק רשימה מופרדת בפסיקים: כפילויות לא נכנסות פעמיים, ועל כישורים דומים נשאל אתכם.',
              'A section is a small heading inside Skills, such as "Systems and Tools". Next to each skill, choose its section. You can paste a comma-separated list: repeats are skipped and similar skills are checked with you.',
            ),
            effect: t(
              'במסמך כל קבוצה מופיעה בשורה משלה, בסדר שקבעתם. אם מדביקים בלי שם קבוצה, נשאל לאן להכניס.',
              'In the CV each section is one line, in your order. If you paste without a section name, we ask where the skills go.',
            ),
            example: t(
              'Tools and Data: NetSuite, SQL, Power BI\nLeadership: Team Leadership, Coaching',
              'Tools and Data: NetSuite, SQL, Power BI\nLeadership: Team Leadership, Coaching',
            ),
          }}
        />
      </div>
      {!p.skills.length && (
        <p>
          {t(
            'הבחירות שלכם יופיעו כאן ובמסמך שבצד. שום הצעה לא מסומנת מראש.',
            'Your selections will appear here and in the CV. No suggestions are preselected.',
          )}
        </p>
      )}
      {p.skills.length > 0 && (
        <p className="muted">
          {sections.length
            ? t(
                'בחרו לכל כישור באיזו קבוצה הוא יופיע במסמך.',
                'Choose which section each skill appears under in the CV.',
              )
            : t(
                'אפשר לחלק את הכישורים לקבוצות, למשל "כלים ומערכות" ו"נתונים וניתוח". זה לא חובה.',
                'You can split skills into sections, such as "Systems and Tools" and "Data and Analytics". Optional.',
              )}
        </p>
      )}
      {groups
        .filter((g) => g.name || g.items.length)
        .map((g) => {
          const i = sections.indexOf(g.name);
          return (
            <div className="skill-group-box" key={g.name || '__none'}>
              {(g.name || sections.length > 0) && (
                <div className="skill-group-head">
                  {renaming && renaming.from === g.name ? (
                    <form
                      className="order-rename"
                      onSubmit={(e) => {
                        e.preventDefault();
                        rename(g.name, renaming.to);
                      }}
                    >
                      <input
                        autoFocus
                        dir="auto"
                        value={renaming.to}
                        maxLength={60}
                        aria-label={t('שם הקבוצה', 'Section name')}
                        onChange={(e) => Renaming({ from: g.name, to: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') Renaming(null);
                        }}
                      />
                      <button type="submit" className="btn small primary">
                        {t('שמירה', 'Save')}
                      </button>
                      <button
                        type="button"
                        className="btn small ghost"
                        onClick={() => Renaming(null)}
                      >
                        {t('ביטול', 'Cancel')}
                      </button>
                    </form>
                  ) : (
                    <h3 dir="auto">
                      {g.name ? displayCvText(g.name) : t('בלי קבוצה', 'No section')}{' '}
                      <span className="muted">({g.items.length})</span>
                    </h3>
                  )}
                  {g.name && !renaming && (
                    <span className="order-actions">
                      <button
                        type="button"
                        className="iconbtn"
                        aria-label={t(`שינוי שם ${g.name}`, `Rename ${g.name}`)}
                        onClick={() => Renaming({ from: g.name, to: g.name })}
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        className="iconbtn"
                        disabled={i <= 0}
                        aria-label={t('הקבוצה למעלה', 'Section up')}
                        onClick={() => order(i, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="iconbtn"
                        disabled={i === sections.length - 1}
                        aria-label={t('הקבוצה למטה', 'Section down')}
                        onClick={() => order(i, 1)}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="iconbtn"
                        aria-label={t(`הסרת הקבוצה ${g.name}`, `Remove section ${g.name}`)}
                        onClick={() => removeSection(g.name)}
                      >
                        ✕
                      </button>
                    </span>
                  )}
                </div>
              )}
              {g.items.length ? (
                <ul className="skill-chips">{g.items.map(chip)}</ul>
              ) : (
                <p className="muted small-note">
                  {t(
                    'עדיין ריקה. בחרו את הקבוצה הזו ליד כישור כדי להעביר אותו לכאן.',
                    'Empty for now. Pick this section next to a skill to move it here.',
                  )}
                </p>
              )}
            </div>
          );
        })}
      {p.skills.length > 0 && (
        <details className="add-skill-section" open={!sections.length ? undefined : undefined}>
          <summary>{t('+ הוספת קבוצה', '+ Add a section')}</summary>
          {suggestions.length > 0 && (
            <div className="tag-options">
              {suggestions.map((s) => (
                <button type="button" className="btn small" key={s} onClick={() => addSection(s)}>
                  + <bdi>{s}</bdi>
                </button>
              ))}
            </div>
          )}
          <form
            className="order-rename"
            onSubmit={(e) => {
              e.preventDefault();
              addSection(adding);
            }}
          >
            <input
              dir="auto"
              value={adding}
              maxLength={60}
              placeholder={t('או שם משלכם', 'Or your own name')}
              aria-label={t('שם קבוצה חדשה', 'New section name')}
              onChange={(e) => Adding(e.target.value)}
            />
            <button type="submit" className="btn small" disabled={!adding.trim()}>
              {t('הוספה', 'Add')}
            </button>
          </form>
        </details>
      )}
    </section>
  );
}
