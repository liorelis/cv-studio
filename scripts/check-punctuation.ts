import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { plainPunctuation } from '../src/model/text';
import { newProfile, newExperience, normalizeProfile } from '../src/model/defaults';
import { CvDocument } from '../src/render/CvDocument';
import { docxParts } from '../src/render/docx';
import { backupJSON } from '../src/model/store';
import { privatePrompt } from '../src/guided/writing';
const dash = String.fromCharCode(0x2014),
  en = String.fromCharCode(0x2013);
const p = newProfile(),
  role = newExperience('work');
p.personal.name = `דנה ${dash} ישראלי`;
p.summary = `ניסיון ${dash} ותוצאות`;
role.title = `מנהל ${dash} צוות`;
role.org = `חברה ${dash} לדוגמה`;
role.start = '2021-03';
role.current = true;
role.companyDescription = `שירות ${dash} ותפעול`;
role.bullets = [
  {
    id: 'old',
    text: `ניהלתי צוות ${dash} 5 עובדים`,
    originalText: `ניהול ${dash} צוות`,
    source: 'user',
  },
];
role.previousBullets = structuredClone(role.bullets);
role.answers['story-responsibilities'] = { value: `תיאמתי ${dash} הזמנות` };
p.experience = [role];
assert.equal(plainPunctuation(`שלום${dash}עולם`), 'שלום - עולם');
assert.equal(plainPunctuation(`a${en}b\nc`), 'a - b\nc');
for (const lang of ['he', 'en'] as const) {
  p.cvLang = lang;
  const html = renderToStaticMarkup(createElement(CvDocument, { profile: p }));
  assert(!/[\u2013-\u2015]/.test(html));
  const parts = docxParts(p);
  assert(!/[\u2013-\u2015]/.test(parts['word/document.xml']));
  assert(parts['word/document.xml'].includes('5 עובדים'));
  assert(!/[\u2013-\u2015]/.test(privatePrompt(p, role, '')));
}
assert(!/[\u2013-\u2015]/.test(JSON.stringify(normalizeProfile(p))));
assert(!/[\u2013-\u2015]/.test(backupJSON(p)));
console.log(
  'PASS: plain punctuation in Hebrew/English preview, print document, Word, backup, restored drafts and chat prompts; facts and line breaks preserved.',
);
p.languages = [
  { id: 'he1', name: 'עברית', level: 'native' },
  { id: 'he2', name: 'Hebrew', level: 'good' },
  { id: 'en1', name: 'אנגלית', level: 'fluent' },
  { id: 'en2', name: 'English', level: 'basic' },
];
for (const lang of ['he', 'en'] as const) {
  p.cvLang = lang;
  p.uiLang = lang === 'he' ? 'en' : 'he';
  const html = renderToStaticMarkup(createElement(CvDocument, { profile: p }));
  const word = docxParts(p)['word/document.xml'];
  const label = lang === 'he' ? 'עברית:' : 'Hebrew (';
  assert.equal(html.split(label).length - 1, 1);
  assert.equal(word.replace(/\u00A0/g, ' ').split(label).length - 1, 1);
  assert(!html.includes('עריכה') && !html.includes('הסרה'));
  assert(html.includes(`dir="${lang === 'he' ? 'rtl' : 'ltr'}" lang="${lang}"`));
  assert(html.includes(lang === 'he' ? 'ניסיון תעסוקתי' : 'Experience'));
}
console.log(
  'PASS Hebrew/English export labels, one language entry, CV direction independent of interface, no editing controls in the document',
);
