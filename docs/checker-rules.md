# How the local design check works

The checker is an original, deterministic set of nine rules written for this project. It inspects source text locally. It does not render uploaded HTML, execute scripts, request external stylesheets, fetch URLs, or send data to a service.

The score estimates how many familiar interface conventions appear together. It is **not** an assessment of artistic quality, originality, accessibility, copyright, or whether AI produced a page. Any individual convention can be an excellent choice in context.

## Scoring

Each matching rule contributes once, regardless of the number of matches. Contributions sum to a maximum of 100. Repeating a source block does not increase that rule's score. Evidence includes a short declaration or phrase and its approximate source line.

| Rule ID | Points | Trigger | Suggested direction |
| --- | ---: | --- | --- |
| `purple-blue-gradient` | 22 | A background gradient combines saturated purple and blue colors. | Choose a purposeful accent; use composition for hierarchy. |
| `uniform-card-grid` | 16 | A card, feature, tile, or grid selector declares at least three identical `1fr` columns. | Establish priorities with different widths or an editorial list. |
| `default-inter` | 10 | A whole-page selector sets Inter and no explicit contrasting heading font is found. | Select a type system for the subject. |
| `pill-overload` | 10 | Two distinct selectors use a radius of at least 999px, or three declarations use radii of at least 24px. | Give each shape a clear role. |
| `colored-glow` | 10 | A shadow/filter combines a length of at least 24px and a saturated purple/blue color. | Prefer a clear edge or a quiet depth cue. |
| `gradient-headline` | 12 | One rule combines a gradient background, text clipping, and a transparent text fill. | Put the emphasis in readable type and specific words. |
| `blurred-orbs` | 8 | A positioned circle or orb/blob/glow selector uses a blur of at least 24px. | Replace decoration with a meaningful visual. |
| `generic-copy` | 7 | Visible HTML text contains at least three distinct stock promises from the small documented vocabulary below. | Describe the actual task and outcome. |
| `centered-stack` | 5 | Three content-section rules use centered text. | Vary alignment to reflect the content's role. |

Score labels: **0–24 Considered**, **25–49 Familiar**, **50–74 Generic**, **75–100 Highly generic**. “Considered” means few of these heuristics matched; it does not certify the design.

The copy vocabulary is: “unlock your potential”, “seamless/seamlessly”, “revolutionize/revolutionise”, “game changer/game changing”, “next-generation”, “supercharge”, “elevate”, “effortless/effortlessly”, “transform your”, and “powered by AI”. Repeating one phrase cannot satisfy the three-phrase threshold.

## Scope and limits

- Input is limited to **250 KiB (256,000 UTF-8 bytes)**. The UI calls this 250 KB.
- Paste a complete HTML document/fragment beginning with a tag, or a CSS stylesheet. For HTML, the checker reads inline `<style>` blocks and `style` attributes. External stylesheets are not fetched. For a fair check, paste their CSS separately or include it in a `<style>` block.
- HTML comments, CSS comments, scripts, templates, textareas, preformatted code, code elements, and noscript content are ignored. CSS strings are scanned as strings, so an example inside a `content` declaration cannot impersonate a real declaration.
- This is a small lexical scanner, not a CSS parser, DOM engine, or computed-style audit. It does not resolve selectors, the cascade, inherited styles, responsive visibility, external fonts, utility class definitions, or JavaScript-generated styles. Duplicate and overridden declarations can still influence a result.
- Simple CSS custom properties are expanded for up to four steps. Scope is not resolved. Color detection covers common hex, RGB, HSL, and a small set of named purple/blue colors; modern color functions and arbitrary color spaces are not interpreted.
- HTML supplied as escaped code, malformed HTML, CSS syntax errors, a fragment that starts with prose, and CSS-in-JS are outside the supported format. An empty or unsupported input may score zero because nothing was recognized.
- Lengths in `rem` and `em` are estimated as 16px; computed root and element font sizes are not evaluated. Source lines for decoded inline style attributes are approximate.

The synthetic “generic” and “considered” examples are original fixtures. Their purpose is to demonstrate the rules and their limits, not to prescribe one visual style.

## Safety and reproducibility

All findings are plain data. The application displays them as text, and never mounts checked HTML in the preview. The preview comes only from the separately validated design tokens and the project's own sample page. No API key, account, backend, proxy, analytics, telemetry, or URL scraping is involved.

Run `npm test` for individual positive/negative rule cases, ignored-content tests, deterministic scoring, source-size limits, custom-property termination, and fixture comparisons.
