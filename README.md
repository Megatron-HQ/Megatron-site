# Megatron website

The product landing page for [Megatron](https://github.com/Megatron-HQ/Megatron), a local-first desktop control center for Claude Code skills, plugins, MCP servers, and usage. The website is deployed on Vercel at [www.getmegatron.app](https://www.getmegatron.app/) as a static web application.

The interactive preview embeds Megatron's React renderer, including Skills, Plugins, MCP servers, all eight Usage panels, Settings, and the command palette. Add an MCP server from a form or pasted JSON, inspect its declarations and findings, and try a connection check or sign-in with session-only sample data. Follow tool calls from Usage into server details, manage sample folder access, or replay What's New from the About pane.

The marketing page uses vanilla JavaScript; the embedded preview uses React and TypeScript. Both entries build with Vite and Tailwind CSS v4. Normal builds require no desktop app checkout.

## Deployment

Vercel deploys `main` to [www.getmegatron.app](https://www.getmegatron.app/). Pushes to `staging` update the team's authenticated Vercel branch preview. Use the `CI` workflow's manual dispatch to run the platform matrix on `staging`.

### Vercel configuration

- **Framework Preset:** Vite
- **Build Command:** `npm run build` (typechecks, checks renderer snapshot integrity, and builds static assets)
- **Output Directory:** `dist`
- **Install Command:** `npm ci`
- **Node.js Version:** `24.x` on Vercel. Local development requires `22.13.0` or newer.

All interactive preview features—including the typed browser adapter, sample state, simulated project/folder grants, and the pinned React renderer snapshot—execute entirely client-side in the visitor's browser. The deployment requires no server-side runtime, backend database, or external API keys.

## Local development

Requires Node.js 22.13+ (or a newer supported Node release) and npm.

```powershell
npm ci
npm run dev
```

Open `http://127.0.0.1:5173` to access the local development server.

To build and preview the production bundle locally:

```powershell
npm run build
npm run preview
```

The production site is emitted to `dist/`. The local production preview serves at `http://127.0.0.1:4173`.

## Commands

| Command                         | Purpose                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------- |
| `npm run dev`                   | Start the development server at `127.0.0.1:5173`.                                           |
| `npm run build`                 | Check TypeScript and renderer integrity, then build both production entries.                |
| `npm run preview`               | Serve the existing production build at `127.0.0.1:4173`.                                    |
| `npm run typecheck`             | Check the preview, adapter, and imported renderer types.                                    |
| `npm run preview:check`         | Verify the pinned renderer snapshot against its recorded hashes.                            |
| `npm run preview:sync -- <app>` | Import a reviewed app checkout and record integration patches in provenance.                |
| `npm run lint`                  | Check authored JavaScript and TypeScript with zero warnings allowed.                        |
| `npm run format:check`          | Check formatting without modifying files.                                                   |
| `npm run format`                | Format authored code and documentation.                                                     |
| `npm test`                      | Run adapter, analytics, messaging, provenance, and verification-tool regression tests.      |
| `npm run verify:visual`         | Build and capture all responsive preview states.                                            |
| `npm run verify:qa`             | Run headless Playwright interaction verification against an active preview server.          |
| `npm run verify:qa:ci`          | Run production interaction checks with an owned preview server; requires an existing build. |
| `npm run pre-commit:check`      | Check generated instruction and skill mirrors.                                              |

## Structure

- `index.html`: semantic page content and metadata.
- `src/styles.css`: Tailwind theme, layout, responsive rules, and reduced motion.
- `src/main.js`: navigation, installation copying, and scroll effects.
- `src/product-preview-host.js`: iframe lifecycle, section navigation, reset, expansion, and focus reveal.
- `src/product-preview-tour.js`: guided walkthrough playback and manual takeover.
- `src/analytics-deck.js`: Follow the work cards and their embedded Usage views.
- `src/icons.js`: bundled marketing icons.
- `preview/index.html`, `src/preview/`: React entry, typed sample API, fixtures, analytics, archived daily summaries, and trusted host messaging.
- `vendor/megatron/`: pinned app renderer, shared code and API types, license, and SHA-256 provenance.
- `scripts/preview/`: reproducible renderer import and integrity checks.
- `scripts/qa/`: headless Playwright verification suites and Electron reference comparison.
- `scripts/ci/`: CI preview lifecycle orchestration and regression test harness.
- `.claude/skills/visual-verify/`: responsive screenshot capture, viewport definitions, and defect regression assertions.
- `docs/`: interactive preview implementation notes and parity documentation.
- `.github/workflows/ci.yml`: quality gates and cross-platform browser verification workflow.
- `public/megatron-icon.png`: the desktop application's existing icon.
- `DESIGN.md`: visual design system and rules.

Geist fonts and Lucide icons are bundled with the site. The production marketing page uses the free tiers of Vercel Web Analytics and Speed Insights. The website has no account, form submission, backend server, or visitor local-file integration. Website measurement is separate from Megatron's desktop app and never reads local skills, sessions, files, or paths.

### Website analytics and performance

`src/site-observability.js` initializes the official `@vercel/analytics` and `@vercel/speed-insights` SDKs only in a Vercel production build, on the top-level HTTPS marketing page at `getmegatron.app`, `www.getmegatron.app`, or `megatron-site.vercel.app`. Development, local production previews, deployment previews, other hosts, and every embedded sample remain untracked. URL query strings and fragments are removed before pageview or performance events are sent. Download clicks, command copying, and GitHub star-link clicks are not tracked on Hobby.

Web Analytics supplies visitor/pageview totals and the available referrer, country, device, OS, and browser breakdowns. Speed Insights' free dashboard supplies the Real Experience Score. Performance sampling is 100% so the available allowance captures as much traffic as possible. The current free allowances are shared across the Vercel team: 50,000 Web Analytics events per month with a one-month reporting window, and 10,000 Speed Insights events over the last 30 days with 24-hour/7-day views. Collection may pause at Vercel's limits; the site keeps working and there are no paid overages or Plus upgrades. Check [Web Analytics pricing](https://vercel.com/docs/analytics/limits-and-pricing) and [Speed Insights pricing](https://vercel.com/docs/speed-insights/limits-and-pricing) before changing plans or sampling.

Enable Web Analytics for the existing `megatron-site` Vercel project and deploy the updated source. The Speed Insights free tier starts collecting after its SDK is deployed; do not enable Speed Insights Plus. `vite.config.js` exposes only the public deployment environment and `VERCEL_OBSERVABILITY_CLIENT_CONFIG` to the client, allowing Vercel's build-time first-party intake paths without credentials. Do not substitute `NODE_ENV=production` for `VERCEL_ENV=production`: local and preview builds also use production assets.

`npm test` includes `scripts/qa/site-observability.test.mjs`, which builds all three deployment variants, proxies the real production bundle through a local browser fixture, and checks SDK loading, URL redaction, first-party intake paths, and local/iframe exclusions. Collection scripts are intercepted so tests never submit analytics. The existing production QA continues to assert zero external requests when running locally.

Usage retains recorded project locations and existing confirmed links. Project rankings and History's timeline search all rows and recorded paths beyond the collapsed eight. Activity and History share retained prompt records for matching intervals, with partial/unavailable coverage kept distinct from zero. Manual project linking is deferred; the Usage header has no Manage projects entry point.

## Product evidence

Copy was grounded in the app's README, PRODUCT.md, DESIGN.md, main/preload IPC contracts, permission-aware scanners, deterministic linter, scoped plugin CLI actions, database cost/context queries, parent-folder discovery, and renderer views. The desktop app is not modified by this website.

Megatron v0.6.4 was published on December 16, 2026 (UTC). The installation section links its unsigned 64-bit Windows installer (111,956,827 bytes, displayed as 107 MB) and provides the versionless Homebrew and curl commands for Apple silicon Macs. The macOS build is ad-hoc signed and ships as a zip without notarization. The curl command uses the `releases/latest/download/install.sh` asset. At each release, update the version label, the Windows download link, and its displayed file size together, and recheck platform, signing, and update claims against the app's `docs/releases.md`.

Megatron is presented as currently free and MIT-licensed, with no commitments about future pricing. Preview metrics, skills, plugins, and definitions are illustrative, not user testimonials or product performance claims.

## Verification

The current snapshot is Megatron `v0.6.4` (`09e21aa`). The sidebar starts pinned. Collapse it with the brand-row toggle or Ctrl+B (Command+B in the macOS sample), then hover a section icon to peek. Select a filter or panel to switch sections. About shows v0.6.4 and replays the Hide projects highlight. Archived Skill invocations and MCP calls contribute to inventory and rolling Usage, and sample worktree sessions contribute to the Canonical Checkout. Skills lists a claude.ai-synced `anthropic-skills:` skill. Where the sample has no recorded use of a skill, Uses shows a synthetic Claude Code counter in italics; skills with neither read None. An archived session started in the parent folder credits the shadowed project `code-review` through the skill folder it recorded. The source revision, file hashes, and browser integration patches are recorded in [renderer provenance](vendor/megatron/provenance.json).

The current and previous sync records document the upstream changes and local verification. [v0.6.4 sync](docs/upstream-sync-2026-12-16.md) · [v0.6.2 sync](docs/upstream-sync-2026-12-13.md) · [v0.6.1 sync](docs/upstream-sync-2026-12-03.md)

See the [product fidelity audit](docs/product-fidelity-audit.md) for the current capability review and corrections, [implementation notes](docs/interactive-preview-implementation.md) for verification conditions and limitations, and the [parity plan](docs/interactive-preview-parity-plan.md) for the original approach.

The preview uses the actual app renderer in a same-origin iframe, with session-only data supplied by its typed browser API. It starts with the sample `C:\Dev` parent folder granted. Right-click a discovered repository in Skills, Plugins, or MCP servers to hide it from inventory. Restore it or manage grants under Settings → Claude Code → Project folders. Hiding preserves grants and Usage history. Keep some folders… narrows a parent grant. Replay the four-area welcome from Settings → About. Reload or Reset sample restores the original fixtures.

The Skills budget and Resident tax share consent and one `/context` measurement within the full preview. The Skills readout starts with an estimate. The measurement shows the built-in share and identifies any listed skills that lost their descriptions. The browser uses synthetic data in `src/preview/context.ts`. On desktop, measurement runs Claude Code from an empty folder and can start configured SessionStart hooks and MCP servers. The landing-page illustration agrees with the preview's 32k used / 1M window, 33k reserve, 935k free, and 24.3k deferred sample.

At narrow website widths the app retains its 860px minimum client width and scales to fit. Expand preview opens the same iframe in a native modal dialog and preserves its state, including the sidebar preference. Escape dismisses app controls before closing expansion. Reset sample pins the sidebar again.

The preview toolbar has section tabs, **Play walkthrough**, **Reset sample**, and **Expand preview**. The walkthrough demonstrates sidebar controls, Skills, Plugins, MCP servers, and Usage. It loops while the preview is in view. Choose **Take control** to switch to manual exploration. With reduced motion enabled, playback starts only on request.

Inventory change simulations remain in the local QA harness to verify recovery and refresh behavior. They never watch or change visitor files. The Resident Tax sample under Follow the work immediately follows the main preview's Light, Dark, or System appearance, including system preference changes and Reset, without reloading its data or closing its category dialog.

The desktop watches approved inventory locations after changes settle and reconciles missed events periodically. Full startup, focus, folder-grant, plugin-action, and manual scans retain their existing behavior. Confirmed missing discovered children beneath readable grants are pruned; missing directly granted roots and unreadable sources retain cached inventory. Warnings remain scoped to the affected folder. Settings retains the manual-rescan result while its source details reflect the latest background scan.

Checks cover inventory navigation, scan diagnostics, folder grants, file and history views, scoped plugin and MCP actions, all eight Usage panels, independent time windows and history years, drilldowns and focus return, preview reset and expansion, installation copying, FAQ disclosures, and reduced motion.

Responsive checks cover 375px, 768px, 1024px, and 1440px. Essential page and installation content remains available with JavaScript disabled. Verification scripts are tracked in `scripts/qa/` and `.claude/skills/visual-verify/`; reports, screenshots, and temporary fixtures are saved under ignored directories.

`npm ci` installs the pinned `playwright-core`, `pixelmatch`, and `pngjs` development dependencies. Browser checks use installed Chrome/Edge or a custom executable set through `CHROME_PATH`. If neither is installed, download Playwright's matching Chromium once:

```powershell
npx playwright-core install chromium
```

Run the tooling tests and full visual sweep:

```powershell
npm test
npm run verify:visual
npm run pre-commit:check
```

The visual sweep builds the site and starts a temporary production preview when needed. It exits with status 1 for horizontal overflow, console errors/warnings, or uncaught page errors. New or changed screenshots remain review items; they do not fail the command automatically. When a development server is already open, set `MEGATRON_TEST_URL` to a production preview to avoid development-only library warnings. Build includes TypeScript and renderer-provenance checks.

## Updating the app renderer

The source revision, file hashes, and integration patches are recorded in `vendor/megatron/provenance.json`. Import a reviewed app checkout with the sync tool:

```powershell
npm run preview:sync -- C:\Megatron
npm run preview:check
npm run typecheck
```

Review the source and dependency changes, run interactive QA and the full screenshot sweep, and compare against the current app. The separate reference command builds the original renderer from the pinned checkout and runs it in hidden Electron with the same synthetic API, frozen time, locale, theme, dimensions, and DPR as the website:

```powershell
node scripts/qa/compare-app.mjs C:\Megatron
```

Reference screenshots and differences are written to `.qa/app-reference/`. This development check requires that app checkout and its installed Electron; ordinary website builds and CI do not. It compares renderer content, excluding operating-system window chrome.

For interactive QA, start `npm run preview` after building and run the following in a second PowerShell window:

```powershell
$env:MEGATRON_TEST_URL = 'http://127.0.0.1:4173/'
npm run verify:qa
Remove-Item Env:MEGATRON_TEST_URL
```

`npm ci` configures `.githooks/` as the Git hook directory. The executable pre-commit hook regenerates `AGENTS.md` and `.agents/skills/` from the staged `CLAUDE.md` and `.claude/skills/` sources. Stage source changes before manually running `node .githooks/pre-commit`; never edit the mirrors directly.

## Continuous integration

[CI](.github/workflows/ci.yml) runs on pull requests, pushes to `main`, and manual workflow dispatch. It uses Node 22, the lockfile, read-only repository permissions, pinned action commits, timeouts, and cancellation of superseded runs.

- **Quality:** JavaScript/TypeScript ESLint with zero warnings, Prettier formatting, generated-mirror synchronization, TypeScript checking, renderer integrity, and a production build.
- **Browser (Linux)**, **Browser (Windows)**, and **Browser (macOS):** tooling tests, real-browser failure regression cases, the full responsive screen sweep, and production interaction checks. All three use Chromium matching the pinned Playwright version.
- **Evidence:** screenshots and QA results are retained as run artifacts for seven days, including when browser checks fail. Pixel comparison baselines remain local; CI screenshots require review for appearance changes.

To run the same checks locally:

```powershell
npm run lint
npm run format:check
npm run pre-commit:check
npm test
npm run verify:visual
npm run verify:qa:ci
```

`verify:visual` builds the site. `verify:qa:ci` uses that build, starts its own preview, and stops it after success or failure. It refuses an occupied port instead of using an unrelated server. Set `MEGATRON_CI_PREVIEW_PORT` to a free port if the default `4173` is occupied.

Use `npm run format` to apply formatting before committing. Formatting and linting check authored sources; generated mirrors and verification artifacts are excluded.

After the workflow has run on the remote repository, configure branch protection or a ruleset to require **Quality**, **Browser (Linux)**, **Browser (Windows)**, and **Browser (macOS)** before merging. The workflow itself does not change repository protection settings.
