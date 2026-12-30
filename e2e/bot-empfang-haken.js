// Empfang: Der Haken „Anamnesebogen ausfüllen“ verschwindet nicht, wenn jemand genau dann tippt, wenn ihn der Vorschlag
// des Servers setzt. Geprüft an festen Abständen zum Vorschlag, für beide Haken, die der Server vorschlägt. Dazu: Ein
// früher Tipp bleibt, ein später nimmt den Haken weg, ohne Umstellung zählt jeder Tipp sofort, und ein neuer Patient
// beginnt nicht mit den Haken des vorigen.
// Aufruf: BASIS=http://localhost:<Port> DB=<Postgres-Adresse> BILDER=<Ordner> node e2e/bot-empfang-haken.js
const { L, D, KONTEXT, sql, demo, pruef, lauf } = require('./gemeinsam');

const ANAMNESE = 'empfang-schritt-anamnese', WAHL = 'empfang-schritt-unterschrift';
// Antworten des Servers: Bei „nie“ stellt der Vorschlag beide Haken um, bei „fertig“ keinen.
const NIE = { anamneseOffen: false, anamneseZuletzt: null, einverstaendnisse: 0 };
const FERTIG = { anamneseOffen: false, anamneseZuletzt: '12.11.2026', einverstaendnisse: 1 };

lauf('Empfang, Haken', async (b) => {
  const k = await b.newContext({ ...KONTEXT, viewport: { width: 1024, height: 768 } });
  const start = await k.newPage();
  const praxis = await demo(start);
  sql(`update "Practice" set "empfangPinHash"='nur-fuer-den-test' where id='${praxis}'`); // sonst ist „Tablet übergeben“ gesperrt
  const personen = sql(`select id||'|'||"firstName"||'|'||"lastName" from "Patient" where "practiceId"='${praxis}' and not "ohneAkte" order by "lastName", id limit 2`).split('\n').map((z) => z.split('|'));
  const echt = await start.evaluate(async (id) => (await fetch('/api/empfang/uebergabe?patientId=' + id)).json(), personen[0][0]);
  pruef('Die Antwort des Servers hat dieselben Felder wie in dieser Prüfung', Object.keys(echt).sort().join() === Object.keys(NIE).sort().join(), Object.keys(echt).join(', '));

  /** Empfang in einem eigenen Tab; der Server antwortet erst auf Zuruf. */
  const oeffnen = async () => {
    const p = await k.newPage();
    const s = { p, lage: NIE, antworten: null, gesendet: null };
    await p.route('**/api/empfang/uebergabe*', async (r) => {
      if (r.request().method() === 'POST') { s.gesendet = r.request().postDataJSON(); return r.fulfill({ status: 503, json: { error: 'Nur eine Prüfung' } }); }
      await new Promise((ja) => { s.antworten = ja; });
      return r.fulfill({ json: s.lage });
    });
    await p.goto(L + '/empfang', { waitUntil: 'networkidle' });
    return s;
  };
  const waehlen = async (s, [, vor, nach], lage) => {
    s.lage = lage; s.antworten = null;
    await s.p.getByTestId('empfang-suche').fill(nach);
    await s.p.getByTestId('empfang-treffer').filter({ hasText: vor }).first().click();
    await s.p.getByTestId(ANAMNESE).waitFor();
    for (let i = 0; i < 100 && !s.antworten; i++) await s.p.waitForTimeout(20);
  };
  const an = (s, haken) => s.p.getByTestId(haken).isChecked();
  /** Merkt sich im Browser, wann der Haken umspringt und wann der Tipp ankommt. Die Messung hängt so nicht am Rechner. */
  const merken = (s, haken) => s.p.evaluate((id) => {
    const h = document.querySelector(`[data-testid="${id}"]`), vorher = h.checked;
    window.__um = null; window.__tipp = null;
    (function schau() { if (h.checked !== vorher) window.__um = performance.now(); else requestAnimationFrame(schau); })();
    h.addEventListener('click', () => { window.__tipp ??= performance.now(); }, true);
  }, haken);

  /** Ein Tipp kurz nach dem Umspringen. Kam er auf einem langsamen Rechner später an als gewollt, zählt der Versuch nicht. */
  const kurzDanach = async (haken, warte, taste) => {
    const soll = haken === ANAMNESE;
    for (let versuch = 0; versuch < 4; versuch++) {
      const s = await oeffnen(); await waehlen(s, personen[0], NIE); await merken(s, haken);
      const box = await s.p.getByTestId(haken).boundingBox();
      if (taste) await s.p.getByTestId(haken).focus();
      s.antworten(); await s.p.waitForFunction(() => window.__um !== null); await s.p.waitForTimeout(warte);
      if (taste) await s.p.keyboard.press('Space'); else await s.p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await s.p.waitForTimeout(800);
      const abstand = Math.round(await s.p.evaluate(() => window.__tipp - window.__um));
      if (abstand > 550) { await s.p.close(); continue; }
      const da = await an(s, haken);
      pruef(`${soll ? 'Anamnese' : 'Wahl bestätigen'}: ${taste ? 'Leertaste' : 'Tipp'} ${warte} ms nach dem Vorschlag lässt ihn stehen`, da === soll, `gemessen ${abstand} ms, Haken ${da ? 'an' : 'aus'}`);
      if (soll && warte === 150) {
        await s.p.mouse.move(0, 0); await s.p.screenshot({ path: `${D}/bot-empfang-haken.png` });
        await s.p.getByTestId('empfang-uebergeben').click(); await s.p.getByTestId('empfang-fehler').waitFor();
        pruef('„Tablet übergeben“ schickt den Anamnesebogen dann auch mit', s.gesendet?.anamnese === true, JSON.stringify({ ...s.gesendet, patientId: '…' }));
      }
      return s.p.close();
    }
    pruef(`${haken}: Tipp nach ${warte} ms`, false, 'Rechner zu langsam für diese Messung');
  };

  const faelle = [
    () => kurzDanach(ANAMNESE, 0), () => kurzDanach(ANAMNESE, 150), () => kurzDanach(ANAMNESE, 350), () => kurzDanach(ANAMNESE, 100, true),
    () => kurzDanach(WAHL, 0), () => kurzDanach(WAHL, 250),
    async () => {
      const s = await oeffnen(); await waehlen(s, personen[0], NIE); s.antworten();
      await s.p.getByText('Noch nie ausgefüllt.').waitFor(); await s.p.waitForTimeout(1000);
      const vorher = await an(s, ANAMNESE); await s.p.getByTestId(ANAMNESE).click(); await s.p.waitForTimeout(300);
      pruef('Anamnese: Wer den Haken sieht und dann tippt, nimmt ihn weg', vorher && !(await an(s, ANAMNESE)));
      await s.p.close();
    },
    async () => {
      const s = await oeffnen(); await waehlen(s, personen[0], FERTIG);
      await s.p.getByTestId(ANAMNESE).click(); await s.p.getByTestId(WAHL).click();
      const frueh = (await an(s, ANAMNESE)) && !(await an(s, WAHL)); s.antworten();
      await s.p.getByText('Zuletzt ausgefüllt am 12.11.2026.').waitFor(); await s.p.waitForTimeout(300);
      pruef('Früher Tipp, noch vor der Antwort: Er bleibt, auch wenn der Vorschlag anders lautet', frueh && (await an(s, ANAMNESE)) && !(await an(s, WAHL)));
      await s.p.close();
    },
    async () => {
      const s = await oeffnen(); await waehlen(s, personen[0], FERTIG); s.antworten();
      await s.p.getByText('Zuletzt ausgefüllt am 12.11.2026.').waitFor(); const vorher = await an(s, ANAMNESE);
      await s.p.getByTestId(ANAMNESE).click(); await s.p.waitForTimeout(200);
      pruef('Ohne Umstellung zählt der Tipp sofort', !vorher && (await an(s, ANAMNESE)));
      await s.p.close();
    },
    async () => {
      const s = await oeffnen(); await waehlen(s, personen[0], NIE); s.antworten();
      await s.p.getByText('Noch nie ausgefüllt.').waitFor(); const erster = (await an(s, ANAMNESE)) && !(await an(s, WAHL));
      await s.p.getByTestId('empfang-aendern').click(); await waehlen(s, personen[1], FERTIG);
      const wartend = !(await an(s, ANAMNESE)) && (await an(s, WAHL)); s.antworten();
      await s.p.getByText('Zuletzt ausgefüllt am 12.11.2026.').waitFor();
      pruef('Neuer Patient: beginnt nicht mit den Haken des vorigen', erster && wartend && !(await an(s, ANAMNESE)) && (await an(s, WAHL)), `erster ${erster}, während des Wartens ${wartend}`);
      await s.p.close();
    },
  ];
  // Je vier gleichzeitig, jeder in seinem Tab.
  for (let i = 0; i < faelle.length; i += 4) await Promise.all(faelle.slice(i, i + 4).map((f) => f()));
});
