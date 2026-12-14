import { emphasisParts } from '../model/emphasis';
import { displaySkillGroups } from '../model/skill-groups';
import { companyRoles } from '../model/company-roles';
import { formatPhone } from '../model/phone';
import {
  plainPunctuation,
  displayCvText,
  compactLines,
  paragraphLines,
  capFirst,
} from '../model/text';
import { uniqueLanguages, languageLabel } from '../model/languages';
// Word export, built by hand (WordprocessingML) so it stays small and fully
// RTL-aware. Arial for sans fonts and Times New Roman for the serif font, since
// web fonts are not installed on most recipients' computers.

import JSZip from 'jszip';
import { dateRange, workRange, yearClashIds } from '../model/dates';
import type { LineStyle, Profile } from '../model/types';
import { LEVEL_LABEL, sectionLabel } from '../i18n';
import { TEMPLATE_LOOK, sideSectionsFor, accentOf, headingsBeside, sideColumnPt } from './cvStyles';
import {
  fixBidi,
  sectionsToRender,
  shortUrl,
  visibleEducation,
  visibleExperience,
} from './CvDocument';

const esc = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string,
  );
const HEB = /[֐-׿]/;

export function docxParts(p: Profile): Record<string, string> {
  const rtl = p.cvLang === 'he';
  const L = p.cvLang;
  const look = TEMPLATE_LOOK[p.design.template] ?? TEMPLATE_LOOK.classic;
  const font = look.word;
  const side = p.design.template === 'sidebar';
  const two = p.design.template === 'twocol';
  const grid = headingsBeside(p.design);
  const sideTop = side && !grid;
  let firstHead = true;
  const body = side ? 21 : 22;
  const ink = accentOf(p.design).replace('#', '').toUpperCase();
  const accent = accentOf(p.design).replace('#', '').toUpperCase();
  // Line highlight: about 9% of the template colour on white, like the preview.
  const tint = [0, 2, 4]
    .map((i) =>
      Math.round(255 - (255 - parseInt(accent.slice(i, i + 2), 16)) * 0.09)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
    .toUpperCase();
  /** Word has no semibold, so "semibold" is exported as bold (the person is told in the menu). */
  const hlRuns = (runs: string, hl?: LineStyle) => {
    if (hl === 'semibold')
      return runs.replace(/(<w:rFonts [^>]*\/>)(?!<w:b\/>)/g, '$1<w:b/><w:bCs/>');
    if (hl === 'color')
      return runs
        .replace(/<w:color w:val="[0-9A-F]{6}"\/>/g, '')
        .replace(/<w:sz /g, `<w:color w:val="${accent}"/><w:sz `);
    if (hl === 'underline')
      return runs.replace(/(<w:szCs w:val="\d+"\/>)/g, '$1<w:u w:val="single"/>');
    return runs;
  };
  const fit = p.design.fit ?? 1;
  const scale =
    (p.design.spacing === 'compact' ? 0.75 : p.design.spacing === 'airy' ? 1.3 : 1) *
    Math.max(0.6, fit * fit * fit);
  const sp = (n: number) => Math.round(n * scale);

  const run = (t: string, o: { b?: boolean; sz?: number; color?: string } = {}) => {
    let text = plainPunctuation(rtl ? fixBidi(displayCvText(t)) : displayCvText(t));
    // An English line in a Hebrew document: keep its closing full stop or colon at the end of the English text.
    if (rtl && !HEB.test(text) && /[A-Za-z]/.test(text))
      text = text.replace(/([.!?:;,]+)(\s*)$/, '$1$2\u200E');
    const sz = Math.round((o.sz ?? body) * fit);
    return `<w:r><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>${o.b ? '<w:b/><w:bCs/>' : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>${rtl && HEB.test(text) ? '<w:rtl/>' : ''}</w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
  };
  const rich = (text: string, key: string) =>
    emphasisParts(capFirst(displayCvText(text)), p.emphasis?.[key])
      .map((part) => run(part.text, { b: part.bold }))
      .join('');
  const para = (
    runs: string,
    o: {
      hl?: LineStyle;
      keepLines?: boolean;
      keepNext?: boolean;
      bullet?: boolean;
      border?: string;
      borderSz?: number;
      borderTop?: string;
      /** Teal Accent heading: accent bar at the start plus a light rule under it. */
      headBar?: string;
      tabEnd?: number;
      before?: number;
      after?: number;
      center?: boolean;
    } = {},
  ) =>
    `<w:p><w:pPr>${o.keepNext ? '<w:keepNext/>' : ''}${o.keepLines ? '<w:keepLines/>' : ''}${o.bullet && o.hl !== 'star' ? '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>' : ''}${o.hl === 'bar' ? `<w:pBdr><w:${rtl ? 'right' : 'left'} w:val="single" w:sz="12" w:space="4" w:color="${accent}"/></w:pBdr>` : ''}${o.hl === 'tint' ? `<w:shd w:val="clear" w:color="auto" w:fill="${tint}"/>` : ''}${o.hl === 'star' ? '<w:tabs><w:tab w:val="left" w:pos="340"/></w:tabs>' : o.tabEnd ? `<w:tabs><w:tab w:val="end" w:pos="${o.tabEnd}"/></w:tabs>` : ''}${o.borderTop ? `<w:pBdr><w:top w:val="single" w:sz="6" w:space="6" w:color="${o.borderTop}"/></w:pBdr>` : ''}${o.headBar ? `<w:pBdr><w:${rtl ? 'right' : 'left'} w:val="single" w:sz="18" w:space="5" w:color="${o.headBar}"/><w:bottom w:val="single" w:sz="4" w:space="2" w:color="E3E7EB"/></w:pBdr>` : ''}${o.border ? `<w:pBdr><w:bottom w:val="single" w:sz="${o.borderSz ?? 6}" w:space="${o.borderSz ? 8 : 1}" w:color="${o.border}"/></w:pBdr>` : ''}${rtl ? '<w:bidi/>' : ''}<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? sp(40)}"/>${o.hl === 'star' ? '<w:ind w:left="340" w:hanging="220"/>' : ''}${o.center ? '<w:jc w:val="center"/>' : ''}</w:pPr>${o.hl === 'star' ? run('✦', { color: accent, sz: 18 }) + '<w:r><w:tab/></w:r>' : ''}${hlRuns(runs, o.hl)}</w:p>`;

  /** Adds a light top rule and some space before a paragraph (the first line of a new workplace). */
  const companyRule = (xml: string) =>
    xml
      .replace(
        /(<w:tabs>|<w:bidi\/>|<w:spacing )/,
        `<w:pBdr><w:top w:val="single" w:sz="4" w:space="6" w:color="DFE3E8"/></w:pBdr>$1`,
      )
      .replace(/w:before="(\d+)"/, (_, n) => `w:before="${Math.max(Number(n), sp(160))}"`);

  /** Moves a paragraph (and its bullet, if any) inwards by ROLE_INDENT twips from the start edge. */
  const ROLE_INDENT = 200;
  const indentRole = (xml: string) =>
    xml.includes('<w:ind ')
      ? xml.replace(/<w:ind w:left="(\d+)"/, (_, n) => `<w:ind w:left="${Number(n) + ROLE_INDENT}"`)
      : xml.replace(
          /(<w:spacing [^>]*\/>)/,
          `$1<w:ind w:left="${xml.includes('<w:numPr>') ? 340 + ROLE_INDENT : ROLE_INDENT}"${xml.includes('<w:numPr>') ? ' w:hanging="220"' : ''}/>`,
        );

  const classic = p.design.template === 'classic';
  const modern = p.design.template === 'modern';
  const teal = p.design.template === 'teal';
  const navy = '1F3A4D';
  const P: string[] = [];
  const heading = (t: string) =>
    two
      ? P.push(
          para(run(L === 'en' ? t.toUpperCase() : t, { b: true, sz: 22, color: accent }), {
            border: accent,
            borderSz: 6,
            before: sp(160),
            after: sp(80),
            keepNext: true,
          }),
        )
      : sideTop
        ? (P.push(
            para(run(L === 'en' ? t.toUpperCase() : t, { b: true, sz: 22, color: accent }), {
              borderTop: firstHead ? undefined : accent,
              before: sp(firstHead ? 60 : 140),
              after: sp(60),
              keepNext: true,
            }),
          ),
          (firstHead = false))
        : grid
          ? P.push(
              para(
                run(L === 'en' ? t.toUpperCase() : t, {
                  b: true,
                  sz: side ? 22 : modern ? 22 : 21,
                  color: side ? accent : ink || (classic ? '1B1B1B' : accent),
                }),
                { before: 0, after: 0 },
              ),
            )
          : P.push(
              para(
                run(t, {
                  b: true,
                  sz: teal ? 25 : modern ? 22 : 21,
                  color: teal ? navy : ink || (classic ? '1B1B1B' : accent),
                }),
                {
                  headBar: teal ? accent : undefined,
                  border: classic ? ink || accent : undefined,
                  before: sp(modern ? 240 : 260),
                  after: sp(modern ? 90 : 100),
                  keepNext: true,
                },
              ),
            );
  const item = (
    title: string,
    org: string,
    dates: string,
    lines: string[],
    note?: string,
    work = false,
    textKeys?: string[],
    noteKey?: string,
    styles?: (LineStyle | undefined)[],
    asParagraph = false,
  ) => {
    title = capFirst(title);
    org = capFirst(org);
    if (work) {
      // Same order as the preview: role first, dates after it on the same line.
      // Modern Minimal: organisation bold, role lighter, dates grey.
      const head = teal
        ? (org ? run(org, { b: true, color: accent }) : '') +
          (org && title ? run('  |  ', { color: 'C9CED4' }) : '') +
          (title ? run(title, { b: true, color: navy }) : '')
        : modern
          ? (org ? run(org, { b: true, color: '111827' }) : '') +
            (org && title ? run(' - ', { color: '9AA3AD' }) : '') +
            (title ? run(title, { color: '1F2937' }) : '')
          : run([org, title].filter(Boolean).join(' - '), { b: true });
      if (side)
        P.push(
          para(
            run([org, title].filter(Boolean).join(' - '), { b: true }) +
              (dates
                ? '<w:r><w:tab/></w:r>' + run(dates.replace(/ /g, '\u00A0'), { b: true })
                : ''),
            { keepNext: true, before: sp(80), after: sp(40), tabEnd: 10658 - left },
          ),
        );
      else if (teal)
        // Dates on the far side of the same line, in grey, as in the preview.
        P.push(
          para(
            head +
              (dates
                ? '<w:r><w:tab/></w:r>' +
                  run(dates.replace(/ /g, '\u00A0'), { sz: 19, color: '6B7280' })
                : ''),
            { keepNext: true, before: sp(80), after: sp(30), tabEnd: 10658 - left },
          ),
        );
      else
        P.push(
          para(
            head +
              (dates
                ? run('  |  ', { color: '9AA3AC' }) +
                  run(dates, { sz: modern ? 19 : 21, color: modern ? '6B7280' : undefined })
                : ''),
            { keepNext: true, before: sp(80), after: sp(40) },
          ),
        );
      if (note)
        P.push(para(noteKey ? rich(note, noteKey) : run(note), { keepNext: true, after: sp(40) }));
      if (asParagraph && lines.length) {
        // Each line is its own short paragraph, same words, no bullets, with a small gap between them.
        paragraphLines(lines).forEach((l, i) =>
          P.push(
            para(textKeys?.[i] ? rich(l, textKeys[i]) : run(l), {
              after: sp(i < lines.length - 1 ? 80 : 40),
            }),
          ),
        );
        return;
      }
      lines.forEach((l, i) =>
        P.push(
          para(textKeys?.[i] ? rich(l, textKeys[i]) : run(l), {
            bullet: true,
            after: sp(20),
            hl: styles?.[i],
            keepLines: modern,
            keepNext: modern && i === 0 && lines.length > 1,
          }),
        ),
      );
      return;
    }
    if (side)
      P.push(
        para(
          run(title, { b: true }) +
            (org ? run(` | ${org}`) : '') +
            (dates ? '<w:r><w:tab/></w:r>' + run(dates.replace(/ /g, '\u00A0'), { b: true }) : ''),
          { keepNext: true, before: sp(80), after: sp(40), tabEnd: 10658 - left },
        ),
      );
    else
      P.push(
        para(run(title, { b: true }) + (org ? run(` | ${org}`) : ''), {
          keepNext: true,
          before: sp(80),
          after: 0,
        }),
      );
    if (dates && !side)
      P.push(
        para(run(dates, { sz: 18, color: classic ? '5C5C5C' : accent }), {
          keepNext: lines.length > 0,
          after: sp(40),
        }),
      );
    lines.forEach((l, i) =>
      P.push(para(run(l), { bullet: true, after: sp(20), keepNext: i === 0 && lines.length > 1 })),
    );
    if (note) P.push(para(noteKey ? rich(note, noteKey) : run(note), { after: sp(40) }));
  };

  const headStart = P.length;
  const photo = p.personal.photo?.split(',')[1];
  if (photo)
    P.push(
      `<w:p><w:pPr>${rtl ? '<w:bidi/>' : ''}<w:spacing w:before="0" w:after="${sp(80)}"/>${classic ? '<w:jc w:val="center"/>' : ''}</w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="936000" cy="936000"/><wp:docPr id="1" name="Photo"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="photo.jpeg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId3"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="936000" cy="936000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`,
    );
  P.push(
    para(
      run(p.personal.name.trim(), {
        b: true,
        sz: side ? 52 : modern ? 48 : 44,
        color: side
          ? accent
          : teal && !p.design.color
            ? navy
            : modern && !p.design.color
              ? '111827'
              : ink || (classic ? '1B1B1B' : accent),
      }),
      { after: 20, center: classic || teal },
    ),
  );
  if (p.goal.role.trim())
    P.push(
      para(
        emphasisParts(displayCvText(p.goal.role.trim()), p.emphasis?.headline)
          .map((part) =>
            run(part.text, {
              sz: side ? 24 : modern || teal ? 24 : 25,
              color: side ? '1F1F1F' : modern || teal ? accent : '4F4F4F',
              b: side || modern || part.bold,
            }),
          )
          .join(''),
        { after: 80, center: classic || teal },
      ),
    );
  // Email and links are real hyperlinks (as in the PDF); the visible text and layout stay the same.
  const linkRels: { id: string; target: string }[] = [];
  const href = (target: string) => {
    const id = `rIdLink${linkRels.length + 1}`;
    linkRels.push({ id, target });
    return id;
  };
  const email = p.personal.email.trim();
  const contactItems: { text: string; target?: string }[] = [
    { text: formatPhone(p.personal.phone, L === 'en').trim() },
    {
      text: email,
      target: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? `mailto:${email}` : undefined,
    },
    { text: p.personal.area.trim() },
    ...p.links
      .filter((l) => l.show && l.url.trim())
      .map((l) => {
        const url = l.url.trim();
        return {
          text: shortUrl(url).trim(),
          target: /^https?:\/\//i.test(url)
            ? url
            : /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(url)
              ? `https://${url}`
              : undefined,
        };
      }),
  ].filter((c) => c.text);
  if (contactItems.length)
    P.push(
      para(
        contactItems
          .map(
            (c, i) =>
              (i
                ? two
                  ? '<w:r><w:br/></w:r>'
                  : run(side || teal ? '  |  ' : '  ·  ', {
                      sz: side ? 20 : 19,
                      color: side ? '1F1F1F' : teal ? 'C9CED4' : '9AA3AC',
                    })
                : '') +
              (c.target
                ? `<w:hyperlink r:id="${href(c.target)}" w:history="1">${run(c.text, { sz: side ? 20 : 19 })}</w:hyperlink>`
                : run(c.text, { sz: side ? 20 : 19 })),
          )
          .join(''),
        {
          after: side ? 80 : 60,
          center: classic || teal,
          border: side ? accent : modern ? 'CFD5DC' : undefined,
          borderSz: side ? 20 : undefined,
        },
      ),
    );

  const left = grid
    ? Math.round(
        sideColumnPt(
          sectionsToRender(p).map((s) =>
            sectionLabel(
              s,
              L,
              p.customSectionTitle,
              p.sectionTitles,
              p.experience.filter((x) => x.show).map((x) => x.kind),
            ),
          ),
          fit,
        ) * 20,
      ) + 120
    : 0;
  // Side headings: each section is a borderless two-column row, heading left (right in Hebrew), thin rule on top.
  const sideRow = (cells: string[], first: boolean) => {
    const right = 10658 - left;
    const top = first
      ? '<w:top w:val="nil"/>'
      : `<w:top w:val="single" w:sz="6" w:space="0" w:color="${accent}"/>`;
    const cell = (w: number, inner: string, pad: string) =>
      `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:tcBorders>${top}<w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/></w:tcBorders><w:tcMar><w:top w:w="${sp(110)}" w:type="dxa"/><w:bottom w:w="${sp(70)}" w:type="dxa"/>${pad}</w:tcMar></w:tcPr>${inner || '<w:p/>'}</w:tc>`;
    return `<w:tbl><w:tblPr>${rtl ? '<w:bidiVisual/>' : ''}<w:tblW w:w="10658" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="${left}"/><w:gridCol w:w="${right}"/></w:tblGrid><w:tr><w:trPr><w:cantSplit w:val="0"/></w:trPr>${cell(left, cells[0], `<w:${rtl ? 'left' : 'right'} w:w="140" w:type="dxa"/>`)}${cell(right, cells.slice(1).join(''), '')}</w:tr></w:tbl>`;
  };
  // Two Column: the header and the side sections go in a narrow first cell, the rest in the main cell.
  const headParts = two ? P.splice(headStart) : [];
  const sideParts: string[] = [],
    mainParts: string[] = [];
  const clash = yearClashIds(p.experience.filter((x) => x.show));
  let firstSec = true;
  for (const s of sectionsToRender(p)) {
    const start = P.length;
    heading(
      sectionLabel(
        s,
        L,
        p.customSectionTitle,
        p.sectionTitles,
        p.experience.filter((x) => x.show).map((x) => x.kind),
      ),
    );
    if (s === 'summary') P.push(para(rich(p.summary.trim(), 'summary')));
    else if (s === 'education')
      visibleEducation(p).forEach((e) =>
        item(
          e.title.trim() || e.institution.trim(),
          e.title.trim() ? e.institution.trim() : '',
          dateRange(e.start, e.end, false, L),
          [],
          e.note.trim(),
          false,
          undefined,
          `education:${e.id}`,
        ),
      );
    // Each skill keeps its words together (no line break inside "Team Leadership"); lines break only between skills.
    else if (s === 'skills')
      displaySkillGroups(p.skills, p.skillSections, p.cvLang).forEach((group) =>
        P.push(
          para(
            (group.label ? run(group.label + ': ', { b: true }) : '') +
              group.skills.map((skill, i) => (i ? run(', ') : '') + run(skill)).join(''),
            { after: sp(70) },
          ),
        ),
      );
    else if (s === 'languages')
      P.push(
        para(
          uniqueLanguages(p.languages)
            .map(
              (l, i) =>
                (i ? run('  ·  ', { color: '9AA3AC' }) : '') +
                run(
                  (L === 'en'
                    ? `${languageLabel(l.name, L)} (${LEVEL_LABEL[l.level][L]})`
                    : `${languageLabel(l.name, L)}: ${LEVEL_LABEL[l.level][L]}`
                  ).replace(/ /g, '\u00A0'),
                ),
            )
            .join(''),
        ),
      );
    else if (s === 'extra')
      p.extra.forEach((x, i) => {
        if (x.trim()) P.push(para(rich(x.trim(), `extra:${i}`), { bullet: true, after: sp(20) }));
      });
    else
      companyRoles(visibleExperience(p, s)).forEach((group, gi, groups) => {
        const grouped = !!group.name && group.items.length > 1;
        const groupStart = P.length;
        if (grouped)
          P.push(
            para(run(capFirst(group.name), { b: true, color: teal ? accent : undefined }), {
              keepNext: true,
              before: sp(100),
              after: sp(40),
            }),
          );
        group.items.forEach((e) => {
          const lines = e.bullets.filter((b) => b.text.trim());
          if (e.compact && lines.length) {
            const head = [
              grouped
                ? e.location.trim()
                : [e.org.trim(), e.location.trim()].filter(Boolean).join(', '),
              e.title.trim(),
            ]
              .filter(Boolean)
              .join(', ');
            const dates = workRange(e.start, e.end, e.current, L, clash.has(e.id));
            const texts = compactLines(lines.map((b) => b.text.trim()));
            P.push(
              para(
                run(`${head}${dates ? ` (${dates})` : ''}:`, { b: true }) +
                  lines.map((b, i) => run(' ') + rich(texts[i], `bullet:${e.id}:${b.id}`)).join(''),
                { after: sp(60) },
              ),
            );
            return;
          }
          const place = grouped
            ? e.location.trim()
            : e.title.trim()
              ? [e.org.trim(), e.location.trim()].filter(Boolean).join(', ')
              : '';
          // A project's own name comes first, as in the preview: the head reads org-then-title, so swap.
          const project = e.kind === 'project' && !!place && !!e.title.trim();
          item(
            project ? place : e.title.trim() || (grouped ? '' : e.org.trim()),
            project ? e.title.trim() : place,
            workRange(e.start, e.end, e.current, L, clash.has(e.id)),
            e.bullets.filter((b) => b.text.trim()).map((b) => b.text.trim()),
            e.companyDescription?.trim(),
            true,
            e.bullets.filter((b) => b.text.trim()).map((b) => `bullet:${e.id}:${b.id}`),
            `company:${e.id}`,
            e.bullets.filter((b) => b.text.trim()).map((b) => b.style),
            !!e.paragraph,
          );
        });
        // Roles under one company sit indented below its name, as in the preview, so the
        // company stays at the start edge and the hierarchy company > role > lines is clear.
        if (grouped)
          for (let i = groupStart + 1; i < P.length; i++) P[i] = indentRole(P[i]);
        // Each workplace after the first starts with a light rule, as in the preview
        // (not between two one-paragraph roles, which already read as separate lines).
        const oneLine = (g: (typeof groups)[number]) =>
          g.items.length === 1 &&
          !!g.items[0].compact &&
          g.items[0].bullets.some((b) => b.text.trim());
        if (
          gi > 0 &&
          !(oneLine(group) && oneLine(groups[gi - 1])) &&
          P[groupStart] &&
          !P[groupStart].includes('<w:pBdr>')
        )
          P[groupStart] = companyRule(P[groupStart]);
      });
    if (grid) {
      const parts = P.splice(start);
      P.push(sideRow(parts, firstSec));
    }
    if (two) {
      const parts = P.splice(start);
      (sideSectionsFor(p).includes(s) ? sideParts : mainParts).push(...parts);
    }
    firstSec = false;
  }
  if (two) {
    const sw = 3300,
      mw = 10658 - sw;
    const cell = (w: number, inner: string[], borders: string, mar: string, fill = '') =>
      `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:tcBorders><w:top w:val="nil"/><w:bottom w:val="nil"/>${borders}</w:tcBorders>${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ''}<w:tcMar>${mar}</w:tcMar></w:tcPr>${inner.join('') || '<w:p/>'}</w:tc>`;
    const line = '<w:left w:val="nil"/><w:right w:val="nil"/>';
    const tint = (() => {
      const h = accent.replace('#', '');
      const mix = (i: number) =>
        Math.round(parseInt(h.slice(i, i + 2), 16) * 0.08 + 255 * 0.92)
          .toString(16)
          .padStart(2, '0');
      return mix(0) + mix(2) + mix(4);
    })();
    P.push(
      `<w:tbl><w:tblPr>${rtl ? '<w:bidiVisual/>' : ''}<w:tblW w:w="10658" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="${sw}"/><w:gridCol w:w="${mw}"/></w:tblGrid><w:tr>${cell(sw, [...headParts, ...sideParts], line, '<w:top w:w="200" w:type="dxa"/><w:left w:w="200" w:type="dxa"/><w:right w:w="200" w:type="dxa"/><w:bottom w:w="200" w:type="dxa"/>', tint)}${cell(mw, mainParts, '<w:left w:val="nil"/><w:right w:val="nil"/>', `<w:${rtl ? 'right' : 'left'} w:w="280" w:type="dxa"/>`)}</w:tr></w:tbl>`,
    );
    P.push(
      '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p>',
    );
  }
  if (grid)
    P.push(
      '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p>',
    );
  if (p.design.references)
    P.push(
      para(
        run(L === 'he' ? 'ממליצים יינתנו לפי דרישה' : 'References available upon request', {
          sz: 20,
          color: '555555',
        }),
        {
          before: sp(160),
        },
      ),
    );

  const W =
    'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return {
    '[Content_Types].xml': `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${photo ? '<Default Extension="jpeg" ContentType="image/jpeg"/>' : ''}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
    '_rels/.rels': `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels': `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${linkRels.map((l) => `<Relationship Id="${l.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${esc(l.target)}" TargetMode="External"/>`).join('')}${photo ? '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/photo.jpeg"/>' : ''}</Relationships>`,
    'word/document.xml': `${head}<w:document ${W} xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${P.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${fit < 1 ? 567 : 794}" w:right="624" w:bottom="${fit < 1 ? 567 : 794}" w:left="624" w:header="400" w:footer="400" w:gutter="0"/>${rtl ? '<w:bidi/>' : ''}</w:sectPr></w:body></w:document>`,
    'word/numbering.xml': `${head}<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="340" w:hanging="220"/></w:pPr><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/></w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
    'word/styles.xml': `${head}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}" w:eastAsia="${font}"/><w:sz w:val="${Math.round(body * fit)}"/><w:szCs w:val="${Math.round(body * fit)}"/><w:lang w:val="${rtl ? 'he-IL' : 'en-US'}" w:bidi="he-IL"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="40" w:line="${fit < 1 ? 250 : 264}" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults></w:styles>`,
  };
}

export async function buildDocx(p: Profile): Promise<Blob> {
  const zip = new JSZip();
  const parts = docxParts(p);
  for (const k of Object.keys(parts)) zip.file(k, parts[k]);
  const photo = p.personal.photo?.split(',')[1];
  if (photo) zip.file('word/media/photo.jpeg', photo, { base64: true });
  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}
