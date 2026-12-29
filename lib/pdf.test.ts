import { describe, expect, it } from "vitest";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import zlib from "zlib";
import PDFDocument from "pdfkit";
import { PassThrough } from "stream";
import {
  PDF_FARBEN, PDF_SCHRIFT_ORDNER, SCHRIFT, ausfuellZeile, buildAgreementPdf, buildErstattungsbriefPdf, buildKosteninfoPdf, buildKostenuebersichtPdf,
  buildReportPdf, einverstaendnisTexte, kasseBalken, pdfAbschnitt, pdfFuss, pdfKopf, schriftenAnmelden, unterschriftsFelder,
} from "@/lib/pdf";
import { druckbar, type Brief } from "@/lib/erstattungsbrief";
import { kostenuebersicht } from "@/lib/kostenuebersicht";
import { DEFAULT_PRICES, buildProposal, type ProposalInput } from "@/lib/proposals";

/** Unkomprimiertes A4-Dokument mit den eingebetteten Schriften für die Prüfung. */
async function bauen(inhalt: (doc: InstanceType<typeof PDFDocument>) => void): Promise<string> {
  const doc = new PDFDocument({ size: "A4", margin: 56, bufferPages: true, compress: false });
  schriftenAnmelden(doc);
  const stream = new PassThrough();
  const chunks: Buffer[] = [];
  doc.pipe(stream);
  stream.on("data", (c) => chunks.push(c as Buffer));
  inhalt(doc);
  doc.end();
  const pdf = await new Promise<Buffer>((resolve) => stream.on("end", () => resolve(Buffer.concat(chunks))));
  return pdf.toString("latin1");
}

/**
 * Komprimierte Ströme (FlateDecode) entpacken, damit Schreibbefehle und ToUnicode-Tabellen lesbar sind.
 * Die Suche schließt „endstream“ aus, sonst fände sie dasselbe Wort immer wieder.
 */
function entpacken(pdf: Buffer | string): string {
  const s = typeof pdf === "string" ? pdf : pdf.toString("latin1");
  const re = /(?<!end)stream\r?\n/g;
  let aus = "";
  let pos = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    const start = m.index + m[0].length;
    const ende = s.indexOf("endstream", start);
    if (ende < 0) break;
    const kopf = s.slice(s.lastIndexOf("<<", m.index), m.index);
    let inhalt = s.slice(start, ende);
    if (/\/FlateDecode/.test(kopf)) {
      try {
        inhalt = zlib.inflateSync(Buffer.from(inhalt.replace(/\r?\n$/, ""), "latin1")).toString("latin1") + "\n";
      } catch {
        // kein gültiger Strom: so lassen
      }
    }
    aus += s.slice(pos, start) + inhalt;
    pos = ende;
    re.lastIndex = ende + "endstream".length;
  }
  return aus + s.slice(pos);
}

/**
 * Text zurücklesen: Die eingebetteten Schriften schreiben Glyphennummern (4 Hex-Ziffern je Zeichen). Über die
 * ToUnicode-Tabelle (bfrange) der jeweils gewählten Schrift (Tf) werden daraus wieder Zeichen.
 * glyph0 zählt Zeichen, die als .notdef (Glyph 0, ein leeres Kästchen) gedruckt würden.
 */
function lesen(pdf: Buffer | string): { text: string; glyph0: number } {
  const roh = entpacken(pdf);
  const objekt = (nr: string) => {
    const i = roh.indexOf(`\n${nr} 0 obj`);
    return i < 0 ? "" : roh.slice(i, roh.indexOf("endobj", i));
  };
  const tabellen = new Map<string, Map<number, string>>();
  for (const [, name, nr] of roh.matchAll(/\/(F\d+) (\d+) 0 R/g)) {
    if (tabellen.has(name)) continue;
    const tu = objekt(nr).match(/\/ToUnicode (\d+) 0 R/)?.[1];
    const t = new Map<number, string>();
    if (tu) {
      for (const [, von, liste] of objekt(tu).matchAll(/<([0-9a-fA-F]{4})>\s*<[0-9a-fA-F]{4}>\s*\[([^\]]*)\]/g)) {
        // Ligaturen („fl“ in „Pflegeheim“) stehen mit Leerzeichen da: <0066 006c>
        [...liste.matchAll(/<([0-9a-fA-F ]+)>/g)].forEach((h, i) =>
          t.set(parseInt(von, 16) + i, String.fromCharCode(...h[1].match(/[0-9a-fA-F]{4}/g)!.map((x) => parseInt(x, 16)))),
        );
      }
    }
    tabellen.set(name, t);
  }
  let aktuell = new Map<number, string>();
  let glyph0 = 0;
  const zeilen: string[] = [];
  for (const m of roh.matchAll(/\/(F\d+) [\d.]+ Tf|\[([^\]]*)\]\s*TJ/g)) {
    if (m[1]) {
      aktuell = tabellen.get(m[1]) ?? new Map();
      continue;
    }
    const gruppen = [...m[2].matchAll(/<([0-9a-fA-F]+)>/g)].flatMap((h) => h[1].match(/.{4}/g) ?? []);
    glyph0 += gruppen.filter((g) => g === "0000").length;
    zeilen.push(gruppen.map((g) => aktuell.get(parseInt(g, 16)) ?? "�").join(""));
  }
  return { text: zeilen.join("\n"), glyph0 };
}
const textAus = (pdf: Buffer | string) => lesen(pdf).text;
const seiten = (pdf: Buffer | string) => (typeof pdf === "string" ? pdf : pdf.toString("latin1")).match(/\/Type \/Page\b/g)?.length ?? 0;
/** Füllfarbe so, wie pdfkit sie in den Inhaltsstrom schreibt („r g b scn“); Linienfarbe mit „SCN“. */
const rg = (hex: string, art = "scn") => [1, 3, 5].map((i) => String(parseInt(hex.slice(i, i + 2), 16) / 255)).join(" ") + ` ${art}`;
/** Linien mit 0,8 pt: [x1, y1, x2, y2] je Strecke aus den Zeichenblöcken (q … S Q). */
const linien08 = (roh: string) =>
  [...roh.matchAll(/q\n([^Q]*?)\nS\nQ/g)]
    .filter((m) => /(^|\n)0\.8 w(\n|$)/.test(m[1]))
    .flatMap((m) => [...m[1].matchAll(/([\d.]+) ([\d.]+) m\n([\d.]+) ([\d.]+) l/g)].map((l) => l.slice(1, 5).map(Number)));
/** Wert eines Eintrags im Info-Verzeichnis (pdfkit legt ihn als eigenes Objekt ab: /Title 12 0 R). */
const info = (roh: string, feld: string) => {
  const nr = roh.match(new RegExp(`/${feld} (\\d+) 0 R`))?.[1];
  return nr ? roh.match(new RegExp(`\\n${nr} 0 obj\\n\\((.*)\\)\\nendobj`))?.[1] ?? null : null;
};

const AGREEMENT = { practiceName: "Praxis am Markt", patientName: "Erika Muster", patientBirthDate: "01.02.1970", proposalDate: "10.11.2026", text: "Ich habe den Behandlungsvorschlag gelesen.", signaturePng: null, fach: "zahn" };
const KOSTENINFO = {
  practiceName: "Praxis am Markt", patientName: "Erika Muster", patientBirthDate: "01.02.1970", proposalDate: "10.11.2026", status: "Besprochen",
  punkte: [{ wo: "Vorsorge", titel: "Früherkennung", optionen: [{ name: "Kassenleistung", art: "Kasse", eigen: "0 €", markierung: "" }, { name: "Zusatzleistung", art: "Selbstzahler", eigen: "40 €", markierung: "von der Praxis vorgemerkt" }] }],
  summe: "40 €", summeHinweis: "Eigenanteil der vorgemerkten Auswahl", verlauf: [{ was: "Link erzeugt", wann: "10.11.2026" }], patientWahl: null, patientNotiz: null, signed: null, erstelltAm: "15.11.2026", erstelltVon: "Dr. Beispiel",
};
const REPORT = { practiceName: "Praxis am Markt", authorName: "Dr. Beispiel", patientName: "Erika Muster", patientBirthDate: "01.02.1970", reportType: "BEFUND", treatmentDate: "14.11.2026", createdAt: "15.11.2026", text: "Kurzer Bericht." };
const BRIEF = {
  absender: ["Erika Muster", "Weg 1", "12345 Beispielstadt"], empfaenger: ["Beispiel Versicherung", "Postfach", "54321 Musterhausen"], ortDatum: "Beispielstadt, 15.11.2026",
  betreff: "Bitte um Erstattung", bezugszeilen: ["Versicherungsnummer: 123"], anrede: "Sehr geehrte Damen und Herren,", einleitung: ["anbei die Rechnung."],
  posten: [{ titel: "Position 1", text: "Begründung" }], schluss: ["Vielen Dank."], gruss: "Mit freundlichen Grüßen", unterschrift: "Erika Muster", fusszeile: "Erstellt mit Sorrida.",
} as unknown as Brief;
const PATIENT = { age: 45, insurance: "GKV" as const, bonusYears: 0 as const, haertefall: false, erstattungProzent: 0 };
const KOSTENUEBERSICHT = () =>
  kostenuebersicht({
    praxis: "Praxis am Markt", patient: PATIENT, dental: true, therapie: false, praxisWahl: {}, patientWahl: null, now: new Date("2026-11-15T10:00:00Z"),
    items: buildProposal({ teeth: { "36": "zerstoert" }, globals: {}, patient: PATIENT } as unknown as ProposalInput, DEFAULT_PRICES).filter((i) => i.options.length > 0),
  });

describe("PDF: gemeinsamer Kopf und Fuß", () => {
  it("der Kopf nennt Praxis, Stammdaten, Titel und Datum", async () => {
    const roh = await bauen((doc) => {
      pdfKopf(doc, { praxis: "Praxis am Markt", zeilen: ["Marktplatz 1", "12345 Beispielstadt"], titel: "Kostenübersicht", datum: "Erstellt am 15.11.2026" });
      doc.text("Inhalt");
    });
    const text = textAus(roh);
    expect(text).toContain("Praxis am Markt");
    expect(text).toContain("Marktplatz 1");
    expect(text).toContain("12345 Beispielstadt");
    expect(text).toContain("Kostenübersicht");
    expect(text).toContain("Erstellt am 15.11.2026");
    expect(text.indexOf("Praxis am Markt")).toBeLessThan(text.indexOf("Inhalt"));
  });

  it("der Kopf setzt Praxisname und Titel in der Titelschrift (Bordeaux bzw. Tinte)", async () => {
    const roh = entpacken(
      await bauen((doc) => {
        pdfKopf(doc, { praxis: "Praxis am Markt", titel: "Kosteninformation" });
        doc.text("Inhalt");
      }),
    );
    expect(roh).toMatch(/CormorantGaramond-Medium/);
    expect(roh).toMatch(/OpenSans-Regular/);
    expect(roh).toContain(rg(PDF_FARBEN.bordeaux));
    expect(roh).toContain(rg(PDF_FARBEN.tinte));
    expect(roh).toMatch(/\/F\d+ 18 Tf/);
    expect(roh).toMatch(/\/F\d+ 14 Tf/);
  });

  it("der Fuß steht auf jeder Seite mit Hinweiszeile und Seitenzahl und erzeugt keine neue Seite", async () => {
    let gezaehlt = 0;
    const roh = await bauen((doc) => {
      pdfKopf(doc, { praxis: "Praxis am Markt" });
      doc.text("Erste Seite");
      doc.addPage();
      doc.text("Zweite Seite");
      gezaehlt = pdfFuss(doc, "Praxis am Markt · Kostenübersicht");
    });
    const text = textAus(roh);
    expect(gezaehlt).toBe(2);
    expect(seiten(roh)).toBe(2);
    expect(text).toContain("Seite 1 von 2");
    expect(text).toContain("Seite 2 von 2");
    expect(text.match(/Praxis am Markt · Kostenübersicht/g)?.length).toBe(2);
  });

  it("nutzt die Farben des Design-Systems", () => {
    expect(PDF_FARBEN.bordeaux).toBe("#5A1D1D");
    expect(PDF_FARBEN.tinte).toBe("#24201F");
    expect(PDF_FARBEN.papier2).toBe("#ECE5DC");
    expect(PDF_FARBEN.linie).toBe("#DCD2C6");
    // bleibt als Wert stehen, wird im PDF aber nicht mehr benutzt
    expect(PDF_FARBEN.salbei).toBe("#557350");
    expect(fs.readFileSync(path.join(process.cwd(), "lib", "pdf.ts"), "utf8")).not.toMatch(/PDF_FARBEN\.salbei/);
  });
});

describe("PDF: Bausteine für ein einheitliches Blatt", () => {
  it("Abschnitt: Überschrift halbfett in Bordeaux, danach Text in Tinte", async () => {
    const roh = await bauen((doc) => {
      pdfAbschnitt(doc, "Verlauf");
      doc.text("Link erzeugt");
    });
    expect(textAus(roh)).toMatch(/Verlauf\nLink erzeugt/);
    expect(entpacken(roh)).toMatch(/OpenSans-SemiBold/);
  });

  it("Unterschriftsfelder: echte Linien nebeneinander, 24 pt Abstand, Beschriftung darunter", async () => {
    const roh = await bauen((doc) => {
      doc.text("Oben");
      unterschriftsFelder(doc, ["Ort, Datum", "Unterschrift"]);
      unterschriftsFelder(doc, ["Gegenzeichnung"], { anteil: 0.5 });
    });
    const breite = 595.28 - 112;
    const [a, b, c] = linien08(entpacken(roh));
    expect(a[0]).toBeCloseTo(56, 1);
    expect(b[2]).toBeCloseTo(56 + breite, 1);
    expect(b[0] - a[2]).toBeCloseTo(24, 1);
    expect(a[2] - a[0]).toBeCloseTo(b[2] - b[0], 1);
    expect(a[1]).toBe(b[1]);
    // Gegenzeichnung: halbe Zeilenbreite, unter dem ersten Paar
    expect(c[2] - c[0]).toBeCloseTo(breite * 0.5, 1);
    expect(c[1]).toBeGreaterThan(a[1] + 34);
    const text = textAus(roh);
    expect(text).toMatch(/Ort, Datum\nUnterschrift\nGegenzeichnung/);
    expect(text).not.toMatch(/_{5,}/);
  });

  it("Unterschriftsfelder: bei weniger als 60 pt Platz auf eine neue Seite, Linie und Beschriftung bleiben zusammen", async () => {
    const roh = await bauen((doc) => {
      doc.text("Oben");
      doc.y = doc.page.height - doc.page.margins.bottom - 50;
      unterschriftsFelder(doc, ["Ort, Datum"]);
    });
    expect(seiten(roh)).toBe(2);
    const linien = linien08(entpacken(roh));
    expect(linien.length).toBe(1);
    // oben auf der neuen Seite: Rand 56 pt + 34 pt Platz zum Schreiben
    expect(linien[0][1]).toBeCloseTo(56 + 34, 0);
    expect(textAus(roh)).toContain("Ort, Datum");
  });

  it("Ausfüllzeile: Beschriftung und eine Linie bis zum rechten Rand", async () => {
    const roh = await bauen((doc) => ausfuellZeile(doc, "Name der versicherten Person"));
    expect(textAus(roh)).toBe("Name der versicherten Person:");
    const [l] = linien08(entpacken(roh));
    expect(l[2]).toBeCloseTo(595.28 - 56, 1);
    expect(l[0]).toBeGreaterThan(56 + 100);
  });

  it("Kassen-Balken: Kasse in Papier-2 mit Bordeaux-Rand, Eigenanteil in Bordeaux; ohne Kasse nur Bordeaux", async () => {
    const gkv = entpacken(await bauen((doc) => kasseBalken(doc, 300, 500)));
    expect(gkv).toContain(rg(PDF_FARBEN.papier2));
    expect(gkv).toContain(rg(PDF_FARBEN.bordeaux));
    expect(gkv).toContain(rg(PDF_FARBEN.bordeaux, "SCN"));
    expect(gkv).not.toContain(rg(PDF_FARBEN.salbei));
    const pkv = entpacken(await bauen((doc) => kasseBalken(doc, 0, 800)));
    expect(pkv).not.toContain(rg(PDF_FARBEN.papier2));
    expect(pkv).toContain(rg(PDF_FARBEN.bordeaux));
  });
});

describe("PDF: Schriften eingebettet", () => {
  const ERWARTET: Record<string, string> = {
    "OpenSans-Regular.ttf": "c53aceea2dcf5b4098099c0c4d0a061d17e178a049317b42a422b1a9f7f8eb59",
    "OpenSans-SemiBold.ttf": "4a413711684a9dd564ef0f1c10cb62b5d9f7eb6df2cff962f5341a6ecd5f64ae",
    "CormorantGaramond-Medium.ttf": "d20258ecf7fcbe046e0dd1703791974110031c685a56c16caf6728b8fcc3fffe",
  };

  it("die Schriftdateien und ihre Lizenzen liegen im Repo (geprüfte Fassung)", () => {
    for (const [datei, sha] of Object.entries(ERWARTET)) {
      const inhalt = fs.readFileSync(path.join(PDF_SCHRIFT_ORDNER, datei));
      expect(crypto.createHash("sha256").update(inhalt).digest("hex"), datei).toBe(sha);
    }
    expect(fs.existsSync(path.join(PDF_SCHRIFT_ORDNER, "OFL-OpenSans.txt"))).toBe(true);
    expect(fs.existsSync(path.join(PDF_SCHRIFT_ORDNER, "OFL-Cormorant.txt"))).toBe(true);
    expect(SCHRIFT).toEqual({ text: "Sorrida-Text", fett: "Sorrida-Fett", titel: "Sorrida-Titel" });
  });

  it("die Schriften kommen in den Server-Build, ins Container-Image und auf die Lizenzseite", () => {
    const lies = (d: string) => fs.readFileSync(path.join(process.cwd(), d), "utf8");
    expect(lies("next.config.js")).toMatch(/outputFileTracingIncludes:\s*\{\s*"\/api\/\*\*\/\*":\s*\["\.\/lib\/pdfSchriften\/\*\*\/\*"\]/);
    expect(lies("Dockerfile")).toContain("COPY --from=bauen --chown=sorrida /app/lib/pdfSchriften ./lib/pdfSchriften");
    const lizenzen = lies("app/lizenzen/page.tsx");
    expect(lizenzen).toContain('["Open Sans", "Copyright 2020 The Open Sans Project Authors (https://github.com/googlefonts/opensans)", "https://openfontlicense.org"]');
    expect(lizenzen.replace(/\s+/g, " ")).toContain("In die PDF-Dokumente, die Sorrida erzeugt, sind Open Sans und Cormorant Garamond eingebettet.");
    expect(lies("public/fonts/LIZENZEN.txt")).toContain("In PDF-Dokumente eingebettet (Ordner lib/pdfSchriften");
  });

  it("Gegenprobe: Zeichen ohne Glyphe werden als Glyph 0 erkannt", async () => {
    const roh = await bauen((doc) => doc.text("A 漢 B"));
    expect(lesen(roh).glyph0).toBe(1);
  });

  it("Namen mit Ş ı Ł Ø stehen lesbar im PDF, ohne leere Kästchen", async () => {
    const name = "Şeyma Kılıç-Łukaszewska";
    const praxis = "Praxis Dr. Øster";
    const dokumente = [
      await buildAgreementPdf({ ...AGREEMENT, practiceName: praxis, patientName: name, kasse: 300, eigen: 200, signedAt: "12.11.2026", signedName: name }),
      await buildKosteninfoPdf({ ...KOSTENINFO, practiceName: praxis, patientName: name }),
      await buildReportPdf({ ...REPORT, practiceName: praxis, patientName: name }),
    ];
    for (const pdf of dokumente) {
      const { text, glyph0 } = lesen(pdf);
      expect(text).toContain(name);
      expect(text).toContain(praxis);
      expect(glyph0).toBe(0);
    }
  });

  it("alle Zeichen, die druckbar() durchlässt, haben eine Glyphe (Text und halbfett)", async () => {
    let zeichen = "";
    for (let c = 0x21; c < 0x2200; c++) {
      const ch = String.fromCodePoint(c);
      if (druckbar(ch) === ch) zeichen += ch;
    }
    expect(zeichen).toContain("Ł");
    expect(zeichen).toContain("Ș");
    expect(zeichen).toContain("Ж");
    expect(zeichen).toContain("€");
    expect(zeichen).not.toContain("Ω");
    const pdf = await buildErstattungsbriefPdf({ ...BRIEF, posten: [{ titel: zeichen, text: zeichen }] } as Brief);
    const { text, glyph0 } = lesen(pdf);
    expect(glyph0).toBe(0);
    const gelesen = new Set(text);
    // Das weiche Trennzeichen (U+00AD) druckt pdfkit nur am Zeilenende.
    const fehlt = [...zeichen].filter((ch) => ch !== "­" && !gelesen.has(ch));
    expect(fehlt).toEqual([]);
  });
});

describe("PDF: Nachweis mit Aufpreis-Zeile und Einordnung", () => {
  it("druckt unter der Option die Aufpreis-Zeile und den Satz zur Einordnung", async () => {
    const pdf = await buildKosteninfoPdf({
      ...KOSTENINFO,
      punkte: [{ wo: "Zahn 26", titel: "Wurzelbehandlung", optionen: [
        { name: "Wurzelbehandlung", art: "Kassenleistung", eigen: "0 €", markierung: "" },
        { name: "Wurzelbehandlung als Privatleistung", art: "Privatleistung", eigen: "650 €", markierung: "", aufpreis: "Ohne Kassenanteil: Sie zahlen ca. 650 € ganz selbst.", einordnung: "Nur wenn die Kasse die Wurzelbehandlung an diesem Zahn nicht übernimmt. Das prüft Ihre Praxis." },
      ] }],
    });
    const text = textAus(pdf).replace(/\s+/g, " ");
    expect(text).toContain("Ohne Kassenanteil: Sie zahlen ca. 650 € ganz selbst.");
    expect(text).toContain("Nur wenn die Kasse die Wurzelbehandlung an diesem Zahn nicht übernimmt. Das prüft Ihre Praxis.");
  });
});

// Gesetzliche Zuzahlung am Jahreswechsel: Regel und beide Beträge müssen auch auf dem Papier stehen (lib/zuzahlung.ts).
describe("PDF: Zuzahlung am Jahreswechsel", () => {
  const REGEL = "Ist sie bis 31.12.2026, sind es 10 % der Kosten plus 10 € je Verordnung. Ist sie ab 1.1.2027, sind es 10 % der Kosten plus 15 € je Verordnung.";
  const flach = (pdf: Buffer) => textAus(pdf).replace(/\s+/g, " ");

  it("Kostenübersicht: Betrag je Leistung, Summe ab 1.1.2027 und die Regel", async () => {
    const blatt = async (zuzahlungJahr: 2026 | 2027) => {
      const patient = { age: 45, insurance: "GKV" as const, bonusYears: 0 as const, haertefall: false, erstattungProzent: 0, zuzahlungJahr };
      const items = buildProposal({ teeth: {}, globals: {}, patient, fach: "physio", anlaesse: ["ruecken"] } as ProposalInput, DEFAULT_PRICES);
      return flach(await buildKostenuebersichtPdf(kostenuebersicht({ praxis: "Praxis", items, patient, praxisWahl: {}, patientWahl: null, dental: false, therapie: true, fach: "physio", now: new Date("2027-01-05T10:00:00Z") })));
    };
    const alt = await blatt(2026);
    expect(alt).toContain("Eigenanteil ca. 28 € · bei erster Behandlung ab 1.1.2027 ca. 33 €");
    expect(alt).toContain("Erste Behandlung ab 1.1.2027: ca. 33 €");
    expect(alt).toContain(REGEL);
    expect(alt).toContain("Die Beträge hier gelten für eine erste Behandlung bis 31.12.2026.");
    const neu = await blatt(2027);
    expect(neu).toContain("Eigenanteil ca. 33 €");
    expect(neu).not.toContain("bei erster Behandlung ab 1.1.2027 ca.");
    expect(neu).toContain("Die Beträge hier gelten für eine erste Behandlung ab 1.1.2027.");
  });

  it("Nachweis: zweiter Betrag hinter dem Eigenanteil, ohne Preis das Wort statt „ca. 0 €“", async () => {
    const text = flach(
      await buildKosteninfoPdf({
        ...KOSTENINFO,
        punkte: [{ wo: "Behandlung", titel: "Behandlung auf Verordnung", optionen: [
          { name: "Krankengymnastik auf Verordnung", art: "Kassenleistung mit Zuzahlung", eigen: "28 €", eigenSpaeter: "bei erster Behandlung ab 1.1.2027 ca. 33 €", markierung: "" },
          { name: "Einheiten per Video", art: "Kassenleistung mit Zuzahlung", eigen: "", markierung: "" },
        ] }],
        summeSpaeter: "Erste Behandlung ab 1.1.2027: ca. 33 €",
        zuzahlungHinweis: `Gesetzliche Zuzahlung zum Jahreswechsel: ${REGEL}`,
      }),
    );
    expect(text).toContain("Eigenanteil ca. 28 €, bei erster Behandlung ab 1.1.2027 ca. 33 €");
    expect(text).toContain("Einheiten per Video (Kassenleistung mit Zuzahlung): Eigenanteil gesetzliche Zuzahlung");
    expect(text).toContain("Erste Behandlung ab 1.1.2027: ca. 33 €");
    expect(text).toContain(REGEL);
  });
});

describe("PDF: die vorhandenen Dokumente", () => {
  const istPdf = (pdf: Buffer) => {
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(1500);
  };

  it("alle Dokumente sind A4 (595,28 × 841,89 pt), keine Seite im US-Format", async () => {
    const dokumente = [
      await buildReportPdf({ ...REPORT, text: Array.from({ length: 160 }, (_, i) => `Zeile ${i + 1} des Berichts mit etwas Text.`).join("\n") }),
      await buildAgreementPdf({ ...AGREEMENT, kasse: 300, eigen: 500, signedAt: null, signedName: null }),
      await buildKosteninfoPdf(KOSTENINFO),
      await buildErstattungsbriefPdf(BRIEF),
      await buildKostenuebersichtPdf(KOSTENUEBERSICHT()),
    ];
    for (const pdf of dokumente) {
      const roh = pdf.toString("latin1");
      const boxen = roh.match(/\/MediaBox \[[^\]]*\]/g) ?? [];
      expect(boxen.length).toBe(seiten(pdf));
      for (const b of boxen) expect(b).toBe("/MediaBox [0 0 595.28 841.89]");
      expect(roh).not.toMatch(/612 792/);
    }
  });

  it("kein Patientenname in den Metadaten; der Titel nennt nur das Dokument", async () => {
    const muster = (pdf: Buffer) => pdf.toString("latin1");
    const einv = muster(await buildAgreementPdf({ ...AGREEMENT, kasse: 300, eigen: 500, signedAt: "12.11.2026", signedName: "Erika Muster" }));
    expect(einv).not.toContain("Muster");
    expect(info(einv, "Title")).toBe("Kosteninformation zum Behandlungsvorschlag");
    const nachweis = muster(await buildKosteninfoPdf(KOSTENINFO));
    expect(nachweis).not.toContain("Muster");
    expect(info(nachweis, "Title")).toBe("Kosteninformation");
    const bericht = muster(await buildReportPdf(REPORT));
    expect(bericht).not.toContain("Muster");
    expect(info(bericht, "Title")).toBe("Befund-/Behandlungsbericht");
    const brief = muster(await buildErstattungsbriefPdf(BRIEF));
    expect(brief).not.toContain("/Author");
    expect(brief).not.toContain("Muster");
    expect(info(brief, "Title")).toBe("Bitte um Erstattung");
    expect(info(brief, "Author")).toBeNull();
  });

  it("Bericht: kurze Berichte bleiben einseitig, lange bekommen mehrere Seiten", async () => {
    const kurz = await buildReportPdf(REPORT);
    istPdf(kurz);
    expect(seiten(kurz)).toBe(1);
    const lang = await buildReportPdf({ ...REPORT, text: Array.from({ length: 160 }, (_, i) => `Zeile ${i + 1} des Berichts mit etwas Text.`).join("\n") });
    istPdf(lang);
    expect(seiten(lang)).toBeGreaterThan(1);
  });

  it("Einverständnis und Kosteninformation", async () => {
    const einv = await buildAgreementPdf({ ...AGREEMENT, patientBirthDate: null, text: "Ich habe die Möglichkeiten gesehen.", kasse: 300, eigen: 200, signedAt: "12.11.2026", signedName: "Erika Muster", pruefung: null });
    istPdf(einv);
    expect(seiten(einv)).toBe(1);
    const nachweis = await buildKosteninfoPdf(KOSTENINFO);
    istPdf(nachweis);
    expect(seiten(nachweis)).toBe(1);
    const text = textAus(nachweis);
    expect(text).toContain("Gezeigte Möglichkeiten und Beträge");
    expect(text).toContain("Eigenanteil der vorgemerkten Auswahl: ca. 40 €");
  });

  it("Blatt zur Kosteninformation nennt die Vereinbarung des Fachs", async () => {
    expect(einverstaendnisTexte("zahn").hinweis).toBe(
      "Die digitale Bestätigung dokumentiert die Kosteninformation und die Wahl des Patienten. Sie ist keine Unterschrift und ersetzt nicht die schriftliche Mehrkosten- bzw. Privatvereinbarung, die vor der Behandlung auf Papier unterschrieben wird. Bitte prüfen Sie, ob dieses Blatt dafür alle nötigen Angaben enthält.",
    );
    expect(einverstaendnisTexte("zahn").titel).toBe("Kosteninformation zum Behandlungsvorschlag");
    expect(einverstaendnisTexte("zahn").unterschrift).toBe("Unterschrift Patient/in");
    expect(einverstaendnisTexte("apotheke").unterschrift).toBe("Unterschrift");
    expect(einverstaendnisTexte("ortho").hinweis).toContain("schriftliche IGeL-Vereinbarung");
    expect(einverstaendnisTexte("physio").hinweis).toContain("schriftliche Privatvereinbarung");
    expect(einverstaendnisTexte("optik").hinweis).toContain("schriftliche Mehrkostenerklärung, die vor der Versorgung");
    expect(einverstaendnisTexte("klinik").hinweis).toContain("schriftliche Wahlleistungsvereinbarung");
    expect(einverstaendnisTexte("apotheke").titel).toBe("Kosteninformation zum Beratungsvorschlag");
    expect(einverstaendnisTexte("apotheke").person).toBe("Name");
    expect(einverstaendnisTexte("apotheke").wo).toBe("digital im Portal");
    expect(einverstaendnisTexte("apotheke").gegenzeichnung).toBe("Gegenzeichnung der Apotheke");
    expect(einverstaendnisTexte("pflege").gegenzeichnung).toBe("Gegenzeichnung des Pflegedienstes");
    expect(einverstaendnisTexte("optik").link).toBe("persönlicher Link des Fachgeschäfts");
    for (const fach of ["zahn", "ortho", "physio"]) {
      expect(einverstaendnisTexte(fach).wo, fach).toBe("digital auf dem Behandlungsweg");
      expect(einverstaendnisTexte(fach).gegenzeichnung, fach).toBe("Gegenzeichnung der Praxis");
      expect(einverstaendnisTexte(fach).link, fach).toBe("persönlicher Link der Praxis");
    }
    expect(einverstaendnisTexte("hebamme").hinweis).toContain("die Wahl der Frau");
    for (const fach of ["physio", "optik", "klinik", "apotheke", "pflege", "hebamme"]) expect(einverstaendnisTexte(fach).hinweis, fach).not.toContain("IGeL");
    for (const fach of ["ortho", "physio", "optik", "hausarzt", null]) expect(einverstaendnisTexte(fach).hinweis, String(fach)).not.toMatch(/Mehrkosten- bzw\.|Heil- und Kostenplan/);
    istPdf(await buildAgreementPdf({ ...AGREEMENT, practiceName: "Optik am Markt", patientBirthDate: null, text: "Ich habe die Möglichkeiten gesehen.", kasse: 0, eigen: 200, signedAt: "12.11.2026", signedName: "Erika Muster", fach: "optik" }));
  });

  it("Blatt zum Unterschreiben: GKV und PKV, mit und ohne digitale Bestätigung", async () => {
    const gkv = await buildAgreementPdf({ ...AGREEMENT, kasse: 300, eigen: 500, privat: false, signedAt: "12.11.2026, 10:00", signedName: "Erika Muster" });
    istPdf(gkv);
    expect(seiten(gkv)).toBe(1);
    const pkv = await buildAgreementPdf({ ...AGREEMENT, kasse: 0, eigen: 800, privat: true, signedAt: "12.11.2026, 10:00", signedName: "Erika Muster" });
    istPdf(pkv);
    expect(seiten(pkv)).toBe(1);
    // Ohne digitale Bestätigung (agreedAt fehlt): nur das Blatt zum Unterschreiben auf Papier
    const ohne = await buildAgreementPdf({ ...AGREEMENT, kasse: 300, eigen: 500, signedAt: null, signedName: null });
    istPdf(ohne);
    expect(seiten(ohne)).toBe(1);
  });

  it("Blatt zum Unterschreiben: Felder als Linien, Kasse in Papier-2, kein Salbei, Texte aus Paket 3 unverändert", async () => {
    const gkv = await buildAgreementPdf({ ...AGREEMENT, kasse: 300, eigen: 500, privat: false, signedAt: "12.11.2026, 10:00", signedName: "Erika Muster" });
    const text = textAus(gkv);
    expect(text).not.toMatch(/_{5,}/);
    expect(text).toContain("Ort, Datum");
    expect(text).toContain("Unterschrift Patient/in");
    expect(text).toContain("Gegenzeichnung der Praxis");
    expect(text).toContain("Kosteninformation digital bestätigt am 12.11.2026, 10:00 von Erika Muster.");
    expect(text).toContain("Kasse zahlt voraussichtlich 300 €  ·  Eigenanteil voraussichtlich 500 €");
    const roh = entpacken(gkv);
    expect(linien08(roh).length).toBe(3);
    expect(roh).toContain(rg(PDF_FARBEN.papier2));
    expect(roh).not.toContain(rg(PDF_FARBEN.salbei));
    const pkv = await buildAgreementPdf({ ...AGREEMENT, kasse: 0, eigen: 800, privat: true, signedAt: null, signedName: null });
    expect(textAus(pkv)).toContain("Gesamtbetrag voraussichtlich 800 €. Die Erstattung hängt von Ihrem Tarif ab.");
    expect(entpacken(pkv)).not.toContain(rg(PDF_FARBEN.papier2));
  });

  it("Begleitbrief: kein Praxiskopf, aber ein gültiges Dokument mit einer Seite und einer Unterschriftslinie", async () => {
    const pdf = await buildErstattungsbriefPdf(BRIEF);
    istPdf(pdf);
    expect(seiten(pdf)).toBe(1);
    const text = textAus(pdf);
    expect(text).not.toMatch(/_{5,}/);
    expect(text).toContain("Mit freundlichen Grüßen");
    const linien = linien08(entpacken(pdf));
    expect(linien.length).toBe(1);
    expect(linien[0][2] - linien[0][0]).toBeCloseTo((595.28 - 71 - 57) * 0.45, 1);
  });

  it("Kostenübersicht: Ausfüllzeile statt Unterstrichen", async () => {
    const pdf = await buildKostenuebersichtPdf(KOSTENUEBERSICHT());
    const text = textAus(pdf);
    expect(text).toContain("Name der versicherten Person:");
    expect(text).not.toMatch(/_{5,}/);
    expect(linien08(entpacken(pdf)).length).toBe(1);
  });
});
