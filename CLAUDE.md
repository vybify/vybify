# Project: Vybify

## Working rules (READ FIRST)

Jake owns this project and is not a developer. Claude Code sessions do the
work, some of them scheduled in the cloud.

- Work on a branch named `jake/feature-name`, started from an up-to-date `main`.
- Before pushing, run `git pull origin main --rebase`.
- Pushing to `main` deploys the live site.
- Scheduled cloud runs open a pull request and never merge it themselves. Once the
  review agent marks one ready, `.github/workflows/publish-reviewed.yml` publishes it
  (Jake's rule, Dec 26 2026). Sign-in, the database, payments and the submission checks
  still need Jake. `scripts/ready-prs.mjs` decides which is which: never loosen it
  without asking him.
- If git refuses a push, STOP and ask Jake. Do not "fix" it with --force.

### Don'ts (these have broken things before)
- Don't run `git push --force` or `git push -f`. Ever.
- Don't run `git reset --hard` on shared branches.
- Don't commit `.env`, GitHub PATs, Cloudflare API tokens, deploy hook URLs,
  or anything that looks like a credential.
- Don't merge PRs by hand or turn on auto-merge. Only the job above publishes them.
- If you're unsure whether a change is safe, ASK THE USER first.

### Before any destructive operation
Confirm with the user before running:
- Anything with --force or -f
- git reset --hard
- git clean -fd
- Deleting branches (git branch -D, git push --delete)
- rm -rf on anything tracked by git
- Bulk edits across many content files (`sed -i`, find-and-replace scripts)

## Project context

### Stack
- **Framework**: Astro 5 (static-site generator)
- **Styling**: Tailwind CSS 4 (via `@tailwindcss/vite`)
- **Content**: Content Collections — both `projects` and `skills` are
  loaded from `src/content/{type}/*.{md,mdx}`. Schema is enforced in
  `src/content/config.ts` (Zod). Each entry has YAML frontmatter +
  optional markdown body.
- **Search**: Client-side with Fuse.js, in `src/components/SearchableGrid.astro`
- **Hosting**: Cloudflare Pages, custom domain `vybify.com`
- **DNS**: Cloudflare (zone managed in Cloudflare account)
- **Analytics**: Google Analytics (GA4 — id `G-8VB77KW60J`) wired in
  Layout.astro

### Build pipeline
- `npm run build` runs `astro build`. It reads star counts from
  `src/data/github-stars.json` and needs no GitHub token.
- `.github/workflows/refresh-stars.yml` runs `npm run stars` daily, commits
  the new counts to `src/data/` and triggers a deploy. It uses the token
  GitHub Actions provides, so there is no key to expire.

### Deploy
- Auto-deploy on push to `main` via Cloudflare's GitHub integration.
- Backup deploy trigger: `.github/workflows/deploy-on-push.yml` curls a
  Cloudflare deploy hook on every push (in case the GitHub integration
  flakes). Both run; Cloudflare dedupes.
- Daily 07:00 UTC: `.github/workflows/refresh-stars.yml` commits
  fresh star counts and triggers a deploy.
- Daily 11:40 UTC: `.github/workflows/grow-catalog.yml` rechecks listings and
  adds new skills. See "Checked by Vybify" below.

### Content shape
- **Projects** live in `src/content/projects/*.md` — finished products
  (apps, tools, agents, frameworks) built with AI tools.
- **Skills** live in `src/content/skills/*.md` — installable extensions
  for AI coding agents (Claude Code skills, MCP servers, Cursor rules).
- Schema: see `src/content/config.ts`. Required: `name`, `tagline` (max
  160), `url`, `tags[]`, `addedAt` (YYYY-MM-DD). Skills also need `kind`
  and an optional `install` command.
- Markdown body (optional) renders on detail pages as the "How it was
  built" / "How to use this skill" section.

### Launches (posts from the public)
- `/submit` saves to the Supabase `submissions` table. Approving one in
  `/admin/submissions` makes it live at `/launches/<slug>` at once, no deploy.
- Public pages read the `launches` view only. It hides account ids and notes.
- The database enforces moderation (see `supabase/migrations/0006_launches.sql`).
  Keep it that way: never rely on page code alone for approvals or claims.
- Migrations are run by hand in the Supabase SQL editor, before the code deploys.
- Posts are reviewed automatically: a database job (`0007_auto_review.sql`) calls
  `/api/review`, which runs `src/lib/review.ts` (blocklist, link check, AI votes).
  Approved posts go live in minutes; live posts are rechecked weekly. Pause it with
  `update review.settings set mode = 'off'`. Decisions are logged in `review.jobs`.
- Pictures: `.github/workflows/launch-shots.yml` runs `scripts/shoot-launches.mjs` every
  3 hours, takes our own screenshot of each new launch, and commits it to `public/shots`.
  The maker's picture is only used until ours exists. To retake one, delete its entry in
  `src/data/launch-shots.json`. Sites that block robots are retried weekly.
- Launch text is written by strangers. Show it as plain text, never as HTML.

### Checked by Vybify
- `scripts/check-catalog.mjs` reads skill names from the skills.sh sitemap, gets the
  facts from GitHub, and scans each skill with NVIDIA SkillSpector. It has no write
  access. `scripts/apply-catalog.mjs` validates its report, then saves new skills,
  `src/data/checks.json` (results) and `src/data/passed-over.json` (don't look again
  for 30 days). Never edit those two files by hand.
- The rules are public at `/checked`. Change that page whenever the rules change, and
  never claim more than the scripts really check.
- Use `available()` from `src/lib/checks.ts` for any list of listings. It leaves out
  things that no longer exist. Their pages stay up with a notice.
- Skill pages with no body text are kept out of Google. Writing an original body for
  one (what it does, when to use it, what to watch for) puts it back in.
- skills.sh asks robots to stay out of `/api/` and `/search`. Don't use them.

### Detail page URLs
- `/projects/<slug>` — slug = filename without extension
- `/skills/<slug>` — same
- Renaming a content file = breaking the URL. Use git mv if you must
  change it, and consider whether anything links there.

### Design system
- Palette in `src/styles/global.css` under `@theme`:
  - bg `#f5f6f8` (light gray)
  - card `#ffffff`
  - accent `#1f6fff` (blue)
  - positive `#18a558` (green, used for star delta)
- Fonts: system stack (`-apple-system`, etc.), no custom font loading
- Components are Astro `.astro` files in `src/components/`
- Prose styles for markdown bodies live in `global.css` under `.prose`

### Tagline rules
- Max 160 chars (enforced by schema)
- End with sentence-terminal punctuation (`.` `!` `?` `…` `。`)
- Avoid mid-word truncation — use `scripts/cleanup-taglines.mjs` if
  bulk-fixing
