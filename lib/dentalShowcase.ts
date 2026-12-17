import {
  DEFAULT_PRICES,
  aufpreisGegenBasis,
  aufpreisText,
  buildProposal,
  defaultZuschussJahr,
  istBasis,
  kasseZuerst,
  money,
  type PatientFactors,
  type ProposalInput,
  type ProposalOption,
  type ZuschussJahr,
} from "@/lib/proposals";
import type { Anlass, MedOption, Specialty } from "@/lib/specialties";

// Zahnmedizin im selben Aufbau wie die übrigen Fachseiten (/fachgebiete/zahn).
// Die Beispiele rechnet das echte Regelwerk (buildProposal in lib/proposals.ts: Befund je Zahn, Festzuschuss,
// Mehrkostenvereinbarung) für einen festen Beispielpatienten. So stehen auf der Website dieselben Optionen und
// dieselbe Aufpreis-Zeile wie im Vorschlag. Preise sind die dortigen Beispielwerte; jede Praxis ändert sie.

/** Beispielpatient der Zahn-Fachseite: gesetzlich versichert, 46 Jahre, Bonusheft 10 Jahre. */
export const DENTAL_SHOWCASE_PATIENT: Omit<PatientFactors, "zuschussJahr"> = { age: 46, insurance: "GKV", bonusYears: 10, haertefall: false, erstattungProzent: 0 };

/** Die Beispiele der Fachseite: Anlass-ID (bleibt, data/leistungskatalog/zuordnung-anlaesse.json), Befund, Überschrift. */
const BEISPIELE: { id: string; bereich: string; label: string; teeth: ProposalInput["teeth"]; globals: ProposalInput["globals"]; notes?: string[] }[] = [
  {
    id: "fuellung",
    bereich: "Zahn 16, Karies ab 3 Flächen",
    label: "Füllung im Seitenzahn",
    teeth: { "16": "karies_gross" },
    globals: {},
    notes: ["Im Frontzahnbereich zahlt die Kasse die zahnfarbene Komposit-Füllung."],
  },
  {
    id: "krone",
    bereich: "Zahn 46, stark zerstört",
    label: "Krone",
    teeth: { "46": "zerstoert" },
    globals: {},
    notes: ["Für die Höhe des Festzuschusses zählt das Datum, an dem die Kasse den Heil- und Kostenplan genehmigt."],
  },
  { id: "luecke", bereich: "Zahn 36 fehlt", label: "Lücke schließen", teeth: { "36": "fehlt" }, globals: {} },
  { id: "endo", bereich: "Zahn 26, Entzündung", label: "Wurzelbehandlung", teeth: { "26": "wurzel" }, globals: {} },
  { id: "prophylaxe", bereich: "Vorsorge", label: "Zahnreinigung", teeth: {}, globals: { zahnstein: true } },
];

/** Satz „Kasse zahlt: …“ je Art der Option (neutral, wie im Vorschlag). */
function kasseWenn(o: ProposalOption): string | undefined {
  if (o.id === "pzr") return "Manche Krankenkassen oder Zusatzversicherungen zahlen einen Zuschuss. Bitte vorher dort fragen.";
  if (o.type === "mehrkosten") return "Die Kasse zahlt den Anteil der Kassenfüllung, der Rest ist Mehrkostenvereinbarung (§ 28 Abs. 2 SGB V).";
  if (o.type === "privatzusatz") return "Die Kasse zahlt die Grundleistung, den Zusatz zahlen Sie selbst.";
  if (o.type === "regel" && o.legierung) return "Den Festzuschuss der Regelversorgung. Die Goldlegierung zahlen Sie selbst.";
  if (o.type === "gleichartig") return "Festzuschuss bleibt gleich, Sie zahlen die Differenz (gleichartige Versorgung).";
  if (o.type === "andersartig") return "Die Kasse zahlt den Festzuschuss der Regelversorgung (andersartige Versorgung).";
  return undefined;
}

interface Showcase {
  anlaesse: Anlass[];
  aufpreis: Record<string, Record<string, string>>;
  /** Neutraler Satz zur Einordnung je Option (ProposalOption.einordnung), z. B. bei der Wurzelbehandlung als Privatleistung. */
  einordnung: Record<string, Record<string, string>>;
}

const cache = new Map<ZuschussJahr, Showcase>();

/** Beispiele und Aufpreis-Zeilen der Zahn-Fachseite, gerechnet mit den Festzuschuss-Sätzen des Jahres. */
export function dentalShowcase(jahr: ZuschussJahr = defaultZuschussJahr()): Showcase {
  const fertig = cache.get(jahr);
  if (fertig) return fertig;
  const patient: PatientFactors = { ...DENTAL_SHOWCASE_PATIENT, zuschussJahr: jahr };
  const anlaesse: Anlass[] = [];
  const aufpreis: Record<string, Record<string, string>> = {};
  const einordnung: Record<string, Record<string, string>> = {};
  for (const b of BEISPIELE) {
    // Ohne Zusatz-Positionen (z. B. Übergangsprothese, Mundpflege bei Pflegegrad): Sie sind eigene Leistungen mit Bedingung,
    // keine Möglichkeit des Beispielbefunds, und ihr Kassenanteil passt nicht in die Karte „Kassenleistung zuerst“.
    const items = buildProposal({ teeth: b.teeth, globals: b.globals, patient }, DEFAULT_PRICES).filter((i) => !i.zusatz).map(kasseZuerst);
    const options: MedOption[] = [];
    const zeilen: Record<string, string> = {};
    const saetze: Record<string, string> = {};
    const notes = [...(b.notes ?? [])];
    for (const it of items) {
      for (const n of it.notes) if (n.kind === "info" && !notes.includes(n.text)) notes.push(n.text);
      for (const o of it.options) {
        const m = money(o, patient);
        // Basis ist die erste Kassen- bzw. Regelleistung (Identität): Die Gold-Variante der Regelversorgung ist es nicht.
        const basis = it.options.find(istBasis) === o;
        const price = Math.round(o.total);
        options.push({
          id: o.id,
          name: o.name,
          // Eine weitere Kassenleistung (z. B. Zahn entfernen neben der Wurzelbehandlung) bleibt Kassenleistung.
          type: basis || o.type === "kasse" ? "kasse" : "igel",
          price,
          benefits: o.benefits,
          // Kassenanteil so, dass Preis minus Kassenanteil der gerundete Eigenanteil aus dem Vorschlag ist.
          ...(!basis && m.kasse > 0 ? { kasseAnteil: price - Math.round(m.eigen) } : {}),
          ...(kasseWenn(o) ? { kasseWenn: kasseWenn(o) } : {}),
        });
        const a = aufpreisGegenBasis(it, o, patient, { zahn: true, alle: items });
        if (a) zeilen[o.id] = aufpreisText(a);
        if (o.einordnung) saetze[o.id] = o.einordnung;
      }
    }
    anlaesse.push({ id: b.id, bereich: b.bereich, label: b.label, options, ...(notes.length ? { notes } : {}) });
    aufpreis[b.id] = zeilen;
    einordnung[b.id] = saetze;
  }
  const s = { anlaesse, aufpreis, einordnung };
  cache.set(jahr, s);
  return s;
}

export const DENTAL_SHOWCASE: Specialty = {
  id: "zahn",
  name: "Zahnmedizin",
  kurz: "Zahnarztpraxis",
  arztDativ: "Ihrer Zahnärztin oder Ihrem Zahnarzt",
  teaser: "Zahnschema, Festzuschuss 2027, Mehrkostenvereinbarung",
  marketing: {
    headline: "Festzuschuss und Mehrkosten: zuerst die Kassenleistung, dann jede weitere Möglichkeit mit Eigenanteil und Aufpreis.",
    problem:
      "Mehrkostenvereinbarung, Festzuschuss und Heil- und Kostenplan sind für Patienten schwer zu verstehen. Weitere Möglichkeiten kommen im vollen Praxisalltag oft nicht zur Sprache, und die Rezeption erklärt dieselben Fragen jeden Tag aufs Neue.",
    beispiel: "Befund am Zahnschema wählen: Sorrida zeigt die Kassenleistung zuerst und danach jede weitere Möglichkeit mit Eigenanteil und dem Aufpreis gegenüber der Kassenleistung.",
  },
  // Getter: Die Beträge folgen dem Datum (Festzuschuss bis 31.12.2026 60 %, ab 1.1.2027 50 %), auch ohne neuen Bau.
  get anlaesse() {
    return dentalShowcase().anlaesse;
  },
};

/**
 * Aufpreis-Zeilen der Zahn-Fachseite: Anlass-ID → Options-ID → Satz, z. B.
 * DENTAL_SHOWCASE_AUFPREIS.fuellung.komp = „Aufpreis: ca. 155 € mehr als die Kassenfüllung.“ Die Kassenleistung hat keine Zeile.
 */
export const DENTAL_SHOWCASE_AUFPREIS: Readonly<Record<string, Record<string, string>>> = Object.defineProperties(
  {},
  Object.fromEntries(BEISPIELE.map((b) => [b.id, { enumerable: true, get: () => dentalShowcase().aufpreis[b.id] }]))
);

/**
 * Einordnung je Option der Zahn-Fachseite (Anlass-ID → Options-ID → Satz), wie im Vorschlag unter der Aufpreis-Zeile,
 * z. B. DENTAL_SHOWCASE_EINORDNUNG.endo.wkprivat = „Nur wenn die Kasse die Wurzelbehandlung an diesem Zahn nicht übernimmt. …“
 */
export const DENTAL_SHOWCASE_EINORDNUNG: Readonly<Record<string, Record<string, string>>> = Object.defineProperties(
  {},
  Object.fromEntries(BEISPIELE.map((b) => [b.id, { enumerable: true, get: () => dentalShowcase().einordnung[b.id] }]))
);
