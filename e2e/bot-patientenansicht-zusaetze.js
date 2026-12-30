// Patientenansicht: Ein Kasten je Behandlung, die Zusätze stehen darunter unter einer Überschrift. Geprüft in vier
// Fächern am Handy bei 360 px: Titel nur einmal, Zusätze als Kästchen (Kassenleistungen zuerst), an- und abwählen mit
// Tippen und Tastatur, die Summe folgt der Auswahl, die Beträge stehen am selben Rand, Arabisch und Einfache Sprache
// ohne Überlauf, das Fenster mit der Vormerkung der Praxis ohne leere Einträge, und die Antwort kommt richtig an.
// Aufruf: BASIS=http://localhost:<Port> DB=<Wegwerf-Datenbank> BILDER=<Ordner> node e2e/bot-patientenansicht-zusaetze.js
const { chromium, L, D, sql, KONTEXT, demo, pruef, stand, abbruch } = require('./gemeinsam');

const FAECHER = [
  { fach: 'physio', anlass: 'Rücken- oder Gelenkbeschwerden', vormerken: true },
  { fach: 'ortho', anlass: 'Chronische Gelenk- oder Sehnenschmerzen' },
  { fach: 'kardio', anlass: 'Sportkardiologische Untersuchung', freiwillig: true },
  { fach: 'hausarzt', anlass: 'Gesundheits-Check-up' },
];
const zahl = (s) => Number(String(s).replace(/[^\d,]/g, '').replace(',', '.'));

async function pruefeFach(b, f) {
  const k = await b.newContext(KONTEXT);
  const p = await k.newPage();
  const praxis = await demo(p, f.fach);
  const pid = sql(`select id from "Patient" where "practiceId"='${praxis}' and "insuranceType"='GKV' and "birthDate" < '1990-01-01' and not "ohneAkte" order by "lastName" limit 1`);
  await p.goto(`${L}/proposals/new?patientId=${pid}`, { waitUntil: 'networkidle' });
  await p.locator('[data-testid="anlass-picker"] label', { hasText: f.anlass }).first().locator('input[type="checkbox"]').check({ force: true });
  await p.waitForTimeout(500);
  if (f.vormerken) await p.locator('[data-punkt] input[type="radio"]').nth(1).check({ force: true });
  await p.getByRole('button', { name: 'Vorschlag speichern' }).click();
  await p.waitForURL(/proposals\/c/, { timeout: 20000 });
  const id = p.url().match(/proposals\/(c[a-z0-9]+)/)[1];
  await p.getByRole('button', { name: 'Link und QR-Code erzeugen' }).click();
  const url = p.getByTestId('patient-link-url');
  await url.waitFor({ timeout: 10000 });
  const link = (await url.innerText()).trim().replace(/^https?:\/\/[^/]+/, L);

  const hk = await b.newContext({ ...KONTEXT, viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  const h = await hk.newPage();
  const fehler = [];
  h.on('pageerror', (e) => fehler.push(String(e).slice(0, 120)));
  await h.goto(link, { waitUntil: 'networkidle' });
  const messen = () => h.evaluate(() => {
    const kaesten = [...document.querySelectorAll('section[id^="pos-"]')];
    const zusatz = document.querySelector('[data-testid="zusaetze"]');
    const raender = [...document.querySelectorAll('section[id^="pos-"] label .tabular-nums')].map((e) => { const l = e.closest('label').getBoundingClientRect(); const r = e.getBoundingClientRect(); return Math.round(Math.min(r.left - l.left, l.right - r.right)); });
    const felder = zusatz ? [...zusatz.querySelectorAll('input')] : [];
    const kasse = felder.map((e) => !!e.closest('label').querySelector('[data-testid="art-kasse"]'));
    return {
      kaesten: kaesten.length, titel: kaesten.map((s) => s.querySelector('h2').textContent.trim()), extras: document.querySelectorAll('[data-testid="zusaetze"] h3').length,
      arten: [...new Set(felder.map((e) => e.type))].join(), anzahl: felder.length, kasseVorn: kasse.indexOf(false) < 0 || !kasse.slice(kasse.indexOf(false)).includes(true),
      gewaehlt: document.querySelectorAll('section[id^="pos-"] input:checked').length, geplant: document.querySelector('[data-testid="schritt-geplant"]').innerText.replace(/\s+/g, ' '),
      sichtbar: [...document.querySelectorAll('section[id^="pos-"] input')].every((e) => { const r = e.getBoundingClientRect(); return r.width >= 18 && r.height >= 18; }),
      rand: [...new Set(raender)].join(), ueberlauf: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  const m = await messen();
  pruef(`${f.fach}: ein Kasten je Behandlung, der Titel steht einmal`, m.kaesten === 1 && new Set(m.titel).size === 1 && m.extras === 1, JSON.stringify(m.titel));
  pruef(`${f.fach}: Zusätze sind sichtbare Kästchen, Kassenleistungen zuerst`, m.arten === 'checkbox' && m.anzahl > 0 && m.kasseVorn && m.sichtbar, `${m.anzahl} Zusätze`);
  pruef(`${f.fach}: Kachel oben nennt Behandlungen und Zusätze`, m.geplant === `1 Position Auf Wunsch zusätzlich: ${m.anzahl}`, m.geplant);
  pruef(`${f.fach}: alle Beträge stehen am selben Rand, 360 px ohne Überlauf`, m.rand.split(',').length === 1 && m.ueberlauf <= 0, `Rand ${m.rand} px, Überlauf ${m.ueberlauf} px`);
  await h.screenshot({ path: `${D}/bot-zusaetze-${f.fach}-360.png`, fullPage: true });

  // Auswahl: erst eine Möglichkeit der Behandlung (falls noch keine gewählt ist), dann der letzte Zusatz an und wieder ab
  const summe = async () => zahl(await h.getByTestId('schritt-selbst').locator('span.whitespace-nowrap').innerText());
  const haupt = h.locator('section[id^="pos-"] fieldset').first().locator('label').first();
  if (!(await haupt.locator('input').isChecked())) await haupt.tap();
  const vorher = await summe();
  const zusatz = h.locator('[data-testid="zusaetze"] label', { has: h.locator('.text-lg') }).last();
  const betrag = zahl(await zusatz.locator('.text-lg').innerText());
  await zusatz.tap();
  const mitZusatz = await summe();
  pruef(`${f.fach}: Zusatz antippen zählt seinen Betrag dazu`, (await zusatz.locator('input').isChecked()) && Math.abs(mitZusatz - vorher - betrag) <= 1, `${vorher} + ${betrag} = ${mitZusatz}`);
  await zusatz.tap();
  pruef(`${f.fach}: noch einmal antippen nimmt ihn wieder heraus`, !(await zusatz.locator('input').isChecked()) && (await summe()) === vorher, `${await summe()}`);
  await zusatz.locator('input').focus();
  await h.keyboard.press('Space');
  const an = await zusatz.locator('input').isChecked();
  await h.keyboard.press('Space');
  pruef(`${f.fach}: Leertaste wählt den Zusatz an und wieder ab`, an && !(await zusatz.locator('input').isChecked()));
  if (f.freiwillig) {
    const punkt = haupt.locator('input');
    await punkt.focus();
    await h.keyboard.press('Space');
    const ab = !(await punkt.isChecked());
    await h.keyboard.press('Space');
    pruef(`${f.fach}: eine freiwillige Behandlung lässt sich mit der Leertaste ab- und wieder anwählen`, ab && (await punkt.isChecked()));
  }

  await zusatz.tap();
  if (f.vormerken) {
    await h.getByTestId('empfehlung-oeffnen').click();
    const eintraege = await h.getByTestId('empfehlung-dialog').locator('li').allInnerTexts();
    pruef(`${f.fach}: Fenster mit der Vormerkung zeigt die Behandlung und den gewählten Zusatz, sonst nichts`, eintraege.length === 2 && !eintraege[0].includes('Auf Wunsch zusätzlich') && eintraege[1].includes('Auf Wunsch zusätzlich'), `${eintraege.length} Einträge`);
    await h.screenshot({ path: `${D}/bot-zusaetze-${f.fach}-vormerkung.png` });
    await h.keyboard.press('Escape');
  }

  // Antwort: der gewählte Zusatz kommt an, die übrigen als „nicht gewünscht“
  const name = await zusatz.locator('input').getAttribute('name');
  const wert = await zusatz.locator('input').getAttribute('value');
  await h.getByRole('button', { name: 'Diese Auswahl besprechen' }).click();
  await h.getByRole('status').first().waitFor({ timeout: 10000 });
  const antwort = JSON.parse(sql(`select "patientChoices" from "TreatmentProposal" where id='${id}'`));
  const andere = Object.entries(antwort).filter(([s]) => s.includes('__') && s !== name);
  pruef(`${f.fach}: die Antwort enthält den gewählten Zusatz, die übrigen sind abgewählt`, antwort[name] === wert && andere.length === m.anzahl - 1 && andere.every(([, v]) => v === '-'), JSON.stringify(antwort).slice(0, 200));

  for (const lang of ['ar', 'einfach']) {
    await h.goto(`${link}?lang=${lang === 'ar' ? 'ar' : 'de'}`, { waitUntil: 'networkidle' });
    if (lang === 'einfach') await h.getByTestId('einfache-sprache').click();
    const x = await messen();
    const titel = await h.locator('[data-testid="zusaetze"] h3').innerText();
    pruef(`${f.fach} ${lang}: eigene Überschrift, alle Zusätze da, kein Überlauf`, x.anzahl === m.anzahl && titel !== 'Auf Wunsch zusätzlich' && x.ueberlauf <= 0 && x.rand.split(',').length === 1, `${titel} · Überlauf ${x.ueberlauf} px`);
  }
  pruef(`${f.fach}: keine Seitenfehler`, fehler.length === 0, fehler.join(' | '));
  await hk.close();
  await k.close();
}

(async () => {
  const b = await chromium.launch();
  await Promise.all(FAECHER.map((f) => pruefeFach(b, f).catch((e) => pruef(`${f.fach}: Durchlauf ohne Abbruch`, false, String(e).split('\n').slice(0, 3).join(' / ')))));
  await b.close();
  const s = stand();
  console.log(`\nPatientenansicht Zusätze: ${s.ok} bestanden, ${s.fehl} fehlgeschlagen`);
  process.exit(s.fehl ? 1 : 0);
})().catch(abbruch);
