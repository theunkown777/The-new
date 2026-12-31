// Generalprobe 3 (nach dem Fable-Durchgang): Zahnarztpraxis von der Registrierung bis zum Portal, Kassen- und Privatpatient.
const { chromium, devices } = require('playwright');
const { generate } = require('otplib');
const { execFileSync } = require('child_process');
const { L, D, sql, alleModule, abbruch } = require('./gemeinsam');
let fehl = 0;
const ok = (n, b, x = '') => { console.log(`${b ? 'OK  ' : 'FEHL'} ${n} ${b ? '' : x}`); if (!b) { fehl++; process.exitCode = 1; } };
const EMAIL = `praxis${Date.now() % 100000}@sonnenberg-test.local`, PW = 'Testpraxis-2026!';
// Ein neuer Vorschlag rechnet bis zum 31.12.2026 (deutsche Zeit) mit Sätzen und Beträgen 2026 und zeigt den Vergleich mit 2027,
// danach nur noch mit 2027. Von Hand gerechnet, 10 Jahre Bonus, je Befund auf den Cent gerundet:
// 2026 (75 %): 1.1 398,39 → 298,79; 2.1 + 2.5 + 3× 2.7: Kosten 1.830,27 €, Zuschuss 1.372,70 €
// 2027 (65 %): 1.1 412,03 → 267,82; 953,10 + 528,83 + 3 × 136,97 = 1.892,84 €, Zuschuss 619,52 + 343,74 + 3 × 89,03 = 1.230,35 €
const VOR_STICHTAG = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }) <= '2026-12-31';
const BETRAG = VOR_STICHTAG
  ? { krone: 398.39, kroneKasse: 298.79, luecken: 1830.27, lueckenKasse: 1372.7 }
  : { krone: 412.03, kroneKasse: 267.82, luecken: 1892.84, lueckenKasse: 1230.35 };
const cent = (n) => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const imMuster = (text) => text.replace(/\./g, '\\.');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'de-DE', timezoneId: 'Europe/Berlin', acceptDownloads: true, extraHTTPHeaders: { 'x-forwarded-for': '10.72.' + Math.floor(Math.random() * 250) + '.9' } });
  const p = await c.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(p.url().replace(L, '') + ': ' + e.message.slice(0, 80))); p.on('response', (r) => { if (r.status() >= 500) errs.push(r.status() + ' ' + r.url()); });
  const shot = (n, full = false) => p.screenshot({ path: `${D}/${n}.png`, fullPage: full });
  const anmelden = async (secret) => { await c.clearCookies(); await p.goto(L + '/login'); await p.fill('#email', EMAIL); await p.fill('#password', PW); await p.locator('button[type=submit]').click(); await p.locator('#token').waitFor(); await p.fill('#token', await generate({ secret })); await p.locator('button[type=submit]').click(); await p.waitForURL(/dashboard/); };

  // 1 Registrieren, 2FA einrichten, neu anmelden
  await p.goto(L + '/register'); await p.fill('#practiceName', 'Zahnarztpraxis Dr. Sonnenberg (Testpraxis 5)'); await p.selectOption('#specialty', 'zahn');
  await p.fill('#name', 'Dr. Lea Sonnenberg'); await p.fill('#email', EMAIL); await p.fill('#password', PW);
  // Die Registrierung verlangt zwei Bestätigungen (Unternehmer, Vertragstexte gelesen) und braucht REGISTRIERUNG_OFFEN=1.
  await p.getByTestId('register-unternehmer').check(); await p.getByTestId('register-vertragstexte').check();
  await p.click('button[type=submit]'); await p.waitForURL(/dashboard/, { timeout: 60000 });
  // Neue Praxen starten im Pilot-Kern; diese Probe prüft auch Zahlungen und Termine.
  alleModule(sql(`select "practiceId" from "User" where email='${EMAIL}'`));
  await p.getByRole('button', { name: '2FA einrichten' }).click(); const secret = (await p.getByText('Schlüssel (manuelle Eingabe)').innerText()).split(':').pop().trim();
  await p.fill('#totp-code', await generate({ secret })); await p.getByRole('button', { name: '2FA aktivieren' }).click(); await p.waitForTimeout(1500);
  await anmelden(secret);
  ok('Anmeldung mit 2FA nach Einrichtung', /dashboard/.test(p.url()));
  ok('Einrichtungs-Checkliste mit 7 Schritten', (await p.getByTestId('einrichtung').innerText()).includes('0 von 7'), await p.getByTestId('einrichtung').innerText().catch(() => '-'));

  // Einrichtung: Preise, Bank, Ausgangswerte
  await p.goto(L + '/settings/proposals'); for (const [k, v] of [['krone_vk', 980], ['komp_klein', 150]]) await p.locator('#price-' + k).fill(String(v));
  await p.getByRole('button', { name: 'Speichern' }).first().click(); await p.waitForTimeout(1000);
  await p.goto(L + '/zahlungen'); const inp = p.locator('main input'); await inp.nth(0).fill('Dr. Lea Sonnenberg'); await inp.nth(1).fill('DE89 3704 0044 0532 0130 00');
  await p.getByRole('button', { name: 'Bankverbindung speichern' }).click(); await p.waitForTimeout(1000);
  await p.goto(L + '/analyse/wirkung'); await p.getByTestId('ausgang-vorschlaegeMonat').fill('40'); await p.getByTestId('ausgang-ohneEntscheidungProzent').fill('35'); await p.getByTestId('ausgang-tageBisZahlung').fill('21');
  await p.getByRole('button', { name: /Ausgangswerte speichern/ }).click(); await p.waitForTimeout(1500);
  ok('Wirkungsbericht zeigt die Ausgangswerte', /40 Vorschläge im Monat, davon 35 % ohne Entscheidung, 21 Tage/.test(await p.getByTestId('wirkung').innerText()));

  // Patient (Kasse)
  const neu = async (vor, nach, kasse, name) => { await p.goto(L + '/patients/new'); const f = p.locator('main input, main select, main textarea'); await f.nth(0).fill(vor); await f.nth(1).fill(nach); await f.nth(2).selectOption('M'); await f.nth(3).fill('1968-04-12'); await f.nth(4).selectOption(kasse); await f.nth(5).fill(name); await p.locator('main button[type=submit]').click(); await p.waitForTimeout(2500); return sql(`select p.id from "Patient" p join "User" u on u."practiceId"=p."practiceId" where u.email='${EMAIL}' and p."lastName"='${nach}' limit 1`); };
  const pid = await neu('Thomas', 'Beispielmann', 'GKV', 'AOK Nordwest');

  // Abschluss
  await p.goto(L + '/abschluss/new?patientId=' + pid); await p.waitForTimeout(1500);
  ok('Kein Sitzungstyp vorausgewählt', (await p.getByTestId('sitzungstyp').inputValue()) === '');
  await p.getByTestId('sitzungstyp').selectOption({ label: 'Kontrolluntersuchung' }); await p.waitForTimeout(1000);
  const liste = await p.locator('main').innerText();
  ok('Kasse: PSI als BEMA 04, Beratung umbenannt', /Parodontaler Screening Index \(PSI\)\s*Kasse\s*BEMA 04/.test(liste) && /\nBeratung\n/.test(liste) && !/Eingehende Beratung/.test(liste));
  ok('Hinweis: Zahn/Region fehlt bei Röntgen', (await p.getByTestId('region-fehlt').innerText()).includes('Röntgen Einzelzahnaufnahme'));
  await p.getByText('Befunde eintragen').click();
  await p.getByRole('radio', { name: '10 Jahre' }).check();
  for (const [n, bef] of [[36, 'zerstoert'], [46, 'karies_klein'], [24, 'fehlt'], [26, 'fehlt']]) { await p.locator(`button[aria-label^="Zahn ${n}"]:visible`).first().click(); await p.locator(`label[data-befund="${bef}"]:visible`).first().click(); await p.waitForTimeout(300); }
  const karten = await p.locator('main').innerText();
  const kroneEigen = Math.round(BETRAG.krone - BETRAG.kroneKasse); // 100 € (2026), 144 € (2027)
  ok(`Krone: Regelversorgung mit Durchschnittskosten ${Math.round(BETRAG.krone)} €, Eigenanteil ${kroneEigen} €`, new RegExp(`Krone, Regelversorgung[\\s\\S]{0,300}zahlt selbst\\s*${kroneEigen} €[\\s\\S]{0,300}Festzuschuss Befund 1\\.1: ${cent(BETRAG.kroneKasse)}\\s€`).test(karten), karten.match(/Krone, Regelversorgung[\s\S]{0,260}/)?.[0]);
  ok('Zwei Lücken mit gemeinsamem Pfeiler: eine Brücke mit 2.1 + 2.5 + 3× 2.7', new RegExp(`Zähne 24, 26[\\s\\S]{0,400}Festzuschuss Befund 2\\.1 \\+ 2\\.5 \\+ 3× 2\\.7: ${imMuster(cent(BETRAG.lueckenKasse))}\\s€`).test(karten), karten.match(/Zähne 24, 26[\s\S]{0,420}/)?.[0]);
  await p.getByText('Zähne 24, 26').last().scrollIntoViewIfNeeded(); await shot('01-lueckenlogik');
  await p.locator('main input[type=checkbox]').last().check(); await p.getByRole('button', { name: 'Behandlung abschließen' }).last().click();
  await p.waitForURL(/abschluss\/(?!new)/, { timeout: 60000 }); await p.waitForTimeout(2000);
  const ergebnis = await p.locator('main').innerText();
  // Die Software empfiehlt nichts. Ohne Wahl der Praxis steht im Schreiben keine Empfehlung.
  ok('Schreiben: „Noch nicht entschieden. Wir besprechen die Möglichkeiten mit Ihnen.“, keine Empfehlung', /Noch nicht entschieden\. Wir besprechen die Möglichkeiten mit Ihnen\./.test(ergebnis) && !/Besprochene Wahl/.test(ergebnis) && !/Empfehlung/i.test(ergebnis), (ergebnis.match(/.{0,60}Empfehlung.{0,60}/i) || [''])[0]);
  // Seit die Beträge 2027 eingelesen sind (data/festzuschuss-2027.json), fehlt das Wort „vorläufig“. Nach dem Stichtag gibt es nichts mehr zu vergleichen.
  if (VOR_STICHTAG) ok('Schreiben: Kürzung 2027 „per Gesetz“ mit Betrag, ohne „vorläufig“', /per Gesetz[\s\S]*steigt er[\s\S]* auf ca\. [\d.]+\s€ \(ca\. \d+\s€ mehr\)/.test(ergebnis) && !/per Gesetz[\s\S]*vorläufig/.test(ergebnis), (ergebnis.match(/per Gesetz[\s\S]{0,500}/) || [''])[0]);
  else ok('Schreiben ab 1.1.2027: kein Vergleich mit einer Bewilligung bis 31.12.2026', !/per Gesetz|31\.12\.2026|vorläufig/.test(ergebnis), (ergebnis.match(/.{0,80}(per Gesetz|31\.12\.2026|vorläufig).{0,80}/) || [''])[0]);
  await shot('02-ergebnis', true);
  await p.getByRole('button', { name: 'Link und QR-Code erzeugen' }).click(); await p.waitForTimeout(2000);
  const link = (await p.locator('main').innerHTML()).match(/https?:\/\/[^"<\s]*\/p\/[A-Za-z0-9_-]+/)[0].replace(/^https?:\/\/[^/]+/, L);
  const propId = sql(`select id from "TreatmentProposal" where "patientId"='${pid}' order by "createdAt" desc limit 1`);

  // Nachfass-Liste vor der Antwort
  await p.goto(L + '/dashboard'); const hinweis = await p.getByTestId('nachfass-hinweis').innerText().catch(() => '');
  if (VOR_STICHTAG) ok('Übersicht: Hinweis auf offenen Zahnersatz vor dem 1.1.2027', /Zahnersatz-Vorschlag vor dem 1\.1\.2027 offen/.test(hinweis), hinweis);
  else ok('Übersicht ab 1.1.2027: Hinweis auf den offenen Vorschlag, ohne Stichtag', /1 Vorschlag wartet auf eine Entscheidung/.test(hinweis) && !/2027/.test(hinweis), hinweis);
  await p.goto(L + '/proposals/nachfassen'); const nf = await p.locator('main').innerText();
  ok(`Nachfass-Liste: Patient, Stand und ${VOR_STICHTAG ? 'Mehrbetrag ab 2027' : 'kein Mehrbetrag mehr'}`, /Beispielmann, Thomas/.test(nf) && /nicht geöffnet/.test(nf) && /\+\d+ €/.test(nf) === VOR_STICHTAG, nf.slice(0, 600)); await shot('03-nachfassen');
  if (VOR_STICHTAG) {
    await p.getByTestId('hkp-eingereicht').first().check(); await p.waitForTimeout(1500);
    ok('„HKP eingereicht“ wird gespeichert', sql(`select "hkpEingereichtAt" is not null from "TreatmentProposal" where id='${propId}'`) === 't');
  } else ok('Nachfass-Liste ab 1.1.2027: der Haken „HKP eingereicht“ gehört zum Stichtag und fehlt', (await p.getByTestId('hkp-eingereicht').count()) === 0);

  // Patient am Handy
  const h = await b.newContext({ ...devices['iPhone 13'], locale: 'de-DE', timezoneId: 'Europe/Berlin' }); const hp = await h.newPage();
  hp.on('pageerror', (e) => errs.push('HANDY ' + hp.url().replace(L, '') + ': ' + e.message.slice(0, 80)));
  await hp.goto(link); await hp.waitForTimeout(2000); const pt = await hp.locator('body').innerText();
  ok(`Patient: Krone Kasse ${Math.round(BETRAG.kroneKasse)} €, Eigenanteil ${kroneEigen} €`, pt.includes(`Kasse ${Math.round(BETRAG.kroneKasse)} €`) && pt.includes(`\n${kroneEigen} €\n`), pt.match(/Krone, Regelversorgung[\s\S]{0,200}/)?.[0]);
  await hp.getByText('Mehrschicht-Komposit, adhäsiv').first().click(); await hp.getByText('Vollkeramik-Krone').first().click(); await hp.getByText(/^Brücke \(5 Glieder\), Regelversorgung$/).first().click(); await hp.waitForTimeout(500);
  const sum = await hp.locator('body').innerText(); const erwartet = Math.round(95 + (980 - BETRAG.kroneKasse) + (BETRAG.luecken - BETRAG.lueckenKasse));
  ok(`Patient: Summe ${erwartet.toLocaleString('de-DE')} €`, new RegExp(`Ihr Eigenanteil für diese Auswahl\\s*${erwartet.toLocaleString('de-DE').replace('.', '\\.')} €`).test(sum), sum.match(/Ihr Eigenanteil für diese Auswahl\s*[^\n]*/)?.[0]);
  await hp.screenshot({ path: `${D}/04-patient-handy.png` });
  await hp.locator('textarea').first().fill('Ich hätte gern die Keramikkrone.'); await hp.getByRole('button', { name: 'Diese Auswahl besprechen' }).click(); await hp.waitForTimeout(2000);

  // Praxis: Wahl annehmen, ohne Neuladen stimmt die Ansicht
  await p.goto(L + '/proposals/' + propId); await p.getByTestId('patient-wahl').waitFor();
  // Angenommen hält den Vorschlag fest: erst die Rückfrage bestätigen.
  await p.getByTestId('annehmen-patientenwahl').click(); await p.getByRole('alertdialog').getByRole('button', { name: 'Ja, abschließen' }).click(); await p.waitForTimeout(2500);
  const nachAnnahme = await p.locator('main').innerText();
  ok('Nach „Wahl des Patienten annehmen“ zeigt die Ansicht sofort die Wahl', !/Festgehalten ist eine andere Wahl/.test(nachAnnahme) && new RegExp(`zahlt selbst\\s*${erwartet.toLocaleString('de-DE').replace('.', '\\.')} €`, 'i').test(nachAnnahme), nachAnnahme.match(/zahlt selbst\s*[^\n]*/i)?.[0]);
  // Nachweis-PDF
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.getByTestId('nachweis-pdf').click()]); const pfad = `${D}/kosteninformation.pdf`; await dl.saveAs(pfad);
  const pdfText = execFileSync('pdftotext', ['-layout', pfad, '-']).toString(); // ohne Shell; braucht pdftotext (poppler-utils)
  // Die Zeile der Krone bricht im PDF seit der Aufpreis-Zeile um: Markierung bis zu 200 Zeichen dahinter, auch in der nächsten Zeile.
  ok('Nachweis-PDF: Optionen, Verlauf, Wahl des Patienten', /Kosteninformation zum Behandlungsvorschlag/.test(pdfText) && /Vollkeramik-Krone[\s\S]{0,200}vom Patienten gewählt/.test(pdfText) && /Vom Patienten geöffnet/.test(pdfText) && /Rückmeldung des Patienten/.test(pdfText), pdfText.slice(0, 500));

  // Rechnung + Portal
  await p.goto(L + '/zahlungen'); await p.getByRole('button', { name: 'Rechnung erstellen' }).first().click(); await p.waitForTimeout(600); await p.getByRole('button', { name: 'Rechnung anlegen' }).click(); await p.waitForTimeout(2000);
  ok('Zahlungen: „1 Rechnung“ (Einzahl)', /1 Rechnung\n/.test(await p.locator('main').innerText()));
  await p.getByRole('button', { name: 'Link zum Bezahlen senden' }).click(); await p.waitForTimeout(2000);
  const portal = (await p.content()).match(/https?:\/\/[^"<\s&]*\/portal\/[A-Za-z0-9_-]+/)?.[0]?.replace(/^https?:\/\/[^/]+/, L);
  await hp.goto(portal); await hp.waitForTimeout(2000); let po = await hp.locator('body').innerText();
  ok('Portal: Anteil stimmt mit Rechnung überein', new RegExp(`Ihr Anteil\\s*${erwartet.toLocaleString('de-DE').replace('.', '\\.')} €`).test(po), po.match(/Ihr Anteil\s*[^\n]*/)?.[0]);
  await hp.getByRole('button', { name: /bezahlen|zahlen/i }).first().click().catch(() => {}); await hp.waitForTimeout(500);
  await hp.getByRole('button', { name: 'Ich habe überwiesen' }).click(); await hp.waitForTimeout(2000);
  ok('Nach „Ich habe überwiesen“ bleiben die Zahlungsdaten erreichbar', await hp.getByTestId('zahlungsdaten-nach-meldung').count() === 1);
  await hp.screenshot({ path: `${D}/05-portal.png` });

  // Privatpatient: Gesamtbetrag in Portal und bei „Wahl bestätigen“ (keine Zeichenfläche, Erstattung nur als „falls“)
  const pid2 = await neu('Greta', 'Privat', 'PKV', 'Allianz Private');
  await p.goto(L + '/proposals/new?patientId=' + pid2); await p.waitForTimeout(1500);
  await p.locator(`button[aria-label^="Zahn 36"]:visible`).first().click(); await p.locator('label[data-befund="zerstoert"]:visible').first().click(); await p.waitForTimeout(500);
  const pk = await p.locator('main').innerText();
  // Nach dem Tipp auf den Befund klappt die Befund-Wahl zu einer Zeile zusammen („Zahn 36: Stark zerstört“).
  const pkAnfang = pk.lastIndexOf('Befund an Zahn 36') >= 0 ? pk.lastIndexOf('Befund an Zahn 36') : pk.indexOf('Zahn 36: ');
  const pkTeil = pk.slice(pkAnfang, pk.indexOf('Beträge sind Schätzungen'));
  ok('Privat: keine Kassenwörter in den Optionen', /Vollkeramik-Krone/.test(pkTeil) && !/Festzuschuss|Kassenfüllung|Regelversorgung|Kassenkrone/.test(pkTeil), pkTeil);
  await p.getByRole('button', { name: 'Vorschlag speichern' }).click(); await p.waitForURL(/proposals\/c/, { timeout: 20000 }); const prop2 = p.url().match(/proposals\/(c[a-z0-9]+)/)[1];
  await p.getByRole('button', { name: 'Link und QR-Code erzeugen' }).click(); await p.waitForTimeout(2000);
  const link2 = (await p.locator('main').innerHTML()).match(/https?:\/\/[^"<\s]*\/p\/[A-Za-z0-9_-]+/)[0].replace(/^https?:\/\/[^/]+/, L);
  await hp.goto(link2); await hp.waitForTimeout(1500); await hp.getByText('Vollkeramik-Krone').first().click(); await hp.getByRole('button', { name: 'Diese Auswahl besprechen' }).click(); await hp.waitForTimeout(2000);
  const portal2 = await p.evaluate(async (id) => (await (await fetch(`/api/patients/${id}/portal`, { method: 'POST' })).json()).url, pid2);
  await hp.goto(portal2.replace(/^https?:\/\/[^/]+/, L) + '/vereinbarung/' + prop2); await hp.waitForTimeout(2000);
  const vorher = await hp.locator('body').innerText(); ok('Wahl bestätigen: zuerst die Abfrage des Geburtsdatums, Erklärung und Haken erst danach', /Geburtsdatum/.test(vorher) && !/Die Praxis mir voraussichtlich/i.test(vorher) && (await hp.locator('canvas, input[type="checkbox"]').count()) === 0, vorher.slice(0, 300));
  const gf = hp.locator('form[data-testid^="geburtsdatu"] input'); await gf.nth(0).fill('11'); await gf.nth(1).fill('04'); await gf.nth(2).fill('1968'); await hp.locator('form[data-testid^="geburtsdatu"] button').click(); await hp.waitForTimeout(1200);
  ok('Wahl bestätigen: falsches Geburtsdatum wird abgelehnt', /Versuch/.test(await hp.locator('[data-testid="geb-fehler"]').innerText().catch(() => '')));
  await gf.nth(0).fill('12'); await hp.locator('form[data-testid^="geburtsdatu"] button').click(); await hp.waitForTimeout(1500); const ve = await hp.locator('body').innerText();
  ok('Wahl bestätigen: richtiges Geburtsdatum gibt den Text frei', /Geburtsdatum bestätigt/.test(ve));
  ok('Wahl bestätigen: keine Zeichenfläche, Knopf „Wahl bestätigen“ und Hinweis auf die Papier-Vereinbarung', (await hp.locator('canvas').count()) === 0 && (await hp.getByRole('button', { name: 'Wahl bestätigen' }).count()) === 1 && /Das ist noch nicht die schriftliche Vereinbarung/.test(ve), ve.slice(0, 700));
  ok('Privat: Bestätigung nennt den Gesamtbetrag 980 €, keine feste Erstattung', /Gesamtbetrag\s*980 €/.test(ve) && /Praxis mir voraussichtlich 980 € berechnet/.test(ve) && /hängt von meinem Tarif ab/.test(ve) && !/784 €|196 €|Kasse zahlt/.test(ve), ve.slice(0, 700));
  await hp.goto(portal2.replace(/^https?:\/\/[^/]+/, L)); await hp.waitForTimeout(1500); po = await hp.locator('body').innerText();
  ok('Privat: Portal zeigt den ganzen Betrag 980 € ohne „Kasse zahlt“ und ohne feste Erstattung', /Gesamt\s*980 €/.test(po) && !/Kasse zahlt|784 €/.test(po), po.slice(0, 400));
  await hp.screenshot({ path: `${D}/06-portal-privat.png` });

  // Sonstiges
  await p.goto(L + '/eingang'); ok('Eingang: Schalter für die Morgen-Mail', await p.getByTestId('morgenmail').count() === 1);
  await p.goto(L + '/gibt-es-nicht'); ok('Deutsche Seite für unbekannte Adressen', /Diese Seite gibt es nicht/.test(await p.locator('body').innerText()));
  await p.goto(L + '/dashboard'); const ein = await p.getByTestId('einrichtung').innerText().catch(() => ''); ok('Checkliste zählt mit (5 von 7)', /5 von 7/.test(ein), ein.split('\n')[1]); await shot('07-uebersicht');
  ok('keine Fehler im Browser/Server', errs.length === 0, errs.join(' ; ').slice(0, 400));
  console.log(fehl ? `\n${fehl} Prüfungen fehlgeschlagen` : '\nAlle Prüfungen bestanden');
  await b.close();
})().catch(abbruch);
