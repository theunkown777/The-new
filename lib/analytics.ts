import { MIN_GROUP } from "@/lib/analyseSatz";
import { RATEN_ANGEHALTEN } from "@/lib/installments";
import { igelNegativ } from "@/lib/nutzenQuelle";
import { chosenOption, money, typeLabelOf, type PatientFactors, type ProposalItem, type ProposalOption } from "@/lib/proposals";
import { nameOhneAnzahl } from "@/lib/verordnungsmenge";

// Praxis-Analyse: Umsatz, Annahmequoten und Hinweise der Praxis. Die Zahlen zeigen, was war, nicht warum; die Texte
// beschreiben und werten nicht und raten nicht zum Verkaufen oder Nachhaken. Reine Funktionen ohne Datenbank, damit sie
// testbar bleiben. Grundlage sind die Vorschläge der Praxis (gewählte Option je Befund/Anlass) und ihre Rechnungen.

export { MIN_GROUP, annahmeSatz } from "@/lib/analyseSatz";
const DAY = 24 * 60 * 60 * 1000;

/** Eine gewählte Leistung in einem Vorschlag. */
export interface Row {
  proposalId: string;
  status: string;
  createdAt: Date;
  leistung: string;
  thema: string;
  art: string;
  type: ProposalOption["type"];
  /** Euro, die die Kasse trägt (GKV). */
  kasse: number;
  /** Euro, die die Praxis privat abrechnet (Eigenanteil, IGeL, PKV). */
  privat: number;
  /**
   * Jede Quelle des IGeL-Monitors im Kasten „Zum Nutzen“ trägt die Bewertung „negativ“ oder „tendenziell negativ“
   * (lib/nutzenQuelle.ts, igelNegativ). Gemischte Bewertungen oder keine Quelle: false. Grundlage ist der heutige
   * Katalog (lib/analyticsLoad.ts baut jeden Vorschlag neu auf), auch bei älteren Vorschlägen.
   */
  igelNegativ: boolean;
}

export interface ProposalFacts {
  id: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  patient: PatientFactors;
  linked: boolean;
  viewed: boolean;
  responded: boolean;
  wantsInstallments: boolean;
  shareCreatedAt: Date | null;
  patientRespondedAt: Date | null;
  dental: boolean;
}

export interface InvoiceFacts {
  status: string;
  amountCent: number;
  dueDate: Date;
}

/** Gewählte Optionen eines Vorschlags in Analysezeilen umwandeln. */
export function rowsOf(p: Pick<ProposalFacts, "id" | "status" | "createdAt" | "patient">, items: ProposalItem[], choices: Record<string, string>): Row[] {
  return items.flatMap((item) => {
    const o = chosenOption(item, choices);
    if (!o) return [];
    const m = money(o, p.patient);
    const privat = p.patient.insurance === "PKV" ? o.total : m.eigen;
    return [
      {
        proposalId: p.id,
        status: p.status,
        createdAt: p.createdAt,
        // Ohne die Zahl der Behandlungen: dieselbe Leistung mit 6 und mit 10 Einheiten ist hier eine Zeile.
        leistung: nameOhneAnzahl(o.name),
        thema: item.title,
        art: typeLabelOf(o, p.patient.insurance),
        type: o.type,
        kasse: Math.max(0, o.total - privat),
        privat,
        igelNegativ: igelNegativ(o.nutzenQuelle),
      },
    ];
  });
}

export interface Group {
  name: string;
  umsatz: number;
  privat: number;
  kasse: number;
  angenommen: number;
  entschieden: number;
  /** Annahmequote in Prozent, null bei zu wenigen Entscheidungen. */
  quote: number | null;
  anteil: number;
}

const rate = (acc: number, dec: number) => (dec >= MIN_GROUP ? Math.round((acc / dec) * 100) : null);

const decided = (s: string) => s === "ANGENOMMEN" || s === "ABGELEHNT";

function groupBy(rows: Row[], key: (r: Row) => string): Group[] {
  const map = new Map<string, Row[]>();
  for (const r of rows) map.set(key(r), [...(map.get(key(r)) ?? []), r]);
  const accepted = rows.filter((r) => r.status === "ANGENOMMEN");
  const totalPrivat = accepted.reduce((s, r) => s + r.privat, 0);
  const totalUmsatz = accepted.reduce((s, r) => s + r.privat + r.kasse, 0);
  return [...map.entries()]
    .map(([name, list]) => {
      const acc = list.filter((r) => r.status === "ANGENOMMEN");
      const privat = acc.reduce((s, r) => s + r.privat, 0);
      const kasse = acc.reduce((s, r) => s + r.kasse, 0);
      const dec = list.filter((r) => decided(r.status)).length;
      return {
        name,
        umsatz: privat + kasse,
        privat,
        kasse,
        angenommen: acc.length,
        entschieden: dec,
        quote: rate(acc.length, dec),
        anteil: totalPrivat > 0 ? privat / totalPrivat : totalUmsatz > 0 ? (privat + kasse) / totalUmsatz : 0,
      };
    })
    .sort((a, b) => b.privat - a.privat || b.umsatz - a.umsatz);
}

export interface Factor {
  frage: string;
  a: { label: string; quote: number | null; n: number };
  b: { label: string; quote: number | null; n: number };
  /** Unterschied a − b in Prozentpunkten, nur bei genug Fällen. */
  punkte: number | null;
  erklaerung: string;
}

function factor(frage: string, list: ProposalFacts[], test: (p: ProposalFacts) => boolean, la: string, lb: string, erklaerung: string): Factor {
  const dec = list.filter((p) => decided(p.status));
  const ga = dec.filter(test);
  const gb = dec.filter((p) => !test(p));
  const qa = rate(ga.filter((p) => p.status === "ANGENOMMEN").length, ga.length);
  const qb = rate(gb.filter((p) => p.status === "ANGENOMMEN").length, gb.length);
  return {
    frage,
    a: { label: la, quote: qa, n: ga.length },
    b: { label: lb, quote: qb, n: gb.length },
    punkte: qa != null && qb != null ? qa - qb : null,
    erklaerung,
  };
}

export interface Risk {
  id: string;
  stufe: "hoch" | "mittel" | "info";
  titel: string;
  /** Warum der Punkt wichtig ist; bei einem reinen Zahlenhinweis ohne `tun` die Grundlage der Zahl. */
  warum: string;
  /** Was die Praxis tun kann. Fehlt bei reinen Zahlenhinweisen, die nichts nahelegen (IGeL-Monitor). */
  tun?: string;
}

export interface Analysis {
  zeitraumTage: number;
  vorschlaege: number;
  entschieden: number;
  angenommen: number;
  quote: number | null;
  umsatz: number;
  privat: number;
  kasse: number;
  /** Selbstzahler-Umsatz, der in offenen (noch nicht entschiedenen) Vorschlägen steckt. */
  offenPotenzial: number;
  leistungen: Group[];
  themen: Group[];
  arten: Group[];
  monate: { monat: string; privat: number; kasse: number }[];
  faktoren: Factor[];
  risiken: Risk[];
  staerken: string[];
}

const fmt = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;

export function analyze(args: {
  proposals: ProposalFacts[];
  rows: Row[];
  invoices: InvoiceFacts[];
  now?: Date;
  zeitraumTage: number;
  /** Tage bis zum Festzuschuss-Stichtag, wenn der Jahresvergleich gerade relevant ist (Zahnmedizin). */
  tageBisStichtag?: number | null;
}): Analysis {
  const now = args.now ?? new Date();
  const from = new Date(now.getTime() - args.zeitraumTage * DAY);
  const proposals = args.proposals.filter((p) => p.createdAt >= from);
  const ids = new Set(proposals.map((p) => p.id));
  const rows = args.rows.filter((r) => ids.has(r.proposalId));
  const acc = rows.filter((r) => r.status === "ANGENOMMEN");
  const privat = acc.reduce((s, r) => s + r.privat, 0);
  const kasse = acc.reduce((s, r) => s + r.kasse, 0);
  const dec = proposals.filter((p) => decided(p.status));
  const angenommen = proposals.filter((p) => p.status === "ANGENOMMEN").length;
  const leistungen = groupBy(rows, (r) => r.leistung);
  const themen = groupBy(rows, (r) => r.thema);
  const arten = groupBy(rows, (r) => r.art);

  // Verlauf der letzten sechs Monate (unabhängig vom Zeitraum).
  const monate: Analysis["monate"] = [];
  for (let i = 5; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    const inMonth = args.rows.filter((r) => r.status === "ANGENOMMEN" && r.createdAt >= start && r.createdAt < end);
    monate.push({
      monat: start.toLocaleDateString("de-DE", { month: "short", year: "2-digit" }),
      privat: inMonth.reduce((s, r) => s + r.privat, 0),
      kasse: inMonth.reduce((s, r) => s + r.kasse, 0),
    });
  }

  // Die Erklärung je Vergleich sagt, was die Zahlen sind. Sie behauptet keine Wirkung: Dafür gibt es keine Belege.
  const EIGENE_ZAHLEN = "Der Vergleich zeigt Ihre eigenen Zahlen. Er sagt nicht, was die Ursache ist.";
  const faktoren: Factor[] = [
    factor("Mit oder ohne Patienten-Link", proposals, (p) => p.linked, "mit Link", "ohne Link", EIGENE_ZAHLEN),
    factor("Mit oder ohne Rückmeldung", proposals.filter((p) => p.linked), (p) => p.responded, "mit Rückmeldung", "ohne Rückmeldung", EIGENE_ZAHLEN),
    factor("Privat oder gesetzlich versichert", proposals, (p) => p.patient.insurance === "PKV", "privat versichert", "gesetzlich versichert", `${EIGENE_ZAHLEN} Bei Privatversicherten hängt der Eigenanteil vom Tarif ab.`),
    // Raten sind angehalten (lib/installments.ts): Patienten können den Wunsch nicht mehr angeben, und die Analyse
    // rät der Praxis nicht dazu. Der Vergleich erscheint erst wieder, wenn Raten wieder angeboten werden.
    ...(RATEN_ANGEHALTEN ? [] : [factor("Wirkt der Wunsch nach Ratenzahlung?", proposals.filter((p) => p.responded), (p) => p.wantsInstallments, "Raten gewünscht", "keine Raten", "Der Wunsch wurde im Patienten-Link angegeben.")]),
    factor("Ab 65 oder jünger", proposals, (p) => (p.patient.age ?? 0) >= 65, "ab 65 Jahren", "unter 65 Jahren", EIGENE_ZAHLEN),
  ];

  // ------------------------------------------------------------ Risiken --
  const risiken: Risk[] = [];
  const top = leistungen[0];
  if (top && privat > 0 && top.anteil > 0.5 && acc.length >= MIN_GROUP) {
    risiken.push({
      id: "konzentration",
      stufe: "mittel",
      titel: `${Math.round(top.anteil * 100)} % des Selbstzahler-Umsatzes hängen an einer Leistung`,
      // Nur die Zahl, kein Rat, mehr Leistungen anzubieten: Sorrida empfiehlt keine Selbstzahlerleistungen (components/PraxisFaq.tsx).
      warum: `Grundlage: Anteil von „${top.name}“ an den Selbstzahler-Einnahmen aus angenommenen Vorschlägen. Ändern sich Nachfrage, Kassenregeln oder Preise dieser Leistung, betrifft das diesen Anteil.`,
    });
  }
  // Nur eine Zahl mit Quelle, keine eigene Wertung und kein Rat: gezählt wird nach der Bewertung, die heute als Quelle im
  // Kasten „Zum Nutzen“ hinterlegt ist, auch bei älteren Vorschlägen. Gemischte Bewertungen zählen nicht.
  const igelNegativRows = acc.filter((r) => r.igelNegativ && r.privat > 0);
  const igelNegativPrivat = igelNegativRows.reduce((s, r) => s + r.privat, 0);
  if (privat > 0 && igelNegativPrivat > 0) {
    const prozent = Math.round((igelNegativPrivat / privat) * 100);
    const namen = groupBy(igelNegativRows, (r) => r.leistung).map((g) => `„${g.name}“`);
    const liste = namen.length > 3 ? `${namen.slice(0, 3).join(", ")} und weitere` : namen.join(", ");
    risiken.push({
      id: "igel-monitor",
      stufe: "info",
      titel: `${prozent < 1 ? "Unter 1" : prozent} % der Selbstzahler-Einnahmen aus Leistungen, bei denen jede im Kasten „Zum Nutzen“ genannte Bewertung des IGeL-Monitors „negativ“ oder „tendenziell negativ“ lautet`,
      warum: `Gezählt sind angenommene Leistungen (${liste}) nach den Bewertungen des IGeL-Monitors (Medizinischer Dienst Bund), die heute im Katalog hinterlegt sind, auch bei älteren Vorschlägen. Leistungen mit gemischten Bewertungen zählen nicht. Manche Bewertungen gelten nur für bestimmte Gruppen (z. B. nach Alter oder ohne Beschwerden); das prüft die Auswertung nicht.`,
    });
  }
  // Annahmequote einer Leistung: nur die Zahl mit ihrer Grundlage. Eine Ablehnung ist die Entscheidung des Patienten, kein
  // Problem der Praxis; deshalb kein Rat, die Leistung anders, billiger oder öfter anzubieten (kein „tun“).
  for (const g of leistungen) {
    if (g.quote != null && g.quote < 40 && g.entschieden >= MIN_GROUP * 2) {
      risiken.push({
        id: `annahme-${g.name}`,
        stufe: "info",
        titel: `„${g.name}“: ${g.quote} % der Vorschläge angenommen`,
        warum: `Grundlage: ${g.entschieden} entschiedene Vorschläge mit dieser Leistung im Zeitraum, davon ${g.angenommen} angenommen. Die Zahl sagt nichts über die Gründe.`,
      });
      if (risiken.filter((r) => r.id.startsWith("annahme-")).length >= 2) break;
    }
  }
  // Ungeöffnete Links und alte offene Vorschläge: nur die Zahl mit Grundlage. Kein Rat, nachzuhaken; ob und wann ein
  // Patient sich entscheidet, ist seine Sache.
  const unopened = args.proposals.filter((p) => p.linked && !p.viewed && p.shareCreatedAt && now.getTime() - p.shareCreatedAt.getTime() > 3 * DAY && !decided(p.status));
  if (unopened.length >= 3) {
    risiken.push({
      id: "ungeoeffnet",
      stufe: "info",
      titel: `${unopened.length} Patienten-Links seit über drei Tagen ungeöffnet`,
      warum: "Grundlage: Links zu noch offenen Vorschlägen, die vor mehr als drei Tagen erstellt und seither nicht geöffnet wurden. Ob ein Link angekommen ist, zeigt die Zahl nicht. Die Fälle stehen in der Patientenliste unter dem Filter „Offen“.",
    });
  }
  const unanswered = args.proposals.filter((p) => p.responded && p.patientRespondedAt && !decided(p.status) && now.getTime() - p.patientRespondedAt.getTime() > 2 * DAY);
  if (unanswered.length) {
    risiken.push({
      id: "rueckmeldung",
      stufe: unanswered.length >= 5 ? "hoch" : "mittel",
      titel: `${unanswered.length} Rückmeldungen warten seit über zwei Tagen`,
      warum: "Diese Patienten haben geantwortet und warten auf die Praxis.",
      tun: "Heute antworten. Die Fälle stehen in der Patientenliste unter „Rückmeldung“.",
    });
  }
  const stale = args.proposals.filter((p) => !decided(p.status) && now.getTime() - p.createdAt.getTime() > 30 * DAY);
  if (stale.length >= 3) {
    risiken.push({
      id: "alt",
      stufe: "info",
      titel: `${stale.length} Vorschläge seit über 30 Tagen ohne Entscheidung`,
      warum: "Grundlage: Vorschläge, die vor mehr als 30 Tagen angelegt wurden und noch keine Entscheidung haben. Sie zählen bei „Noch offen in Vorschlägen“ mit.",
      tun: "Ist eine Entscheidung schon bekannt, sie im Vorschlag eintragen; dann stimmen die Zahlen.",
    });
  }
  const overdue = args.invoices.filter((i) => i.status === "OFFEN" && i.dueDate < now);
  if (overdue.length) {
    const sum = overdue.reduce((s, i) => s + i.amountCent, 0) / 100;
    risiken.push({
      id: "ueberfaellig",
      stufe: sum > 1000 || overdue.length >= 5 ? "hoch" : "mittel",
      titel: `${overdue.length} überfällige ${overdue.length === 1 ? "Rechnung" : "Rechnungen"} über ${fmt(sum)}`,
      warum: "Offene Forderungen fehlen in der Liquidität. Grundlage: Rechnungen mit dem Status „offen“, deren Fälligkeitsdatum vorbei ist.",
      tun: "Unter „Zahlungen“ mit einem Klick erinnern. Der Patient sieht die Rechnung im Portal und zahlt per GiroCode.",
    });
  }
  const openDental = args.proposals.some((p) => p.dental && !decided(p.status));
  if (args.tageBisStichtag != null && args.tageBisStichtag > 0 && openDental) {
    risiken.push({
      id: "stichtag",
      stufe: "info",
      titel: `Festzuschuss-Stichtag in ${args.tageBisStichtag} Tagen`,
      warum: "Für die Höhe des Festzuschusses zählt das Datum, an dem die Kasse den Heil- und Kostenplan genehmigt; ab dem Stichtag gelten neue Beträge. Grundlage: Es gibt offene Zahnersatz-Vorschläge.",
    });
  }

  // ------------------------------------------------------------ Stärken --
  // Keine Annahmequoten: Eine hohe Quote ist kein Verdienst und ein Unterschied mit oder ohne Link keine Ursache
  // (die Vergleiche unter „Zusagen im Vergleich“ zeigen die Zahlen ohne Wertung).
  const staerken: string[] = [];
  const paid = args.invoices.filter((i) => i.status === "BEZAHLT").length;
  const billed = args.invoices.filter((i) => i.status !== "STORNIERT").length;
  if (billed >= MIN_GROUP && paid / billed >= 0.8) staerken.push(`${Math.round((paid / billed) * 100)} % der Rechnungen sind bezahlt.`);

  const offenPotenzial = rows.filter((r) => !decided(r.status)).reduce((s, r) => s + r.privat, 0);

  return {
    zeitraumTage: args.zeitraumTage,
    vorschlaege: proposals.length,
    entschieden: dec.length,
    angenommen,
    quote: dec.length ? Math.round((angenommen / dec.length) * 100) : null,
    umsatz: privat + kasse,
    privat,
    kasse,
    offenPotenzial,
    leistungen,
    themen,
    arten,
    monate,
    faktoren,
    risiken: risiken.sort((a, b) => ["hoch", "mittel", "info"].indexOf(a.stufe) - ["hoch", "mittel", "info"].indexOf(b.stufe)),
    staerken,
  };
}

// ------------------------------------------------- Vergleich und Verlauf --
// Kennzahlen neben den Zeitraum davor stellen: nur Zahl und Richtung, keine Wertung.

/** Kennzahlen eines Zeitabschnitts (Vorschläge nach Anlagedatum). */
export interface Kennzahlen {
  umsatz: number;
  privat: number;
  kasse: number;
  entschieden: number;
  angenommen: number;
  /** Annahmequote in Prozent; null ohne entschiedene Vorschläge. */
  quote: number | null;
}

/** Kennzahlen der Vorschläge, die in [von, bis) angelegt wurden. Rechnet wie `analyze`. */
export function kennzahlen(proposals: Pick<ProposalFacts, "id" | "status" | "createdAt">[], rows: Row[], von: Date, bis: Date): Kennzahlen {
  const im = proposals.filter((p) => p.createdAt >= von && p.createdAt < bis);
  const ids = new Set(im.map((p) => p.id));
  const acc = rows.filter((r) => ids.has(r.proposalId) && r.status === "ANGENOMMEN");
  const privat = acc.reduce((s, r) => s + r.privat, 0);
  const kasse = acc.reduce((s, r) => s + r.kasse, 0);
  const entschieden = im.filter((p) => decided(p.status)).length;
  const angenommen = im.filter((p) => p.status === "ANGENOMMEN").length;
  return { umsatz: privat + kasse, privat, kasse, entschieden, angenommen, quote: entschieden ? Math.round((angenommen / entschieden) * 100) : null };
}

export interface Zeitvergleich {
  /** Der gleich lange Zeitraum direkt davor. */
  davor: Kennzahlen;
  /** Verlauf über den gewählten Zeitraum in gleich langen Abschnitten, ältester zuerst. */
  verlauf: { umsatz: number[]; quote: (number | null)[] };
}

/** Zeitraum davor und Verlauf für die Analyse. `punkte`: Zahl der Abschnitte der Verlaufslinie (8 bis 12). */
export function zeitvergleich(args: { proposals: Pick<ProposalFacts, "id" | "status" | "createdAt">[]; rows: Row[]; now?: Date; zeitraumTage: number; punkte?: number }): Zeitvergleich {
  const now = args.now ?? new Date();
  const punkte = Math.min(12, Math.max(8, Math.round(args.punkte ?? 10)));
  const dauer = args.zeitraumTage * DAY;
  const von = new Date(now.getTime() - dauer);
  const davor = kennzahlen(args.proposals, args.rows, new Date(von.getTime() - dauer), von);
  const umsatz: number[] = [];
  const quote: (number | null)[] = [];
  for (let i = 0; i < punkte; i++) {
    const a = new Date(von.getTime() + (dauer * i) / punkte);
    // Der letzte Abschnitt schließt den jetzigen Augenblick ein.
    const b = i === punkte - 1 ? new Date(now.getTime() + 1) : new Date(von.getTime() + (dauer * (i + 1)) / punkte);
    const k = kennzahlen(args.proposals, args.rows, a, b);
    umsatz.push(k.umsatz);
    quote.push(k.quote);
  }
  return { davor, verlauf: { umsatz, quote } };
}

export interface Veraenderung {
  differenz: number;
  richtung: "mehr" | "weniger" | "gleich";
}

/** Unterschied zum Wert davor; null, wenn einer der beiden Werte fehlt. */
export function veraenderung(aktuell: number | null | undefined, davor: number | null | undefined): Veraenderung | null {
  if (aktuell == null || davor == null || !Number.isFinite(aktuell) || !Number.isFinite(davor)) return null;
  const differenz = Math.round(aktuell - davor);
  return { differenz, richtung: differenz > 0 ? "mehr" : differenz < 0 ? "weniger" : "gleich" };
}

/** „den 30 Tagen davor“, „den 12 Monaten davor“. */
export const zeitraumDavor = (tage: number) => (tage >= 365 ? `den ${Math.round(tage / 30.4)} Monaten davor` : `den ${tage} Tagen davor`);

/**
 * Ein Satz zum Vergleich, ohne Wertung: „+4 Punkte gegenüber den 30 Tagen davor“.
 * `einheit`: „Punkte“ (Prozentpunkte), „€“ oder leer. `gegenueber`: z. B. zeitraumDavor(30) oder „dem Vormonat bis zum gleichen Tag“.
 */
export function vergleichSatz(v: Veraenderung | null, einheit: "Punkte" | "€" | "", gegenueber: string): string | null {
  if (!v) return null;
  if (v.richtung === "gleich") return `unverändert gegenüber ${gegenueber}`;
  const betrag = Math.abs(v.differenz).toLocaleString("de-DE");
  const zahl = einheit === "Punkte" && betrag === "1" ? `${betrag} Punkt` : einheit ? `${betrag} ${einheit}` : betrag;
  return `${v.richtung === "mehr" ? "+" : "−"}${zahl} gegenüber ${gegenueber}`;
}

/**
 * Summen je Woche für eine kleine Verlaufslinie (ältere Woche zuerst, die laufende Woche zuletzt).
 * Eine „Woche“ sind hier sieben Tage bis jetzt, keine Kalenderwoche.
 */
export function wochenSummen(eintraege: { datum: Date | null; betrag: number }[], now = new Date(), wochen = 8): number[] {
  const n = Math.min(12, Math.max(2, Math.round(wochen)));
  const aus = new Array<number>(n).fill(0);
  for (const e of eintraege) {
    if (!e.datum) continue;
    const alter = now.getTime() - e.datum.getTime();
    if (alter < 0) continue;
    const woche = Math.floor(alter / (7 * DAY));
    if (woche < n) aus[n - 1 - woche] += e.betrag;
  }
  return aus;
}
