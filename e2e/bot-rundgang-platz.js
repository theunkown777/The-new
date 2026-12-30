// Rundgang der Startseite: Die Einladung verdeckt am PC weder das Handybild noch den Text im Auftakt, in jeder üblichen
// Fenstergröße, und sie liegt beim Scrollen nie auf dem nächsten Abschnitt. Die letzte Station zeigt die nächsten
// Schritte (Demo, Pilotplatz) ohne Rollen, am Handy und am PC, und am PC sind dabei alle drei Preise zu sehen.
// Aufruf: BASIS=http://localhost:<Port> BILDER=<Ordner> node e2e/bot-rundgang-platz.js
const { chromium, L, D, KONTEXT, HANDY, pruef, stand, abbruch } = require('./gemeinsam');

const HANDYS = [[360, 640], [375, 667], [390, 844], [430, 932]];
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

async function letzteStation(b, [breite, hoehe]) {
  const name = `${breite}×${hoehe}`;
  const k = await b.newContext({ ...(breite < 700 ? HANDY : KONTEXT), viewport: { width: breite, height: hoehe }, reducedMotion: 'reduce' });
  const p = await k.newPage();
  await p.addInitScript(HELFER);
  await p.goto(L + '/#rundgang', { waitUntil: 'networkidle' });
  await p.getByTestId('rundgang-karte').waitFor({ timeout: 15000 });
  for (let n = 2; n <= 8; n++) {
    await p.getByTestId('rundgang-weiter').click();
    await p.waitForFunction((x) => document.querySelector('[data-testid="rundgang-karte"]')?.dataset.station === String(x), n);
  }
  await p.waitForTimeout(400);
  const m = await p.evaluate(() => {
    const karte = document.querySelector('[data-testid="rundgang-karte"]');
    // Im Blick heißt: In der Mitte des Knopfs liegt der Knopf selbst, nichts darüber, und er ist nicht weggerollt.
    const knopf = (e) => { const r = e.getBoundingClientRect(); const o = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { t: e.textContent.trim(), z: e.getAttribute('href'), da: !!o && (e === o || e.contains(o)), h: r.height, eng: e.scrollWidth > e.clientWidth + 1 || new Set([...(() => { const z = document.createRange(); z.selectNodeContents(e); return z.getClientRects(); })()].map((q) => Math.round(q.top))).size > 1 }; };
    const k = karte.getBoundingClientRect();
    const frag = document.querySelector('[data-frag-sorrida="website"] .rundgang-ausweichen').getBoundingClientRect();
    const h2 = document.getElementById('preise-titel').getBoundingClientRect();
    const preise = [...document.querySelectorAll('[data-testid="preise"] :is(h3, .j-zahl)')].map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim(), ok: r.top >= 0 && r.bottom <= innerHeight && window.__teil(r, k) < 1 && window.__teil(r, frag) < 1 }; });
    return { preise, h2: h2.bottom <= 0 || h2.top >= 0, knoepfe: [...karte.querySelectorAll('a.j-knopf')].map(knopf), ende: knopf(karte.querySelector('[data-testid="rundgang-ende"]')), voll: [...karte.querySelectorAll('.j-knopf-voll')].map((e) => e.textContent.trim()), ueber: document.documentElement.scrollWidth - innerWidth };
  });
  pruef(`Letzte Station ${name}: Demo und Pilotplatz ohne Rollen im Blick, je 44 px hoch und einzeilig`, m.knoepfe.map((x) => x.z).join(' ') === '/demo /hilfe?anliegen=pilot#pilot' && m.knoepfe.every((x) => x.da && x.h >= 44 && !x.eng) && m.ueber <= 0, m.knoepfe.map((x) => `${x.t} ${x.da} ${Math.round(x.h)}`).join(' / '));
  pruef(`Letzte Station ${name}: die Demo ist der Hauptknopf, „Rundgang beenden“ bleibt da`, m.voll.join() === 'Demo-Praxis öffnen' && m.ende.da && m.ende.t === 'Rundgang beenden', m.voll.join());
  if (breite >= 1024) pruef(`Letzte Station ${name}: Namen und Preise aller drei Pakete sind zu sehen, die Überschrift ist nicht halb abgeschnitten`, m.preise.length === 6 && m.preise.every((x) => x.ok) && m.h2, m.preise.filter((x) => !x.ok).map((x) => x.t).join(' / ') || `Überschrift ${m.h2}`);
  await p.screenshot({ path: `${D}/bot-station8-${breite}x${hoehe}.png` });
  await k.close();
}

(async () => {
  const b = await chromium.launch();
  const lauf = (was, fn) => (f) => fn(b, f).catch((e) => pruef(`${was} ${f.join('×')}: ohne Abbruch`, false, String(e).split('\n')[0]));
  await Promise.all(FENSTER.map(lauf('Einladung', einladung)));
  await Promise.all([...HANDYS, ...FENSTER].map(lauf('Letzte Station', letzteStation)));
  await b.close();
  const s = stand();
  console.log(`\nRundgang Platz: ${s.ok} bestanden, ${s.fehl} fehlgeschlagen`);
  process.exit(s.fehl ? 1 : 0);
})().catch(abbruch);
