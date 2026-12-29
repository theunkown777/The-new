import fs from "fs";
import path from "path";
import PDFDocument from "pdfkit";
import { PassThrough } from "stream";
import { REPORT_TYPE_LABELS } from "@/lib/reportLabels";
import type { Brief } from "@/lib/erstattungsbrief";
import { fachWoerter, vereinbarungFuer } from "@/lib/fachprofile";
import { fachText } from "@/lib/fachText";

// ---------------------------------------------------------------- aus einem Guss --
// Alle PDFs teilen Kopf und Fuß: Praxisname in Bordeaux, darunter ggf. Stammdaten, Titel und Datum, eine Haarlinie;
// unten auf jeder Seite eine Hinweiszeile und die Seitenzahl. Alle Blätter sind A4.
// Schrift: Open Sans (Text) und Cormorant Garamond (Kopf), eingebettet aus lib/pdfSchriften. So stehen auch Namen
// wie „Şeyma Kılıç-Łukaszewska“ richtig da. Patientennamen stehen nie in den Metadaten (Title/Author) des Dokuments.

/** Farben der PDFs (wie in der App: Bordeaux, Tinte, Papier-2, Haarlinie). salbei bleibt als Wert, wird im PDF nicht mehr benutzt. */
export const PDF_FARBEN = { bordeaux: "#5A1D1D", tinte: "#24201F", tinte2: "#5E5650", linie: "#DCD2C6", papier2: "#ECE5DC", salbei: "#557350" } as const;

/** Namen, unter denen die Schriften im Dokument angemeldet werden (schriftenAnmelden). */
export const SCHRIFT = { text: "Sorrida-Text", fett: "Sorrida-Fett", titel: "Sorrida-Titel" } as const;

/** Ordner mit den eingebetteten Schriften. next.config.js (outputFileTracingIncludes) und das Dockerfile nehmen ihn mit. */
export const PDF_SCHRIFT_ORDNER = path.join(process.cwd(), "lib", "pdfSchriften");

const SCHRIFT_DATEIEN: Record<keyof typeof SCHRIFT, string> = {
  text: "OpenSans-Regular.ttf",
  fett: "OpenSans-SemiBold.ttf",
  titel: "CormorantGaramond-Medium.ttf",
};
/** Rückfall, wenn die Schriftdateien fehlen: Standardschriften von pdfkit (nur westeuropäische Zeichen). */
const SCHRIFT_RUECKFALL: Record<keyof typeof SCHRIFT, string> = { text: "Helvetica", fett: "Helvetica-Bold", titel: "Helvetica-Bold" };

/** Schriftdateien, einmal je Prozess gelesen. null = fehlen (Rückfall auf die Standardschrift). */
let schriftDaten: Record<keyof typeof SCHRIFT, Buffer> | null | undefined;

function schriftenLesen(): Record<keyof typeof SCHRIFT, Buffer> | null {
  if (schriftDaten !== undefined) return schriftDaten;
  try {
    schriftDaten = {
      text: fs.readFileSync(path.join(PDF_SCHRIFT_ORDNER, SCHRIFT_DATEIEN.text)),
      fett: fs.readFileSync(path.join(PDF_SCHRIFT_ORDNER, SCHRIFT_DATEIEN.fett)),
      titel: fs.readFileSync(path.join(PDF_SCHRIFT_ORDNER, SCHRIFT_DATEIEN.titel)),
    };
  } catch {
    console.error("PDF-Schriften fehlen in lib/pdfSchriften; Standardschrift genutzt");
    schriftDaten = null;
  }
  return schriftDaten;
}

type Doc = InstanceType<typeof PDFDocument>;

/** Schriften im Dokument anmelden (SCHRIFT.text, .fett, .titel) und die Textschrift wählen. */
export function schriftenAnmelden(doc: Doc): void {
  const daten = schriftenLesen();
  for (const art of Object.keys(SCHRIFT) as (keyof typeof SCHRIFT)[]) {
    if (daten) doc.registerFont(SCHRIFT[art], daten[art]);
    else doc.registerFont(SCHRIFT[art], SCHRIFT_RUECKFALL[art]);
  }
  doc.font(SCHRIFT.text);
}

/** Dokument anlegen (A4, Schriften angemeldet) und die Ausgabe einsammeln. Seiten bleiben im Speicher, bis der Fuß gesetzt ist. */
function pdfStart(optionen: ConstructorParameters<typeof PDFDocument>[0]): { doc: Doc; fertig: () => Promise<Buffer> } {
  const doc = new PDFDocument({ size: "A4", ...optionen, bufferPages: true });
  schriftenAnmelden(doc);
  const stream = new PassThrough();
  const chunks: Buffer[] = [];
  doc.pipe(stream);
  stream.on("data", (chunk) => chunks.push(chunk as Buffer));
  return {
    doc,
    fertig: () => {
      doc.end();
      return new Promise<Buffer>((resolve, reject) => {
        stream.on("end", () => resolve(Buffer.concat(chunks)));
        stream.on("error", reject);
      });
    },
  };
}

/** Breite des Schreibbereichs (Seite ohne linken und rechten Rand). */
const inhaltBreite = (doc: Doc) => doc.page.width - doc.page.margins.left - doc.page.margins.right;

/** Gemeinsamer Kopf: Praxisname, ggf. Stammdaten, Titel des Dokuments, ggf. Datum; darunter eine Haarlinie. */
export function pdfKopf(doc: Doc, a: { praxis: string; zeilen?: string[]; titel?: string; datum?: string | null }): void {
  const links = doc.page.margins.left;
  const breite = inhaltBreite(doc);
  doc.fontSize(18).font(SCHRIFT.titel).fillColor(PDF_FARBEN.bordeaux).text(a.praxis, links, doc.y, { width: breite });
  if (a.zeilen?.length) doc.fontSize(9).font(SCHRIFT.text).fillColor(PDF_FARBEN.tinte2).text(a.zeilen.join(" · "), { width: breite });
  if (a.titel) {
    doc.moveDown(0.3);
    doc.fontSize(14).font(SCHRIFT.titel).fillColor(PDF_FARBEN.tinte).text(a.titel, { width: breite });
  }
  if (a.datum) doc.fontSize(9).font(SCHRIFT.text).fillColor(PDF_FARBEN.tinte2).text(a.datum, { width: breite });
  const y = doc.y + 7;
  doc.save().moveTo(links, y).lineTo(links + breite, y).lineWidth(0.6).strokeColor(PDF_FARBEN.linie).stroke().restore();
  doc.y = y + 9;
  doc.x = links;
  doc.font(SCHRIFT.text).fontSize(10).fillColor(PDF_FARBEN.tinte);
}

/** Überschrift eines Abschnitts: halbfett in Bordeaux, danach wieder Text in Tinte. */
export function pdfAbschnitt(doc: Doc, titel: string): void {
  doc.moveDown(0.9);
  doc.fontSize(11).font(SCHRIFT.fett).fillColor(PDF_FARBEN.bordeaux).text(titel);
  doc.moveDown(0.3);
  doc.font(SCHRIFT.text).fillColor(PDF_FARBEN.tinte).fontSize(10);
}

/**
 * Felder zum Unterschreiben: echte Linien (0,8 pt, Tinte) mit Platz zum Schreiben darüber und der Beschriftung
 * klein darunter. Mehrere Felder stehen nebeneinander (24 pt Abstand); anteil = Anteil der Zeilenbreite für alle Felder.
 * Ist auf der Seite zu wenig Platz, beginnt eine neue Seite, damit Linie und Beschriftung zusammenbleiben.
 */
export function unterschriftsFelder(doc: Doc, beschriftungen: string[], opt: { anteil?: number } = {}): void {
  const links = doc.page.margins.left;
  const abstand = 24;
  const n = Math.max(beschriftungen.length, 1);
  const feld = (inhaltBreite(doc) * (opt.anteil ?? 1) - abstand * (n - 1)) / n;
  if (doc.y + 60 > doc.page.height - doc.page.margins.bottom) doc.addPage();
  const linie = doc.y + 34;
  doc.save().lineWidth(0.8).strokeColor(PDF_FARBEN.tinte);
  beschriftungen.forEach((_, i) => {
    const x = links + i * (feld + abstand);
    doc.moveTo(x, linie).lineTo(x + feld, linie);
  });
  doc.stroke().restore();
  doc.font(SCHRIFT.text).fontSize(8).fillColor(PDF_FARBEN.tinte2);
  let unten = linie;
  beschriftungen.forEach((b, i) => {
    doc.text(b, links + i * (feld + abstand), linie + 4, { width: feld });
    unten = Math.max(unten, doc.y);
  });
  doc.x = links;
  doc.y = unten;
  doc.fontSize(10).fillColor(PDF_FARBEN.tinte);
}

/** Zeile zum Ausfüllen von Hand: „Beschriftung:“ und dahinter eine Linie bis zum rechten Rand. */
export function ausfuellZeile(doc: Doc, beschriftung: string): void {
  const links = doc.page.margins.left;
  const rechts = links + inhaltBreite(doc);
  const etikett = `${beschriftung}:`;
  doc.font(SCHRIFT.text).fillColor(PDF_FARBEN.tinte);
  const y = doc.y + 8;
  const hoehe = doc.currentLineHeight(true);
  doc.text(etikett, links, y, { lineBreak: false });
  const linie = y + hoehe - 1;
  doc.save().moveTo(links + doc.widthOfString(etikett) + 6, linie).lineTo(rechts, linie).lineWidth(0.8).strokeColor(PDF_FARBEN.tinte).stroke().restore();
  doc.x = links;
  doc.y = y + hoehe + 2;
}

/**
 * Balken „Kasse und Eigenanteil“ über die Zeilenbreite: Kassenanteil in Papier-2 mit feinem Bordeaux-Rand, Eigenanteil
 * in Bordeaux. kasse = 0 (z. B. privat versichert) ergibt einen Bordeaux-Balken. Danach steht doc.y unter dem Balken.
 */
export function kasseBalken(doc: Doc, kasse: number, eigen: number): void {
  const x = doc.page.margins.left, y = doc.y, w = inhaltBreite(doc), h = 10;
  const total = Math.max(kasse + eigen, 1);
  const wk = Math.min(Math.max(kasse, 0) / total, 1) * w;
  if (wk < w) doc.rect(x + wk, y, w - wk, h).fill(PDF_FARBEN.bordeaux);
  if (wk > 0) doc.save().rect(x + 0.25, y + 0.25, wk - 0.5, h - 0.5).lineWidth(0.5).fillAndStroke(PDF_FARBEN.papier2, PDF_FARBEN.bordeaux).restore();
  doc.x = x;
  doc.y = y + h + 6;
  doc.fillColor(PDF_FARBEN.tinte);
}

/**
 * Gemeinsamer Fuß auf jeder Seite: Haarlinie, links eine Hinweiszeile (einzeilig, gekürzt), rechts die Seitenzahl.
 * Ganz am Ende aufrufen, wenn alle Seiten stehen.
 */
export function pdfFuss(doc: Doc, hinweis = ""): number {
  const bereich = doc.bufferedPageRange();
  for (let i = 0; i < bereich.count; i++) {
    doc.switchToPage(bereich.start + i);
    const links = doc.page.margins.left;
    const breite = inhaltBreite(doc);
    // Im unteren Rand schreiben, ohne dass pdfkit dafür eine neue Seite beginnt.
    const unten = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const y = doc.page.height - 36;
    doc.save().moveTo(links, y - 6).lineTo(links + breite, y - 6).lineWidth(0.6).strokeColor(PDF_FARBEN.linie).stroke().restore();
    doc.font(SCHRIFT.text).fontSize(8).fillColor(PDF_FARBEN.tinte2);
    if (hinweis) doc.text(hinweis, links, y, { width: breite - 90, lineBreak: false, ellipsis: true });
    doc.text(`Seite ${i + 1} von ${bereich.count}`, links, y, { width: breite, align: "right", lineBreak: false });
    doc.page.margins.bottom = unten;
  }
  return bereich.count;
}

interface ReportPdfInput {
  practiceName: string;
  authorName: string;
  patientName: string;
  patientBirthDate: string | null;
  reportType: string;
  treatmentDate: string | null;
  createdAt: string;
  text: string;
}

export async function buildReportPdf(input: ReportPdfInput): Promise<Buffer> {
  const dokument = REPORT_TYPE_LABELS[input.reportType] ?? input.reportType;
  // Titel ohne Patientennamen: die Metadaten sieht man in Dateilisten und Vorschauen.
  const { doc, fertig } = pdfStart({ margin: 56, info: { Title: dokument } });

  pdfKopf(doc, { praxis: input.practiceName, titel: dokument });
  doc.moveDown(0.4);

  doc.fillColor(PDF_FARBEN.tinte).fontSize(10);
  doc.text(`Patient: ${input.patientName}`);
  if (input.patientBirthDate) doc.text(`Geburtsdatum: ${input.patientBirthDate}`);
  if (input.treatmentDate) doc.text(`Behandlungsdatum: ${input.treatmentDate}`);
  doc.text(`Erstellt am: ${input.createdAt}`);
  doc.text(`Verfasst von: ${input.authorName}`);
  doc.moveDown(1.5);

  doc.fontSize(11).font(SCHRIFT.text).text(input.text, { align: "left", lineGap: 4 });

  pdfFuss(doc, `${input.practiceName} · ${dokument}`);
  return await fertig();
}

interface AgreementPdfInput {
  practiceName: string;
  patientName: string;
  patientBirthDate: string | null;
  proposalDate: string;
  text: string;
  /** Was die gesetzliche Kasse voraussichtlich übernimmt (PKV: 0) */
  kasse: number;
  /** Betrag, den die Praxis berechnet (PKV: Gesamtbetrag) */
  eigen: number;
  /** Privat versichert: nur der Gesamtbetrag, die Erstattung hängt vom Tarif ab */
  privat?: boolean;
  /** Digitale Bestätigung der Kosteninformation; fehlt sie, ist das Blatt nur zum Unterschreiben auf Papier */
  signedAt?: string | null;
  signedName?: string | null;
  /** Nur ältere Einträge: Bild aus der früheren Zeichenfläche */
  signaturePng: Buffer | null;
  /** Vermerk zur Geburtsdatum-Prüfung im Portal (lib/portalPruefung.ts, pruefVermerk) */
  pruefung?: string | null;
  /** Fach der Praxis: bestimmt Titel, Personenwort und welche schriftliche Vereinbarung gemeint ist */
  fach?: string | null;
}

/** Feste Texte des Blatts „Kosteninformation“ (zum Unterschreiben auf Papier) mit den Wörtern des Fachs (lib/fachprofile.ts). */
export function einverstaendnisTexte(fach: string | null | undefined) {
  const w = fachWoerter(fach);
  const person = w.person.startsWith("Patient") ? "Patient/in" : null;
  return {
    titel: `Kosteninformation zum ${w.vorschlag}`,
    /** Wo digital bestätigt wurde: „Behandlungsweg“ heißt das Portal nur, wo behandelt wird (sonst „Ihre Übersicht“). */
    wo: w.abschluss === "Behandlung" ? "digital auf dem Behandlungsweg" : "digital im Portal",
    gegenzeichnung: fachText("Gegenzeichnung der Praxis", fach),
    link: fachText("persönlicher Link der Praxis", fach),
    person: person ?? "Name",
    unterschrift: person ? `Unterschrift ${person}` : "Unterschrift",
    hinweis: `Die digitale Bestätigung dokumentiert die Kosteninformation und die Wahl ${w.desPerson}. Sie ist keine Unterschrift und ersetzt nicht die schriftliche ${vereinbarungFuer(fach)}, die ${w.vorAbschluss} auf Papier unterschrieben wird. Bitte prüfen Sie, ob dieses Blatt dafür alle nötigen Angaben enthält.`,
  };
}

/**
 * Blatt „Kosteninformation“ zum Unterschreiben auf Papier, mit Zeile für die Gegenzeichnung der Praxis. Hat der
 * Patient seine Wahl schon digital bestätigt, steht das mit drauf. Die Unterschrift auf Papier leistet er in der Praxis.
 */
export async function buildAgreementPdf(input: AgreementPdfInput): Promise<Buffer> {
  const t = einverstaendnisTexte(input.fach);
  const { doc, fertig } = pdfStart({ margin: 56, info: { Title: t.titel } });
  const eur = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;

  pdfKopf(doc, { praxis: input.practiceName, titel: t.titel });
  doc.moveDown(0.4);
  doc.fillColor(PDF_FARBEN.tinte).fontSize(10);
  doc.text(`${t.person}: ${input.patientName}${input.patientBirthDate ? `, geb. ${input.patientBirthDate}` : ""}`);
  doc.text(`Vorschlag vom: ${input.proposalDate}`);
  doc.moveDown(1);
  doc.fontSize(11).text(input.text, { lineGap: 4 });
  doc.moveDown(1);
  if (input.privat) {
    // Privat versichert: nur der Gesamtbetrag, den die Praxis berechnet (ein Bordeaux-Balken). Eine Erstattung ist kein Teil davon.
    kasseBalken(doc, 0, input.eigen);
    doc.fontSize(10).text(`Gesamtbetrag voraussichtlich ${eur(input.eigen)}. Die Erstattung hängt von Ihrem Tarif ab.`);
  } else {
    // Kasse zuerst (Papier-2), dann Eigenanteil (Bordeaux)
    kasseBalken(doc, input.kasse, input.eigen);
    doc.fontSize(10).text(`Kasse zahlt voraussichtlich ${eur(input.kasse)}  ·  Eigenanteil voraussichtlich ${eur(input.eigen)}`);
  }
  doc.moveDown(2);
  if (input.signedAt) {
    doc.text(`Kosteninformation digital bestätigt am ${input.signedAt} von ${input.signedName ?? "unbekannt"}.`);
    if (input.pruefung) doc.fontSize(9).fillColor(PDF_FARBEN.tinte2).text(`Identität: ${t.link}. ${input.pruefung}.`).fillColor(PDF_FARBEN.tinte).fontSize(10);
  }
  if (input.signaturePng) {
    // Nur ältere Einträge: Bild aus der früheren Zeichenfläche
    doc.fontSize(9).fillColor(PDF_FARBEN.tinte2).text("Gezeichnet (frühere Version)").fillColor(PDF_FARBEN.tinte).fontSize(10);
    const sx = doc.page.margins.left, sy = doc.y + 6;
    doc.image(input.signaturePng, sx, sy, { fit: [220, 80] });
    doc.y = sy + 86;
    doc.x = sx;
  }
  doc.moveDown(1.5);
  doc.text("Mit meiner Unterschrift bestätige ich die oben genannte Wahl und die voraussichtlichen Kosten.");
  unterschriftsFelder(doc, ["Ort, Datum", t.unterschrift]);
  unterschriftsFelder(doc, [t.gegenzeichnung], { anteil: 0.5 });
  doc.moveDown(2);
  doc.fontSize(8).fillColor(PDF_FARBEN.tinte2).text(t.hinweis);
  pdfFuss(doc, `${input.practiceName} · ${t.titel}`);
  return await fertig();
}

export interface KosteninfoPdfInput {
  practiceName: string;
  patientName: string;
  patientBirthDate: string | null;
  proposalDate: string;
  status: string;
  /** Befunde mit allen gezeigten Optionen und dem Betrag, den die Praxis berechnet (wort: „Eigenanteil“ bzw. „Gesamtbetrag“). */
  punkte: {
    wo: string;
    titel: string;
    optionen: {
      name: string;
      art: string;
      /** Betrag ohne „ca.“; leer, wenn kein Preis hinterlegt ist und nur die gesetzliche Zuzahlung anfällt. */
      eigen: string;
      /** Gesetzliche Zuzahlung, für 2026 gerechnet: der höhere Betrag, z. B. „bei erster Behandlung ab 1.1.2027 …“. */
      eigenSpaeter?: string;
      wort?: string;
      markierung: string;
      aufpreis?: string;
      einordnung?: string;
    }[];
  }[];
  /** „Berechnet am … nach den heutigen Regeln und Preisen der Praxis. …“: Die Beträge entstehen beim Erstellen neu. */
  berechnetHinweis?: string;
  summe: string;
  summeHinweis: string;
  /** Dieselbe Summe bei erster Behandlung ab 1.1.2027 (zuzahlungSummeText); leer = nichts */
  summeSpaeter?: string;
  /** Gesetzliche Zuzahlung am Jahreswechsel: welcher Tag zählt und wofür die Beträge gelten; leer = nichts */
  zuzahlungHinweis?: string | null;
  /** „Falls Ihr Tarif … erstattet …“ bzw. Hinweis auf den Tarif; leer = nichts */
  erstattungHinweis?: string | null;
  /** Verlauf: was wann passiert ist (Link erzeugt, geöffnet, Rückmeldung, Unterschrift). */
  verlauf: { was: string; wann: string }[];
  patientWahl: string | null;
  patientNotiz: string | null;
  signed: { at: string; name: string; text: string; png: Buffer | null; pruefung?: string | null } | null;
  erstelltAm: string;
  erstelltVon: string;
}

/**
 * Nachweis „Kosteninformation“ für die Karteikarte: welche Möglichkeiten mit welchem Eigenanteil gezeigt wurden,
 * wann der Patient sie gesehen und was er gewählt hat. Dokumentiert die Information in Textform (§ 630c Abs. 3 BGB);
 * ersetzt weder das Aufklärungsgespräch noch den Heil- und Kostenplan oder die schriftliche Vereinbarung.
 */
export async function buildKosteninfoPdf(input: KosteninfoPdfInput): Promise<Buffer> {
  const { doc, fertig } = pdfStart({ margin: 56, info: { Title: "Kosteninformation" } });
  const breite = inhaltBreite(doc);

  pdfKopf(doc, { praxis: input.practiceName, titel: "Kosteninformation zum Behandlungsvorschlag (Nachweis für die Akte)" });
  doc.moveDown(0.3);
  doc.fillColor(PDF_FARBEN.tinte).fontSize(10);
  doc.text(`Patient/in: ${input.patientName}${input.patientBirthDate ? `, geb. ${input.patientBirthDate}` : ""}`);
  doc.text(`Vorschlag vom: ${input.proposalDate}  ·  Stand: ${input.status}`);

  pdfAbschnitt(doc, "Gezeigte Möglichkeiten und Beträge");
  for (const p of input.punkte) {
    doc.font(SCHRIFT.fett).text(`${p.wo}: ${p.titel}`, { width: breite });
    doc.font(SCHRIFT.text);
    for (const o of p.optionen) {
      const betrag = `${o.wort ?? "Eigenanteil"} ${o.eigen ? `ca. ${o.eigen}` : "gesetzliche Zuzahlung"}${o.eigenSpaeter ? `, ${o.eigenSpaeter}` : ""}`;
      doc.text(`   ${o.name} (${o.art}): ${betrag}${o.aufpreis ? ` · ${o.aufpreis}` : ""}${o.markierung ? `   ${o.markierung}` : ""}`, { width: breite });
      // Neutraler Satz zur Einordnung, wie in Kostenübersicht, Schreiben und Patientenansicht
      if (o.einordnung) doc.text(`      ${o.einordnung}`, { width: breite });
    }
    doc.moveDown(0.4);
  }
  doc.font(SCHRIFT.fett).text(`${input.summeHinweis}: ca. ${input.summe}`);
  doc.font(SCHRIFT.text);
  if (input.summeSpaeter) doc.text(input.summeSpaeter, { width: breite });
  if (input.zuzahlungHinweis) doc.text(input.zuzahlungHinweis, { width: breite });
  if (input.erstattungHinweis) doc.text(input.erstattungHinweis, { width: breite });
  if (input.berechnetHinweis) doc.fontSize(9).fillColor(PDF_FARBEN.tinte2).text(input.berechnetHinweis, { width: breite }).fillColor(PDF_FARBEN.tinte).fontSize(10);

  pdfAbschnitt(doc, "Verlauf");
  if (!input.verlauf.length) doc.text("Der Vorschlag wurde noch nicht an den Patienten gegeben.");
  for (const v of input.verlauf) doc.text(`${v.wann}   ${v.was}`, { width: breite });
  if (input.patientWahl) {
    doc.moveDown(0.4);
    doc.text(`Wahl des Patienten: ${input.patientWahl}`, { width: breite });
  }
  if (input.patientNotiz) doc.text(`Nachricht des Patienten: „${input.patientNotiz}“`, { width: breite });

  if (input.signed) {
    pdfAbschnitt(doc, "Digital bestätigte Kosteninformation");
    doc.text(input.signed.text, { width: breite, lineGap: 2 });
    doc.moveDown(0.5);
    doc.text(`Kosteninformation digital bestätigt am ${input.signed.at} von ${input.signed.name}.`);
    if (input.signed.pruefung) doc.text(`Identität: persönlicher Link der Praxis. ${input.signed.pruefung}.`);
    if (input.signed.png) {
      if (doc.y > doc.page.height - 170) doc.addPage();
      doc.fontSize(9).fillColor(PDF_FARBEN.tinte2).text("Gezeichnet (frühere Version)").fillColor(PDF_FARBEN.tinte).fontSize(10);
      const sx = doc.page.margins.left, sy = doc.y + 6;
      doc.image(input.signed.png, sx, sy, { fit: [200, 70] });
      doc.y = sy + 76;
      doc.x = sx;
    }
  }

  doc.moveDown(1.2);
  doc.fontSize(8).fillColor(PDF_FARBEN.tinte2).text(
    `Erstellt am ${input.erstelltAm} von ${input.erstelltVon} mit Sorrida. Alle Beträge sind Schätzungen. Verbindlich sind der Kostenplan bzw. die schriftliche Vereinbarung vor der Behandlung. Dieses Blatt dokumentiert die Kosteninformation in Textform; es ersetzt nicht das Aufklärungsgespräch.`,
    { width: breite },
  );
  pdfFuss(doc, `${input.practiceName} · Kosteninformation zum Behandlungsvorschlag`);
  return await fertig();
}

/**
 * Begleitbrief für die Versicherung (lib/erstattungsbrief.ts): Brief im Namen des Patienten,
 * A4, Anschrift im Fensterbereich. Der Text kommt fertig und druckbar aus briefText().
 */
export async function buildErstattungsbriefPdf(b: Brief): Promise<Buffer> {
  const { doc, fertig } = pdfStart({ margins: { top: 56, bottom: 62, left: 71, right: 57 }, info: { Title: b.betreff } });
  const links = doc.page.margins.left;
  const breite = doc.page.width - links - doc.page.margins.right;
  const platz = (hoehe: number) => {
    if (doc.y + hoehe > doc.page.height - doc.page.margins.bottom) doc.addPage();
  };

  // Absender oben, klein als Zeile über der Anschrift (für Fensterumschläge)
  doc.font(SCHRIFT.text).fontSize(10).fillColor(PDF_FARBEN.tinte);
  for (const z of b.absender) doc.text(z, links, doc.y, { width: breite });
  doc.y = Math.max(doc.y + 18, 128);
  doc.fontSize(7.5).fillColor(PDF_FARBEN.tinte2).text(b.absender.join(" · "), links, doc.y, { width: 240, lineBreak: false, ellipsis: true });
  doc.moveDown(0.6);
  doc.fontSize(11).fillColor(PDF_FARBEN.tinte);
  for (const z of b.empfaenger) doc.text(z, links, doc.y, { width: 240 });
  doc.y = Math.max(doc.y + 24, 250);
  doc.text(b.ortDatum, links, doc.y, { width: breite, align: "right" });
  doc.moveDown(1.2);

  doc.font(SCHRIFT.fett).text(b.betreff, links, doc.y, { width: breite });
  doc.font(SCHRIFT.text).fontSize(10);
  for (const z of b.bezugszeilen) doc.text(z, { width: breite });
  doc.moveDown(1.2);

  doc.fontSize(11).text(b.anrede, { width: breite });
  doc.moveDown(0.7);
  for (const a of b.einleitung) {
    doc.text(a, { width: breite, lineGap: 2.5, align: "left" });
    doc.moveDown(0.7);
  }
  for (const p of b.posten) {
    platz(doc.heightOfString(p.titel, { width: breite }) + 30);
    doc.font(SCHRIFT.fett).text(p.titel, links, doc.y, { width: breite, lineGap: 2 });
    doc.font(SCHRIFT.text).text(p.text, links + 14, doc.y, { width: breite - 14, lineGap: 2.5 });
    doc.x = links;
    doc.moveDown(0.6);
  }
  doc.moveDown(0.3);
  for (const a of b.schluss) {
    platz(40);
    doc.text(a, links, doc.y, { width: breite, lineGap: 2.5 });
    doc.moveDown(0.7);
  }
  platz(120);
  doc.moveDown(0.4);
  doc.text(b.gruss, links, doc.y, { width: breite });
  unterschriftsFelder(doc, [b.unterschrift], { anteil: 0.45 });
  doc.moveDown(1.5);
  doc.fontSize(8).fillColor(PDF_FARBEN.tinte2).text(b.fusszeile, { width: breite });
  // Der Brief geht im Namen des Patienten hinaus: kein Praxiskopf, im Fuß nur Betreff und Seitenzahl.
  pdfFuss(doc, b.betreff);
  return await fertig();
}

/**
 * Kostenübersicht für die Patientin oder den Patienten (lib/kostenuebersicht.ts): dieselben Möglichkeiten und Beträge
 * wie in der Patientenansicht, zum Speichern und Einreichen. Ohne Geburtsdatum, Versichertennummer und Praxiszahlen.
 */
export async function buildKostenuebersichtPdf(k: import("@/lib/kostenuebersicht").Kostenuebersicht): Promise<Buffer> {
  const { doc, fertig } = pdfStart({ margin: 56, info: { Title: k.titel, Author: k.praxis } });
  const links = doc.page.margins.left;
  const breite = inhaltBreite(doc);
  const platz = (hoehe: number) => {
    if (doc.y + hoehe > doc.page.height - doc.page.margins.bottom) doc.addPage();
  };

  pdfKopf(doc, { praxis: k.praxis, zeilen: k.praxisZeilen, titel: `${k.titel} (unverbindliche Schätzung)` });
  doc.fillColor(PDF_FARBEN.tinte).fontSize(10);
  doc.text(`Erstellt am: ${k.datum}`);
  ausfuellZeile(doc, "Name der versicherten Person");
  doc.moveDown(0.8);

  for (const p of k.positionen) {
    platz(60);
    doc.font(SCHRIFT.fett).fontSize(10.5).fillColor(PDF_FARBEN.tinte).text(`${p.wo}: ${p.titel}`, links, doc.y, { width: breite });
    doc.font(SCHRIFT.text).fontSize(10);
    for (const o of p.optionen) {
      platz(34);
      doc.font(o.markierung ? SCHRIFT.fett : SCHRIFT.text).text(`${o.name}${o.markierung ? `  (${o.markierung})` : ""}`, links + 12, doc.y, { width: breite - 12 });
      doc.font(SCHRIFT.text).fillColor(PDF_FARBEN.tinte2);
      const teile = [o.art, o.gesamt ? `Gesamt ${o.gesamt}` : "", o.kasse, `${k.eigenWort} ${o.eigen}`, o.eigenSpaeter, o.zusatz].filter(Boolean);
      doc.text(teile.join("  ·  "), links + 12, doc.y, { width: breite - 12 });
      // Aufpreis gegenüber der Kassen- bzw. Basisleistung und ein neutraler Satz zur Einordnung (lib/kostenuebersicht.ts)
      if (o.aufpreis) doc.fillColor(PDF_FARBEN.tinte).text(o.aufpreis, links + 12, doc.y, { width: breite - 12 });
      if (o.einordnung) doc.fillColor(PDF_FARBEN.tinte2).text(o.einordnung, links + 12, doc.y, { width: breite - 12 });
      doc.fillColor(PDF_FARBEN.tinte);
      doc.moveDown(0.25);
    }
    if (p.abgewaehlt) doc.fillColor(PDF_FARBEN.tinte2).text("Von Ihnen nicht gewünscht.", links + 12, doc.y, { width: breite - 12 }).fillColor(PDF_FARBEN.tinte);
    doc.x = links;
    doc.moveDown(0.5);
  }

  platz(70);
  doc.moveDown(0.3);
  doc.font(SCHRIFT.fett).fontSize(11).text(`${k.summeText}: ${k.summe}`, links, doc.y, { width: breite });
  doc.font(SCHRIFT.text).fontSize(10);
  if (k.summeSpaeter) doc.text(k.summeSpaeter, { width: breite });
  if (k.kasseText) doc.text(`${k.kasseText}: ${k.kasseSumme}`, { width: breite });
  if (k.zusatzSumme) doc.text(`${k.zusatzText} ${k.zusatzSumme}`, { width: breite });
  if (k.zuzahlung) {
    doc.moveDown(0.6);
    platz(60);
    doc.text(k.zuzahlung, links, doc.y, { width: breite, lineGap: 1.5 });
  }
  doc.moveDown(1);
  platz(80);
  doc.fontSize(9).fillColor(PDF_FARBEN.tinte2).text(k.hinweis, { width: breite, lineGap: 1.5 });
  doc.moveDown(0.5);
  doc.font(SCHRIFT.fett).text(k.einreichen, { width: breite, lineGap: 1.5 });
  doc.font(SCHRIFT.text).moveDown(0.8);
  doc.fontSize(8).fillColor(PDF_FARBEN.tinte2).text(k.fuss, { width: breite });
  pdfFuss(doc, `${k.praxis} · Kostenübersicht, unverbindliche Schätzung`);
  return await fertig();
}
