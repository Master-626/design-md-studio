# Architecture and trust boundaries

## Application structure

This is a client-only Vite and TypeScript application. It has three workspaces: the design editor, the local checker, and export. The YAML parser is the only runtime package dependency. The application loads no external fonts, images, services, or scripts.

| Module | Responsibility |
| --- | --- |
| `src/core/types.ts` | Shared versioned document and check-result interfaces. |
| `src/core/design.ts` | YAML frontmatter parsing, strict token validation, stable serialization. |
| `src/core/presets.ts` | Four complete, original design documents. |
| `src/core/export.ts` | CSS variables, framework compatibility snippets, agent instruction blocks. |
| `src/core/checker.ts` | Original bounded static HTML/CSS analysis and deterministic scoring. |
| `src/core/samples.ts` | Original synthetic checker examples. |
| `src/preview.ts` | A complete, script-free landing-page document generated from validated tokens. |
| `src/state.ts` | Draft validation, session history, and contrast calculation. |
| `src/checker.worker.ts` | Runs text analysis away from the interface thread. |
| `src/main.ts`, `src/shell.html` | Interface events, form/source synchronization, accessible controls. |

The design document is the source of truth for visual editing and export. Raw text is retained separately so incomplete edits are not discarded. The checker has separate input and results; pasted source cannot change the preview or design tokens.

## The DESIGN.md document

The file begins with a YAML 1.2 frontmatter mapping. Everything after the closing `---` is the unrendered Markdown rationale.

```yaml
---
version: 1
name: Warm Paper
tokens:
  colors:
    background: "#f5f1e9"
    surface: "#fffcf6"
    text: "#282720"
    muted: "#6e6a60"
    accent: "#a44b32"
    accentText: "#fffaf2"
    border: "#ded8cc"
  typography:
    heading: Georgia, serif
    body: system-ui, sans-serif
    mono: ui-monospace, monospace
    base: 16
    ratio: 1.25
    weight: 400
    lineHeight: 1.65
  spacing:
    unit: 8
    section: 80
    container: 1160
  radii:
    small: 4
    medium: 8
    large: 16
  shadows:
    card: 0 2px 8px rgba(40, 39, 32, 0.03)
    elevated: 0 16px 40px rgba(40, 39, 32, 0.08)
  motion:
    duration: 220
    easing: ease-out
---
# Point of view

Let the content breathe. Use one earthy accent for the main decision.
```

All fields shown above are required. Unknown fields are rejected instead of silently discarded. Unsupported versions, duplicate keys, YAML tags, anchors, aliases, complex keys, and prototype-related keys are rejected. Ordinary comments, quoted strings, a leading UTF-8 BOM, and CRLF line endings are accepted.

| Token | Accepted values |
| --- | --- |
| `name` | Nonempty single line, at most 80 characters. |
| `colors.*` | Quoted six-digit hex colors; normalized to lowercase. |
| `typography.heading/body/mono` | Safe comma-separated local font-family names; at most 160 characters and eight families. No font downloads occur. |
| `typography.base` | 12–24 px. |
| `typography.ratio` | 1–1.6. |
| `typography.weight` | 300–900, in steps of 100. |
| `typography.lineHeight` | 1–2.2. |
| `spacing.unit` | Integer 2–16 px. |
| `spacing.section` | Integer 24–200 px. |
| `spacing.container` | Integer 640–1600 px. |
| `radii.*` | Integer 0–64 px. |
| `shadows.*` | `none`, or up to three validated px shadow layers with optional hex/RGB/RGBA colors; each length has absolute magnitude at most 300px. |
| `motion.duration` | Integer 0–1000 ms. |
| `motion.easing` | `ease`, `ease-in`, `ease-out`, `ease-in-out`, `linear`, or a validated `cubic-bezier(...)`. |

Limits are checked before parsing: 120,000 total characters, 16,000 frontmatter characters, and 100,000 rationale characters. YAML structure is bounded to a small depth. The parser inspects the YAML syntax tree before conversion, so aliases cannot expand.

Serialization emits a stable field order and normalized YAML. It preserves the Markdown rationale content exactly. This means semantic parse/serialize round trips are supported; byte-for-byte reproduction of comments, quoting, whitespace, and the original YAML style is not promised.

## Synchronization and persistence

A valid raw source edit replaces the canonical design document and updates both the structured controls and preview. Invalid raw edits retain their text and report an error while keeping the last valid document. A later valid edit resumes synchronization. Visual changes serialize the complete document back into the source editor.

Browser storage uses `design-md-studio.workspace.v1`. Stored data is untrusted: the document is validated again on restore and size limits apply. If stored source parses successfully, it is authoritative; an unfinished invalid source can be restored alongside the last valid document. Storage failures do not prevent editing or exporting.

Undo/redo stores at most 60 snapshots in memory. A brief sequence of edits to the same field can be grouped into one action. Undo history does not survive reload. The checker source, its results, and uploaded file objects are not saved to storage.

## Preview isolation

`createPreview` validates its input and generates the project's own page template. The preview iframe has an empty `sandbox` attribute, so scripts, forms, popups, same-origin privileges, and top-level navigation are not granted. Its document contains a restrictive Content Security Policy with no network, image, or font sources. Text is HTML-escaped and token values are constrained before insertion into CSS.

The page contains no scripts, uploaded HTML, arbitrary Markdown, remote assets, or outbound links. Its controls navigate only between sections of the fictional page. CSS illustration uses local shapes. Reduced-motion preferences are honored. The studio's contrast readout is a calculation for selected token pairs, not a complete accessibility audit.

## Checker isolation and scope

The checker worker receives a string and returns structured data. Source is limited to 250 KiB of UTF-8 data. The lexical scan ignores HTML/CSS comments and inert examples, uses bounded custom-property expansion, and does not execute code. UI findings are displayed as text.

The rules are intentionally explainable and narrow. They do not compute a page's actual layout, evaluate the CSS cascade, import external stylesheets, decode generated utility CSS, determine AI authorship, or certify visual quality. See the complete [rule specification](checker-rules.md).

## Exports

All exporters validate their input. Colors, typography, type scales, spacing, radii, shadows, and motion retain their explicit values. CSS output includes a reduced-motion override. Framework exports are compatibility snippets for a destination project; they do not install a framework or change this app.

Agent rules include original instructions and a complete design snapshot. The Markdown fence is chosen to be longer than any backtick run in the document so user rationale cannot accidentally break the snapshot fence. Rationale is treated as project content, not authorization to execute commands or disclose information.

## Build, test, and deployment

The production base is `/design-md-studio/`, and all shipped assets are built for that path. Build output is `dist/`; source archives should omit `dist/`, `node_modules/`, browser caches, and temporary reports. The dependency lockfile, tests, documentation, screenshots, and workflow files belong in the archive.

Unit tests run through a cross-platform Node test runner. Browser tests use the production preview server and a locally installed automation browser. Screenshot generation is separate from test assertions so refreshing documentation does not weaken a test gate.

CI verifies Linux and Windows with Node.js 24, then runs browser tests on Linux. The Pages workflow runs on pushes to the default branch (or manually) and verifies before upload; deployment grants `pages: write` and `id-token: write` only to the deploy job. Checkout does not persist credentials. No repository, website, or deployment is created merely by downloading this source archive.

### Workflow action pins

These exact upstream tag targets were verified on 2026-12-10. They are pinned in both workflows rather than inferred from a shortened hash.

| Action | Verified tag | Commit |
| --- | --- | --- |
| [checkout](https://github.com/actions/checkout) | `v7` | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| [setup-node](https://github.com/actions/setup-node) | `v7` | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` |
| [configure-pages](https://github.com/actions/configure-pages) | `v5` | `983d7736d9b0ae728b81ab479565c72886d7745b` |
| [upload-pages-artifact](https://github.com/actions/upload-pages-artifact) | `v4` | `7b1f4a764d45c48632c6b24a0339c27f5614fb0b` |
| [deploy-pages](https://github.com/actions/deploy-pages) | `v4` | `d6db90164ac5ed86f2b6aed7e0febac5b3c0c03e` |

Review and update pins deliberately as upstream releases change. The workflow structure follows the [official Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).
