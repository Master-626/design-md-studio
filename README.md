# design-md-studio

**Give your interface a point of view.** Edit a `DESIGN.md` design system, see a landing page respond, and inspect familiar design patterns with an explainable local check.

| A familiar starting point | A more considered direction |
| --- | --- |
| ![An original synthetic page with a purple-blue gradient and repeated cards](docs/before.png) | ![The original sample landing page styled with the Warm Paper preset](docs/after.png) |

The first example scores **100/100** in the local checker. The alternative uses an original preset and a different composition. These are synthetic examples: applying a preset styles the built-in preview; it does not rewrite pasted HTML.

**Static · No API key · No backend · MIT · AI-assisted**

[Quick start](#quick-start) · [What you can do](#what-you-can-do) · [How scoring works](docs/checker-rules.md) · [Architecture](docs/architecture.md) · [简体中文](README.zh-CN.md)

![The studio with a structured token editor, original presets, and a live landing-page preview](docs/studio.png)

## Quick start

Use **Node.js 24** (minimum supported version: **22.12.0**) and npm.

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:5173/design-md-studio/**. If port 5173 is occupied, use the address printed by the dev server.

For a production build:

```sh
npm run build
npm run preview
```

Open **http://127.0.0.1:4173/design-md-studio/**. Serve the built `dist/` directory through an HTTP server; opening `index.html` directly with `file://` is not supported.

## What you can do

### Write a design system, two ways

The visual editor covers **24 tokens in six categories**: colors, typography, spacing, radii, shadows, and motion. Add a Markdown rationale to explain why those choices belong together. Switch to **Source** to edit the YAML frontmatter and Markdown directly. Valid source updates the form and preview; an invalid draft stays editable while the last valid design remains visible.

Import or download a `.md` file, rename the system, and undo or redo changes during the session. Drafts save in browser storage when it is available. YAML comments and formatting are normalized when visual edits or exports serialize the document; Markdown rationale content is preserved. See the [schema and validation limits](docs/architecture.md#the-designmd-document).

### Preview an actual page

The original Fieldwork sample includes a hero, feature list, pricing section, and footer. All six token categories affect the page. Desktop and mobile preview controls make small-screen checking convenient. The sample's product and pricing are fictional.

Four original starting points are included:

| Preset | Direction |
| --- | --- |
| **Swiss Editorial** | Strong sans-serif hierarchy, restrained red, near-square corners. |
| **Brutalist Mono** | Monospaced type, hard edges, offset shadows, immediate interaction. |
| **Warm Paper** | An expressive serif, warm surfaces, an earthy accent, generous spacing. |
| **Industrial Grid** | Compact rhythm, mineral colors, measured boundaries, clear labels. |

Presets are complete editable systems, not imitations of a brand's assets or interface.

### Get a local second opinion

Paste or upload HTML/CSS and run the **Design check**. This local “AI-slop” check uses nine original deterministic rules to return a score from 0 to 100, source evidence, and one-line suggestions. The check runs in a worker, reads text only, and never executes or renders the submitted page. The two included examples make the scoring easy to explore.

![The local checker displaying a high generic-look score, source evidence, and specific fixes](docs/checker.png)

A high score means several familiar conventions appeared together. A low score means few of these specific rules matched. Neither score establishes quality, accessibility, originality, or AI authorship. External stylesheets and dynamic styling are not evaluated. Read the [rule weights, supported syntax, and limitations](docs/checker-rules.md).

### Take the system with you

Copy or download any of these outputs:

| Output | Use |
| --- | --- |
| `DESIGN.md` | Versioned YAML tokens and the complete Markdown rationale. |
| CSS custom properties | A standalone stylesheet with type and spacing scales, colors, shape, motion, and a reduced-motion override. |
| Tailwind v3 compatibility snippet | An ESM configuration with the design values under `theme.extend`. Adapt the content globs to your project. |
| Tailwind v4 compatibility snippet | A CSS-first `@theme` block and primitive custom properties. Requires the framework in the destination project. |
| Agent rules | Original implementation instructions and an embedded `DESIGN.md` snapshot. |

The studio itself does not depend on a CSS framework. Compatibility labels describe export targets only.

## Privacy and practical limits

- The production app performs its work locally after its static assets load. There are no accounts, API calls, remote fonts, analytics, telemetry, proxies, URL fetchers, or site scraping features.
- Only the current design draft is persisted in `localStorage`. Checker input and undo history remain in memory. **Reset** clears the saved draft; browser privacy settings can prevent storage. Download work you need to keep.
- Uploaded files are read on your device. Only use material you own or are licensed to use. The app repeats this note near import/upload controls.
- The live iframe receives only the project's own page template and validated tokens. Checked HTML is never inserted into it. Markdown rationale is stored and exported as text, not executed or rendered as HTML.
- `DESIGN.md` is limited to 120,000 characters, with at most 16,000 characters of YAML frontmatter and 100,000 characters of rationale. Checker input is limited to 250 KiB of UTF-8 data.
- A hosted copy needs an initial page load. This release does not install an offline-caching service worker. Use the local server when you need predictable offline use after dependencies are installed.
- Optional screenshot-to-design, generative rewrite, and model-provider features are not included in this release. Every implemented workflow works without a key.

## Verify and regenerate screenshots

```sh
npm ci
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run screenshots
```

On Linux, `npx playwright install --with-deps chromium` can install the browser's required system packages. The browser tests start the production preview server automatically. Screenshot generation writes the committed PNG examples to `docs/`.

An existing Chromium installation can be selected with `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. This optional environment variable is supported by both browser tests and screenshot generation; it is not required for normal application use.

| Command | What it checks |
| --- | --- |
| `npm run lint` | Strict TypeScript checking; this project does not claim a separate formatting linter. |
| `npm test` | Parser/serializer round trips, token validation, exports, local rules, preview safety, and editor state. |
| `npm run build` | Type checking plus the production bundle with `/design-md-studio/` as its base. |
| `npm run test:e2e` | Browser workflows against the production build. |
| `npm run screenshots` | Reproducible desktop, mobile, checker, and before/after documentation images. |

CI runs type checks, unit tests, and the build on both Linux and Windows with Node.js 24, then runs the browser suite on Linux. No test gate uses `continue-on-error`. The dependency lockfile is included.

## Deploy later to GitHub Pages

This repository is prepared for **`Master-626/design-md-studio`**; creating or publishing that repository is a separate action.

1. Push this source to the `main` branch of the repository.
2. In **Settings → Pages**, select **GitHub Actions** as the build source.
3. The **Deploy Pages** workflow then runs on every push to `main`; it can also be started manually from **Actions**.

The workflow verifies the app, builds it, and deploys only `dist/`. Pull requests never publish the site. The base path is set in `vite.config.ts`; update it if the repository name or deployment path changes. No client secrets are required.

## Project map

```text
src/core/          Schema, parser, presets, exports, rules, synthetic examples
src/              UI, isolated preview, browser state, checker worker
tests/            Unit tests
e2e/              Production browser integration coverage
scripts/          Cross-platform test runner and screenshot generation
docs/             Screenshots, rule specification, architecture
.github/workflows/ Verification and Pages deployment
```

The implementation uses Vite, TypeScript, and a YAML parser. Browser automation is a development dependency. See [architecture and trust boundaries](docs/architecture.md) for details.

## Contribution and license

This is an **AI-assisted project**. Its interface, example copy, presets, checking rules, and agent instructions were written for this repository. Changes should include a concrete use case and a test when they alter parsing, export behavior, or scoring. Keep the app static, preserve local-only operation, and use original or properly licensed material.

Released under the [MIT license](LICENSE).
