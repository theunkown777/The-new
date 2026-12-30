// Empfang, „QR-Code zeigen“: Steht der Haken, liegt der Anamnesebogen auch bereit, egal ob jemand vor oder nach der Antwort
// des Servers drückt. Kann Sorrida den Bogen nicht bereitlegen, sagt es das, statt einen Code ohne Bogen zu zeigen. Und:
// Wechselt das Team den Patienten, erscheint nie der Code des vorigen unter dem Namen des neuen.
// Aufruf: BASIS=http://localhost:<Port> DB=<Postgres-Adresse> BILDER=<Ordner> node e2e/bot-empfang-qr.js
const { L, D, KONTEXT, HANDY, sql, demo, pruef, lauf } = require('./gemeinsam');

const HAKEN = 'empfang-schritt-anamnese', KNOPF = 'empfang-qr', BILD = 'empfang-qr-bild';

lauf('Empfang, QR-Code', async (b) => {
  const k = await b.newContext({ ...KONTEXT, viewport: { width: 1024, height: 900 } });
  const start = await k.newPage();
  const praxis = await demo(start);
  // Nur Personen, deren Name in der Praxis einmal vorkommt, je Fall eine andere.
  const personen = (bogen) => sql(`select min(id)||'|'||"firstName"||'|'||"lastName" from "Patient" p where "practiceId"='${praxis}' and not "ohneAkte" group by "firstName","lastName"
    having count(*)=1 and bool_and(${bogen ? '' : 'not '}exists (select 1 from "AnamnesisForm" a where a."patientId"=p.id)) order by "lastName","firstName"`).split('\n').map((z) => z.split('|'));
  const ohne = personen(false), mit = personen(true);
  const boegen = (id) => sql(`select coalesce(string_agg(id, ','),'') from "AnamnesisForm" where "patientId"='${id}' and "submittedAt" is null and "expiresAt" > now() at time zone 'utc'`).split(',').filter(Boolean);
  const link = (id) => sql(`select coalesce("portalTokenHash",'keiner') from "Patient" where id='${id}'`);

  /** Empfang in eigenem Tab. Die Fragen an den Server warten bis `los()`; `antworten` legt fest, welche davon scheitern. */
  const oeffnen = async (antworten = []) => {
    const p = await k.newPage();
    const s = { p, fragen: 0, url: null };
    const tor = new Promise((ja) => { s.los = ja; });
    await p.route('**/api/empfang/uebergabe?patientId=*', async (r) => {
      const n = s.fragen++;
      await tor;
      return antworten[Math.min(n, antworten.length - 1)] === 'fehler' ? r.fulfill({ status: 500, json: { error: 'Nur eine Prüfung' } }) : r.continue();
    });
    p.on('response', async (r) => { if (/\/portal$/.test(r.url()) && r.request().method() === 'POST') s.url = (await r.json().catch(() => null))?.url ?? null; });
    await p.goto(L + '/empfang', { waitUntil: 'networkidle' });
    return s;
  };
  const waehlen = async (s, [, vor, nach]) => {
    await s.p.getByTestId('empfang-suche').fill(nach);
    await s.p.getByTestId('empfang-treffer').filter({ hasText: `${nach}, ${vor}` }).first().click();
    await s.p.getByTestId(HAKEN).waitFor();
  };
  const druecken = (s) => s.p.getByTestId(KNOPF).click();
  const an = (s) => s.p.getByTestId(HAKEN).isChecked();
  const code = (s, ms = 8000) => s.p.getByTestId(BILD).waitFor({ timeout: ms }).then(() => true, () => false);
  const fehler = (s) => s.p.getByTestId('empfang-fehler').innerText({ timeout: 5000 }).catch(() => '');

  const faelle = [
    async () => {
      const s = await oeffnen(), wer = ohne[0]; await waehlen(s, wer);
      await s.p.getByTestId(HAKEN).click(); await druecken(s); await s.p.waitForTimeout(600); s.los();
      const da = await code(s); await s.p.waitForTimeout(300);
      pruef('Vor der Antwort gedrückt, Haken selbst gesetzt: Der Bogen liegt bereit', da && (await an(s)) && boegen(wer[0]).length === 1, `Code ${da}, Haken ${await an(s)}, Bögen ${boegen(wer[0]).length}`);
      await s.p.screenshot({ path: `${D}/bot-empfang-qr.png`, fullPage: true });
      // Dasselbe aus Sicht des Patienten: Der Code führt zu ihm, und dort steht der Bogen.
      const h = await b.newContext(HANDY); const hp = await h.newPage(); await hp.goto(s.url, { waitUntil: 'networkidle' });
      const text = await hp.locator('body').innerText();
      pruef('Am Handy des Patienten: sein Name und der Anamnesebogen', text.includes(wer[1]) && (await hp.getByTestId('portal-anamnese').count()) === 1, `Bogen im Portal: ${await hp.getByTestId('portal-anamnese').count()}`);
      await hp.screenshot({ path: `${D}/bot-empfang-qr-handy.png` }); await h.close(); await s.p.close();
    },
    async () => {
      const s = await oeffnen(), wer = ohne[1]; await waehlen(s, wer);
      await druecken(s); await s.p.waitForTimeout(300); s.los(); const da = await code(s); await s.p.waitForTimeout(400);
      pruef('Vor der Antwort gedrückt, Haken nicht angefasst: Haken und Bogen passen zusammen', da && (await an(s)) && boegen(wer[0]).length === 1, `Haken ${await an(s)}, Bögen ${boegen(wer[0]).length}`);
      await s.p.close();
    },
    async () => {
      const s = await oeffnen(), wer = mit[0]; await waehlen(s, wer);
      await druecken(s); await s.p.waitForTimeout(300); s.los(); const da = await code(s); await s.p.waitForTimeout(400);
      pruef('Bogen schon ausgefüllt: kein Haken, kein neuer Bogen, Code da', da && !(await an(s)) && boegen(wer[0]).length === 0);
      await s.p.close();
    },
    async () => {
      const s = await oeffnen(), wer = ohne[2]; await waehlen(s, wer);
      await s.p.getByTestId(HAKEN).click(); await druecken(s); await s.p.waitForTimeout(200); await s.p.getByTestId(HAKEN).click(); s.los();
      const da = await code(s); await s.p.waitForTimeout(400);
      pruef('Haken während des Wartens weggenommen: kein Bogen', da && !(await an(s)) && boegen(wer[0]).length === 0, `Haken ${await an(s)}, Bögen ${boegen(wer[0]).length}`);
      await s.p.close();
    },
    async () => {
      const s = await oeffnen(), wer = ohne[3];
      sql(`insert into "AnamnesisForm" (id,"practiceId","patientId","expiresAt") values ('offen-${wer[0]}','${praxis}','${wer[0]}', now() at time zone 'utc' + interval '7 days')`);
      await waehlen(s, wer); await druecken(s); await s.p.waitForTimeout(300); s.los(); const da = await code(s); await s.p.waitForTimeout(400);
      pruef('Ein Bogen ist schon offen: Er bleibt, und es kommt kein zweiter dazu', da && boegen(wer[0]).join() === `offen-${wer[0]}`, boegen(wer[0]).length + ' offen');
      await s.p.close();
    },
    async () => {
      const s = await oeffnen(), wer = ohne[4]; s.los(); await waehlen(s, wer);
      await s.p.getByText('Noch nie ausgefüllt.').waitFor(); await druecken(s); const da = await code(s); await s.p.waitForTimeout(300);
      pruef('Normal, nach der Antwort gedrückt: ein Bogen, Code da', da && (await an(s)) && boegen(wer[0]).length === 1);
      await s.p.close();
    },
    async () => {
      const s = await oeffnen(['fehler', 'echt']), wer = ohne[5]; s.los(); await waehlen(s, wer); await s.p.waitForTimeout(500);
      await s.p.getByTestId(HAKEN).click(); await druecken(s); const da = await code(s); await s.p.waitForTimeout(300);
      pruef('Die erste Antwort kam nicht an: Sorrida fragt noch einmal, der Bogen liegt bereit', da && boegen(wer[0]).length === 1, `Bögen ${boegen(wer[0]).length}, Fragen ${s.fragen}`);
      await s.p.close();
    },
    async () => {
      const s = await oeffnen(['fehler']), wer = ohne[6], alt = link(wer[0]); s.los(); await waehlen(s, wer); await s.p.waitForTimeout(500);
      await s.p.getByTestId(HAKEN).click(); await druecken(s); const da = await code(s, 1500), text = await fehler(s);
      pruef('Keine Antwort, Haken an: Meldung statt Code ohne Bogen, der Knopf geht wieder', !da && /Anamnesebogen/.test(text) && link(wer[0]) === alt && (await s.p.getByTestId(KNOPF).isEnabled()), text || 'keine Meldung');
      await s.p.screenshot({ path: `${D}/bot-empfang-qr-fehler.png`, fullPage: true });
      await s.p.getByTestId(HAKEN).click(); await druecken(s);
      pruef('Keine Antwort, Haken aus: Der Code kommt trotzdem', await code(s));
      await s.p.close();
    },
    async () => {
      const s = await oeffnen(), wer = ohne[7], alt = link(wer[0]); s.los();
      await s.p.route('**/api/patients/*/anamnesis', (r) => r.fulfill({ status: 500, json: { error: 'Nur eine Prüfung' } }));
      await waehlen(s, wer); await s.p.getByText('Noch nie ausgefüllt.').waitFor(); await druecken(s); const da = await code(s, 1500), text = await fehler(s);
      pruef('Der Bogen lässt sich nicht anlegen: Meldung statt Code ohne Bogen', !da && /Anamnesebogen/.test(text) && link(wer[0]) === alt, text || 'keine Meldung');
      await s.p.close();
    },
    async () => {
      const s = await oeffnen(), [a, z] = [ohne[8], ohne[9]], alt = [link(a[0]), link(z[0])];
      await waehlen(s, a); await druecken(s); await s.p.waitForTimeout(200);
      await s.p.getByTestId('empfang-aendern').click(); await waehlen(s, z); s.los(); await s.p.getByText('Noch nie ausgefüllt.').waitFor(); const da = await code(s, 1500);
      pruef('Patient gewechselt, bevor die Antwort da war: kein Code, kein Bogen, kein neuer Link', !da && !boegen(a[0]).length && !boegen(z[0]).length && link(a[0]) === alt[0] && link(z[0]) === alt[1]);
      await druecken(s); pruef('Danach geht der Knopf für den neuen Patienten', (await code(s)) && boegen(z[0]).length === 1 && !boegen(a[0]).length);
      await s.p.close();
    },
    async () => {
      const s = await oeffnen(), [a, z] = [ohne[10], ohne[11]]; s.los();
      let frei; const tor = new Promise((ja) => { frei = ja; }); let wartet = false;
      await s.p.route(`**/api/patients/${a[0]}/portal`, async (r) => { wartet = true; await tor; return r.continue(); });
      await waehlen(s, a); await s.p.getByText('Noch nie ausgefüllt.').waitFor(); await druecken(s);
      for (let i = 0; i < 100 && !wartet; i++) await s.p.waitForTimeout(30);
      await s.p.getByTestId('empfang-aendern').click(); await waehlen(s, z); await s.p.getByText('Noch nie ausgefüllt.').waitFor(); frei(); const da = await code(s, 2000);
      const karte = da ? await s.p.getByTestId('empfang-qr-karte').innerText() : '';
      pruef('Patient gewechselt, während der Code entstand: nie der Code des vorigen unter dem neuen Namen', !da, da ? `Karte „${karte.split('\n')[1]}“ mit dem Code von ${a[1]} ${a[2]}` : '');
      if (da) await s.p.screenshot({ path: `${D}/bot-empfang-qr-verwechselt.png`, fullPage: true });
      pruef('… und der Knopf ist wieder frei', await s.p.getByTestId(KNOPF).isEnabled());
      await s.p.close();
    },
  ];
  // Je vier gleichzeitig, jeder in seinem Tab und mit eigenen Patienten.
  for (let i = 0; i < faelle.length; i += 4) await Promise.all(faelle.slice(i, i + 4).map((f) => f()));
});
