import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { newProfile, newExperience, normalizeProfile } from '../src/model/defaults';
import { companyRoles, newCompanyRole, afterRoleTitle } from '../src/model/company-roles';
import { CvDocument, visibleExperience } from '../src/render/CvDocument';
import { docxParts } from '../src/render/docx';
import { backupJSON, parseBackup } from '../src/model/store';
const p = newProfile();
const current = newExperience('work');
Object.assign(current, {
  org: 'Example Company',
  title: 'Team Lead',
  start: '2024',
  current: true,
  companyDescription: 'Payment operations',
});
current.bullets = [{ id: 'lead', text: 'Led a team of 7', source: 'user' }];
const earlier = newCompanyRole(current);
Object.assign(earlier, {
  org: ' example   company ',
  title: 'Specialist',
  start: '2021',
  end: '2024',
  current: false,
});
earlier.bullets = [{ id: 'specialist', text: 'Handled over 150 accounts', source: 'user' }];
const other = newExperience('work');
Object.assign(other, { org: 'Different Company', title: 'Analyst', start: '2022', end: '2023' });
p.experience = [earlier, other, current];
const before = JSON.stringify(p);
const groups = companyRoles(p.experience);
assert.equal(groups.length, 2);
assert.deepEqual(
  groups[0].items.map((x) => x.title),
  ['Team Lead', 'Specialist'],
);
assert.equal(groups[1].name, 'Different Company');
assert.equal(JSON.stringify(p), before);
const next = newCompanyRole(current);
assert.equal(next.org, current.org);
assert.equal(next.companyDescription, current.companyDescription);
assert.equal(next.title, '');
assert.equal(next.start, '');
assert.equal(next.end, '');
assert.equal(next.bullets.length, 0);
assert.notEqual(next.id, current.id);
assert.deepEqual(next.answers, {});
assert.equal(afterRoleTitle(next), 'start');
assert.equal(afterRoleTitle(newExperience('work')), 'org');
assert.equal(afterRoleTitle({ ...next, kind: 'military' }), 'org');
const unknown1 = newExperience('work'),
  unknown2 = newExperience('work');
assert.equal(companyRoles([unknown1, unknown2]).length, 2);
assert.equal(companyRoles([current, { ...earlier, kind: 'volunteer' }]).length, 2);
assert.equal(companyRoles([current, { ...earlier, org: 'Example Company Ltd' }]).length, 2);
for (const lang of ['he', 'en'] as const) {
  p.cvLang = lang;
  for (const template of ['classic', 'modern', 'minimal', 'teal'] as const) {
    p.design.template = template;
    const html = renderToStaticMarkup(createElement(CvDocument, { profile: p }));
    const xml = docxParts(p)['word/document.xml'];
    for (const output of [html, xml]) {
      assert.equal((output.match(/Example Company/g) || []).length, 1);
      assert(output.includes('Team Lead'));
      assert(output.includes('Specialist'));
      assert(output.includes('Led a team of 7'));
      assert(output.includes('Handled over 150 accounts'));
      assert(output.indexOf('Team Lead') < output.indexOf('Specialist'));
      assert(!output.includes('example   company'));
    }
    assert(!xml.includes('<w:tbl>'));
    // Every workplace has the same shape: company on its own line, roles below it, no indent.
    const paraWith = (t: string) => xml.split('<w:p>').find((x) => x.includes(t)) || '';
    assert(!paraWith('Team Lead').includes('<w:ind '));
    assert(!paraWith('Example Company').includes('<w:ind '));
    assert(!paraWith('Example Company').includes('Team Lead'));
    assert(!paraWith('Different Company').includes('<w:ind '));
    assert.equal((html.match(/class="cv-company-name"/g) || []).length, 2, template);
    assert(html.includes('cv-company-group'));
    assert(html.includes('2021 - 2024'));
    assert(html.includes(lang === 'he' ? '2024 - היום' : '2024 - Present'));
  }
}
const restored = parseBackup(backupJSON(p));
assert.deepEqual(restored.experience, normalizeProfile(p).experience);
earlier.show = false;
assert.equal(companyRoles(visibleExperience(p, 'experience'))[0].items.length, 1);
earlier.show = true;
// A second workplace starts with a visible separator in preview/PDF and Word.
{
  const html = renderToStaticMarkup(createElement(CvDocument, { profile: p }));
  assert.equal((html.match(/cv-new-company/g) || []).length, 1);
  // The second workplace has one role, and it still gets its own company line.
  assert(/cv-company-group cv-new-company/.test(html));
  const xml = docxParts(p)['word/document.xml'];
  assert.equal((xml.match(/w:color="DFE3E8"/g) || []).length, 1);
}
// A one-paragraph role at a single-role company keeps its one line (no extra company line).
{
  other.compact = true;
  other.bullets = [{ id: 'o1', text: 'Built monthly reports', source: 'user' }];
  const html = renderToStaticMarkup(createElement(CvDocument, { profile: p }));
  assert.equal((html.match(/class="cv-company-name"/g) || []).length, 1);
  const xml = docxParts(p)['word/document.xml'];
  assert.equal((xml.match(/Different Company/g) || []).length, 1);
  delete other.compact;
  other.bullets = [];
}
// Paragraph instead of bullets: same words, no list, other roles untouched, survives backup.
{
  current.bullets = [
    { id: 'a', text: 'Led a team of 7', source: 'user' },
    { id: 'b', text: 'Built reports for 100+ accounts.', source: 'user' },
  ];
  current.paragraph = true;
  const snapshot = JSON.stringify(current.bullets);
  for (const lang of ['he', 'en'] as const) {
    p.cvLang = lang;
    for (const template of ['classic', 'modern', 'minimal', 'teal', 'sidebar', 'twocol'] as const) {
      p.design.template = template;
      const html = renderToStaticMarkup(createElement(CvDocument, { profile: p }));
      const words = html.replace(/<[^>]+>/g, '');
      assert(html.includes('cv-para'), template);
      assert(words.includes('Led a team of 7.'), template);
      assert(words.includes('Built reports for 100+ accounts.'), template);
      // Each line is its own paragraph, so there is visible space between the points.
      assert.equal((html.match(/class="cv-para"/g) || []).length, 2, template);
      assert(!words.includes('accounts..'), template);
      assert(words.includes('Handled over 150 accounts'), template);
      assert.equal((html.match(/<ul>/g) || []).length, 1, template);
      const xml = docxParts(p)['word/document.xml'];
      const xmlWords = xml.replace(/<[^>]+>|\u200e/g, '');
      assert(xmlWords.includes('Led a team of 7.'), template);
      assert(xmlWords.includes('Built reports for 100+ accounts.'), template);
      assert(!xmlWords.includes('Led a team of 7. Built'), template);
      assert.equal((xml.match(/<w:numId w:val="1"\/>/g) || []).length, 1, template);
    }
  }
  assert.equal(JSON.stringify(current.bullets), snapshot);
  assert.equal(
    parseBackup(backupJSON(p)).experience.find((x) => x.id === current.id)?.paragraph,
    true,
  );
  delete current.paragraph;
  assert.equal(
    normalizeProfile(p).experience.find((x) => x.id === current.id)?.paragraph,
    undefined,
  );
}
console.log(
  'PASS company roles: paragraph option keeps text and backups; separator between workplaces; no repeated employer question when known; independent new role; exact-name grouping; dates, bullets, order and backups preserved; hidden roles, unknown employers, 3 templates and both languages',
);
