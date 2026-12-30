// Rundgang der Startseite: Die Einladung verdeckt am PC weder das Handybild noch den Text im Auftakt, in jeder üblichen
// Fenstergröße, und sie liegt beim Scrollen nie auf dem nächsten Abschnitt.
// Aufruf: BASIS=http://localhost:<Port> BILDER=<Ordner> node e2e/bot-rundgang-platz.js
const { chromium, L, D, KONTEXT, pruef, stand, abbruch } = require('./gemeinsam');

const FENSTER = [[1024, 768], [1200, 800], [1280, 720], [1280, 800], [1280, 900], [1366, 657], [1366, 768], [1440, 900], [1536, 730], [1920, 1080], [2560, 1329]];

/** Fläche, die sich zwei Rechtecke teilen (Quadratpixel). */
const HELFER = () => {
  window.__teil = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  // Zeilen des Textes selbst, nicht die Kästen der Absätze: Ein Absatz reicht oft weiter nach rechts als sein Text.
  window.__zeilen = (wurzel, ohne) => {
    const w = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT);
    const aus = [];
    while (w.nextNode()) {
      const n = w.currentNode;
      if (!n.textContent.trim() || (ohne && n.parentElement.closest(ohne)) || !n.parentElement.checkVisibility()) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      for (const q of r.getClientRects()) aus.push({ q, t: n.textContent.trim().slice(0, 24) });
    }
    return aus;
  };
};

async function einladung(b, [breite, hoehe]) {
  const name = `${breite}×${hoehe}`;
  const k = await b.newContext({ ...KONTEXT, viewport: { width: breite, height: hoehe }, reducedMotion: 'reduce' });
  const p = await k.newPage();
  await p.addInitScript(HELFER);
  await p.goto(L + '/', { waitUntil: 'networkidle' });
  await p.getByTestId('rundgang-einladung').waitFor({ timeout: 15000 });
  await p.waitForTimeout(300);
  const m = await p.evaluate(() => {
    const e = document.querySelector('[data-testid="rundgang-einladung"]').getBoundingClientRect();
    const handy = document.querySelector('[data-testid="seite-patient"]').getBoundingClientRect();
    const text = window.__zeilen(document.getElementById('auftakt'), '[data-testid="rundgang-einladung"], [data-testid="seite-patient"]');
    return { handy: Math.round(window.__teil(e, handy)), text: text.filter((z) => window.__teil(e, z.q) > 1).map((z) => z.t), ueber: document.documentElement.scrollWidth - innerWidth };
  });
  pruef(`Einladung ${name}: Handybild und Text im Auftakt bleiben frei`, m.handy === 0 && m.text.length === 0 && m.ueber <= 0, `Handybild ${m.handy} px², Text ${m.text.join(' / ') || '-'}`);
  // Beim Scrollen: Solange die Einladung zu sehen ist, liegt der Auftakt hinter ihr.
  const falsch = [];
  for (let y = 0; y <= 900; y += 60) {
    await p.evaluate((o) => window.scrollTo(0, o), y);
    const lage = () => p.evaluate(() => {
      const el = document.querySelector('[data-testid="rundgang-einladung"]');
      return { da: el.hasAttribute('data-da'), unten: Math.round(el.getBoundingClientRect().bottom), ende: Math.round(document.getElementById('auftakt').getBoundingClientRect().bottom) };
    });
    // Der Browser meldet die neue Lage erst ein, zwei Bilder nach dem Scrollen: bis zu einer halben Sekunde warten.
    let s = await lage();
    for (let i = 0; i < 10 && s.da && s.unten > s.ende + 2; i++) { await p.waitForTimeout(50); s = await lage(); }
    if (s.da && s.unten > s.ende + 2) falsch.push(`${y}: ${s.unten} > ${s.ende}`);
  }
  pruef(`Einladung ${name}: liegt beim Scrollen nie auf dem nächsten Abschnitt`, falsch.length === 0, falsch.join(' | '));
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(250);
  await p.screenshot({ path: `${D}/bot-einladung-${breite}x${hoehe}.png` });
  await k.close();
}

(async () => {
  const b = await chromium.launch();
  await Promise.all(FENSTER.map((f) => einladung(b, f).catch((e) => pruef(`Einladung ${f.join('×')}: ohne Abbruch`, false, String(e).split('\n')[0]))));
  await b.close();
  const s = stand();
  console.log(`\nRundgang Platz: ${s.ok} bestanden, ${s.fehl} fehlgeschlagen`);
  process.exit(s.fehl ? 1 : 0);
})().catch(abbruch);
