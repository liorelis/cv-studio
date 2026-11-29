import { writeFileSync } from 'node:fs';
import { newProfile, newExperience, normalizeProfile } from '../src/model/defaults';
const fixtures = (['he', 'en'] as const).flatMap((cvLang) =>
  [6, 17, 35].map((count) => {
    const p = newProfile();
    p.cvLang = cvLang;
    p.uiLang = cvLang;
    p.step = 6;
    p.guide = { stage: 7, question: 'design', item: '', edu: '', persona: 'experienced' };
    p.personal = { name: 'QA Example', email: 'qa@example.com', phone: '', area: 'Test City' };
    p.summary =
      cvLang === 'he'
        ? 'ניסיון בניהול תפעול, שיפור תהליכים ושירות לקוחות.'
        : 'Operations professional with experience in reporting, process improvement and customer service.';
    p.skills = ['Excel', 'SQL', 'Reporting'];
    p.experience = Array.from({ length: 3 }, (_, j) => {
      const e = newExperience('work');
      e.org = 'Example Company ' + j;
      e.title = 'Operations Specialist ' + j;
      e.start = String(2023 - j);
      e.end = String(2024 - j);
      e.current = j === 0;
      e.bullets = Array.from({ length: Math.ceil(count / 3) }, (_, i) => ({
        id: 'b' + j + '_' + i,
        text:
          cvLang === 'he'
            ? `עובדה ${j}-${i}: ניהלתי מעל 150 חשבונות בנק והכנתי דוחות תפעוליים עם נתונים מדויקים עבור הצוות.`
            : `QA fact ${j}-${i}: Managed over 150 bank accounts and prepared operational reports with accurate data for the team.`,
        source: 'user' as const,
      }));
      return e;
    });
    return { count, cvLang, p: normalizeProfile(p) };
  }),
);
writeFileSync('.sites-runtime/pagination-fixtures.json', JSON.stringify(fixtures));
