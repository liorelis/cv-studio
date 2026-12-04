# CV Studio

Free, Hebrew-first resume builder with an English CV option. React and TypeScript run on vinext/Vite, with Cloudflare Workers and D1 for the server.

**Start here: [מדריך קריאת הקוד בעברית](docs/CODE-GUIDE.he.md)**

- [התקנה ועבודה מקומית בעברית](README.he.md)
- [GitHub workflow in Hebrew](GITHUB-HE.txt)
- [Live website](https://cv-studio.liorelis-cv.workers.dev/)

## What it does

- Builds a one-page CV in Hebrew or English, step by step, with guided questions for each role and skill section.
- Imports an existing CV from a PDF, Word or text file so the user can start from what they already have.
- Compares the CV with a pasted job description and flags missing or weak points.
- Suggests wording improvements with local writing rules; nothing enters the CV until the user approves it.
- Exports the finished CV to Word and PDF.
- Keeps the CV draft in the user's browser, with a JSON backup for moving it between devices.

## How it was built

I defined the product, user flows and the Word/PDF output checks, and built and deployed it with Claude Code and Codex. The front end is React and TypeScript on vinext/Vite; the server runs on Cloudflare Workers with a D1 database for feedback, coarse usage data and admin content. Changes go through pull requests and `npm run verify` before deployment.

## Local development

Use Node.js 22.13 or newer. From the project folder:

```sh
npm ci
npm run dev
```

Open the local URL printed by the development server. Browser drafts belong to that origin and do not automatically move between the local and live sites. Use the app's JSON backup to transfer a draft deliberately.

## Find the code you want to change

| Responsibility                                       | Entry point                                                                                                  |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Restore the draft, update state and autosave         | [`src/App.tsx`](src/App.tsx)                                                                                 |
| Questions and navigation through the current journey | [`src/guided/Studio.tsx`](src/guided/Studio.tsx)                                                             |
| Interface layout and responsive styles               | [`src/styles.css`](src/styles.css)                                                                           |
| Editable welcome text and defaults                   | [`src/site-content.ts`](src/site-content.ts)                                                                 |
| Resume data types                                    | [`src/model/types.ts`](src/model/types.ts)                                                                   |
| Saved draft validation and migration                 | [`src/model/schema.ts`](src/model/schema.ts)                                                                 |
| Local writing suggestions                            | [`src/guided/writing.ts`](src/guided/writing.ts), [`src/phrasing/`](src/phrasing/)                           |
| Resume review findings                               | [`src/diagnosis/rules.ts`](src/diagnosis/rules.ts)                                                           |
| HTML preview and browser print-to-PDF                | [`src/render/CvDocument.tsx`](src/render/CvDocument.tsx), [`src/render/cvStyles.ts`](src/render/cvStyles.ts) |
| Editable Word export                                 | [`src/render/docx.ts`](src/render/docx.ts)                                                                   |
| Admin interface                                      | [`app/admin/AdminDashboard.tsx`](app/admin/AdminDashboard.tsx)                                               |
| Authorized admin actions, feedback and usage         | [`app/api/`](app/api/)                                                                                       |

## Formatting and checks

```sh
npm run format        # Apply the shared formatting rules
npm run format:check  # Check formatting without changing files
npm run verify        # Type checking and product regression tests
npm run build         # Build the production worker and browser assets
```

Prettier is pinned as a development dependency. `.editorconfig`, `.prettierrc.json` and `.vscode/` keep indentation and formatting consistent. VS Code recommends the official Prettier extension; installing that extension enables the workspace's format-on-save setting.

The `scripts/check-*` files contain the product checks. `npm run test:api` is a separate local-only authentication test for a prepared Worker at `127.0.0.1:5175`; it uses deliberately fake bootstrap values. Do not run it against production.

## Data and privacy boundaries

- A candidate's `Profile` stays in their browser. `src/model/store.ts` connects localStorage and IndexedDB through the revision protection in `store-core.ts`.
- Local writing rules produce suggestions. Approval is required before suggestions enter the CV. There is no paid AI API dependency.
- External chat prompts are copied and sent manually by the user.
- D1 stores optional feedback, coarse usage information, admin sessions and editable welcome content. It does not store the candidate's CV.
- Admin routes require a valid server session. The private entrance uses `ADMIN_ENTRY_KEY` in addition to the administrator password; do not put the entrance link or bootstrap tokens in the repository. An anonymous visit to `/admin` is intentionally unavailable.

## Deployment

GitHub contains the source and its history. A GitHub commit does **not** automatically deploy this project. The live worker is `cv-studio` in the owner's existing Cloudflare account.

After checks pass, an authenticated owner can deploy using the existing configuration:

```sh
node scripts/prepare-cloudflare.mjs
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js deploy --config dist/server/wrangler.personal.json --keep-vars
```

Run `npm run build` before these commands. `cloudflare-deploy.json` identifies the account and D1 database and contains no authentication tokens. Keep the existing Worker secrets. SQL migrations live in `drizzle/`; review pending migrations, back up the database, and apply only unapplied migrations to the intended environment. A local D1 database and the live database are separate.

The application has no purchased domain or paid AI integration. Cloudflare free-tier quotas still apply. Do not enable paid features or create replacement resources as part of a routine code update.

## Files that stay out of Git

Do not commit `.env*`, `.dev.vars*`, `.wrangler/`, `.sites-runtime/`, private bootstrap files, local database files or candidate documents. `.gitignore` excludes local state and exports. Check `git diff --cached` before every commit.

Code backups and Git history do not back up live feedback, live usage data or browser drafts. Those require their own backup process.
