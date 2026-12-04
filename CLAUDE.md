# CV Studio: guide for Claude Code

Owner: Lior Elis. Live site: https://cv-studio.liorelis-cv.workers.dev
A free Hebrew/English CV builder for job seekers in Israel. Reply to Lior in Hebrew, short and direct, no em dashes. When she asks you to write text, give ready-to-use text.

## Rules (always)
- The site stays free. No paid services and nothing that commits her financially.
- CV content stays only in the user's browser (localStorage). Never send it to the server.
- Never ask for passwords or verification codes.
- Don't use her workplace systems, and never put "candex" in a URL or name.
- Don't refactor and don't install new packages.
- Don't break: backup/import compatibility, drafts, RTL/LTR, Word (.docx) and PDF export.
- No invented facts or numbers in CV content or suggestions.
- Don't say something is live until the deploy finished without errors.
- She doesn't want a CV "score" feature, and doesn't want a coach that asks for numbers/results.

## Workflow
1. `git pull` before starting.
2. Make the change.
3. `npm run ship` (verify + build + deploy to Cloudflare).
4. If it passes: commit with a short message and `git push` to main.

## Code map
- Stack: React + TypeScript, vinext (Vite), Cloudflare Workers + D1 (only usage stats and feedback, never CV content).
- Guided flow (questions, steps): src/guided/Studio.tsx. Question bank/engine: src/questions/. Answers to CV lines and fact checks: src/phrasing/. Skills catalogue: src/guided/skills.ts (groups matched by role/field regex, rows "עברית|English|aliases").
- Data model and load normalisation: src/model/types.ts, src/model/defaults.ts (normalizeProfile), src/model/schema.ts.
- Text helpers: src/model/text.ts (titleCase, nameCase, nameFix, contractions). Dates: src/model/dates.ts. Phone: src/model/phone.ts.
- CV render: src/render/CvDocument.tsx, CSS in src/render/cvStyles.ts (font sizes scale with --f), Word export hand-built in src/render/docx.ts.
- Templates: classic, modern, teal, minimal, sidebar, twocol (TEMPLATE_LOOK in cvStyles.ts). Headings top/side via headingsBeside(). design.fit (0.85-1) shrinks to fit one page.
- Review findings: src/diagnosis/rules.ts (with dismiss support). UI: src/ui/ (OnePage.tsx, Preview.tsx, Findings.tsx, CapsCheck.tsx), src/screens/Design.tsx.
- Tests: `npm run verify` (typecheck + scripts/check-*.ts). Add a check there when changing behaviour.
- More docs: docs/CODE-GUIDE.he.md, MAINTENANCE-HE.txt.

## Recent work (Nov 2026)
- One-page fit: auto-fit loop, tighter margins, "only one line spills" hints.
- Templates sidebar and twocol (Word too), heading position toggle, calm UI theme.
- Review: Heblish phrases, caps lock and contractions checks, date overlap, order.
- Skills: added non-tech fields (care, children, social, trades, production, transport, security, beauty).
- English name and city auto-capitalised (lior elis -> Lior Elis, RAMAT GAN -> Ramat Gan); email lowercased.

## Ideas offered, not yet decided
- ATS note next to the Two Column template.
- US/UK resume choice.
- Privacy policy draft exists (Claude doc artifact), not yet on the site.
