// Decides which questions to ask for one role. Rule from the spec: ask only if
// the answer could add useful information that we don't already have.

import type { Answer, ExperienceItem, Profile } from '../model/types';
import { QUESTIONS, TOPICS, type Condition, type Question } from './bank';

export const hasValue = (a: Answer | undefined): boolean => {
  if (!a || a.skipped) return false;
  const v = a.value;
  if (typeof v === 'boolean') return true;
  if (Array.isArray(v)) return v.length > 0;
  return typeof v === 'string' && v.trim() !== '';
};

const isYes = (a: Answer | undefined): boolean => !!a && !a.skipped && a.value === true;

function holds(c: Condition, item: ExperienceItem, p: Profile): boolean {
  if (c.kind && !c.kind.includes(item.kind)) return false;
  if (c.field && (!p.goal.field || !c.field.includes(p.goal.field))) return false;
  if (c.stage && (!p.goal.stage || !c.stage.includes(p.goal.stage))) return false;
  if (c.topic && !TOPICS[c.topic].test(`${item.title} ${item.notes}`)) return false;
  if (c.answeredYes && !isYes(item.answers[c.answeredYes])) return false;
  if (c.answered && !hasValue(item.answers[c.answered])) return false;
  return true;
}

export function applies(q: Question, item: ExperienceItem, p: Profile): boolean {
  if (q.when.all && !holds(q.when.all, item, p)) return false;
  if (q.when.any && !q.when.any.some((c) => holds(c, item, p))) return false;
  return true;
}

function alreadyKnown(q: Question, item: ExperienceItem): boolean {
  if (!q.alreadyKnown) return false;
  const text = [item.notes, ...item.bullets.map((b) => b.text)].join('\n');
  return q.alreadyKnown.test(text);
}

/** Questions still worth asking, most important first. Answered or skipped ones never return. */
export function openQuestions(item: ExperienceItem, p: Profile): Question[] {
  // A follow-up goes straight after the question that opened it, while the topic is fresh.
  const followUpOfAnswered = new Set(
    QUESTIONS.filter(
      (q) => hasValue(item.answers[q.id]) && item.answers[q.id].value !== false,
    ).flatMap((q) => q.followUp ?? []),
  );
  return QUESTIONS.filter((q) => applies(q, item, p))
    .filter((q) => {
      const a = item.answers[q.id];
      if (a?.skipped) return false;
      if (a && a.value !== undefined && !(typeof a.value === 'string' && a.value.trim() === ''))
        return false;
      return !alreadyKnown(q, item);
    })
    .map((q, i) => ({ q, i, rank: q.importance + (followUpOfAnswered.has(q.id) ? 10 : 0) }))
    .sort((a, b) => b.rank - a.rank || a.i - b.i)
    .map((x) => x.q);
}

/** Questions the user already answered or skipped, for review and change. */
export function handledQuestions(
  item: ExperienceItem,
  p: Profile,
): { q: Question; answer: Answer }[] {
  return QUESTIONS.filter((q) => item.answers[q.id] && applies(q, item, p)).map((q) => ({
    q,
    answer: item.answers[q.id],
  }));
}

/** Clear follow-up answers when their parent is changed to "no", so stale data can't leak into phrasing. */
export function cascadeClear(item: ExperienceItem, qid: string): void {
  const q = QUESTIONS.find((x) => x.id === qid);
  if (!q?.followUp) return;
  for (const f of q.followUp) {
    delete item.answers[f];
    cascadeClear(item, f);
  }
}
