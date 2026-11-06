# CV Studio — personal Cloudflare deployment

Public URL: https://cv-studio.liorelis-cv.workers.dev

This checkout is the personal Cloudflare version. The previous Sites checkout is kept separately. CV data stays in each visitor's browser. Feedback, usage events and editable welcome content are stored in the personal D1 database. The earlier feedback and usage rows have been copied without deleting their source records. Browser drafts do not move automatically between domains; transfer them with a JSON backup.

## No paid services

The app uses Cloudflare Workers Free, D1 Free and a workers.dev address. It has no paid AI dependency, purchased domain, paid authentication provider or automatic upgrade logic. Free-tier quotas can make the service unavailable until quotas reset. Cloudflare Access was not activated because its onboarding requested a payment method and authorization for overage charges.

## Admin

Visit `/admin`. The fixed administrator email is `liorelis2468@gmail.com`. A one-time setup link lets the owner choose a password of at least 14 characters. The setup token is a Cloudflare secret, never part of the browser bundle or project archive. Setup is disabled once an account exists. Passwords use PBKDF2-SHA256 with a random salt and 100,000 iterations. Sessions expire after eight hours; only hashes of random session tokens are stored. Cookies are Secure, HttpOnly and SameSite=Lax. Logout revokes the server session. Login attempts are rate-limited. All admin APIs authorize the session and check the origin for writes. Client-supplied email headers cannot grant access. There is no public password-reset endpoint; recovery requires the Cloudflare account owner.

To provision a fresh deployment, `scripts/provision-admin.mjs` creates a private bootstrap file outside this checkout and uploads only the setup secret to the Worker. Do not put bootstrap tokens in source control, public URLs, screenshots or archives. Do not rerun provisioning to reset an existing account.

## Product

The writing helper now appears directly under each role, on both the experience and editing screens. It offers task choices matched to restaurant/service, retail, software, office and management context, plus a free-text option. Nothing is preselected: only explicitly selected tasks become an editable preview, and only approval inserts the lines. A team size is used only if explicitly entered and valid. Supported conservative rewrites appear beneath existing lines, for example changing a plain role statement into CV wording without adding duties. Unsupported free text is left unchanged. These are local rules and guided task prompts, not unrestricted generative rewriting. Export shows immediate improvement actions linked to the relevant role. Additional guided questions remain available as an optional expansion.

`npm run test:coach` checks the original cafe example, task confirmation, no invented counts, negation handling, unchanged source data and Hebrew/English wording. It writes a fictional backup outside this checkout for isolated browser QA; it never imports or edits the real user's draft.

Hebrew-first and English CVs, guided questions, template-based wording suggestions, editable text, two CV designs, JSON backup, DOCX and browser print-to-PDF. The 50 follow-up questions have contextual help explaining how answers affect the document, with clearly labelled examples. Suggestions are inserted only after user approval. Free text is not rewritten by a generative model. Feedback is optional and does not attach the CV.

## Build and deploy

Requires Node.js 22.13 or later and Wrangler authentication to the personal Cloudflare account.

```sh
npm install
npm run typecheck
npm run build
node scripts/prepare-cloudflare.mjs
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js deploy --config dist/server/wrangler.personal.json
```

`cloudflare-deploy.json` identifies the personal account and database; it contains no tokens. Before first deployment, apply pending SQL migrations in order with Wrangler D1 using the generated personal config. Do not replay applied migrations. Local and remote databases are separate.

`npm run test:api` targets only the local server at `127.0.0.1:5175` with a deliberately fake bootstrap token. Start a local Worker with `--var ADMIN_SETUP_TOKEN:LOCAL_TEST_ONLY_NOT_REAL` and apply the migrations locally first. Tests cover setup authorization, password login, session access, logout, CSRF, duplicate setup and login rate limits. Never run these tests against the public account.

Do not publish `.wrangler/`, `.sites-runtime/`, private bootstrap files or local environment files. PDF output and Microsoft Word rendering still require final manual checking.
