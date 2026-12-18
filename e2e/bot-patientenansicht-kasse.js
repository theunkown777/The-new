// Patientenansicht: Die Kassenleistung jeder Behandlung trägt den Salbei-Punkt (wie im Menü der Praxis), sie steht
// zuerst, und die gewählte Karte hat den Salbei-Ring. Geprüft in Zahn, Hausarzt und Physiotherapie, am Handy bei
// 360 px und auf Arabisch (rechts nach links).
// Aufruf: BASIS=http://localhost:<Port> DB=<Wegwerf-Datenbank> BILDER=<Ordner> node e2e/bot-patientenansicht-kasse.js
const { chromium, L, D, KONTEXT, demo, pruef, stand, abbruch } = require('./gemeinsam');

const SALBEI_PUNKT = 'rgb(108, 140, 101)';
const SALBEI_RAND = 'rgb(85, 115, 80)';

(async () => {
  const b = await chromium.launch();
  let mitPunkt = 0;
  for (const fach of ['zahn', 'hausarzt', 'physio']) {
    const k = await b.newContext(KONTEXT);
    const p = await k.newPage();
    await demo(p, fach);
    const ph = await p.goto(L + '/patients').then(() => p.locator('main a[href*="sel="]').first().getAttribute('href'));
    const pid = new URLSearchParams(ph.split('?')[1]).get('sel');
    await p.goto(L + '/proposals/new?patientId=' + pid);
    await p.waitForTimeout(1500);
    if (fach === 'zahn') {
      await p.locator('button[aria-label^="Zahn 25"]:visible').first().click();
      await p.locator('label[data-befund="karies_gross"]:visible').first().click();
    } else {
      await p.locator('[data-testid="anlass-picker"] input[type="checkbox"]:not([disabled])').first().check({ force: true });
    }
    await p.waitForTimeout(600);
    await p.getByRole('button', { name: 'Vorschlag speichern' }).click();
    await p.waitForURL(/proposals\/c/, { timeout: 20000 });
    await p.getByRole('button', { name: 'Link und QR-Code erzeugen' }).click();
    await p.waitForTimeout(2000);
    const link = (await p.content()).match(/https?:\/\/[^"<\s&]*\/p\/[A-Za-z0-9_-]+/)?.[0].replace(/^https?:\/\/[^/]+/, L);
    pruef(`${fach}: Patienten-Link erzeugt`, !!link);
    if (!link) { await k.close(); continue; }

    const hk = await b.newContext({ ...KONTEXT, viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
    const hp = await hk.newPage();
    const fehler = [];
    hp.on('pageerror', (e) => fehler.push(String(e).slice(0, 120)));
    await hp.goto(link, { waitUntil: 'networkidle' });
    const lage = await hp.evaluate(() => {
      const punkte = [...document.querySelectorAll('[data-testid="art-kasse"]')];
      return {
        anzahl: punkte.length,
        // Jede markierte Kassenleistung steht vor jeder nicht markierten Möglichkeit ihrer Behandlung.
        zuerst: punkte.every((e) => {
          const karten = [...e.closest('fieldset').querySelectorAll('label')];
          const i = karten.indexOf(e.closest('label'));
          return karten.slice(0, i).every((l) => l.querySelector('[data-testid="art-kasse"]'));
        }),
        farbe: punkte[0] ? getComputedStyle(punkte[0].querySelector('span[aria-hidden]')).backgroundColor : '',
        ueberlauf: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    mitPunkt += lage.anzahl;
    pruef(`${fach}: markierte Kassenleistung steht zuerst`, lage.zuerst, `${lage.anzahl} markiert`);
    if (lage.anzahl) pruef(`${fach}: Punkt ist Salbei`, lage.farbe === SALBEI_PUNKT, lage.farbe);
    pruef(`${fach}: 360 px ohne Überlauf`, lage.ueberlauf <= 0, `${lage.ueberlauf} px`);
    const kopf = await hp.evaluate(() => { const g = document.querySelector('[data-testid="kopf-bogen"]'); const r = g ? g.getBoundingClientRect() : null; const c = g ? getComputedStyle(g) : null; return { bogen: !!g, hoehe: r ? Math.round(r.height - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom)) : 0, schrift: getComputedStyle(document.querySelector('[data-testid="ueberschrift"]')).fontFamily }; });
    pruef(`${fach}: Kopf mit sichtbarem Salbei-Bogen und Serifenschrift`, kopf.bogen && kopf.hoehe >= 8 && /Cormorant/i.test(kopf.schrift), JSON.stringify(kopf));
    await hp.screenshot({ path: `${D}/bot-patientenansicht-${fach}-kopf.png` });

    const karte = hp.locator('fieldset label').first();
    await karte.click();
    await hp.waitForTimeout(300);
    const rand = await karte.evaluate((e) => getComputedStyle(e).borderTopColor);
    pruef(`${fach}: gewählte Karte hat den Salbei-Rand`, rand === SALBEI_RAND, rand);
    await hp.screenshot({ path: `${D}/bot-patientenansicht-${fach}.png` });

    await hp.goto(link + '?lang=ar', { waitUntil: 'networkidle' });
    const ar = await hp.evaluate(() => ({ dir: document.querySelector('main').getAttribute('dir'), anzahl: document.querySelectorAll('[data-testid="art-kasse"]').length, ueberlauf: document.documentElement.scrollWidth - window.innerWidth, serife: /Cormorant/i.test(getComputedStyle(document.querySelector('[data-testid="ueberschrift"]')).fontFamily) }));
    pruef(`${fach}: Arabisch von rechts nach links, Markierung bleibt, kein Überlauf, Grundschrift`, ar.dir === 'rtl' && ar.anzahl === lage.anzahl && ar.ueberlauf <= 0 && !ar.serife, JSON.stringify(ar));
    await hp.screenshot({ path: `${D}/bot-patientenansicht-${fach}-ar.png` });
    pruef(`${fach}: keine Seitenfehler`, fehler.length === 0, fehler.join(' | '));
    await hk.close();
    await k.close();
  }
  pruef('Mindestens eine Kassenleistung ist markiert', mitPunkt > 0, `${mitPunkt}`);
  await b.close();
  const s = stand();
  console.log(`\nPatientenansicht Kasse: ${s.ok} bestanden, ${s.fehl} fehlgeschlagen`);
  process.exit(s.fehl ? 1 : 0);
})().catch(abbruch);
