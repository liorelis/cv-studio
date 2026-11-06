import assert from 'node:assert/strict';
import { newProfile, newExperience, newEducation, normalizeProfile } from '../src/model/defaults';
import {
  guideFlow,
  validGuide,
  currentGuide,
  guideFromHash,
  legacyStep,
} from '../src/model/navigation';
import { backupJSON, parseBackup } from '../src/model/store';
import { mentionedSkills } from '../src/guided/skills';
for (const persona of ['', 'student', 'academic', 'released', 'experienced', 'switch', 'return']) {
  const flow = guideFlow(persona);
  assert.equal(new Set(flow).size, flow.length);
  assert(flow.indexOf(8) > flow.indexOf(3));
  assert(flow.indexOf(8) > flow.indexOf(4));
  assert(flow.indexOf(8) < flow.indexOf(5));
}
const p = newProfile();
const role = newExperience('work');
role.title = 'תפקיד לדוגמה';
role.answers = {
  'story-responsibilities': {
    value: 'הכנתי דוחות ב-Excel\nעיצבתי מסכים ב-Figma\nאין לי ניסיון ב-SQL',
  },
};
p.experience = [role];
p.goal.jobAd = 'Required: Python, Docker';
p.goal.role = 'Python developer';
const edu = newEducation();
edu.note = 'פרויקט גמר ב-React';
p.education = [edu];
const before = JSON.stringify(p);
const skills = mentionedSkills(p).map((s) => s.label.en);
assert(skills.includes('Excel'));
assert(skills.includes('Figma'));
assert(skills.includes('React'));
assert(!skills.includes('SQL'));
assert(!skills.includes('Python'));
assert(!skills.includes('Docker'));
assert.equal(JSON.stringify(p), before, 'Suggestions never select a skill');
p.skills = ['Figma'];
assert(!mentionedSkills(p).some((s) => s.label.en === 'Figma'));
p.design.hidden = ['experience'];
assert(!mentionedSkills(p).some((s) => s.label.en === 'Excel'));
p.design.hidden = [];
role.show = false;
assert(!mentionedSkills(p).some((s) => s.label.en === 'Excel'));
for (const question of ['skills', 'languages', 'language-level']) {
  p.languages = [{ id: 'lang', name: 'Hebrew', level: 'native' }];
  p.guide = { stage: 4, question, item: '', edu: 'lang', persona: 'student' };
  p.resumeGuide = { ...p.guide };
  const restored = parseBackup(backupJSON(p));
  assert.equal(restored.guide?.stage, 8);
  assert.equal(restored.guide?.question, question);
  assert.equal(restored.resumeGuide?.stage, 8);
  assert.equal(currentGuide(p).stage, 8);
  assert.equal(guideFromHash('#education', p, p.guide)?.stage, 8);
}
p.guide = { stage: 8, question: 'skills', item: '', edu: '', persona: 'student' };
assert.equal(normalizeProfile(p).guide?.stage, 8);
assert.equal(parseBackup(backupJSON(p)).guide?.stage, 8);
assert.equal(guideFromHash('#skills', p)?.question, 'skills');
assert.equal(legacyStep(8), 4);
assert.equal(
  validGuide({ ...p.guide, question: 'language-level', edu: 'missing' }, p)?.question,
  'languages',
);
console.log(
  'PASS skills flow: all personas, legacy migration, exact resume, URL navigation, work/study suggestions, negation, privacy and explicit selection',
);
{
  // QA: a shift manager at a supermarket sees retail skills before Agile and risk management.
  const { recommendedGroups } = await import('../src/guided/skills');
  const { newProfile: np, newExperience: ne } = await import('../src/model/defaults');
  const sm = np();
  sm.goal.role = 'מנהלת משמרת';
  const j = ne('work');
  j.title = 'אחראית משמרת';
  j.org = 'רמי לוי';
  sm.experience = [j];
  const ids = recommendedGroups(sm).map((g) => g.id);
  if (ids[0] !== 'hospitality') throw new Error('retail first, got ' + ids.join(','));
  if (!ids.includes('projects')) throw new Error('projects still offered');
  const pm = np();
  pm.goal.role = 'מנהלת פרויקטים';
  if (recommendedGroups(pm)[0].id !== 'projects')
    throw new Error('project managers keep projects first');
  const cs = np();
  cs.goal.role = 'קופאית';
  cs.experience = [Object.assign(ne('work'), { title: 'קופאית', org: 'סופר' })];
  if (recommendedGroups(cs)[0].id !== 'hospitality') throw new Error('cashier is retail');
  console.log(
    'PASS skill suggestions: field-specific groups before generic management, project managers unchanged',
  );
}
