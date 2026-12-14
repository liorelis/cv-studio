import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { defaultDesign, newProfile, newExperience, normalizeProfile } from '../src/model/defaults';
import { nextPageFit, minAutoFit, BODY_PT, MIN_BODY_PT } from '../src/model/page-fit';
import { printedPageCount } from '../src/model/pagination';
import { backupJSON, parseBackup } from '../src/model/store';
import { CvDocument } from '../src/render/CvDocument';
import { docxParts } from '../src/render/docx';
import type { TemplateId } from '../src/model/types';

assert.equal(defaultDesign().autoFit, true);
const legacy = newProfile();
delete legacy.design.autoFit;
assert.equal(normalizeProfile(legacy).design.autoFit, true);
legacy.design.autoFit = false;
assert.equal(parseBackup(backupJSON(legacy)).design.autoFit, false);
assert.equal(nextPageFit(legacy.design, 2), null, 'explicit opt-out survives backup');
for (const pages of [0, 0.8, 1, 1.001, NaN, Infinity]) {
  assert.equal(nextPageFit(defaultDesign(), pages), null, 'already fits or no usable measurement');
}
let design = defaultDesign();
assert.deepEqual(nextPageFit(design, 1.01), { spacing: 'compact' });
Object.assign(design, nextPageFit(design, 1.01));
assert.deepEqual(nextPageFit(design, 1.01), { fit: 0.98 });
Object.assign(design, nextPageFit(design, 1.01));
assert.equal(nextPageFit(design, 1), null, 'stop as soon as the measured page fits');
Object.assign(design, nextPageFit(design, 5));
for (let i = 0; i < 10 && nextPageFit(design, 5); i++)
  Object.assign(design, nextPageFit(design, 5));
assert.equal(design.fit, minAutoFit(design.template));
assert.equal(design.fit, 0.91, '11pt templates may reach 10pt body text, not further');
assert.equal(nextPageFit(design, 5), null, 'irreducible overflow stops without an update loop');
assert.deepEqual(
  nextPageFit({ ...design, fit: 0.88 }, 5),
  { fit: 0.91 },
  'restore readability in old automatic drafts',
);
assert.deepEqual(
  nextPageFit({ ...design, fit: 0.88 }, 0.8),
  { fit: 0.91 },
  'readability matters even when an old draft fits',
);
assert.equal(
  nextPageFit({ ...design, autoFit: false, fit: 0.88 }, 5),
  null,
  'manual layout remains untouched',
);
for (const [template, body] of Object.entries(BODY_PT)) {
  const min = minAutoFit(template as TemplateId);
  assert(body * min >= MIN_BODY_PT, `${template}: body stays at least 10pt`);
  assert(body * (min - 0.01) < MIN_BODY_PT, `${template}: floor is not stricter than needed`);
}
assert.deepEqual(
  nextPageFit({ ...design, template: 'sidebar', fit: 0.91 }, 1.2),
  { fit: 0.96 },
  'switching to a 10.5pt template restores its own readable floor',
);
assert.deepEqual(nextPageFit({ ...defaultDesign(), spacing: 'airy' }, 2), { spacing: 'compact' });

// Fit changes layout alone. Both renderers must retain every fact in all templates/languages.
for (const cvLang of ['he', 'en'] as const) {
  for (const template of [
    'classic',
    'modern',
    'minimal',
    'sidebar',
    'twocol',
    'teal',
  ] as TemplateId[]) {
    const p = newProfile();
    p.cvLang = cvLang;
    p.design.template = template;
    p.personal.name = cvLang === 'he' ? 'דוגמה לבדיקה' : 'Example Candidate';
    p.summary = cvLang === 'he' ? 'ניהלתי מעל 150 חשבונות בנק' : 'Managed over 150 bank accounts';
    const e = newExperience('work');
    e.title = cvLang === 'he' ? 'ראש צוות' : 'Team Lead';
    e.org = 'Example Company';
    e.bullets = [{ id: 'fact', text: p.summary, source: 'user' }];
    p.experience = [e];
    p.skills = ['Excel', 'SQL'];
    const original = structuredClone(p);
    for (let step = 0; step < 10; step++) {
      const patch = nextPageFit(p.design, 3);
      if (!patch) break;
      Object.assign(p.design, patch);
    }
    assert.deepEqual(
      { ...p, design: original.design },
      original,
      'profile facts and visibility unchanged',
    );
    assert.deepEqual(parseBackup(backupJSON(p)).design, normalizeProfile(p).design);
    const html = renderToStaticMarkup(createElement(CvDocument, { profile: p }));
    const word = docxParts(p)['word/document.xml'];
    for (const text of [p.personal.name, p.summary, e.title, e.org, 'Excel', 'SQL']) {
      assert(html.includes(text), `${template}/${cvLang}: HTML retained ${text}`);
      assert(word.includes(text), `${template}/${cvLang}: Word retained ${text}`);
    }
    assert(html.includes(`--f:${minAutoFit(template)}`));
    assert(html.includes('tight'), 'fitting tightens margins and line height');
    assert(word.includes('w:top="567"'));
    const defaults = docxParts(p)['word/styles.xml'];
    const wordBody = Number(defaults.match(/<w:sz w:val="(\d+)"/)?.[1]);
    assert(wordBody >= 20 && wordBody <= 21, `${template}: Word body is 10-10.5pt at the floor`);
  }
}
console.log(
  'PASS one-page defaults, opt-out/backup, bounded measured fitting, readable body sizes, and content retention in Hebrew/English across six HTML/Word templates',
);

// Physical page labels use the same tolerance as fitting and never show fractional counts.
for (const [usage, count] of [
  [0, 1],
  [0.7, 1],
  [1, 1],
  [1.001, 1],
  [1.01, 2],
  [1.7, 2],
  [2, 2],
  [2.02, 3],
  [NaN, 1],
  [Infinity, 1],
]) {
  assert.equal(printedPageCount(usage), count);
}
console.log('PASS physical page count labels and boundary tolerance');
