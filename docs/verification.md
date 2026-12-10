# Release verification

Verified on **2026-12-10** against the complete source in this archive.

## Executed checks

| Command | Result |
| --- | --- |
| `npm ci --no-fund` | Clean dependency installation succeeded from the included lockfile. |
| `npm run lint` | Passed strict TypeScript checking. |
| `npm test` | **48 passed, 0 failed, 0 skipped.** |
| `npm run build` | Passed; production assets use `/design-md-studio/`. |
| `npm run test:e2e` | **18 passed, 0 failed.** Tested the production bundle. |
| `npm run screenshots` | Generated seven real PNG browser captures in this directory. |

The combined `npm run verify` command passed after the clean installation. Local execution used Linux, Node.js 24.22.3, npm 11.21.3, and a headless Chromium executable selected through `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. No browser executable or installed dependency directory is included in the source archive. A standard installation can use `npx playwright install chromium`.

## What the tests establish

The unit suite covers every original checking rule, positive and negative inputs, deterministic scores, evidence lines, UTF-8 limits, malformed source, and bounded variable expansion. It also exercises all four presets, YAML parsing and semantic round trips, exact Markdown preservation, schema errors, unsafe CSS rejection, all export formats, preview isolation, history, corrupted storage, and maximum-size escaped drafts.

The browser suite exercises the actual production UI: visual/source synchronization; invalid-source recovery; live iframe styles; preset undo/redo; successful and rejected imports; all five export downloads; clipboard success and fallback; checker uploads, scores, evidence and JSON reports; stale-result labeling; reload persistence; reset and undo; denied storage; responsive layouts at 375 and 320 pixels; dialog dismissal and focus restoration; internal preview links; reduced motion; the worker lifecycle after page restoration; and the absence of off-origin application requests. Malicious checker input remains inert.

The exported Tailwind v3 and v4 snippets were additionally compiled in separate temporary installations of versions 3.4.19 and 4.3.5. Expected font, weight, spacing, color, shadow, transition, and reduced-motion rules were generated. Those frameworks are export targets, not application dependencies.

## Screenshots

| File | Captured content |
| --- | --- |
| [studio.png](studio.png) | Desktop editor, four presets, and the live Warm Paper landing page. |
| [checker.png](checker.png) | The original generic fixture with its 100/100 local report. |
| [export.png](export.png) | CSS custom-property export. |
| [mobile.png](mobile.png) | The complete narrow-screen studio. |
| [mobile-preview.png](mobile-preview.png) | The landing-page preview on a narrow screen. |
| [before.png](before.png) | The repository-owned synthetic generic page. |
| [after.png](after.png) | The original Fieldwork page using Warm Paper. |

The before/after images illustrate two original directions. They do not imply that arbitrary uploaded HTML is automatically rewritten. The screenshot script renders only repository-owned fixtures; the application never renders checker submissions.

## Scope and practical limits

All mandatory brief features are implemented: structured and raw DESIGN.md editing; import/export; a live hero/features/pricing/footer preview; original local design heuristics; the four named generic presets; CSS, Tailwind v3/v4, and agent-rule exports; original documentation; an MIT license; and an explicit AI-assisted disclosure.

Optional generative screenshot interpretation, model providers, and rewrite calls are not part of this release. The app has no API-key workflow, backend, proxy, analytics, remote font, URL fetcher, or site scraper. The checker is deliberately a static-source heuristic, not a rendered-layout audit or authorship detector. Initial loading still requires the static host or local server; no service worker is installed.

The local automated browser run used Chromium. The committed CI additionally configures Linux/Windows Node.js 24 unit/build jobs and a Linux browser job; those hosted workflows have not been run as part of archive creation. No public repository was created and no site was published.
