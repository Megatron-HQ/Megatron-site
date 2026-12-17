# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: heavy Claude Code users. These are developers who have collected many skills across global (`~/.claude/skills/`), project (`<repo>/.claude/skills/`), and plugin sources, installed plugins at user, project, and local scopes, and built up a long local session history. They have lost track of what is installed, what is quietly broken or shadowed, and where their usage and context go.

They already know Claude Code and are comfortable in a terminal. On the site, their job is to decide whether Megatron is worth running and then get it running.

Out of scope: users of other AI coding tools, and Linux users.

## Product Purpose

Megatron is a local-first desktop control center for Claude Code skills, plugins, MCP servers, and usage on macOS and Windows. It brings skills and server declarations into inventories, reports lint findings, runs scoped plugin and MCP actions through Claude Code's CLI, and turns local session records into usage, cost, and context analytics.

This website explains Megatron to the people who need it and gets them running it. A successful visit ends with the visitor installing and running Megatron on their own machine.

## Positioning

Local and deterministic. Megatron runs entirely on the user's machine: no account, no API key, no LLM calls, no telemetry. The core analysis is deterministic. Skill inspection and analytics are read-only, and project folders are included only when the user explicitly grants access. The app is MIT-licensed open source, so anyone can check the claim by reading the source.

The interactive preview runs on session-only sample data in the browser. The public marketing page uses Vercel Web Analytics and Speed Insights with query strings and fragments removed. Collection runs only on the top-level production marketing page.

## Operating Context

- Visitors can explore Skills, Plugins, MCP servers, and all eight Usage panels in Megatron's renderer, pinned in `vendor/megatron/`. A typed adapter in `src/preview/` supplies the isolated iframe with synthetic data and simulates native actions.
- Collapse the app sidebar to give the main view more room. Hover a section icon to peek at its sidebar. The installed app remembers the preference, and Reset sample restores the preview's pinned layout.
- The primary install path is the packaged release. On Apple silicon Macs, Homebrew (`megatron-hq/tap/megatron`) comes first. The curl installer (`install.sh`, served only as the `releases/latest/download` asset) installs to `/Applications` or `~/Applications` and updates an existing copy when run again. A browser-downloaded zip requires Open Anyway on first launch because the build is ad-hoc signed and distributed without notarization. 64-bit Windows uses an unsigned per-user installer, so SmartScreen may warn. Running from source (`git clone`, `npm ci`, `npm run dev`) requires macOS or Windows, Node.js 22.x, npm, and Git. Plugin actions, MCP actions, and Resident tax also need access to the `claude` executable.
- On first launch, a short welcome shows Skills, Plugins, MCP servers, Usage, and folder grants. Replay it from Settings → About. Manage grants in Settings → Claude Code → Project folders, or add a folder from Plugins or MCP. A parent grant includes its descendants and can be narrowed.
- Installed builds check GitHub for a newer release 10 seconds after launch and every 6 hours. Turn automatic checks off in Settings → Updates. Both platforms download updates from GitHub in the background and install them on Restart to update or quit. Mac copies on 0.2.1 or older need one manual update with `brew upgrade --cask megatron` or the curl command.
- Megatron reads one Claude Code Folder at a time. It follows `CLAUDE_CONFIG_DIR` or the folder selected in Settings. Each folder has its own index and local usage archive. Project access is granted separately.
- Analytics depend on local history and transcripts. Worktree sessions and skill invocations contribute to their Canonical Checkout, which owns the project's skills.
- The marketing site is hosted on Vercel. The `staging` branch has a separately authenticated preview.

## Capabilities and Constraints

**Capabilities:** a unified skill inventory with definition and bundled-file inspection; five deterministic lint checks (for example broken references, missing configuration, and shadowed names); per-scope plugin enable, disable, update, and uninstall through Claude Code's CLI with completion feedback; usage analytics over 24-hour, 7-day, and 30-day windows covering activity, models and reasoning effort, skill invocations with estimated cost attribution, and context footprint.

**Terminology:** Skills (global / project / plugin sources), Plugins (user / project / local scopes), MCP servers, declarations, Observed servers, Usage, Claude Code Folder, Canonical Checkout, lint findings, estimated API-equivalent usage, resident context, coverage gap.

**Constraints:**

- Cost is always _estimated API-equivalent usage_. It is never a bill, invoice, or subscription charge. Time and skill breakdowns are approximate allocations. Missing data is shown as a coverage gap.
- Context figures combine listing-token estimates with a qualifying cold session's measured first-turn cache write. Category breakdowns are estimates.
- Megatron runs alongside Claude Code and does not replace it. It does not edit skill definitions or run skill scripts. Plugin management is a separate capability that goes through Claude Code's own CLI.
- Megatron is free and open source under MIT today. Future pricing is undecided: make no commitments either way.
- Platforms are Apple silicon macOS and 64-bit Windows. On Windows, use a Claude Code installation on Windows itself.
- Distribution ships as an Apple silicon zip and a 64-bit Windows installer. v0.6.4 was published on December 16, 2026 (UTC). The release workflow updates the Homebrew cask after publishing. [Release](https://github.com/Megatron-HQ/Megatron/releases/tag/v0.6.4) · [Homebrew cask](https://github.com/Megatron-HQ/homebrew-tap/blob/main/Casks/megatron.rb)
- The app checks github.com for updates. Plugin actions, MCP actions, and the Skills and Resident tax context checks use Claude Code’s CLI, which may use the network.
- The vendored renderer is never edited by hand. Updates go through `npm run preview:sync` with recorded provenance.
- Website measurement is limited to production marketing visits and performance. It collects redacted URLs through Vercel, with browser preview activity excluded from collection.

**Undecided:** trusted code signing and notarization, and future pricing.

## Brand Commitments

- Name: **Megatron**, published by **Megatron-HQ**. The mark is the desktop app's existing icon (`public/megatron-icon.png`).
- Megatron presents itself as independent software for Claude Code.
- Voice: plain, precise, and candid about limits. Headlines are short and declarative. Estimates are called estimates, samples are called samples, and anything not yet shipped is described as not yet shipped.
- The site carries over the desktop app's identity. Approved visual rules are in `DESIGN.md`.

## Evidence on Hand

- The interactive preview uses Megatron's v0.6.4 renderer (`09e21aa`) and a session-only sidebar preference. Sample data covers MCP Add, connection checks, sign-in, folder access, archived Skill and tool-call analytics, a claude.ai-synced skill, and Claude Code's own skill counter. The Skills budget shares a consent-gated sample measurement with Resident tax. Discovered repositories can be hidden from Projects in Skills, Plugins, and MCP servers and restored in Settings.
- **Open source:** [github.com/Megatron-HQ/Megatron](https://github.com/Megatron-HQ/Megatron) under the MIT license.
- **App icon:** `public/megatron-icon.png`.
- **Absent, and must not be invented:** testimonials, customer or company logos, ratings, user or download counts, star counts, benchmarks, savings or performance claims, and press. Figures in the preview and illustrations are samples, not measurements.

## Product Principles

1. **Prove, don't promise.** Lead with the real app and the real source. Every claim should be checkable.
2. **Local is the product.** The desktop app's core analysis and browser preview work locally. Keep website performance and visitor measurement separate from application data.
3. **Honest numbers.** Label estimates as estimates and samples as samples. Show gaps instead of hiding them.
4. **Beside Claude Code, not instead of it.** Megatron gives visibility. Claude Code remains where the work happens.
5. **Say only what ships.** Availability, platforms, and pricing reflect the current release state.

## Accessibility & Inclusion

These behaviors are already required and verified: full keyboard operation (Tab, arrow keys, Enter, Escape); a skip link; reduced-motion support; essential product and installation content available without JavaScript; responsive layouts at 375, 768, 1024, and 1440px with zero horizontal page overflow; and focus restored after the preview's expanded view closes. No formal WCAG conformance level has been recorded.
