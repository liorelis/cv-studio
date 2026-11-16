import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import JSZip from 'jszip';
import { linesToImport, textToLines, findDates, headingKind } from '../src/import/cv-text';
import { pdfLines, visualToLogical } from '../src/import/pdf-text';
import { docxLines } from '../src/import/docx-text';
import { fromLines, fromPaste } from '../src/import/read-file';

// Headings
assert.equal(headingKind('Work Experience'), 'experience');
assert.equal(headingKind('ניסיון תעסוקתי:'), 'experience');
assert.equal(headingKind('S K I L L S'), 'skills');
assert.equal(headingKind('Summary ______________'), 'summary');
assert.equal(headingKind('Education & Courses'), 'education');
assert.equal(headingKind('skills, creative, highly'), null, 'a wrapped sentence is not a heading');
assert.equal(headingKind('Managed the team'), null);

// Dates
assert.deepEqual(findDates('Jan 2026 - Present'), {
  start: '2026-01',
  end: '',
  current: true,
  rest: '',
});
assert.deepEqual(findDates('03/2021 - היום')?.current, true);
assert.equal(findDates('02/2021 - 01/2019')?.start, '2019-01', 'reversed range is put in order');
assert.equal(findDates('2020-21')?.end, '2021');
assert.equal(findDates('GPA: 91.98/100'), null, 'a grade is not a date');
assert.equal(findDates('Managed over 2000 customers across the region every month'), null);
assert.equal(findDates('Candex | Team Lead | 2024')?.start, '2024');

// Hebrew from visual order (as placed on a PDF page) back to reading order
assert.equal(visualToLogical('תרמשמ תלהנמ'), 'מנהלת משמרת');
assert.equal(visualToLogical('Excel-ב שומיש'), 'שימוש ב-Excel');
assert.equal(visualToLogical('םויה - 03/2021'), '03/2021 - היום');
assert.equal(visualToLogical('(ףסונ עדימ)'), '(מידע נוסף)');

// A plain-text CV, as pasted
const text = `Dana Levi
Customer Success Manager
dana.levi@example.com | 052-123-4567 | Haifa | linkedin.com/in/dana-levi

Summary
Customer success manager with five years in SaaS support.

Work Experience
Acme Software | Customer Success Manager\t\tMar 2022 - Present
• Manage 40 enterprise accounts.
• Built onboarding guides for new customers.
Beta Ltd | Support Specialist\t\t2019 - 2022
• Answered phone and email tickets.

Military Service
IDF Intelligence Corps | Operations NCO\t\t2016 - 2018
• Coordinated daily shift schedules.

Education
B.A. Economics | University of Haifa\t\t2015 - 2019

Skills
Tools: Zendesk, Salesforce, Excel
Languages: Hebrew (native), English (fluent)

References
Available upon request`;
const d = linesToImport(textToLines(text));
assert.equal(d.personal.name, 'Dana Levi');
assert.equal(d.targetRole, 'Customer Success Manager');
assert.equal(d.personal.email, 'dana.levi@example.com');
assert.equal(d.personal.phone, '052-123-4567');
assert.equal(d.personal.area, 'Haifa');
assert.deepEqual(d.links, ['linkedin.com/in/dana-levi']);
assert.match(d.summary, /^Customer success manager/);
assert.equal(d.experience.length, 3);
assert.deepEqual(
  d.experience.map((e) => [
    e.kind,
    e.title,
    e.company,
    e.start,
    e.end,
    e.current,
    e.bullets.length,
  ]),
  [
    ['work', 'Customer Success Manager', 'Acme Software', '2022-03', '', true, 2],
    ['work', 'Support Specialist', 'Beta Ltd', '2019', '2022', false, 1],
    ['military', 'Operations NCO', 'IDF Intelligence Corps', '2016', '2018', false, 1],
  ],
);
assert.deepEqual(
  d.education.map((e) => [e.kind, e.title, e.institution, e.start, e.end]),
  [['degree', 'B.A. Economics', 'University of Haifa', '2015', '2019']],
);
assert.deepEqual(d.skills, ['Tools: Zendesk', 'Tools: Salesforce', 'Tools: Excel']);
assert.deepEqual(d.languages, [
  { name: 'Hebrew', level: 'native' },
  { name: 'English', level: 'fluent' },
]);
assert.deepEqual(d.extra, [], 'references are left to the references option');
// Every word of the source that belongs to the CV is still there (nothing invented, nothing dropped).
const all = JSON.stringify(d);
for (const word of [
  'Manage 40 enterprise accounts.',
  'Built onboarding guides for new customers.',
  'Coordinated daily shift schedules.',
])
  assert.ok(all.includes(word), word);
// The draft passes the same checks as a chat import.
const checked = fromPaste(text, 'he');
assert.equal(checked.source, 'auto');
assert.equal(checked.result.profile.experience.length, 3);
assert.equal(checked.result.profile.languages.length, 2);
// Paste of JSON still goes the chat route.
assert.equal(
  fromPaste(
    JSON.stringify({
      format: 'cv-studio-import',
      version: 1,
      language: 'en',
      personal: { name: 'A B' },
    }),
    'en',
  ).source,
  'chat',
);
assert.throws(() => fromLines([], 'he'), /scan/);

// Hebrew, with wrapped bullets and the company named once above its roles
const he = linesToImport([
  { text: 'נועה כהן', size: 24, bold: true, row: 0 },
  { text: 'noa@example.com | 0521234567 | חיפה', size: 10, row: 1 },
  { text: 'ניסיון תעסוקתי', size: 12, bold: true, row: 2 },
  { text: 'סופר כהן', size: 11, bold: true, row: 3 },
  { text: '2019 - היום', size: 10, row: 3 },
  { text: 'מנהלת משמרת', size: 11, bold: true, row: 4 },
  { text: '03/2021 - היום', size: 10, row: 4 },
  { text: '• ניהלתי צוות של שישה עובדים במשמרות בוקר וערב ואחראית על', size: 10, row: 5 },
  { text: 'סגירת קופה.', size: 10, row: 6, cont: true },
  { text: 'קופאית', size: 11, bold: true, row: 7 },
  { text: '01/2019 - 02/2021', size: 10, row: 7 },
  { text: '• עבודה בקופה.', size: 10, row: 8 },
  { text: 'שפות', size: 12, bold: true, row: 9 },
  { text: 'עברית - שפת אם, אנגלית - טובה', size: 10, row: 10 },
]);
assert.equal(he.language, 'he');
assert.equal(he.personal.area, 'חיפה');
assert.deepEqual(
  he.experience.map((e) => [e.title, e.company, e.start, e.current, e.bullets]),
  [
    [
      'מנהלת משמרת',
      'סופר כהן',
      '2021-03',
      true,
      ['ניהלתי צוות של שישה עובדים במשמרות בוקר וערב ואחראית על סגירת קופה.'],
    ],
    ['קופאית', 'סופר כהן', '2019-01', false, ['עבודה בקופה.']],
  ],
);
assert.deepEqual(he.languages, [
  { name: 'עברית', level: 'native' },
  { name: 'אנגלית', level: 'good' },
]);

// Private details are not carried over
const priv = linesToImport(
  textToLines('Dana Levi\nID: 123456789\nMarital status: married\n\nSkills\nExcel'),
);
assert.ok(!JSON.stringify(priv).includes('123456789'));
assert.ok(!JSON.stringify(priv).includes('married'));

// A small PDF (one compressed content stream, standard font), read from bytes
const pdf = (content: string) => {
  const stream = deflateSync(Buffer.from(content, 'latin1'));
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>',
    null,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
  ];
  const parts: Buffer[] = [Buffer.from('%PDF-1.4\n')];
  objs.forEach((o, i) => {
    if (o === null)
      parts.push(
        Buffer.from(
          `${i + 1} 0 obj\n<< /Length ${stream.length} /Filter /FlateDecode >>\nstream\n`,
        ),
        stream,
        Buffer.from('\nendstream\nendobj\n'),
      );
    else parts.push(Buffer.from(`${i + 1} 0 obj\n${o}\nendobj\n`));
  });
  parts.push(Buffer.from('trailer\n<< /Root 1 0 R >>\n%%EOF\n'));
  return new Uint8Array(Buffer.concat(parts));
};
const at = (x: number, y: number, font: string, size: number, s: string) =>
  `BT /${font} ${size} Tf ${x} ${y} Td (${s}) Tj ET\n`;
const content =
  at(50, 790, 'F2', 20, 'Dana Levi') +
  at(50, 770, 'F1', 10, 'dana.levi@example.com | 052-123-4567') +
  at(50, 740, 'F2', 12, 'Experience') +
  at(50, 722, 'F2', 11, 'Acme Software | Customer Success Manager') +
  at(470, 722, 'F1', 10, 'Mar 2022 - Present') +
  at(60, 708, 'F1', 10, '\\225 Manage 40 enterprise accounts.') +
  at(50, 680, 'F2', 12, 'Education') +
  at(50, 662, 'F2', 11, 'B.A. Economics | University of Haifa') +
  at(470, 662, 'F1', 10, '2015 - 2019');

void (async () => {
  const lines = await pdfLines(pdf(content));
  assert.deepEqual(
    lines.map((l) => l.text),
    [
      'Dana Levi',
      'dana.levi@example.com | 052-123-4567',
      'Experience',
      'Acme Software | Customer Success Manager',
      'Mar 2022 - Present',
      '• Manage 40 enterprise accounts.',
      'Education',
      'B.A. Economics | University of Haifa',
      '2015 - 2019',
    ],
  );
  assert.equal(lines[0].bold, true);
  assert.equal(lines[3].row, lines[4].row, 'the dates share the row of their title');
  const r = fromLines(lines, 'en').profile;
  assert.equal(r.personal.name, 'Dana Levi');
  assert.equal(r.experience[0].title, 'Customer Success Manager');
  assert.equal(r.experience[0].org, 'Acme Software');
  assert.equal(r.experience[0].current, true);
  assert.equal(r.education[0].institution, 'University of Haifa');

  // A small Word file
  const zip = new JSZip();
  const p = (t: string, extra = '') =>
    `<w:p>${extra}<w:r>${extra.includes('b') ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
  zip.file(
    'word/document.xml',
    `<?xml version="1.0"?><w:document xmlns:w="w"><w:body>` +
      p('דנה לוי', '<w:pPr><w:pStyle w:val="Title"/></w:pPr>') +
      p('dana@example.com') +
      p('ניסיון תעסוקתי', '<w:pPr><w:pStyle w:val="Heading1"/></w:pPr>') +
      `<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>אקמה | מנהלת לקוחות</w:t></w:r><w:r><w:tab/><w:t>2022 - היום</w:t></w:r></w:p>` +
      `<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/></w:numPr></w:pPr><w:r><w:t>ניהלתי 40 לקוחות.</w:t></w:r></w:p>` +
      `</w:body></w:document>`,
  );
  const docx = await zip.generateAsync({ type: 'uint8array' });
  const wl = await docxLines(docx);
  assert.deepEqual(
    wl.map((l) => [l.text, !!l.bullet]),
    [
      ['דנה לוי', false],
      ['dana@example.com', false],
      ['ניסיון תעסוקתי', false],
      ['אקמה | מנהלת לקוחות', false],
      ['2022 - היום', false],
      ['ניהלתי 40 לקוחות.', true],
    ],
  );
  const w = fromLines(wl, 'he').profile;
  assert.equal(w.cvLang, 'he');
  assert.equal(w.experience[0].title, 'מנהלת לקוחות');
  assert.equal(w.experience[0].org, 'אקמה');
  assert.equal(w.experience[0].current, true);
  assert.equal(w.experience[0].bullets[0].text, 'ניהלתי 40 לקוחות.');
  console.log('cv import: ok');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
