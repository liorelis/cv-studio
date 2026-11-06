import { useT } from '../i18n';
import { SECTION_TITLE } from '../i18n';
import { ALL_SECTIONS } from '../model/defaults';
import type { Lang, SectionId } from '../model/types';

/** The CV section order that fits each starting point. The user can still reorder in Design. */
export function personaOrder(persona: string): SectionId[] {
  switch (persona) {
    // Student or new graduate: studies first, then any work, service, skills.
    case 'student':
    case 'academic':
      return [
        'summary',
        'education',
        'projects',
        'experience',
        'volunteer',
        'military',
        'skills',
        'languages',
        'custom',
        'extra',
      ];
    // After service: service first, then studies and any work.
    case 'released':
      return [
        'summary',
        'military',
        'education',
        'experience',
        'projects',
        'volunteer',
        'skills',
        'languages',
        'custom',
        'extra',
      ];
    // Career change: skills, then the new training, then earlier work.
    case 'switch':
      return [
        'summary',
        'skills',
        'education',
        'projects',
        'experience',
        'volunteer',
        'military',
        'languages',
        'custom',
        'extra',
      ];
    // Return after a break: work, then projects and volunteering from the gap, then studies.
    case 'return':
      return [
        'summary',
        'experience',
        'projects',
        'volunteer',
        'education',
        'military',
        'skills',
        'languages',
        'custom',
        'extra',
      ];
    // Experienced, reverse chronological: work, studies, service, skills and languages.
    default:
      return [
        'summary',
        'experience',
        'education',
        'military',
        'projects',
        'volunteer',
        'skills',
        'languages',
        'custom',
        'extra',
      ];
  }
}

/** Three CV structures. Choosing one only reorders sections; no content changes. */
export const STRUCTURES: Record<'experience' | 'skills' | 'education', SectionId[]> = {
  experience: [
    'summary',
    'experience',
    'military',
    'projects',
    'volunteer',
    'education',
    'skills',
    'languages',
    'custom',
    'extra',
  ],
  skills: [
    'summary',
    'skills',
    'experience',
    'military',
    'projects',
    'volunteer',
    'education',
    'languages',
    'custom',
    'extra',
  ],
  education: [
    'summary',
    'education',
    'projects',
    'experience',
    'military',
    'volunteer',
    'skills',
    'languages',
    'custom',
    'extra',
  ],
};
export const recommendedStructure = (persona: string): keyof typeof STRUCTURES =>
  ['student', 'academic'].includes(persona)
    ? 'education'
    : persona === 'switch'
      ? 'skills'
      : 'experience';
/** Which structure the current order follows: the first main section decides. */
export function currentStructure(order: SectionId[]): keyof typeof STRUCTURES | '' {
  const first = order.find((s) => s !== 'summary');
  return first === 'experience' || first === 'military'
    ? 'experience'
    : first === 'skills'
      ? 'skills'
      : first === 'education' || first === 'projects'
        ? 'education'
        : '';
}

export function CareerDirection({
  value,
  onChange,
  cvLang,
  order: currentOrder,
  onOrder,
}: {
  value: string;
  onChange: (value: string) => void;
  cvLang: Lang;
  order?: SectionId[];
  onOrder?: (order: SectionId[]) => void;
}) {
  const t = useT();
  const choices = [
    [
      'student',
      t('מחפש/ת עבודה ראשונה', 'Looking for a first job'),
      t(
        'הדגשת כישורים, לימודים והתנסויות ראשונות',
        'Highlights skills, studies and first experiences',
      ),
      t(
        'לימודים, פרויקטים וכישורים יופיעו לפני ניסיון העבודה',
        'Studies, projects and skills come before work experience',
      ),
    ],
    [
      'academic',
      t('סטודנט/ית או בוגר/ת טרי/ה', 'Student or recent graduate'),
      t(
        'הדגשת השכלה, פרויקטים וניסיון רלוונטי',
        'Highlights education, projects and relevant experience',
      ),
      t(
        'השכלה ופרויקטים יופיעו ראשונים, ואחריהם הניסיון',
        'Education and projects come first, then experience',
      ),
    ],
    [
      'released',
      t('אחרי שירות צבאי או לאומי', 'After military or national service'),
      t(
        'הצגת הניסיון והכישורים שנרכשו בשירות',
        'Shows the experience and skills gained in service',
      ),
      t(
        'השירות יופיע בראש המסמך, ואחריו השכלה וניסיון',
        'Your service comes first, then studies and work',
      ),
    ],
    [
      'experienced',
      t('בעל/ת ניסיון מקצועי', 'Experienced professional'),
      t(
        'הדגשת ניסיון, הישגים והתקדמות בקריירה',
        'Highlights experience, achievements and career progress',
      ),
      t(
        'ניסיון העבודה יופיע ראשון, מהעדכני לישן, ואחריו השכלה',
        'Work experience first, newest to oldest, then education',
      ),
    ],
    [
      'switch',
      t('במעבר לתחום חדש', 'Moving into a new field'),
      t(
        'הדגשת כישורים וניסיון הרלוונטיים לתחום החדש',
        'Highlights skills and experience relevant to the new field',
      ),
      t(
        'כישורים והכשרה חדשה יופיעו לפני הניסיון הקודם',
        'Skills and new training come before earlier experience',
      ),
    ],
    [
      'return',
      t('חוזר/ת לשוק העבודה', 'Returning to work'),
      t(
        'הצגת ניסיון וכישורים גם לאחר הפסקה בקריירה',
        'Shows experience and skills, also after a career break',
      ),
      t(
        'הניסיון יופיע ראשון, ואחריו פרויקטים, התנדבות ולימודים',
        'Experience first, then projects, volunteering and studies',
      ),
    ],
  ];
  const order = (currentOrder || personaOrder(value)).filter(
    (s) => s !== 'extra' && s !== 'summary' && s !== 'custom',
  );
  const rec = recommendedStructure(value);
  const cur = currentOrder ? currentStructure(currentOrder) : '';
  const structures: [keyof typeof STRUCTURES, string, string][] = [
    [
      'experience',
      t('ניסיון במרכז', 'Experience first'),
      t('ניסיון תעסוקתי לפני השכלה וכישורים', 'Work experience before education and skills'),
    ],
    [
      'skills',
      t('כישורים וניסיון', 'Skills and experience'),
      t('כישורים רלוונטיים לפני ניסיון תעסוקתי', 'Relevant skills before work experience'),
    ],
    [
      'education',
      t('השכלה ופרויקטים', 'Education and projects'),
      t('השכלה ופרויקטים לפני ניסיון תעסוקתי', 'Education and projects before work experience'),
    ],
  ];
  const chosen = choices.find((c) => c[0] === value);
  return (
    <div className="career-select">
      <label className="fld">
        <span>{t('נקודת הפתיחה שלי', 'My starting point')}</span>
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">{t('בחרו מהרשימה', 'Choose from the list')}</option>
          {choices.map(([id, title, description]) => (
            <option key={id} value={id}>
              {title} · {description}
            </option>
          ))}
        </select>
      </label>
      {chosen && onOrder && (
        <fieldset className="structure-pick">
          <legend>{t('מבנה קורות החיים', 'CV structure')}</legend>
          <div className="choices">
            {structures.map(([id, title, desc]) => (
              <button
                type="button"
                key={id}
                className={`choice${cur === id ? ' on' : ''}`}
                aria-pressed={cur === id}
                onClick={() => onOrder(STRUCTURES[id])}
              >
                <span>
                  {title}
                  {id === rec && <em className="rec-tag">{t(' מומלץ', ' Recommended')}</em>}
                </span>
                <small>{desc}</small>
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {chosen && (
        <section className="order-preview" aria-live="polite">
          <b>{chosen[3]}</b>
          <ol aria-label={t('כך יסודרו קורות החיים שלכם', 'How your CV will be ordered')}>
            {order.map((s) => (
              <li key={s}>{SECTION_TITLE[s][cvLang]}</li>
            ))}
          </ol>
          <small>
            {t(
              'אפשר לשנות את הסדר בכל זמן, בכפתור „סדר החלקים” שליד התצוגה המקדימה.',
              'You can change the order any time with “Section order” next to the preview.',
            )}
          </small>
        </section>
      )}
    </div>
  );
}
