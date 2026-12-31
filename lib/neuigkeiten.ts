// „Neu in Sorrida“ (/neu): was zuletzt dazugekommen ist, kurz und sachlich. Jeder Eintrag beschreibt etwas, das es
// in der Anwendung wirklich gibt: Datum, Titel, zwei Sätze, für wen. Keine Ankündigungen, keine Wertungen.
// Neue Einträge oben anfügen; die Seite sortiert nach Datum (neueste zuerst).

export type Neuigkeit = {
  /** Kalendertag im Format JJJJ-MM-TT. */
  datum: string;
  titel: string;
  /** Genau zwei Sätze. */
  text: string;
  fuerWen: string;
  /** Öffentliche Seite, auf der man es ansehen kann (nur wenn es eine gibt). */
  link?: { href: string; name: string };
};

export const NEUIGKEITEN: Neuigkeit[] = [
  {
    datum: "2026-12-31",
    titel: "Zahl der verordneten Behandlungen im Vorschlag wählbar",
    text: "Bei Behandlungen auf Verordnung trägt die Praxis im Vorschlag ein, wie viele Einheiten oder Behandlungen auf der Verordnung stehen; voreingestellt bleiben sechs in der Physiotherapie und Podologie und zehn in der Ergotherapie und Logopädie. Name, Preis und gesetzliche Zuzahlung gelten dann für diese Zahl, auch im Patienten-Link, im Schreiben und in der Kostenübersicht.",
    fuerWen: "Physiotherapiepraxen, Ergotherapiepraxen, Logopädiepraxen, Podologiepraxen",
  },
  {
    datum: "2026-12-31",
    titel: "Ergotherapie und Logopädie: Behandlungen mit Vertragspreis",
    text: "Die Behandlungen auf Verordnung stehen im Vorschlag jetzt einzeln, jeweils mit dem geltenden Vertragspreis für zehn Einheiten: in der Ergotherapie vier Behandlungen von 593 € bis 988 €, in der Logopädie 30, 45 und 60 Minuten für 571 €, 761 € und 951 €. Ein eigener Preis, den die Praxis für die zehn Einheiten schon eingetragen hat, gilt jetzt für die motorisch-funktionelle Behandlung oder für 30 Minuten Logopädie, bitte prüfen Sie ihn.",
    fuerWen: "Ergotherapiepraxen, Logopädiepraxen",
  },
  {
    datum: "2026-12-30",
    titel: "Podologie: kleine und große Behandlung mit Vertragspreis",
    text: "Die podologische Behandlung auf Verordnung steht im Vorschlag jetzt klein (bis 20 Minuten Therapiezeit, 238 € für sechs Behandlungen) und groß (mehr als 20 Minuten, 333 €), jeweils mit der Befundung nach Vertragspreis. Ein eigener Preis, den die Praxis für die sechs Behandlungen schon eingetragen hat, gilt jetzt für die kleine Behandlung, bitte prüfen Sie ihn.",
    fuerWen: "Podologiepraxen",
  },
  {
    datum: "2026-12-30",
    titel: "Podologie und Ernährungstherapie: geltende Vertragspreise",
    text: "Im Leistungsverzeichnis stehen jetzt die Preise, die in der Podologie für Behandlungen ab 1.7.2026 und in der Ernährungstherapie für Verordnungen ab 1.6.2026 gelten. Der voreingestellte Preis für den Hausbesuch in der Podologie ist 26 € statt 24 €, ein eigener Preis der Praxis bleibt gleich.",
    fuerWen: "Podologiepraxen, Arztpraxen (Verordnung von Ernährungstherapie)",
  },
  {
    datum: "2026-12-30",
    titel: "Physiotherapie: neue Vertragspreise ab 1.1.2027",
    text: "Ist die erste Behandlung ab 1.1.2027, rechnen Vorschläge mit den neuen Vertragspreisen der Physiotherapie, sonst mit den bisherigen. Ein eigener Preis der Praxis gilt in beiden Fällen.",
    fuerWen: "Physiotherapiepraxen, Zahnarztpraxen (Krankengymnastik bei Kiefergelenk-Beschwerden)",
  },
  {
    datum: "2026-12-29",
    titel: "Zuzahlung am Jahreswechsel: es zählt die erste Behandlung",
    text: "Bei Heilmitteln richtet sich der feste Betrag je Verordnung nach dem Tag der ersten Behandlung: bis 31.12.2026 sind es 10 €, ab 1.1.2027 sind es 15 €. Die Praxis wählt im Vorschlag, welcher Fall gilt, und der Patient liest die Regel dazu.",
    fuerWen: "Therapiepraxen, Arztpraxen, Sanitätshäuser, Patienten",
    link: { href: "/ratgeber/heilmittel-zuzahlung", name: "Ratgeber: Heilmittel-Zuzahlung" },
  },
  {
    datum: "2026-11-15",
    titel: "Kostenübersicht als PDF für Patienten",
    text: "Patienten können ihren Vorschlag als PDF speichern, mit allen Möglichkeiten, Kassenanteil und Eigenanteil. Das Blatt nennt den Hinweis zur unverbindlichen Schätzung und lässt sich bei Zusatzversicherung oder Beihilfe einreichen.",
    fuerWen: "Patienten, Empfang",
  },
  {
    datum: "2026-11-15",
    titel: "Empfangsmodus am Tablet",
    text: "Das Praxis-Tablet lässt sich für ein paar Minuten an einen Patienten übergeben, für Kontaktdaten, Anamnese oder die Bestätigung der Wahl. Zurück in die Praxis-Ansicht führt nur die Empfangs-PIN.",
    fuerWen: "Empfang",
  },
  {
    datum: "2026-11-15",
    titel: "Warteliste für frei gewordene Termine",
    text: "Wird ein Termin frei, schlägt Sorrida passende Personen von der Warteliste vor. Angeboten wird die Zeit erst, wenn jemand in der Praxis es auslöst.",
    fuerWen: "Empfang, Terminplanung",
  },
  {
    datum: "2026-11-15",
    titel: "Terminangebot aus „Vorsorge fällig“",
    text: "Aus der Liste „Vorsorge fällig“ kann die Praxis eine Erinnerung mit Terminangebot verschicken. Der Patient sieht über den Link nur freie Zeiten und bucht selbst.",
    fuerWen: "Empfang, Vorsorge",
  },
  {
    datum: "2026-11-15",
    titel: "Schnellvorschlag ohne Akte",
    text: "Ein Vorschlag lässt sich mit einem Kürzel anlegen, ohne Namen und ohne Geburtsdatum. Das hilft, wenn im Gespräch schnell die Kosten gezeigt werden sollen.",
    fuerWen: "Behandelnde, Empfang",
  },
  {
    datum: "2026-11-14",
    titel: "Suche mit Strg+K",
    text: "Mit Strg+K (am Mac ⌘K) öffnet sich eine Suche nach Namen, Geburtsdatum, Rechnungsnummern und Seiten der Anwendung. Befunde, Notizen und Berichte werden dabei nicht durchsucht.",
    fuerWen: "Alle im Praxisteam",
  },
  {
    datum: "2026-11-14",
    titel: "Drei öffentliche Rechner",
    text: "Auf der Website stehen drei Rechner: Zuzahlung 2027, Eigenanteil bei Zahnersatz und GOÄ-Rechnung. Sie rechnen im Browser mit denselben Regeln wie die Vorschläge in der Anwendung.",
    fuerWen: "Patienten, Praxisteams",
    link: { href: "/rechner", name: "Zu den Rechnern" },
  },
  {
    datum: "2026-11-13",
    titel: "Zuzahlungen 2027 im Regelwerk",
    text: "Die gesetzlichen Zuzahlungen für Heilmittel und Hilfsmittel ab 1.1.2027 sind hinterlegt. Vorschläge rechnen mit den bisherigen oder den neuen Sätzen.",
    fuerWen: "Therapiepraxen, Sanitätshäuser, Arztpraxen",
    link: { href: "/ratgeber/zuzahlungen-2027", name: "Ratgeber: Zuzahlungen 2027" },
  },
  {
    datum: "2026-11-13",
    titel: "Vorschlag in sieben Sprachen",
    text: "Patienten lesen ihren Behandlungsvorschlag auf Deutsch, Englisch, Türkisch, Ukrainisch, Russisch, Polnisch oder Arabisch. Maßgeblich bleiben die deutsche Fassung und das Gespräch in der Praxis.",
    fuerWen: "Patienten, Empfang",
  },
];

/** Einträge nach Datum, neueste zuerst; innerhalb eines Tages in der Reihenfolge der Liste. */
export const neuigkeitenSortiert = (liste: Neuigkeit[] = NEUIGKEITEN): Neuigkeit[] =>
  liste.map((n, i) => ({ n, i })).sort((a, b) => (a.n.datum < b.n.datum ? 1 : a.n.datum > b.n.datum ? -1 : a.i - b.i)).map((x) => x.n);

/** Nach Tagen gruppiert, neueste zuerst. */
export function neuigkeitenNachTagen(liste: Neuigkeit[] = NEUIGKEITEN): { datum: string; eintraege: Neuigkeit[] }[] {
  const out: { datum: string; eintraege: Neuigkeit[] }[] = [];
  for (const n of neuigkeitenSortiert(liste)) {
    const letzter = out[out.length - 1];
    if (letzter?.datum === n.datum) letzter.eintraege.push(n);
    else out.push({ datum: n.datum, eintraege: [n] });
  }
  return out;
}

/** „15. November 2026“ */
export const neuigkeitDatum = (datum: string) => new Date(`${datum}T12:00:00Z`).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
