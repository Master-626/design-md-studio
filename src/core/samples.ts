/** Deliberately synthetic, original fixtures. They are never executed by the checker. */
export const SAMPLE_GENERIC = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Everywhere — synthetic example</title>
  <style>
    body { margin: 0; font-family: Inter, sans-serif; background: #fafaff; color: #202038; }
    .hero { padding: 96px 24px; text-align: center; background: linear-gradient(135deg, #8b5cf6, #3b82f6); }
    h1 { font-size: 64px; background: linear-gradient(90deg, #a855f7, #2563eb); -webkit-background-clip: text; color: transparent; }
    .features { padding: 80px 24px; text-align: center; }
    .feature-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; }
    .card { padding: 32px; border-radius: 32px; background: #ffffff; box-shadow: 0 8px 40px rgba(139, 92, 246, .3); }
    .button { padding: 16px 28px; border-radius: 9999px; background: #7c3aed; color: #ffffff; }
    .badge { padding: 8px 16px; border-radius: 9999px; background: #ede9fe; }
    .orb { position: absolute; width: 280px; height: 280px; border-radius: 50%; filter: blur(80px); background: #a855f7; }
    .pricing { padding: 80px 24px; text-align: center; }
  </style>
</head>
<body>
  <section class="hero">
    <span class="badge">The next-generation platform</span>
    <h1>Unlock your potential.</h1>
    <p>Supercharge your workflow with effortless collaboration.</p>
    <a class="button" href="#features">Get started</a>
    <div class="orb" aria-hidden="true"></div>
  </section>
  <section id="features" class="features">
    <h2>Everything you need. All in one place.</h2>
    <div class="feature-grid">
      <article class="card"><h3>Seamless workflows</h3><p>Do more, faster.</p></article>
      <article class="card"><h3>Effortless teamwork</h3><p>Bring everyone together.</p></article>
      <article class="card"><h3>Limitless possibilities</h3><p>Elevate your everyday.</p></article>
    </div>
  </section>
  <section class="pricing"><h2>One plan. Infinite possibilities.</h2><p>$24 per month</p></section>
</body>
</html>
`;

export const SAMPLE_CONSIDERED = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Fieldnotes — synthetic example</title>
  <style>
    :root { --paper: #f4f0e8; --ink: #26251f; --rust: #a3482e; }
    body { margin: 0; background: var(--paper); color: var(--ink); font-family: system-ui, sans-serif; line-height: 1.6; }
    main { max-width: 1080px; margin: auto; padding: 48px 24px; }
    h1, h2 { font-family: Georgia, serif; font-weight: 400; line-height: 1.1; }
    h1 { max-width: 12ch; font-size: clamp(42px, 6vw, 76px); }
    .hero { display: grid; grid-template-columns: 2fr 1fr; gap: 48px; padding: 72px 0; }
    .button { padding: 12px 18px; border-radius: 4px; background: var(--rust); color: #ffffff; }
    .features { border-top: 1px solid #cec7ba; padding: 40px 0; }
    .feature { display: grid; grid-template-columns: 48px 1fr; gap: 24px; border-bottom: 1px solid #cec7ba; padding: 24px 0; }
    .pricing { display: flex; justify-content: space-between; gap: 32px; border: 1px solid #cec7ba; padding: 32px; border-radius: 4px; }
    @media (max-width: 700px) { .hero { display: block; } .pricing { flex-direction: column; } }
  </style>
</head>
<body>
  <main>
    <section class="hero"><div><p>A notebook for the way you work</p><h1>Keep the useful things close.</h1><p>Collect research, arrange notes, and find the thread between them.</p><a class="button" href="#pricing">Explore the notebook</a></div><aside>01 / Capture a thought.<br>02 / Give it a place.<br>03 / Pick up the thread.</aside></section>
    <section class="features"><h2>A little structure. Room to think.</h2><article class="feature"><span>01</span><div><h3>Capture without sorting</h3><p>A single inbox for unfinished ideas.</p></div></article><article class="feature"><span>02</span><div><h3>Connect the details</h3><p>Keep the source alongside your notes.</p></div></article></section>
    <section class="pricing" id="pricing"><div><h2>One notebook. Yours to keep.</h2><p>Notes, collections, and full export.</p></div><p><strong>$12</strong> / month</p></section>
  </main>
</body>
</html>
`;
