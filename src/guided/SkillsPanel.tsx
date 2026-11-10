import { Fragment, useEffect, useState } from 'react';
import { SkillSections, SUGGESTED_SECTIONS, currentSections } from './SkillSections';
import { splitSkill } from '../model/skill-groups';
import { useT } from '../i18n';
import { useApp } from '../ui/controls';
import {
  SKILL_GROUPS,
  recommendedGroups,
  mentionedSkills,
  searchSkills,
  selectedValue,
  skillKey,
  catalogueKey,
  type SkillOption,
} from './skills';
import {
  applySkillPaste,
  cleanSkillList,
  findSkillDuplicates,
  looksLikeSkillPaste,
  parseSkillPaste,
  planSkillPaste,
  type PairChoice,
  type PastePlan,
} from '../model/skill-paste';
import { joinSkill } from '../model/skill-groups';
import { displayCvText } from '../model/text';

// Compare the skill itself, not "Section: skill", so "Excel" and "אקסל" count as the same skill.
const skillAlias = (s: string) => catalogueKey(splitSkill(s)?.text || s);

export function SkillsPanel() {
  const { p, update, toast } = useApp();
  const t = useT();
  const [category, Category] = useState('suggested');
  const [query, Query] = useState('');
  const [custom, Custom] = useState('');
  const [more, More] = useState(false);
  const [pending, Pending] = useState<{
    plan: PastePlan;
    choices: PairChoice[];
    labels?: string[];
  } | null>(null);
  const [askFor, AskFor] = useState<{
    items: { label: string; text: string }[];
    custom: string;
  } | null>(null);
  const recommended = recommendedGroups(p);
  const relevantIds = new Set(recommended.map((g) => g.id));
  const groups = [...recommended, ...SKILL_GROUPS.filter((g) => !relevantIds.has(g.id))];
  const active = SKILL_GROUPS.find((g) => g.id === category);
  const suggestions = searchSkills(
    '',
    recommended.length
      ? recommended
      : SKILL_GROUPS.filter((g) => ['office', 'collaboration'].includes(g.id)),
  );
  const mentioned = mentionedSkills(p);
  const all = query.trim()
    ? searchSkills(query)
    : category === 'suggested'
      ? suggestions.filter((s) => !mentioned.some((m) => m.id === s.id))
      : active?.skills || [];
  const limit = 12;
  const visible = more || query.trim() ? all : all.slice(0, limit);
  const add = (text: string) => {
    if (!text.trim()) return;
    const known = SKILL_GROUPS.flatMap((g) => g.skills).find((option) =>
      [option.label.he, option.label.en, ...option.aliases].some(
        (label) => skillKey(label) === skillKey(text),
      ),
    );
    if (
      (known && selectedValue(known, p.skills)) ||
      p.skills.some(
        (s) =>
          skillKey(s) === skillKey(text) || skillKey(splitSkill(s)?.text || s) === skillKey(text),
      )
    ) {
      toast(t('הכישור כבר ברשימה', 'This skill is already selected'));
      return;
    }
    if (p.skills.length >= 60) {
      toast(
        t(
          'כדאי לבחור את הכישורים הרלוונטיים ביותר. אפשר להסיר כישור כדי לפנות מקום.',
          'Choose the most relevant skills. Remove a skill to add another.',
        ),
      );
      return;
    }
    update((d) => {
      d.skills.push(text.trim().slice(0, 80));
    });
  };
  const remove = (text: string) =>
    update((d) => {
      d.skills = d.skills.filter((s) => s !== text);
    });
  const replaceAll = (next: string[], message: string, labels: string[] = []) => {
    const previous = [...p.skills];
    const prevSections = p.skillSections ? [...p.skillSections] : undefined;
    update((d) => {
      d.skills = next;
      if (labels.length) {
        const list = currentSections(previous, d.skillSections);
        for (const l of labels)
          if (l && !list.some((x) => x.toLocaleLowerCase() === l.toLocaleLowerCase())) list.push(l);
        d.skillSections = list;
      }
    });
    toast(message, () =>
      update((d) => {
        d.skills = previous;
        d.skillSections = prevSections;
      }),
    );
  };
  const commit = (plan: PastePlan, choices: PairChoice[], labels: string[] = []) => {
    const next = applySkillPaste(p.skills, plan, choices);
    const added = next.filter((s) => !p.skills.includes(s)).length;
    const skipped = plan.repeated.length;
    Pending(null);
    replaceAll(
      next,
      [
        t(
          added === 1 ? 'נוסף כישור אחד' : `נוספו ${added} כישורים`,
          added === 1 ? '1 skill added' : `${added} skills added`,
        ),
        skipped
          ? t(
              skipped === 1 ? 'כפילות אחת לא נוספה שוב' : `${skipped} כפילויות לא נוספו שוב`,
              skipped === 1 ? '1 repeat skipped' : `${skipped} repeats skipped`,
            )
          : '',
        p.skills.length + plan.add.length > 60
          ? t('הרשימה מוגבלת ל-60 כישורים', 'The list is limited to 60 skills')
          : '',
      ]
        .filter(Boolean)
        .join('. ') + '.',
      labels,
    );
  };
  /** A pasted list ("Excel, SQL, Power BI") is split; near-duplicates wait for the person's choice. */
  const place = (items: { label: string; text: string }[]) => {
    const labels = [...new Set(items.map((i) => i.label).filter(Boolean))];
    const plan = planSkillPaste(
      p.skills,
      items.map((i) => joinSkill(i.label, i.text)),
      // Compare the skill itself, not "Section: skill", so "Excel" and "אקסל" are seen as the same.
      skillAlias,
    );
    AskFor(null);
    if (plan.similar.length) Pending({ plan, choices: plan.similar.map(() => 'existing'), labels });
    else commit(plan, [], labels);
  };
  /** A pasted list is split; lines like "Tools & Data: SQL, Excel" go to their section; items without one wait for the person to choose. */
  const paste = (text: string) => {
    const items = parseSkillPaste(text);
    if (!items.length) return;
    if (items.some((i) => !i.label)) AskFor({ items, custom: '' });
    else place(items);
  };
  const sectionsNow = currentSections(p.skills, p.skillSections);
  // The question about a paste appears at the top of the panel; bring it into view so it is not missed below the fold.
  useEffect(() => {
    if (!askFor && !pending) return;
    const el = document.querySelector<HTMLElement>('.skills-panel .paste-review');
    if (el) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    }
  }, [!!askFor, !!pending]);
  const dupes = findSkillDuplicates(p.skills, skillAlias);
  const toggle = (option: SkillOption) => {
    const selected = selectedValue(option, p.skills);
    if (selected) remove(selected);
    else add(option.label[p.cvLang]);
  };
  return (
    <div className="skills-panel">
      {p.cvLang !== p.uiLang && (
        <p className="name-lang-check">
          {t(
            'קורות החיים באנגלית, לכן הכישורים מוצגים ונכתבים באנגלית.',
            'Your CV is in Hebrew, so skills are shown and added in Hebrew.',
          )}
        </p>
      )}
      <p className="muted">
        {t(
          'אין צורך לזכור הכול לבד. חפשו כלי או בחרו תחום כדי לראות עוד רעיונות. סמנו רק כישורים שהשתמשתם בהם בפועל.',
          'You do not have to recall everything alone. Search for a tool or choose a category for ideas. Select only skills you have actually used.',
        )}
      </p>
      <details className="skill-types">
        <summary>
          {t(
            'איזה כישורים כדאי לכתוב? שלושה סוגים בקצרה',
            'Which skills to list? Three kinds, briefly',
          )}
        </summary>
        <ul>
          <li>
            <b>{t('כישורים מקצועיים (Hard skills):', 'Hard skills:')}</b>{' '}
            {t(
              'כלים, מערכות וידע שאפשר לבדוק, כמו Excel, SQL, הנהלת חשבונות או רישיון מלגזה. אלה מה שמערכות סינון ומגייסות מחפשות במודעה.',
              'Tools, systems and knowledge that can be checked, such as Excel, SQL, bookkeeping or a forklift licence. This is what screening systems and recruiters look for.',
            )}
          </li>
          <li>
            <b>{t('כישורים רכים (Soft skills):', 'Soft skills:')}</b>{' '}
            {t(
              'איך אתם עובדים עם אנשים, כמו תקשורת, עבודת צוות וניהול זמן. ברשימה הם נראים כמו אצל כולם, אז עדיף להוכיח אותם בשורות הניסיון.',
              'How you work with people: communication, teamwork, time management. In a list they look like everyone else’s, so prove them in your experience lines.',
            )}
          </li>
          <li>
            <b>{t('כישורים ברי-העברה:', 'Transferable skills:')}</b>{' '}
            {t(
              'מה שעובר איתכם בין תפקידים, כמו הובלת צוות, ניהול פרויקטים או משא ומתן. חשובים במיוחד כשעוברים תחום.',
              'What moves with you between roles, such as leading a team, managing projects or negotiating. Especially useful when changing fields.',
            )}
          </li>
        </ul>
        <p className="note">
          {t(
            'במקום "ניהול זמן מצוין", כתבו בתפקיד: "ניהלתי במקביל 3 פרויקטים ועמדתי בלוחות הזמנים". ברשימת הכישורים השאירו בעיקר כלים וידע מקצועי שרלוונטיים למשרה.',
            'Instead of "excellent time management", write in a role: "Ran 3 projects in parallel and met every deadline". In the skills list, keep mainly tools and professional knowledge relevant to the job.',
          )}
        </p>
      </details>
      <SkillSections />
      {p.skills.length > 15 && (
        <p className="note skills-count-note" role="status">
          {t(
            `יש לכם ${p.skills.length} כישורים. מגייסות סורקות קורות חיים בכמה שניות, ורשימה ארוכה מסתירה את החשוב. כדאי להשאיר בערך 8 עד 15 כישורים שהכי רלוונטיים למשרה. זו המלצה בלבד.`,
            `You have ${p.skills.length} skills. Recruiters scan a CV in seconds, and a long list hides what matters. Consider keeping about 8 to 15 most relevant to the job. This is only a suggestion.`,
          )}
        </p>
      )}
      {askFor &&
        (() => {
          const loose = askFor.items.filter((i) => !i.label);
          const choose = (label: string) =>
            place(
              askFor.items.map((i) =>
                i.label
                  ? i
                  : {
                      ...i,
                      label: label.replace(/[:：]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60),
                    },
              ),
            );
          const offers = [
            ...sectionsNow,
            ...SUGGESTED_SECTIONS[p.cvLang].filter(
              (x) =>
                !sectionsNow.some(
                  (y) => displayCvText(y).toLocaleLowerCase() === x.toLocaleLowerCase(),
                ),
            ),
          ];
          return (
            <section
              className="paste-review"
              aria-live="polite"
              aria-label={t('לאיזו קבוצה להכניס', 'Which section')}
            >
              <h2>
                {t(
                  loose.length === 1
                    ? 'לאיזו קבוצה להכניס את הכישור?'
                    : `לאיזו קבוצה להכניס את ${loose.length} הכישורים?`,
                  loose.length === 1
                    ? 'Which section should this skill go in?'
                    : `Which section should these ${loose.length} skills go in?`,
                )}
              </h2>
              <p className="muted" dir="auto">
                {loose
                  .slice(0, 6)
                  .map((i) => i.text)
                  .join(', ')}
                {loose.length > 6 ? ' …' : ''}
              </p>
              <div className="tag-options">
                {offers.map((o) => (
                  <button type="button" className="btn small" key={o} onClick={() => choose(o)}>
                    <bdi>{displayCvText(o)}</bdi>
                    {sectionsNow.includes(o) ? '' : ' +'}
                  </button>
                ))}
                <button type="button" className="btn small ghost" onClick={() => choose('')}>
                  {t('בלי קבוצה', 'No section')}
                </button>
              </div>
              <form
                className="order-rename"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (askFor.custom.trim()) choose(askFor.custom);
                }}
              >
                <input
                  dir="auto"
                  value={askFor.custom}
                  maxLength={60}
                  placeholder={t('או שם משלכם', 'Or your own name')}
                  aria-label={t('שם קבוצה חדשה', 'New section name')}
                  onChange={(e) => AskFor({ ...askFor, custom: e.target.value })}
                />
                <button
                  type="submit"
                  className="btn small primary"
                  disabled={!askFor.custom.trim()}
                >
                  {t('הוספה לקבוצה הזו', 'Add to this section')}
                </button>
                <button type="button" className="btn small ghost" onClick={() => AskFor(null)}>
                  {t('ביטול', 'Cancel')}
                </button>
              </form>
            </section>
          );
        })()}
      {pending && (
        <section
          className="paste-review"
          aria-live="polite"
          aria-label={t('בדיקת הרשימה שהדבקתם', 'Review the pasted list')}
        >
          <h2>
            {t(
              'כמה כישורים כתובים קצת אחרת ממה שכבר יש',
              'Some skills are written slightly differently from ones you have',
            )}
          </h2>
          <p className="muted">
            {[
              pending.plan.add.length
                ? t(
                    `${pending.plan.add.length} חדשים יתווספו.`,
                    `${pending.plan.add.length} new will be added.`,
                  )
                : '',
              pending.plan.repeated.length
                ? t(
                    `${pending.plan.repeated.length} כבר ברשימה ולא יתווספו שוב.`,
                    `${pending.plan.repeated.length} already listed and skipped.`,
                  )
                : '',
            ]
              .filter(Boolean)
              .join(' ')}{' '}
            {t('מה לעשות עם הדומים?', 'What should happen with the similar ones?')}
          </p>
          {pending.plan.similar.map((pair, i) => (
            <fieldset className="paste-pair" key={i}>
              <legend>
                <bdi>{pair.incoming}</bdi> <span className="muted">{t('מול', 'vs')}</span>{' '}
                <bdi>{pair.existing}</bdi>
              </legend>
              {(['existing', 'incoming', 'both'] as PairChoice[]).map((c) => (
                <label key={c} className="paste-choice">
                  <input
                    type="radio"
                    name={`pair-${i}`}
                    checked={pending.choices[i] === c}
                    onChange={() =>
                      Pending({
                        ...pending,
                        choices: pending.choices.map((x, j) => (j === i ? c : x)),
                      })
                    }
                  />
                  {c === 'existing' ? (
                    <>
                      {t('להשאיר את ', 'Keep ')}
                      <bdi>{pair.existing}</bdi>
                    </>
                  ) : c === 'incoming' ? (
                    <>
                      {t('להחליף ב-', 'Replace with ')}
                      <bdi>{pair.incoming}</bdi>
                    </>
                  ) : (
                    t('להשאיר את שניהם', 'Keep both')
                  )}
                </label>
              ))}
            </fieldset>
          ))}
          <div className="row">
            <button
              type="button"
              className="btn primary"
              onClick={() => commit(pending.plan, pending.choices, pending.labels)}
            >
              {t('הוספה לפי הבחירה', 'Add as chosen')}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() =>
                commit(
                  pending.plan,
                  pending.plan.similar.map(() => 'existing'),
                  pending.labels,
                )
              }
            >
              {t('ניקוי הכול: בלי כפילויות', 'Clean all: no duplicates')}
            </button>
            <button type="button" className="btn ghost" onClick={() => Pending(null)}>
              {t('ביטול', 'Cancel')}
            </button>
          </div>
        </section>
      )}
      {dupes.length > 0 && !pending && (
        <section
          className="paste-review compact"
          aria-label={t('כפילויות ברשימה', 'Duplicates in the list')}
        >
          <p>
            {t(
              dupes.length === 1
                ? 'יש ברשימה כישור שמופיע פעמיים: '
                : `יש ברשימה ${dupes.length} כישורים שמופיעים יותר מפעם אחת: `,
              dupes.length === 1
                ? 'One skill appears twice: '
                : `${dupes.length} skills appear more than once: `,
            )}
            {dupes.map((g, i) => (
              <Fragment key={i}>
                {i ? ' · ' : ''}
                <bdi>{g.join(' / ')}</bdi>
              </Fragment>
            ))}
          </p>
          <button
            type="button"
            className="btn small"
            onClick={() =>
              replaceAll(
                cleanSkillList(p.skills, skillAlias),
                t(
                  'הכפילויות הוסרו. השארנו את הראשון מכל זוג.',
                  'Duplicates removed. The first of each was kept.',
                ),
              )
            }
          >
            {t('ניקוי הכול', 'Clean all')}
          </button>
        </section>
      )}
      {mentioned.length > 0 && (
        <section
          className="skill-results skills-from-story"
          aria-label={t('כישורים מתוך מה שכתבתי', 'Skills from my experience')}
        >
          <h2>{t('כבר הזכרתם כמה כישורים', 'You have already mentioned some skills')}</h2>
          <p className="muted">
            {t(
              'מצאנו אותם בתיאורי העבודה והלימודים שלכם. לחצו על מה שתרצו להציג גם ברשימת הכישורים.',
              'We found these in your work and study descriptions. Select what you also want in your skills list.',
            )}
          </p>
          <div className="tag-options">
            {mentioned.map((option) => (
              <button
                type="button"
                className="btn small"
                key={option.id}
                onClick={() => add(option.label[p.cvLang])}
              >
                + <bdi>{option.label[p.cvLang]}</bdi>
              </button>
            ))}
          </div>
        </section>
      )}
      <label className="fld">
        <span>{t('חיפוש בכל הכישורים והכלים', 'Search all skills and tools')}</span>
        <input
          type="search"
          value={query}
          onChange={(e) => Query(e.target.value)}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text');
            if (looksLikeSkillPaste(text)) {
              e.preventDefault();
              Query('');
              paste(text);
            }
          }}
          placeholder={t(
            'למשל: ניהול מוצר, Figma, דוחות, הדרכה או רכש',
            'For example: product, Figma, reporting, training or purchasing',
          )}
        />
      </label>
      <label className="fld">
        <span>{t('איזה תחום נרצה לבדוק?', 'Which category shall we explore?')}</span>
        <select
          value={category}
          onChange={(e) => {
            Category(e.target.value);
            Query('');
            More(false);
          }}
        >
          <option value="suggested">
            {t('הצעות לפי הכיוון והניסיון שלי', 'Suggestions for my direction and experience')}
          </option>
          {groups.map((g) => (
            <option value={g.id} key={g.id}>
              {g.title[p.uiLang]}
            </option>
          ))}
        </select>
      </label>
      <section aria-label={t('הצעות לכישורים', 'Skill suggestions')} className="skill-results">
        <h2>
          {query.trim()
            ? t('תוצאות חיפוש', 'Search results')
            : active?.title[p.uiLang] || t('כיוונים שכדאי לבדוק', 'Ideas to explore')}
        </h2>
        <p className="muted">
          {query.trim()
            ? t('החיפוש הוא בכל התחומים, גם מחוץ לקטגוריה שנבחרה.', 'Search covers all categories.')
            : active?.hint[p.uiLang] ||
              (recommended.length
                ? t(
                    'אלה הצעות לפי שמות התפקידים והלימודים שהזנתם, ולא קביעה שיש לכם את הכישורים.',
                    'These are suggestions based on your role and study titles, not claims that you have these skills.',
                  )
                : t(
                    'אפשר להתחיל בכלים כלליים, או לבחור תחום אחר מהרשימה.',
                    'Start with general tools or choose another category.',
                  ))}
        </p>
        {visible.length ? (
          <div className="tag-options">
            {visible.map((option) => (
              <button
                type="button"
                className="btn small"
                aria-pressed={!!selectedValue(option, p.skills)}
                key={option.id}
                onClick={() => toggle(option)}
              >
                {selectedValue(option, p.skills) ? '✓' : '+'} <bdi>{option.label[p.cvLang]}</bdi>
              </button>
            ))}
            {!more && !query.trim() && all.length > limit && (
              <button type="button" className="text-button" onClick={() => More(true)}>
                {all.length - limit === 1
                  ? t('הצגת הצעה נוספת', 'Show 1 more')
                  : t(`הצגת עוד ${all.length - limit} הצעות`, `Show ${all.length - limit} more`)}
              </button>
            )}
          </div>
        ) : (
          <p>
            {t(
              'לא מצאנו ברשימה. אפשר להוסיף כישור משלכם למטה.',
              'No results in the catalogue. Add your own skill below.',
            )}
          </p>
        )}
      </section>

      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (looksLikeSkillPaste(custom)) paste(custom);
          else add(custom);
          Custom('');
        }}
      >
        <label className="fld">
          <span>
            {t('לא מצאתם? הוסיפו כלי או כישור משלכם', 'Not listed? Add your own tool or skill')}
          </span>
          <input
            value={custom}
            maxLength={3000}
            onPaste={(e) => {
              const text = e.clipboardData.getData('text');
              if (looksLikeSkillPaste(text)) {
                e.preventDefault();
                Custom('');
                paste(text);
              }
            }}
            onChange={(e) => Custom(e.target.value)}
            placeholder={t(
              'למשל: SAP. אפשר גם להדביק כמה, מופרדים בפסיקים',
              'For example: SAP. You can also paste several, separated by commas',
            )}
          />
        </label>
        <button className="btn" type="submit" disabled={!custom.trim()}>
          {t('הוספה לרשימה', 'Add to list')}
        </button>
      </form>
      <p className="note">
        {t(
          'לא צריך לסמן הכול. עדיף לבחור כישורים רלוונטיים למשרה שתוכלו לתאר בעזרת דוגמה. שפות כמו עברית ואנגלית מוסיפים בשאלה הבאה.',
          'You do not need every skill. Choose relevant skills you can explain with an example. Add languages such as Hebrew or English in the next question.',
        )}
      </p>
    </div>
  );
}
