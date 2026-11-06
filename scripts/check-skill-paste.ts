import assert from 'node:assert/strict';
import {
  splitSkillList,
  planSkillPaste,
  applySkillPaste,
  findSkillDuplicates,
  cleanSkillList,
  skillCore,
  looksLikeList,
} from '../src/model/skill-paste';
import { catalogueKey } from '../src/guided/skills';
assert.deepEqual(
  splitSkillList('HighRadius, Monday.com, Power BI (Academic), Power Query (Academic)'),
  ['HighRadius', 'Monday.com', 'Power BI (Academic)', 'Power Query (Academic)'],
);
assert.deepEqual(
  splitSkillList('Power BI (DAX, Power Query); SQL\n• Excel | Python'),
  ['Power BI (DAX, Power Query)', 'SQL', 'Excel', 'Python'],
  'commas inside brackets stay',
);
assert.deepEqual(splitSkillList(' , ,Excel,, '), ['Excel']);
assert.ok(!looksLikeList('Excel'));
assert.ok(looksLikeList('Excel, SQL'));
assert.equal(skillCore('Systems: Power BI (Academic)'), skillCore('power bi'));
assert.equal(skillCore('Monday.com'), skillCore('Monday'));
const existing = ['NetSuite', 'Power BI', 'Excel'];
const plan = planSkillPaste(
  existing,
  splitSkillList('netsuite, Power BI (Academic), SQL, SQL, Monday.com, monday, אקסל'),
  catalogueKey,
);
assert.deepEqual(
  plan.repeated,
  ['netsuite', 'SQL'],
  'exact repeats (any case) are skipped, also inside the paste',
);
assert.deepEqual(plan.add, ['SQL', 'Monday.com']);
assert.deepEqual(
  plan.similar.map((x) => [x.incoming, x.existing]),
  [
    ['Power BI (Academic)', 'Power BI'],
    ['monday', 'Monday.com'],
    ['אקסל', 'Excel'],
  ],
);
assert.deepEqual(
  applySkillPaste(existing, plan),
  ['NetSuite', 'Power BI', 'Excel', 'SQL', 'Monday.com'],
  'default keeps what is already there',
);
assert.deepEqual(applySkillPaste(existing, plan, ['incoming', 'both', 'existing']), [
  'NetSuite',
  'Power BI (Academic)',
  'Excel',
  'monday',
  'SQL',
  'Monday.com',
]);
assert.deepEqual(existing, ['NetSuite', 'Power BI', 'Excel'], 'input not mutated');
const messy = ['Excel', 'SQL', 'excel', 'Power BI', 'Power BI (Academic)', 'Python'];
assert.deepEqual(findSkillDuplicates(messy, catalogueKey), [
  ['Excel', 'excel'],
  ['Power BI', 'Power BI (Academic)'],
]);
assert.deepEqual(cleanSkillList(messy, catalogueKey), ['Excel', 'SQL', 'Power BI', 'Python']);
assert.equal(
  applySkillPaste(
    [],
    planSkillPaste(
      [],
      Array.from({ length: 80 }, (_, i) => 'Skill ' + i),
    ),
  ).length,
  60,
  '60 limit',
);
console.log(
  'PASS skill paste: comma lists split (not inside brackets), exact repeats skipped, near-duplicates and Hebrew/English aliases flagged, choices applied, clean all keeps first',
);
{
  const { parseSkillPaste, looksLikeSkillPaste } = await import('../src/model/skill-paste');
  const { joinSkill, groupSkills } = await import('../src/model/skill-groups');
  const text = `Business & Process Improvement: Business Process Improvement, Business Analysis, Requirements Gathering, Workflow Optimization, Process Documentation, Process Standardization, Problem Solving, Operational Controls.
Systems & Automation: Workflow Automation, System Configuration, Zendesk Triggers & Automations, NetSuite Reporting, Banking Integrations, MT940 Processing, Payment Template Testing, AI-Assisted Workflows.
Leadership & Operations: Team Leadership, People Management, Workload Management, Knowledge Management, Cross-Functional Collaboration, Operational Management.
Tools & Data: NetSuite, Zendesk, HighRadius, Monday.com, Microsoft Excel, SQL, Power BI, Power Query, DAX, Tableau, Python.`;
  const items = parseSkillPaste(text);
  assert.equal(items.length, 33);
  assert.deepEqual(
    [...new Set(items.map((i) => i.label))],
    [
      'Business & Process Improvement',
      'Systems & Automation',
      'Leadership & Operations',
      'Tools & Data',
    ],
  );
  assert.equal(
    items.find((i) => i.text.startsWith('Operational C'))!.text,
    'Operational Controls',
    'trailing period removed',
  );
  assert.ok(
    items.some((i) => i.text === 'Monday.com'),
    'dots inside names kept',
  );
  assert.ok(items.some((i) => i.text === 'Zendesk Triggers & Automations'));
  const g = groupSkills(
    items.map((i) => joinSkill(i.label, i.text)),
    [...new Set(items.map((i) => i.label))],
  );
  assert.deepEqual(
    g.map((x) => [x.label, x.skills.length]),
    [
      ['Business & Process Improvement', 8],
      ['Systems & Automation', 8],
      ['Leadership & Operations', 6],
      ['Tools & Data', 11],
    ],
  );
  const loose = parseSkillPaste(
    'Business Process Improvement, Business Analysis, Requirements Gathering, Operational Controls.',
  );
  assert.ok(
    loose.every((i) => i.label === '') && loose.length === 4,
    'no heading: the person is asked',
  );
  assert.ok(
    looksLikeSkillPaste(text) && looksLikeSkillPaste('a, b') && !looksLikeSkillPaste('Excel'),
  );
  console.log(
    'PASS skill paste with sections: "Section: a, b." lines filed automatically, 33 skills in 4 sections, plain lists wait for a section choice',
  );
}
