import assert from 'node:assert/strict';
import {
  parseExistingCv,
  importPrompt,
  IMPORT_LIMIT,
  ImportError,
  describeImportField,
} from '../src/import/existing-cv';
import { companyRoles } from '../src/model/company-roles';
import { backupJSON, parseBackup } from '../src/model/store';
import { hasDraftContent } from '../src/model/navigation';
import { newProfile } from '../src/model/defaults';
const raw = {
  format: 'cv-studio-import',
  version: 1,
  language: 'en',
  personal: { name: 'Example User' },
  summary: 'Supported operations without budget responsibility',
  experience: [
    {
      company: 'Example Company',
      title: 'Lead',
      start: '2024',
      current: true,
      bullets: ['Managed over 150 accounts', 'Supported a team of 7 without hiring responsibility'],
    },
    {
      company: 'Example Company',
      title: 'Specialist',
      start: '2021-05',
      end: '2024-02',
      current: false,
      bullets: ['Processed approximately 800 payments per month'],
    },
  ],
  education: [{ title: 'BA', institution: 'Example College', start: '2018', end: '2021' }],
  skills: ['Excel'],
  languages: [
    { name: 'English', level: 'fluent' },
    { name: 'Hebrew', level: '' },
  ],
  links: ['https://example.org/profile'],
  extra: ['Community volunteering'],
};
const text = JSON.stringify(raw);
const imported = parseExistingCv(text);
assert.equal(imported.profile.experience[0].bullets[0].text, 'Managed over 150 accounts');
assert.equal(imported.profile.experience[0].bullets[1].text, raw.experience[0].bullets[1]);
assert.equal(imported.profile.summary, raw.summary);
assert.equal(imported.profile.cvLang, 'en');
assert.equal(imported.profile.uiLang, 'he');
assert.equal(imported.pendingLanguages.length, 1);
assert.equal(imported.profile.languages.length, 1);
assert.equal(imported.profile.experience.length, 2);
assert.equal(companyRoles(imported.profile.experience).length, 1);
assert.notEqual(imported.profile.experience[0].id, imported.profile.experience[1].id);
assert.equal(
  imported.profile.experience[0].answers &&
    Object.keys(imported.profile.experience[0].answers).length,
  0,
);
assert.equal(imported.profile.guide?.stage, 6);
assert.equal(parseExistingCv('```json\n' + text + '\n```').profile.personal.name, 'Example User');
assert.equal(
  parseExistingCv(
    JSON.stringify({ ...raw, experience: [{ company: 'X', title: 'Y', start: '2020', end: '' }] }),
  ).profile.experience[0].current,
  false,
  'Missing end is not inferred as current',
);
const duplicate = parseExistingCv(
  JSON.stringify({
    ...raw,
    languages: [
      { name: 'Hebrew', level: 'native' },
      { name: 'עברית', level: 'native' },
    ],
  }),
);
assert.equal(duplicate.profile.languages.length, 1);
const conflict = parseExistingCv(
  JSON.stringify({
    ...raw,
    languages: [
      { name: 'Hebrew', level: 'native' },
      { name: 'עברית', level: 'good' },
    ],
  }),
);
assert.equal(conflict.profile.languages.length, 0);
assert.equal(conflict.pendingLanguages.length, 1);
const reject = (input: unknown, code: string) =>
  assert.throws(
    () => parseExistingCv(typeof input === 'string' ? input : JSON.stringify(input)),
    (e: unknown) => e instanceof ImportError && e.code === code,
  );
reject('not-json', 'json');
reject('x'.repeat(IMPORT_LIMIT + 1), 'large');
reject({ ...raw, version: 2 }, 'format');
reject({ ...raw, language: 'fr' }, 'language');
reject({ ...raw, skills: 'Excel' }, 'structure');
reject({ ...raw, experience: [{ company: 'X', current: 'true' }] }, 'structure');
reject({ ...raw, experience: [{ company: 'X', start: '2024-14' }] }, 'date');
reject({ ...raw, experience: [{ company: 'X', start: '2024-12', end: '2024-01' }] }, 'date');
reject({ ...raw, experience: [{ company: 'X', current: true, end: '2024' }] }, 'date');
reject({ ...raw, links: ['javascript:alert(1)'] }, 'link');
reject({ ...raw, summary: 'a'.repeat(1201) }, 'long');
reject({ format: 'cv-studio-import', version: 1, language: 'he' }, 'empty');
reject({ ...raw, design: { hidden: ['experience'] }, guide: { stage: 7 } }, 'structure');
reject({ ...raw, certifications: ['A certificate'] }, 'structure');
reject({ ...raw, personal: { name: 'Example', idNumber: '123' } }, 'structure');
assert.equal(
  parseExistingCv(JSON.stringify({ ...raw, personal: { name: '<script>alert(1)</script>' } }))
    .profile.personal.name,
  '<script>alert(1)</script>',
);
const restored = parseBackup(backupJSON(imported.profile));
assert.equal(restored.experience.length, 2);
assert.equal(restored.experience[0].bullets[0].text, 'Managed over 150 accounts');
for (const lang of ['he', 'en'] as const) {
  const prompt = importPrompt(lang);
  assert(prompt.includes('cv-studio-import'));
  assert(prompt.includes('YYYY-MM'));
  assert(!prompt.includes('\u2014'));
  assert(!prompt.includes(raw.personal.name));
}
const old = newProfile();
old.extra = ['A certification'];
assert(hasDraftContent(old));
// Regression 1.2: a date in words is a date problem, never "too long", and the location is described in plain words.
{
  const bad = (text: string) => {
    try {
      parseExistingCv(text);
      return null;
    } catch (error) {
      return error as ImportError;
    }
  };
  const e = bad(
    JSON.stringify({
      format: 'cv-studio-import',
      version: 1,
      language: 'en',
      experience: [{ title: 'X', start: 'Jan 2024' }],
    }),
  );
  assert.equal(e?.code, 'date');
  assert.equal(e?.field, 'experience[0].start');
  assert.equal(
    bad(
      JSON.stringify({
        format: 'cv-studio-import',
        version: 1,
        language: 'en',
        experience: [{ title: 'X', start: '2024-13' }],
      }),
    )?.code,
    'date',
  );
  assert.equal(
    bad(
      JSON.stringify({
        format: 'cv-studio-import',
        version: 1,
        language: 'en',
        experience: [{ title: 'X', start: '2024-01' }],
      }),
    ),
    null,
  );
  assert.equal(
    bad(
      JSON.stringify({
        format: 'cv-studio-import',
        version: 1,
        language: 'en',
        personal: { name: 'A' },
        languages: [{ name: 'English', level: 'Very good' }],
      }),
    )?.code,
    'level',
  );
  assert.equal(
    bad(
      JSON.stringify({
        format: 'cv-studio-import',
        version: 1,
        language: 'en',
        summary: 'x'.repeat(1300),
      }),
    )?.code,
    'long',
  );
  assert.deepEqual(describeImportField('experience[0].start'), {
    he: 'תאריך ההתחלה בפריט 1 בניסיון',
    en: 'the start date in experience item 1',
  });
  assert.deepEqual(describeImportField('education[1].end'), {
    he: 'תאריך הסיום בפריט 2 בהשכלה',
    en: 'the end date in education item 2',
  });
  assert.equal(describeImportField('document'), null);
  for (const field of [
    'experience[0].start',
    'languages.level',
    'personal.name',
    'skills[3]',
    'summary',
  ])
    assert.ok(!/[[\].]/.test(describeImportField(field)!.he), 'no technical path in ' + field);
  console.log(
    'PASS import errors: dates checked before length, friendly locations without technical paths',
  );
}
console.log(
  'PASS existing CV import: exact facts and qualifiers, missing levels, aliases/conflicts, same-company roles, no inferred dates, rejected malformed/oversized files, safe links, state whitelist, fenced JSON, backup compatibility and privacy-safe prompts',
);
