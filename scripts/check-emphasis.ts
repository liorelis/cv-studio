import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { newProfile, newExperience, normalizeProfile } from '../src/model/defaults';
import { backupJSON, parseBackup } from '../src/model/store';
import {
  emphasisParts,
  toggleEmphasis,
  normalizeEmphasis,
  emphasisFields,
  rebaseRanges,
  displayOffsets,
} from '../src/model/emphasis';
import { displayCvText } from '../src/model/text';
import { CvDocument } from '../src/render/CvDocument';
import { docxParts } from '../src/render/docx';
assert.equal(displayCvText('Systems & Data'), 'Systems and Data');
assert.equal(displayCvText('AT&T'), 'AT&T');
assert.equal(displayCvText('https://example.org/?a=1&b=2'), 'https://example.org/?a=1&b=2');
const p = newProfile();
p.cvLang = 'en';
p.summary = 'Operations and workflow automation.';
p.goal.role = 'Systems & Automation';
p.skills = [
  'Business: Analysis',
  'Systems & Data: SQL (Advanced)',
  'Systems & Data: Python (Academic)',
];
const role = newExperience('project');
role.id = 'project';
role.title = 'CV Studio';
role.org = 'Personal Project';
role.bullets = [
  {
    id: 'b1',
    text: 'Built a resume application. Prepared this resume for regeneration in CV Studio.',
    source: 'user',
  },
];
p.experience = [role];
const text = role.bullets[0].text;
const start = text.indexOf('Prepared');
const key = `bullet:${role.id}:b1`;
p.emphasis = { [key]: toggleEmphasis(text, start, text.length) };
assert.equal(
  emphasisParts(text, p.emphasis[key])
    .map((x) => x.text)
    .join(''),
  text,
);
assert.equal(toggleEmphasis(text, start, text.length, p.emphasis[key]).ranges.length, 0);
assert.deepEqual(
  toggleEmphasis('abcdefghij', 3, 7, { source: 'abcdefghij', ranges: [[1, 9]] }).ranges,
  [
    [1, 3],
    [7, 9],
  ],
);
assert(!emphasisParts('Changed text', p.emphasis[key]).some((x) => x.bold));
assert(normalizeEmphasis({ x: { source: 'abc', ranges: [[0, 999]] } }) === undefined);
assert(
  normalizeEmphasis(JSON.parse('{"__proto__":{"source":"abc","ranges":[[0,1]]}}')) === undefined,
);
const restored = parseBackup(backupJSON(p));
assert.deepEqual(restored.emphasis, p.emphasis);
assert.deepEqual(normalizeProfile(p).emphasis, p.emphasis);
assert(emphasisFields(p).some((x) => x.key === key));
for (const lang of ['en', 'he'] as const) {
  p.cvLang = lang;
  for (const template of ['classic', 'modern', 'minimal'] as const) {
    p.design.template = template;
    const html = renderToStaticMarkup(createElement(CvDocument, { profile: p }));
    const xml = docxParts(p)['word/document.xml'];
    assert(html.includes('<strong>'));
    assert(!html.includes('**Prepared'));
    assert(xml.includes('<w:b/><w:bCs/>'));
    assert(xml.includes('Prepared this resume for regeneration in CV Studio.'));
    assert(!xml.includes('**'));
    assert(html.includes('Systems and Data'));
    assert(xml.includes('Systems and Data'));
    assert(html.includes('SQL (Advanced)'));
    assert(!html.includes('data-cv-field='));
  }
}
const before = role.bullets[0].text;
renderToStaticMarkup(createElement(CvDocument, { profile: p, preview: true }));
assert.equal(role.bullets[0].text, before);
console.log(
  'PASS emphasis: precise partial bold and removal, unchanged text, stale range protection, validated backups, Hebrew/English and all templates in HTML/Word, and display conversion without changing URLs or brands',
);
{
  // Bold survives edits elsewhere in the line, and is dropped only when the bolded words are gone.
  const s = 'Built a CV builder in Hebrew and English';
  const st = toggleEmphasis(s, s.indexOf('Hebrew'), s.indexOf('Hebrew') + 6);
  const edited = 'Designed and built a CV builder in Hebrew and English';
  assert.deepEqual(
    emphasisParts(edited, st)
      .filter((x) => x.bold)
      .map((x) => x.text),
    ['Hebrew'],
    'bold follows the phrase after an edit',
  );
  assert.deepEqual(
    emphasisParts('Built a CV builder in English', st).filter((x) => x.bold),
    [],
    'removed words lose bold, nothing else gets it',
  );
  assert.deepEqual(
    rebaseRanges('Hebrew x Hebrew', { source: 'Hebrew x Hebrew', ranges: [[9, 15]] }),
    [[9, 15]],
  );
  // Field offsets map to what the CV shows: "&" becomes "and".
  const raw = 'Systems & Data reports';
  const [a, b] = displayOffsets(raw, raw.indexOf('Data'), raw.indexOf('Data') + 4);
  assert.equal(displayCvText(raw).slice(a, b), 'Data');
  // Mixed Hebrew/English: the same words bold in HTML and Word, no reordering and no stray marks.
  const he = newProfile();
  he.cvLang = 'he';
  const r = newExperience('work');
  r.id = 'w';
  r.title = 'ראש צוות';
  r.org = 'חברה';
  const line = 'הטמעת Salesforce בצוות';
  r.bullets = [{ id: 'x', text: line, source: 'user' }];
  he.experience = [r];
  const k = 'bullet:w:x';
  he.emphasis = {
    [k]: toggleEmphasis(line, line.indexOf('Salesforce'), line.indexOf('Salesforce') + 10),
  };
  const html = renderToStaticMarkup(createElement(CvDocument, { profile: he }));
  assert.match(html, /<strong>(<bdi[^>]*>)?Salesforce(<\/bdi>)?<\/strong>/);
  const xml = docxParts(he)['word/document.xml'];
  const runs = [...xml.matchAll(/<w:r>(.*?)<\/w:r>/g)]
    .map((m) => m[1])
    .filter((r) => /Salesforce|הטמעת|בצוות/.test(r));
  const texts = runs.map((r) => r.match(/<w:t[^>]*>(.*?)<\/w:t>/)![1]);
  assert.equal(
    texts.join('').replace(/[‎‏‪-‮⁦-⁩]/g, ''),
    line,
    'Word keeps the original word order',
  );
  assert.ok(
    runs.find((r) => r.includes('Salesforce'))!.includes('<w:b/>'),
    'only the selected word is bold',
  );
  assert.ok(!runs.find((r) => r.includes('הטמעת'))!.includes('<w:b/>'));
  assert.ok(!/[*_]{2}|&lt;b&gt;/.test(xml + html), 'no markdown or tag text');
  // Hebrew summary bold persists in backup.
  he.summary = 'ניסיון בניהול צוות';
  he.emphasis.summary = toggleEmphasis(he.summary, 7, he.summary.length);
  assert.deepEqual(parseBackup(backupJSON(he)).emphasis?.summary, he.emphasis.summary);
  console.log(
    'PASS bold editing: survives edits, "&" offsets, mixed Hebrew/English in HTML and Word, summary in backup',
  );
}
{
  const { honourRange } = await import('../src/model/emphasis');
  const pick = (s: string) => {
    const r = honourRange(s);
    return r ? s.slice(r[0], r[1]) : null;
  };
  assert.equal(
    pick('Completed a military Commanders Course and received two Certificates of Excellence.'),
    'two Certificates of Excellence',
  );
  assert.equal(pick('Received the Excellence Award for 2024'), 'Excellence Award');
  assert.equal(pick("Named to the Dean's List twice"), "Dean's List");
  assert.equal(pick('קיבלתי תעודת הצטיינות של המפקד'), 'תעודת הצטיינות של המפקד');
  assert.equal(pick('סיימתי את הקורס כמצטיינת מחזור'), 'מצטיינת מחזור');
  assert.equal(pick('קיבלתי שתי תעודות הצטיינות'), 'שתי תעודות הצטיינות');
  assert.equal(
    pick('Provided excellent customer service'),
    null,
    'ordinary praise is not an honour',
  );
  assert.equal(pick('Managed budget planning for NIS 300 million'), null);
  assert.equal(pick('עבדתי בשירות לקוחות מצוין'), null);
  console.log(
    "PASS honours: certificates of excellence, awards, Dean's List and Hebrew honours found for one-click bold; ordinary praise ignored",
  );
}
