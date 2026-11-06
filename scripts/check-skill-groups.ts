import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { groupSkills } from '../src/model/skill-groups';
import { newProfile } from '../src/model/defaults';
import { CvDocument } from '../src/render/CvDocument';
import { docxParts } from '../src/render/docx';
const skills = [
  'Business: Process Improvement',
  'Business: Business Analysis',
  'Systems & Data: NetSuite',
  'Systems & Data: SQL (Advanced)',
  'Systems & Data: Python (Academic)',
  'Custom tool',
];
const before = JSON.stringify(skills);
assert.deepEqual(groupSkills(skills), [
  { label: 'Business', skills: ['Process Improvement', 'Business Analysis'] },
  { label: 'Systems & Data', skills: ['NetSuite', 'SQL (Advanced)', 'Python (Academic)'] },
  { label: '', skills: ['Custom tool'] },
]);
assert.equal(JSON.stringify(skills), before);
assert.deepEqual(groupSkills(['Excel', 'Power BI']), [
  { label: '', skills: ['Excel', 'Power BI'] },
]);
assert.deepEqual(groupSkills(['Custom detail: keep me']), [
  { label: '', skills: ['Custom detail: keep me'] },
]);
assert.equal(groupSkills(['Academic Experience: Power BI'])[0].label, 'Academic Experience');
assert.equal(groupSkills(['כישורים: ניהול צוות', 'כישורים: עבודה עם לקוחות'])[0].skills.length, 2);
for (const lang of ['he', 'en'] as const)
  for (const template of ['classic', 'modern', 'minimal'] as const) {
    const p = newProfile();
    p.cvLang = lang;
    p.design.template = template;
    p.skills = [...skills];
    const html = renderToStaticMarkup(createElement(CvDocument, { profile: p }));
    const xml = docxParts(p)['word/document.xml'];
    assert.equal((html.match(/Business<\/bdi>:/g) || []).length, 1);
    assert.equal((xml.match(/Business: /g) || []).length, 1);
    for (const output of [html, xml]) {
      assert(output.includes('SQL (Advanced)'));
      assert(output.includes('Python (Academic)'));
      assert(!output.includes('<w:tbl>'));
      assert(!output.includes('Business: Business:'));
    }
    assert.deepEqual(p.skills, skills);
  }
console.log(
  'PASS skill grouping: explicit categories once, standalone skills unchanged, qualifiers retained, no mutation, Hebrew/English and all three HTML/Word templates',
);
