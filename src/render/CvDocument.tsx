// Shared CV document markup for the live preview and browser print-to-PDF.
// Word output lives in docx.ts; keep presentation changes consistent in both renderers.

import { emphasisParts } from '../model/emphasis';
import { displaySkillGroups } from '../model/skill-groups';
import { companyRoles } from '../model/company-roles';
import { formatPhone } from '../model/phone';
import {
  plainContent,
  plainPunctuation,
  displayCvText,
  compactLines,
  paragraphLines,
  capFirst,
} from '../model/text';
import { isFresh } from './fresh';
import { uniqueLanguages, languageLabel } from '../model/languages';
import { Fragment, type CSSProperties, type ReactNode } from 'react';
import {
  byCompletion,
  byPlace,
  byRecency,
  dateRange,
  workRange,
  yearClashIds,
} from '../model/dates';
import type { EducationItem, ExperienceItem, Profile, SectionId } from '../model/types';
import { LEVEL_LABEL, sectionLabel } from '../i18n';
import {
  SPACING_SCALE,
  sideSectionsFor,
  TEMPLATE_LOOK,
  accentOf,
  headingsBeside,
} from './cvStyles';

/** For Word export: keep Latin abbreviations and parentheses in place inside Hebrew lines. */
export const fixBidi = (t: string): string =>
  t
    .replace(/([A-Za-z0-9])\)/g, '$1)\u200F')
    .replace(/\b((?:[A-Za-z]{1,3}\.){2,})(?=\s|$)/g, '$1\u200E');

// Runs of Latin words (with digits and tech punctuation like C#, Node.js, B.A).
const LATIN_RUN = /[A-Za-z0-9][A-Za-z0-9+#&@'’/._-]*(?:[ ,]+[A-Za-z0-9][A-Za-z0-9+#&@'’/._-]*)*/g;

/**
 * For HTML and PDF: isolate Latin runs inside Hebrew text with <bdi>, so
 * "B.A. בניהול" or "Excel (טבלאות ציר)" never come out scrambled. The text
 * itself is unchanged, so copy-paste from the PDF stays clean.
 */
export function bidiNodes(text: string): ReactNode {
  text = plainPunctuation(text);
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of text.matchAll(LATIN_RUN)) {
    let run = m[0].replace(/[ ,]+$/, '');
    if (!/[A-Za-z]/.test(run)) continue;
    const start = m.index ?? 0;
    // keep the final period of an abbreviation (B.A.), drop a sentence-final one (Excel.)
    if (run.endsWith('.') && !/^(?:[A-Za-z]{1,3}\.)+$/.test(run)) run = run.slice(0, -1);
    if (start > last) out.push(text.slice(last, start));
    out.push(<bdi key={k++}>{run}</bdi>);
    last = start + run.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out.length === 1 ? out[0] : out;
}

export const shortUrl = (u: string): string =>
  u
    .trim()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/$/, '');
export const fullUrl = (u: string): string =>
  /^https?:\/\//i.test(u.trim()) ? u.trim() : `https://${u.trim()}`;

const SECTION_KINDS: Partial<Record<SectionId, ExperienceItem['kind'][]>> = {
  experience: ['work'],
  military: ['military', 'national'],
  projects: ['project'],
  volunteer: ['volunteer'],
  custom: ['custom'],
};

export function visibleExperience(
  p: Profile,
  section: SectionId,
  includeEmpty = false,
): ExperienceItem[] {
  const kinds = SECTION_KINDS[section] ?? [];
  return p.experience
    .filter(
      (e) => e.show && kinds.includes(e.kind) && (includeEmpty || e.title.trim() || e.org.trim()),
    )
    .sort(byPlace);
}
export function visibleEducation(p: Profile): EducationItem[] {
  return p.education
    .filter((e) => e.show && (e.title.trim() || e.institution.trim()))
    .sort(byCompletion);
}

/** Which sections have content and are switched on, in the user's order. */
export function sectionsToRender(p: Profile, preview = false): SectionId[] {
  return p.design.order.filter((s) => {
    if (p.design.hidden.includes(s)) return false;
    if (preview && (s === 'summary' || s === 'experience' || s === 'education' || s === 'skills'))
      return true;
    switch (s) {
      case 'summary':
        return !!p.summary.trim();
      case 'education':
        return visibleEducation(p).length > 0;
      case 'skills':
        return p.skills.length > 0;
      case 'languages':
        return p.languages.some((l) => l.name.trim());
      case 'extra':
        return p.extra.some((x) => x.trim());
      default:
        return visibleExperience(p, s, preview).length > 0;
    }
  });
}

export function CvDocument({ profile, preview = false }: { profile: Profile; preview?: boolean }) {
  const p = plainContent(profile);
  const L = p.cvLang;
  const he = L === 'he';
  const tx = (s: string): ReactNode => (he ? bidiNodes(displayCvText(s)) : displayCvText(s));
  const rich = (source: string, key: string) => {
    const text = capFirst(displayCvText(source));
    return (
      <span data-cv-field={preview ? key : undefined}>
        {emphasisParts(text, p.emphasis?.[key]).map((part, i) =>
          part.bold ? (
            <strong key={i}>{tx(part.text)}</strong>
          ) : (
            <Fragment key={i}>{tx(part.text)}</Fragment>
          ),
        )}
      </span>
    );
  };
  const d = p.design;
  const contact = [
    p.personal.phone && {
      k: 'phone',
      node: <bdi>{formatPhone(p.personal.phone, L === 'en')}</bdi>,
    },
    p.personal.email && {
      k: 'email',
      node: (
        <bdi>
          <a href={`mailto:${p.personal.email.trim()}`}>{p.personal.email.trim()}</a>
        </bdi>
      ),
    },
    p.personal.area && { k: 'area', node: <span>{tx(p.personal.area)}</span> },
    ...p.links
      .filter((l) => l.show && l.url.trim())
      .map((l) => ({
        k: l.id,
        node: (
          <bdi>
            <a href={fullUrl(l.url)}>{shortUrl(l.url)}</a>
          </bdi>
        ),
      })),
  ].filter(Boolean) as { k: string; node: ReactNode }[];

  const look = TEMPLATE_LOOK[d.template] ?? TEMPLATE_LOOK.classic;
  // Font, size and colour come from the chosen style; personal type settings are kept in the draft for a later release.
  const style = {
    '--cv-accent': accentOf(d),
    ...(d.color ? { '--cv-name-color': d.color } : {}),
    '--cv-font': look.font,
    '--s': String(SPACING_SCALE[d.spacing] * (d.fit ? Math.max(0.7, d.fit * d.fit) : 1)),
    ...(d.fit ? { '--f': String(d.fit) } : {}),
  } as CSSProperties;

  const g = preview ? profile.guide : undefined;
  const tag = (
    <span className="cv-editing-tag" aria-hidden="true">
      {p.uiLang === 'he' ? 'עכשיו עורכים' : 'Editing now'}
    </span>
  );
  const secEditing = (s: SectionId) =>
    !!g &&
    ((s === 'summary' && g.stage === 6 && g.question === 'summary') ||
      (s === 'skills' && g.question === 'skills') ||
      (s === 'languages' && (g.question === 'languages' || g.question === 'language-level')) ||
      (s === 'education' && g.question === 'education') ||
      (s === 'experience' &&
        g.stage === 3 &&
        (g.question === 'roles' || g.question === 'history')));
  const clash = yearClashIds(p.experience.filter((x) => x.show));
  const expItem = (e: ExperienceItem, grouped = false, newCompany = false) => {
    const lines = e.bullets.filter((b) => b.text.trim());
    const org = grouped
      ? e.location.trim()
      : [e.org.trim(), e.location.trim()].filter(Boolean).join(', ');
    const editing =
      preview && profile.guide?.item === e.id && !!profile.guide?.question?.startsWith('item-');
    if (e.compact && lines.length) {
      const head = [org, e.title.trim()].filter(Boolean).join(', ');
      const dates = workRange(e.start, e.end, e.current, L, clash.has(e.id));
      const texts = compactLines(lines.map((b) => b.text.trim()));
      return (
        <div
          className={`cv-item cv-compact${newCompany ? ' cv-new-company' : ''}${editing ? ' cv-editing' : ''}`}
          key={e.id}
          data-edit-item={preview ? e.id : undefined}
          data-edit-kind={preview ? e.kind : undefined}
          tabIndex={preview ? 0 : undefined}
        >
          <p>
            <b>
              {tx(head)}
              {dates && (
                <>
                  {' ('}
                  <bdi dir={L === 'he' ? 'rtl' : 'ltr'}>{dates}</bdi>
                  {')'}
                </>
              )}
              :
            </b>{' '}
            {lines.map((b, i) => (
              <Fragment key={b.id}>
                {i > 0 && ' '}
                {rich(texts[i], `bullet:${e.id}:${b.id}`)}
              </Fragment>
            ))}
          </p>
        </div>
      );
    }
    return (
      <div
        className={`cv-item${newCompany ? ' cv-new-company' : ''}${editing ? ' cv-editing' : ''}`}
        key={e.id}
        data-edit-item={preview ? e.id : undefined}
        data-edit-kind={preview ? e.kind : undefined}
        tabIndex={preview ? 0 : undefined}
        title={preview ? (p.uiLang === 'he' ? 'לחצו לעריכה' : 'Select to edit') : undefined}
      >
        {editing && (
          <span className="cv-editing-tag" aria-hidden="true">
            {p.uiLang === 'he' ? 'עכשיו עורכים' : 'Editing now'}
          </span>
        )}
        <div className="cv-item-head cv-work-head">
          <div className="cv-dates">
            <bdi dir={L === 'he' ? 'rtl' : 'ltr'}>
              {workRange(e.start, e.end, e.current, L, clash.has(e.id))}
            </bdi>
          </div>
          <div className="cv-item-title">
            <b>
              {org || e.title.trim() ? (
                // A project's own name comes first ("CV Studio - Personal project"); for a job the workplace does.
                e.kind === 'project' ? (
                  <>
                    {e.title.trim() && (
                      <span className="cv-role">{tx(capFirst(e.title.trim()))}</span>
                    )}
                    {org && e.title.trim() && <span className="cv-dash"> - </span>}
                    {org && <span className="cv-org">{tx(capFirst(org))}</span>}
                  </>
                ) : (
                  <>
                    {org && <span className="cv-org">{tx(capFirst(org))}</span>}
                    {org && e.title.trim() && <span className="cv-dash"> - </span>}
                    {e.title.trim() && (
                      <span className="cv-role">{tx(capFirst(e.title.trim()))}</span>
                    )}
                  </>
                )
              ) : preview ? (
                <span
                  className="cv-skeleton-title"
                  role="img"
                  aria-label={p.uiLang === 'he' ? 'עוד אין שם תפקיד' : 'No role title yet'}
                />
              ) : null}
            </b>
          </div>
        </div>
        {e.companyDescription?.trim() && (
          <p className="cv-note">{rich(e.companyDescription.trim(), `company:${e.id}`)}</p>
        )}
        {lines.length > 0 && e.paragraph ? (
          // Each line is its own short paragraph, without a bullet, with a small gap between them.
          <div className="cv-paras">
            {paragraphLines(lines.map((b) => b.text.trim())).map((text, i) => (
              <p key={lines[i].id} className="cv-para">
                {preview && isFresh(lines[i].text.trim()) ? (
                  <mark className="cv-fresh">{rich(text, `bullet:${e.id}:${lines[i].id}`)}</mark>
                ) : (
                  rich(text, `bullet:${e.id}:${lines[i].id}`)
                )}
              </p>
            ))}
          </div>
        ) : lines.length > 0 ? (
          <ul>
            {lines.map((b) => (
              <li key={b.id} className={b.style ? `hl-${b.style}` : undefined}>
                {preview && isFresh(b.text.trim()) ? (
                  <mark className="cv-fresh">{rich(b.text.trim(), `bullet:${e.id}:${b.id}`)}</mark>
                ) : (
                  rich(b.text.trim(), `bullet:${e.id}:${b.id}`)
                )}
              </li>
            ))}
          </ul>
        ) : preview ? (
          <span
            className="cv-skeleton"
            role="img"
            aria-label={p.uiLang === 'he' ? 'עוד אין תיאור לתפקיד' : 'No description yet'}
          >
            <span />
            <span />
          </span>
        ) : null}
      </div>
    );
  };

  const section = (s: SectionId) => {
    let body: ReactNode = null;
    const empty = (label: string, chips = false) => (
      <span
        className={`cv-skeleton cv-skeleton-sec${chips ? ' chips' : ''}`}
        role="img"
        aria-label={label}
      >
        <span />
        <span />
        {chips && (
          <>
            <span />
            <span />
          </>
        )}
      </span>
    );
    const soon = p.uiLang === 'he' ? 'יתווסף בהמשך' : 'Added later';
    if (s === 'summary')
      body = p.summary.trim() ? <p>{rich(p.summary.trim(), 'summary')}</p> : empty(soon);
    else if (s === 'education')
      body = visibleEducation(p).map((e) => (
        <div
          className={`cv-item${g?.edu === e.id && g.question.startsWith('edu-') ? ' cv-editing' : ''}`}
          key={e.id}
          data-edit-edu={preview ? e.id : undefined}
          tabIndex={preview ? 0 : undefined}
          title={preview ? (p.uiLang === 'he' ? 'לחצו לעריכה' : 'Select to edit') : undefined}
        >
          {g?.edu === e.id && g.question.startsWith('edu-') && tag}
          <div className="cv-item-head">
            <div className="cv-item-title">
              <b>{tx(capFirst(e.title.trim() || e.institution.trim()))}</b>
              {e.title.trim() && e.institution.trim() ? (
                <span> | {tx(e.institution.trim())}</span>
              ) : null}
            </div>
            <div className="cv-dates">
              {/* In a Hebrew CV the start date is read first, on the right, as in Word. */}
              <bdi dir={L === 'he' ? 'rtl' : 'ltr'}>{dateRange(e.start, e.end, false, L)}</bdi>
            </div>
          </div>
          {e.note.trim() && <p className="cv-note">{rich(e.note.trim(), `education:${e.id}`)}</p>}
        </div>
      ));
    else if (s === 'skills' && !p.skills.length) body = empty(soon, true);
    else if (s === 'skills')
      body = (
        <div className="cv-skills-groups">
          {displaySkillGroups(p.skills, p.skillSections, p.cvLang).map((group, index) => {
            /* An all-English list in a Hebrew CV reads left to right, as Word shows it: "Excel, SQL" and not ",SQL ,Excel". */ const latin =
              he && !/[\u0590-\u05FF]/.test(group.label + group.skills.join(''));
            return (
              <p
                className="cv-skill-group"
                key={index}
                dir={latin ? 'ltr' : undefined}
                style={latin ? { textAlign: 'right' } : undefined}
              >
                {group.label && (
                  <>
                    <strong>
                      <bdi>{displayCvText(group.label)}</bdi>:
                    </strong>{' '}
                  </>
                )}
                {group.skills.map((skill, i) => (
                  <Fragment key={i}>
                    <bdi>{displayCvText(skill)}</bdi>
                    {i < group.skills.length - 1 ? ', ' : ''}
                  </Fragment>
                ))}
              </p>
            );
          })}
        </div>
      );
    else if (s === 'languages')
      body = (
        <p className="cv-inline">
          {uniqueLanguages(p.languages).map((l, i) => (
            <Fragment key={l.id}>
              {i > 0 && (
                <span className="cv-sep" aria-hidden="true">
                  ·
                </span>
              )}
              <span>
                {L === 'en' ? (
                  <>
                    {tx(languageLabel(l.name, L))} ({LEVEL_LABEL[l.level][L]})
                  </>
                ) : (
                  <>
                    {tx(languageLabel(l.name, L))}: {LEVEL_LABEL[l.level][L]}
                  </>
                )}
              </span>
            </Fragment>
          ))}
        </p>
      );
    else if (s === 'extra')
      body = (
        <ul>
          {p.extra.map((x, i) =>
            x.trim() ? <li key={i}>{rich(x.trim(), `extra:${i}`)}</li> : null,
          )}
        </ul>
      );
    else
      body = visibleExperience(p, s, preview).length
        ? companyRoles(visibleExperience(p, s, preview)).map((group, gi) =>
            // Every workplace has the same shape: the company on its own line, its roles below it.
            // A one-paragraph role keeps its single line, which is the point of that option.
            group.name && (group.items.length > 1 || !group.items[0].compact) ? (
              <div className={`cv-company-group${gi > 0 ? ' cv-new-company' : ''}`} key={group.key}>
                <h3 className="cv-company-name">{tx(capFirst(group.name))}</h3>
                {group.items.map((e) => expItem(e, true))}
              </div>
            ) : (
              // Each workplace after the first starts with a rule, so it is clear where one ends.
              group.items.map((e, i) => expItem(e, false, gi > 0 && i === 0))
            ),
          )
        : empty(soon);
    if (s === 'education' && !visibleEducation(p).length) body = empty(soon);
    return (
      <section
        className={`cv-sec cv-sec-${s}${secEditing(s) ? ' cv-editing' : ''}`}
        key={s}
        data-edit-section={
          preview && ['summary', 'skills', 'languages', 'extra'].includes(s) ? s : undefined
        }
        tabIndex={
          preview && ['summary', 'skills', 'languages', 'extra'].includes(s) ? 0 : undefined
        }
      >
        {secEditing(s) && tag}
        <h2>
          {sectionLabel(
            s,
            L,
            p.customSectionTitle,
            p.sectionTitles,
            p.experience.filter((x) => x.show).map((x) => x.kind),
          )}
        </h2>
        {headingsBeside(d) ? <div className="cv-sec-body">{body}</div> : body}
      </section>
    );
  };

  const header = (
    <header
      className={`cv-head${g?.stage === 2 ? ' cv-editing' : ''}${p.personal.photo ? ' has-photo' : ''}`}
      data-edit-section={preview ? 'contact' : undefined}
      tabIndex={preview ? 0 : undefined}
    >
      {g?.stage === 2 && tag}
      {p.personal.photo && <img className="cv-photo" src={p.personal.photo} alt="" />}
      <p className="cv-name">
        {p.personal.name.trim() ? (
          tx(p.personal.name.trim())
        ) : (
          <span className="cv-placeholder">{he ? 'שם מלא' : 'Full name'}</span>
        )}
      </p>
      {p.goal.role.trim() && <p className="cv-target">{rich(p.goal.role.trim(), 'headline')}</p>}
      {preview && !contact.length && (
        <span
          className="cv-skeleton cv-skeleton-contact"
          role="img"
          aria-label={he ? 'פרטי קשר יתווספו בהמשך' : 'Contact details added later'}
        >
          <span />
        </span>
      )}
      {contact.length > 0 && (
        <p className="cv-contact">
          {contact.map((c, i) => (
            <Fragment key={c.k}>
              {i > 0 && !d.icons && (
                <span className="cv-sep" aria-hidden="true">
                  ·
                </span>
              )}
              {d.icons ? (
                <span className="cv-contact-item">
                  {contactIcon(c.k === 'phone' || c.k === 'email' || c.k === 'area' ? c.k : 'link')}
                  {c.node}
                </span>
              ) : (
                c.node
              )}
            </Fragment>
          ))}
        </p>
      )}
    </header>
  );
  const secs = sectionsToRender(p, preview);
  const two = d.template === 'twocol';
  const side = sideSectionsFor(p);
  const refs = d.references && (
    <p className="cv-refs">
      {he ? 'ממליצים יינתנו לפי דרישה' : 'References available upon request'}
    </p>
  );
  return (
    <article
      className={`cv-doc ${d.template}${headingsBeside(d) ? ' heads-side' : ''}${d.fit ? ' tight' : ''}`}
      dir={he ? 'rtl' : 'ltr'}
      lang={L}
      style={style}
    >
      {two ? (
        <>
          <div className="cv-side">
            {header}
            {secs.filter((s) => side.includes(s)).map(section)}
          </div>
          <div className="cv-main">
            {secs.filter((s) => !side.includes(s)).map(section)}
            {refs}
          </div>
        </>
      ) : (
        <>
          {header}
          {secs.map(section)}
          {refs}
        </>
      )}
    </article>
  );
}

/** Line icons for the header, drawn in the accent colour. Decorative only: screen readers skip them. */
function contactIcon(kind: 'phone' | 'email' | 'area' | 'link') {
  const path = {
    phone:
      'M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z',
    email: 'M3 5h18v14H3zM3 6l9 7 9-7',
    area: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    link: 'M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1',
  }[kind];
  return (
    <svg className="cv-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d={path}
        fill={kind === 'phone' ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={kind === 'phone' ? 0 : 1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
