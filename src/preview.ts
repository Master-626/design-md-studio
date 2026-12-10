import type { DesignDocument } from './core/types';
import { validateDesign } from './core/design';

function escapeHTML(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]!);
}

/** Prevent an HTML parser from treating any CSS value as a closing style tag. */
function styleValue(value: string): string {
  return value.replace(/</g, '\\3c ').replace(/>/g, '\\3e ');
}

function contrast(first: string, second: string): number {
  const luminance = (hex: string): number => {
    const channels = [1, 3, 5].map((offset) => {
      const channel = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return channels[0]! * 0.2126 + channels[1]! * 0.7152 + channels[2]! * 0.0722;
  };
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * The preview is a static document. It contains no scripts, forms, remote assets,
 * embedded user HTML, or outbound links, and is intended for a sandboxed iframe.
 */
export function createPreview(input: DesignDocument): string {
  const document = validateDesign(input);
  const { colors, typography, spacing, radii, shadows, motion } = document.tokens;
  const scale = (step: number) => Number((typography.base * typography.ratio ** step).toFixed(3));
  // Bright accent fills (for example lime) need a separate readable ink color.
  const accentInk = contrast(colors.accent, colors.background) >= 4.5
    && contrast(colors.accent, colors.surface) >= 4.5 ? colors.accent : colors.text;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; font-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; connect-src 'none'">
  <title>Fieldwork — ${escapeHTML(document.name)} preview</title>
  <style>
    :root {
      color-scheme: light;
      --background: ${styleValue(colors.background)};
      --surface: ${styleValue(colors.surface)};
      --text: ${styleValue(colors.text)};
      --muted: ${styleValue(colors.muted)};
      --accent: ${styleValue(colors.accent)};
      --accent-ink: ${styleValue(accentInk)};
      --accent-text: ${styleValue(colors.accentText)};
      --border: ${styleValue(colors.border)};
      --heading: ${styleValue(typography.heading)};
      --body: ${styleValue(typography.body)};
      --mono: ${styleValue(typography.mono)};
      --base: ${typography.base}px;
      --small: ${scale(-1)}px;
      --type-1: ${scale(1)}px;
      --type-2: ${scale(2)}px;
      --type-3: ${scale(3)}px;
      --type-6: ${scale(6)}px;
      --heading-weight: ${typography.weight};
      --line-height: ${typography.lineHeight};
      --unit: ${spacing.unit}px;
      --section: ${spacing.section}px;
      --container: ${spacing.container}px;
      --radius-sm: ${radii.small}px;
      --radius-md: ${radii.medium}px;
      --radius-lg: ${radii.large}px;
      --shadow-card: ${styleValue(shadows.card)};
      --shadow-elevated: ${styleValue(shadows.elevated)};
      --duration: ${motion.duration}ms;
      --ease: ${styleValue(motion.easing)};
    }
    *, *::before, *::after { box-sizing: border-box; }
    html { font-size: var(--base); scroll-behavior: smooth; scroll-padding-top: 24px; }
    body { margin: 0; background: var(--background); color: var(--text); font-family: var(--body); line-height: var(--line-height); }
    a { color: inherit; text-decoration: none; }
    a:focus-visible { outline: 3px solid var(--accent); outline-offset: 5px; }
    ::selection { background: var(--accent); color: var(--accent-text); }
    .wrap { width: min(calc(100% - clamp(32px, 8vw, 96px)), var(--container)); margin-inline: auto; }
    .site-nav { display: flex; align-items: center; justify-content: space-between; gap: calc(var(--unit) * 2); min-height: 88px; border-bottom: 1px solid var(--border); }
    .wordmark { display: inline-flex; align-items: center; gap: calc(var(--unit) * 1.25); font-size: var(--type-1); font-weight: 700; letter-spacing: -0.055em; }
    .mark { width: 21px; height: 24px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; transform: rotate(-12deg); }
    .mark i { background: var(--accent); border-radius: var(--radius-sm); }
    .mark i:nth-child(2) { margin-top: 6px; }
    .mark i:nth-child(3) { margin-top: 12px; }
    .nav-links { display: flex; align-items: center; gap: clamp(12px, 3vw, 28px); font-size: var(--small); }
    .nav-links a { padding-block: 12px; }
    .nav-links a:hover, .footer-link:hover { text-decoration: underline; text-underline-offset: 5px; }
    .nav-links .nav-cta { border-bottom: 1px solid var(--text); padding-block: 5px; }
    .hero { display: grid; grid-template-columns: 1.08fr 1fr; align-items: center; gap: calc(var(--unit) * 4); padding-block: clamp(32px, var(--section), 120px); }
    .eyebrow { display: flex; align-items: center; gap: 9px; margin: 0 0 calc(var(--unit) * 2.5); font: 500 0.61rem/1.6 var(--mono); letter-spacing: 0.13em; text-transform: uppercase; }
    .eyebrow::before { content: ''; width: 6px; height: 6px; background: var(--accent); border-radius: 50%; flex-shrink: 0; }
    h1, h2, h3, p { margin-top: 0; }
    h1, h2, h3 { font-family: var(--heading); font-weight: var(--heading-weight); }
    h1 { margin-bottom: calc(var(--unit) * 2.5); font-size: clamp(2.2rem, 6.2vw, var(--type-6)); line-height: 1.06; letter-spacing: -0.048em; }
    h1 em { color: var(--accent-ink); font-weight: inherit; }
    .intro { max-width: 31em; margin-bottom: calc(var(--unit) * 3.5); font-size: 0.81rem; color: var(--muted); }
    .button { display: inline-flex; align-items: center; justify-content: center; gap: calc(var(--unit) * 3); min-height: 44px; padding: calc(var(--unit) * 1.5) calc(var(--unit) * 2.5); background: var(--accent); color: var(--accent-text); border: 1px solid var(--accent); border-radius: var(--radius-sm); font-size: 0.72rem; font-weight: 600; transition: transform var(--duration) var(--ease), box-shadow var(--duration) var(--ease); }
    .button:hover { transform: translateY(-2px); box-shadow: var(--shadow-card); }
    .button .arrow, .nav-arrow { display: inline-block; width: 13px; height: 13px; flex-shrink: 0; }
    .arrow svg, .nav-arrow svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 1.5; }
    .quiet-note { margin: calc(var(--unit) * 1.5) 0 0; color: var(--muted); font-size: 0.61rem; }
    .hero-art { position: relative; min-height: 340px; height: clamp(340px, 39vw, 380px); isolation: isolate; }
    .art-ground { position: absolute; inset: 9% 1% 4% 3%; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); }
    .art-ground::before { content: ''; position: absolute; inset: 0; opacity: 0.24; background-image: repeating-linear-gradient(0deg, transparent 0 23px, var(--border) 23px 24px), repeating-linear-gradient(90deg, transparent 0 23px, var(--border) 23px 24px); border-radius: inherit; }
    .paper { position: absolute; inset: 1% 9% 15% 10%; display: flex; flex-direction: column; justify-content: space-between; padding: calc(var(--unit) * 2.5); background: var(--background); border: 1px solid var(--border); border-radius: var(--radius-md); box-shadow: var(--shadow-elevated); transform: rotate(-6deg); }
    .paper-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; font: 0.5rem/1.5 var(--mono); letter-spacing: 0.12em; text-transform: uppercase; }
    .paper-top span:last-child { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 2px 5px; }
    .paper-art { position: relative; flex: 0 0 auto; width: clamp(96px, 13.5vw, 122px); height: clamp(96px, 13.5vw, 122px); margin: 8px auto; }
    .disc { position: absolute; inset: 0; background: var(--accent); border-radius: 50%; }
    .disc::before { content: ''; position: absolute; inset: 10% 50% 10% 10%; border: 1px solid var(--accent-text); border-right: 0; border-radius: 100% 0 0 100% / 50% 0 0 50%; }
    .disc::after { content: ''; position: absolute; inset: 20% 50% 20% 20%; border: 1px solid var(--accent-text); border-right: 0; border-radius: 100% 0 0 100% / 50% 0 0 50%; }
    .disc-line { position: absolute; left: 50%; top: -10%; bottom: -10%; width: 1px; background: var(--text); transform: rotate(24deg); }
    .paper-bottom { border-top: 1px solid var(--border); padding-top: calc(var(--unit) * 1.5); }
    .paper-bottom strong { display: block; font-family: var(--heading); font-weight: var(--heading-weight); font-size: var(--type-2); line-height: 1.1; letter-spacing: -0.03em; }
    .paper-bottom small { display: block; margin-top: 6px; font: 0.46rem var(--mono); letter-spacing: 0.08em; text-transform: uppercase; }
    .art-label { position: absolute; right: 0; bottom: 7%; display: flex; align-items: center; gap: calc(var(--unit) * 1.5); max-width: 85%; padding: calc(var(--unit) * 1.5) calc(var(--unit) * 2); background: var(--text); color: var(--background); border-radius: var(--radius-sm); box-shadow: var(--shadow-card); transform: rotate(4deg); font: 0.51rem/1.5 var(--mono); letter-spacing: 0.04em; }
    .art-label b { font-size: 1.3rem; font-weight: normal; line-height: 1; }
    .art-caption { position: absolute; left: 4%; bottom: -4%; color: var(--muted); font: 0.47rem/1.5 var(--mono); letter-spacing: 0.06em; }
    .values-strip { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: calc(var(--unit) * 2); padding: calc(var(--unit) * 2.25) 0; border-block: 1px solid var(--border); font: 0.53rem/1.7 var(--mono); letter-spacing: 0.055em; text-transform: uppercase; }
    .values-strip span { display: inline-flex; align-items: center; gap: 8px; }
    .values-strip i { color: var(--accent); font-style: normal; font-size: 0.9rem; }
    .section { padding-block: clamp(36px, var(--section), 120px); }
    .features { display: grid; grid-template-columns: 0.9fr 1.25fr; gap: calc(var(--unit) * 6); }
    .section-label { margin: 0 0 calc(var(--unit) * 1.5); color: var(--muted); font: 0.55rem/1.6 var(--mono); letter-spacing: 0.08em; text-transform: uppercase; }
    h2 { margin-bottom: calc(var(--unit) * 2); font-size: clamp(1.8rem, 3.9vw, var(--type-3)); letter-spacing: -0.035em; line-height: 1.17; }
    .section-intro { margin-bottom: 0; color: var(--muted); font-size: 0.76rem; max-width: 28em; }
    .feature-list { list-style: none; padding: 0; margin: 0; }
    .feature-list li { display: grid; grid-template-columns: 26px 1fr; gap: calc(var(--unit) * 2); padding: calc(var(--unit) * 2) 0; border-top: 1px solid var(--border); }
    .feature-list li:first-child { padding-top: 0; border-top: 0; }
    .feature-number { padding-top: 3px; color: var(--accent-ink); font: 0.6rem var(--mono); }
    h3 { margin-bottom: 5px; font-size: var(--type-1); letter-spacing: -0.02em; }
    .feature-list p { margin-bottom: 0; font-size: 0.72rem; color: var(--muted); }
    .pricing { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: calc(var(--unit) * 4); padding: clamp(22px, 5vw, 48px); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); box-shadow: var(--shadow-card); }
    .pricing h2 { max-width: 12em; }
    .price-column { display: flex; flex-direction: column; justify-content: center; align-items: flex-start; border-left: 1px solid var(--border); padding-left: calc(var(--unit) * 4); }
    .price { margin-bottom: calc(var(--unit) * 2); font-family: var(--heading); font-size: var(--type-3); line-height: 1; letter-spacing: -0.05em; }
    .price small { margin-left: 6px; color: var(--muted); font: 0.65rem var(--body); letter-spacing: 0; }
    .included { padding: 0; margin: 0 0 calc(var(--unit) * 2.5); list-style: none; color: var(--muted); font-size: 0.67rem; }
    .included li { padding-block: 3px; }
    .included li::before { content: '✓'; margin-right: 7px; color: var(--accent-ink); }
    .preview-disclosure { margin: calc(var(--unit) * 2) 0 0; color: var(--muted); font-size: 0.56rem; }
    footer { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: calc(var(--unit) * 2); padding-block: calc(var(--unit) * 3); margin-top: clamp(36px, var(--section), 120px); border-top: 1px solid var(--border); }
    .footer-wordmark { font-family: var(--heading); font-size: var(--type-1); letter-spacing: -0.04em; }
    footer p { margin: 0; font: 0.5rem/1.6 var(--mono); color: var(--muted); }
    .footer-link { font-size: 0.61rem; }
    @media (max-width: 620px) {
      .site-nav { min-height: 76px; }
      .nav-links { gap: 15px; }
      .nav-links .nav-cta { display: none; }
      .hero { grid-template-columns: 1fr; gap: 20px; padding-top: 36px; padding-bottom: 40px; }
      .hero-copy { max-width: 480px; }
      h1 { font-size: clamp(2.5rem, 10vw, var(--type-6)); }
      .intro { font-size: 0.88rem; max-width: 30em; }
      .eyebrow { font-size: 0.56rem; }
      .hero-art { width: min(100%, 380px); margin: 20px auto 10px; height: 340px; }
      .values-strip { justify-content: flex-start; gap: 12px 24px; }
      .features, .pricing { grid-template-columns: 1fr; gap: 28px; }
      .feature-list { margin-top: 4px; }
      .feature-list li:first-child { padding-top: calc(var(--unit) * 2); border-top: 1px solid var(--border); }
      .price-column { padding: 24px 0 0; border-left: 0; border-top: 1px solid var(--border); }
      .section-intro, .feature-list p { font-size: 0.82rem; }
      .section { padding-block: 40px; }
      .wordmark { font-size: 1.3rem; }
    }
    @media (prefers-reduced-motion: reduce) {
      html { scroll-behavior: auto; }
      *, *::before, *::after { transition: none !important; animation: none !important; }
    }
  </style>
</head>
<body>
  <div class="wrap" id="top">
    <header class="site-nav">
      <a class="wordmark" href="about:srcdoc#top" aria-label="Fieldwork, back to top"><span class="mark" aria-hidden="true"><i></i><i></i><i></i></span>fieldwork</a>
      <nav class="nav-links" aria-label="Preview navigation"><a href="about:srcdoc#approach">Our approach</a><a href="about:srcdoc#pricing">Pricing</a><a class="nav-cta" href="about:srcdoc#approach">Take a look <span class="nav-arrow" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3 13 13 3M3 3h10v10"/></svg></span></a></nav>
    </header>
    <main>
      <section class="hero" aria-labelledby="hero-heading">
        <div class="hero-copy">
          <p class="eyebrow">A little structure. A lot of possibility.</p>
          <h1 id="hero-heading">Make room for<br>what <em>matters.</em></h1>
          <p class="intro">A quiet place to shape your next good idea. Gather the pieces, find your rhythm, and make something worth keeping.</p>
          <a class="button" href="about:srcdoc#approach">Explore the approach <span class="arrow" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3 13 13 3M3 3h10v10"/></svg></span></a>
          <p class="quiet-note">Thoughtfully simple. Yours to make your own.</p>
        </div>
        <div class="hero-art" role="img" aria-label="An illustrated paper study with a circular shape, fine linework, and the words Less, but intentional.">
          <div class="art-ground"></div>
          <div class="paper">
            <div class="paper-top"><span>Field notes<br>On making things</span><span>No. 001</span></div>
            <div class="paper-art"><div class="disc"></div><div class="disc-line"></div></div>
            <div class="paper-bottom"><strong>Less, but<br>intentional.</strong><small>A study in finding the essential</small></div>
          </div>
          <div class="art-label"><b aria-hidden="true">✳</b><span>A little space<br>for a fresh perspective.</span></div>
          <span class="art-caption">FIG. 01 — ROOM TO BEGIN</span>
        </div>
      </section>
      <div class="values-strip" aria-label="Our principles"><span><i aria-hidden="true">+</i> Built around your rhythm</span><span><i aria-hidden="true">+</i> Just the useful things</span><span><i aria-hidden="true">+</i> Room for the unexpected</span></div>
      <section class="section features" id="approach" aria-labelledby="approach-heading">
        <div><p class="section-label">01 / A considered approach</p><h2 id="approach-heading">Good work needs<br>a little breathing room.</h2><p class="section-intro">Start with what you have. Keep what helps. Leave a little space for the idea you haven't had yet.</p></div>
        <ol class="feature-list">
          <li><span class="feature-number">01</span><div><h3>Collect with curiosity.</h3><p>Give your loose notes, useful references, and unfinished thoughts a home.</p></div></li>
          <li><span class="feature-number">02</span><div><h3>Find the thread.</h3><p>Put related pieces together. Let a direction emerge before you rush to a result.</p></div></li>
          <li><span class="feature-number">03</span><div><h3>Make it your own.</h3><p>Take the next small step. A considered beginning can lead somewhere unexpected.</p></div></li>
        </ol>
      </section>
      <section class="pricing" id="pricing" aria-labelledby="pricing-heading">
        <div><p class="section-label">02 / A simple starting point</p><h2 id="pricing-heading">Everything you need.<br>Space for what comes next.</h2><p class="section-intro">A small set of thoughtful tools for your everyday creative practice.</p><p class="preview-disclosure">Fictional product and pricing, shown for this design preview.</p></div>
        <div class="price-column"><p class="price">$12<small>/ month</small></p><ul class="included"><li>A home for every project</li><li>Notes, references, and room to think</li><li>Your work, ready to take with you</li></ul><a class="button" href="about:srcdoc#approach">See what's included <span class="arrow" aria-hidden="true">↑</span></a></div>
      </section>
    </main>
    <footer><a class="footer-wordmark" href="about:srcdoc#top">fieldwork</a><p>Made with a little more intention.</p><a class="footer-link" href="about:srcdoc#top">Back to the beginning ↑</a></footer>
  </div>
</body>
</html>`;
}
