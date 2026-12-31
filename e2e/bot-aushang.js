// Aushang zum Ausdrucken im Ratgeber (components/ratgeber/AushangDruck.tsx): drei Fassungen, Name der Praxis, Sprachen,
// ein Blatt DIN A4 je Druck, Strg+P druckt weiter den Artikel, Handy ohne Überlauf, Wege von den Fachseiten.
// Aufruf: BASIS=http://localhost:<Port> BILDER=<Ordner> node e2e/bot-aushang.js (braucht pdfinfo und pdftotext, poppler-utils)
const { execFileSync } = require('child_process');
const { L, D, KONTEXT, HANDY, pruef, lauf } = require('./gemeinsam');

const SEITE = '/ratgeber/zuzahlungen-2027';
const NAME = 'Praxis Birgit Probe-Mustermann';
const glatt = (t) => t.replace(/\u00a0/g, ' ');

/** Ragt das Blatt über den Rand? Kurz warten, bis die Maße nach dem Umschalten stehen. */
const mass = async (p) => {
  await p.waitForTimeout(90);
  return p.evaluate(() => {
    const i = document.querySelector('.aushang-innen');
    return { hoch: i.scrollHeight - i.clientHeight, breit: i.scrollWidth - i.clientWidth };
  });
};
const pdf = async (p, name) => {
  const f = `${D}/${name}.pdf`;
  await p.pdf({ path: f, preferCSSPageSize: true });
  const info = execFileSync('pdfinfo', [f]).toString();
  return { seiten: Number(info.match(/Pages:\s+(\d+)/)[1]), a4: /Page size:.*A4/.test(info), text: glatt(execFileSync('pdftotext', ['-layout', f, '-']).toString()) };
};

lauf('Aushang', async (b) => {
  // 1. Desktop: Fassungen, Name, Sprachen, Druck
  {
    const k = await b.newContext(KONTEXT); const p = await k.newPage();
    const fehler = []; p.on('pageerror', (e) => fehler.push(String(e).slice(0, 160)));
    await p.goto(L + SEITE, { waitUntil: 'networkidle' });
    const a = p.getByTestId('aushang'); const blatt = p.getByTestId('aushang-blatt');
    pruef('Oben im Artikel führt ein Link zum Aushang', (await p.locator('article a[href="#aushang"]').count()) === 1);
    pruef('Beginnt mit der Therapiepraxis', (await blatt.getAttribute('data-art')) === 'therapie' && glatt(await blatt.innerText()).includes('15 € je Verordnung'));
    await a.locator('input[value="arzt"]').check();
    pruef('Arztpraxis: Arzneimittel und Krankenhaus stehen auf dem Blatt', /mindestens 7,50 €/.test(glatt(await blatt.innerText())) && /15 € je Tag/.test(glatt(await blatt.innerText())));
    await a.locator('input[value="zahn"]').check();
    const saetze = (await blatt.locator('tbody td:last-child').allInnerTexts()).map(glatt).join(', ');
    pruef('Zahnarztpraxis: 50, 60 und 65 % ab 2027', saetze === '50 %, 60 %, 65 %', saetze);

    // Jede Fassung mit jeder Zahl von Sprachen, mit langem Namen: nichts ragt über den Rand
    await a.getByLabel(/Name Ihrer Praxis/).fill('Gemeinschaftspraxis für Physiotherapie Musterfrau und Kollegen');
    const zuLang = [];
    for (const art of ['therapie', 'arzt', 'zahn']) {
      await a.locator(`input[value="${art}"]`).check();
      for (let n = 6; n >= 0; n--) {
        for (let i = 0; i < 6; i++) await a.locator('input[type="checkbox"]').nth(i).setChecked(i < n);
        const m = await mass(p); if (m.hoch > 0 || m.breit > 0) zuLang.push(`${art}, ${n} Sprachen: ${m.hoch}/${m.breit} px`);
      }
    }
    pruef('21 Kombinationen aus Fassung und Sprachen passen auf ein Blatt', zuLang.length === 0, zuLang.join(' | '));
    pruef('Ohne weitere Sprache fällt der Hinweis zum deutschen Text weg', !/Maßgeblich ist der deutsche Text/.test(await blatt.innerText()));

    // Name bleibt im Browser
    const anfragen = []; p.on('request', (r) => anfragen.push(r.url() + ' ' + (r.postData() || '')));
    await a.locator('input[value="therapie"]').check();
    for (let i = 0; i < 6; i++) await a.locator('input[type="checkbox"]').nth(i).setChecked(i !== 1);
    await a.getByLabel(/Name Ihrer Praxis/).fill(NAME); await p.waitForTimeout(400);
    pruef('Der Name steht auf dem Blatt', (await blatt.innerText()).includes(NAME));
    pruef('Der Name verlässt den Browser nicht', !anfragen.some((x) => /Mustermann/.test(decodeURIComponent(x))), anfragen.slice(0, 3).join(' | '));
    pruef('Abgewählte Sprache fehlt, Arabisch läuft von rechts nach links', !(await blatt.innerText()).includes('Türkçe') && (await blatt.locator('[lang="ar"]').getAttribute('dir')) === 'rtl');

    // Druck: der Knopf druckt nur das Blatt, Strg+P den Artikel
    await p.evaluate(() => { window.gedruckt = 0; window.print = () => { window.gedruckt++; }; });
    await p.getByTestId('aushang-drucken').click();
    pruef('Der Knopf öffnet den Druckdialog', (await p.evaluate(() => window.gedruckt)) === 1);
    const nurBlatt = await pdf(p, 'aushang-blatt');
    pruef('Der Knopf druckt genau eine Seite DIN A4', nurBlatt.seiten === 1 && nurBlatt.a4, `${nurBlatt.seiten} Seiten`);
    pruef('Auf dem Papier steht nur das Blatt', nurBlatt.text.includes(NAME) && nurBlatt.text.includes('15 € je Verordnung') && !/Demo öffnen|Das Wichtigste|Impressum|Für welche Praxis/.test(nurBlatt.text));
    const artikel = await pdf(p, 'aushang-artikel');
    pruef('Strg+P druckt danach wieder den ganzen Artikel', artikel.seiten > 2 && /Das Wichtigste in drei Sätzen/.test(artikel.text), `${artikel.seiten} Seiten`);
    await a.getByLabel(/Name Ihrer Praxis/).fill(''); await p.getByTestId('aushang-drucken').click();
    pruef('Ohne Namen bleibt der Platz auf dem Papier leer', !(await pdf(p, 'aushang-leer')).text.includes('Name Ihrer Praxis'));
    pruef('Keine Fehler auf der Seite', fehler.length === 0, fehler.join(' | '));
    await k.close();
  }
  // 2. Handy: kein Überlauf, große Tippflächen, Bedienung mit dem Finger
  for (const breite of [360, 390]) {
    const k = await b.newContext({ ...HANDY, viewport: { width: breite, height: 844 } }); const p = await k.newPage();
    await p.goto(L + SEITE + '#aushang', { waitUntil: 'networkidle' });
    const m = await p.evaluate(() => ({
      ueber: document.documentElement.scrollWidth - innerWidth,
      klein: [...document.querySelectorAll('[data-testid="aushang"] :is(fieldset label, button, input.input)')].filter((e) => e.getBoundingClientRect().height < 44).length,
    }));
    pruef(`${breite} px: kein waagerechtes Scrollen, Tippflächen mindestens 44 px`, m.ueber <= 0 && m.klein === 0, `Überlauf ${m.ueber}, zu klein ${m.klein}`);
    await p.getByText('Arztpraxis', { exact: true }).tap();
    pruef(`${breite} px: Fassung mit dem Finger wechseln`, (await p.getByTestId('aushang-blatt').getAttribute('data-art')) === 'arzt');
    await k.close();
  }
  // 3. Festzuschuss-Artikel und Fachseiten
  {
    const k = await b.newContext(KONTEXT); const p = await k.newPage();
    await p.goto(L + '/ratgeber/festzuschuss-2027', { waitUntil: 'networkidle' });
    pruef('Festzuschuss-Artikel: nur die Zahn-Fassung, ohne Auswahl', (await p.getByTestId('aushang-blatt').getAttribute('data-art')) === 'zahn' && (await p.getByTestId('aushang').locator('input[type="radio"]').count()) === 0);
    for (const [fach, art] of [['physio', 'therapie'], ['hausarzt', 'arzt'], ['zahn', 'zahn']]) {
      await p.goto(L + '/fachgebiete/' + fach, { waitUntil: 'networkidle' });
      await p.getByTestId('fach-aushang').getByRole('link').click(); await p.waitForURL(/#aushang$/); await p.waitForTimeout(300);
      pruef(`Fachseite ${fach} führt zur passenden Fassung`, (await p.getByTestId('aushang-blatt').getAttribute('data-art')) === art, p.url().replace(L, ''));
    }
    await k.close();
  }
});
