import { isTherapie, istZahnVorschlag, specialty } from "@/lib/specialties";
import { fachText } from "@/lib/fachText";
import { abschlussWort } from "@/lib/fachWoerter";
import { buildMedicalProposal } from "@/lib/medicalProposals";
import { tabelle2027 } from "@/lib/festzuschuss2027";
import { quellenText, type NutzenQuellen } from "@/lib/nutzenQuelle";
import festzuschuss2027Datei from "@/data/festzuschuss-2027.json";
// Behandlungsvorschläge: aus Zahnbefunden und allgemeinen
// Befunden entstehen je Befund Behandlungsoptionen - immer zuerst die
// Kassen-/Regelleistung, danach jede fachlich mögliche Alternative mit ihrem
// Aufpreis. Passt eine Option nur selten, steht ein neutraler Satz dabei
// (`einordnung`, Hinweise der Art „info“), statt sie auszublenden. Ausgeschlossen
// bleibt nur, wofür es keine Möglichkeit gibt (fehlender Weisheitszahn).
//
// Die Empfehlung ist ein Vorschlag; die fachliche Entscheidung trifft die
// behandelnde Person, die Wahl der Patient. Alle Beträge sind Schätzungen
// in Euro (Behandlungsvolumen inkl. Material/Labor) aus der Preisliste der
// Praxis - verbindlich bleiben HKP bzw. Mehrkostenvereinbarung.
//
// Reine Funktionen ohne DB-Zugriff, damit Client (Live-Vorschau) und Server
// (Neuberechnung beim Speichern) dieselbe Logik nutzen.

export { FINDINGS, GLOBAL_FINDINGS, UPPER_TEETH, LOWER_TEETH, isValidTooth } from "@/lib/dentalFindings";
export type { FindingCode, GlobalCode } from "@/lib/dentalFindings";
import { FINDINGS, GLOBAL_FINDINGS, UPPER_TEETH, LOWER_TEETH, type FindingCode, type GlobalCode } from "@/lib/dentalFindings";
import { datumDE } from "@/lib/datum";
import { aufpreisSatz, type Aufpreis } from "@/lib/aufpreisSatz";
import { mitKlarenNamen } from "@/lib/klareNamen";
import type { MengeAmPunkt } from "@/lib/verordnungsmenge";
import { andererFall, zuzahlungAnders, zuzahlungArt, zuzahlungArten, zuzahlungBei, zuzahlungBeideFaelle, zuzahlungBetrag, zuzahlungGilt, zuzahlungJahrAm, zuzahlungKurz, zuzahlungRegel, type ZuzahlungAngabe, type ZuzahlungArt, type ZuzahlungFall, type ZuzahlungJahr } from "@/lib/zuzahlung";
import { preisImVorschlag, type PreisJe, type Voreingestellt } from "@/lib/vertragspreise";
export type { Aufpreis, AufpreisBezug } from "@/lib/aufpreisSatz";
// Beträge und Sätze zur gesetzlichen Zuzahlung (lib/zuzahlung.ts)
export { heilmittelPauschale, heilmittelZusatzZuzahlung, heilmittelZuzahlung, heilmittelZuzahlungText, hilfsmittelGrenzen, hilfsmittelZuzahlung, hilfsmittelZuzahlungText, zuzahlungBetrag } from "@/lib/zuzahlung";
export type { ZuzahlungArt, ZuzahlungFall, ZuzahlungJahr } from "@/lib/zuzahlung";
const ALL_TEETH = [...UPPER_TEETH, ...LOWER_TEETH];

export const PRICE_DEFS = [
  { key: "fk_klein", label: "Kassenfüllung, 1–2 Flächen", default: 55 },
  { key: "fk_gross", label: "Kassenfüllung, ab 3 Flächen", default: 85 },
  { key: "komp_klein", label: "Mehrschicht-Komposit, 1–2 Flächen", default: 160 },
  { key: "komp_gross", label: "Mehrschicht-Komposit, ab 3 Flächen", default: 240 },
  // GOZ 2080 bzw. 2120 mal 2,3 (Punktwert 0,0562421 €). Mehrkosten nur für Mehrfarbentechnik zur ästhetischen Optimierung
  // (BEMA 13, Abrechnungsbestimmung Nr. 1, ab 1.1.2025); die Mehrschichttechnik allein zahlt vorne die Kasse (PKV-Verband, FAQ 23.10.2025).
  { key: "komp_front_klein", label: "Füllung in Mehrfarbentechnik, Frontzahn, 1–2 Flächen", default: 72 },
  { key: "komp_front_gross", label: "Füllung in Mehrfarbentechnik, Frontzahn, ab 3 Flächen", default: 100 },
  { key: "inlay_klein", label: "Keramik-Inlay, 1–2 Flächen", default: 690 },
  { key: "inlay", label: "Keramik-Inlay, ab 3 Flächen", default: 890 },
  { key: "gold_inlay_klein", label: "Gold-Inlay, 1–2 Flächen", default: 760 },
  { key: "gold_inlay", label: "Gold-Inlay, ab 3 Flächen", default: 950 },
  { key: "krone_regel", label: "Krone, Standardausführung (nur Privatpatienten)", default: 680 },
  { key: "krone_vmk", label: "Metallkeramik-Krone (im Frontzahnbereich vollverblendet)", default: 850 },
  { key: "krone_vk", label: "Vollkeramik-Krone", default: 1050 },
  { key: "legierung_gold_krone", label: "Goldlegierung statt Nichtedelmetall, Zuschlag je Krone", default: 350 },
  { key: "legierung_gold_teilkrone", label: "Goldlegierung statt Nichtedelmetall, Zuschlag je Teilkrone", default: 280 },
  { key: "stift", label: "Stiftaufbau unter einer Krone (nur Privatpatienten)", default: 140 },
  { key: "teilkrone_regel", label: "Teilkrone aus Metall, Standardausführung (nur Privatpatienten)", default: 620 },
  { key: "teilkrone_keramik", label: "Keramik-Teilkrone", default: 950 },
  { key: "bruecke_regel", label: "Brücke 3-gliedrig, Standardausführung (nur Privatpatienten)", default: 1750 },
  { key: "bruecke_vmk", label: "Metallkeramik-Brücke 3-gliedrig (im Frontzahnbereich vollverblendet)", default: 2100 },
  { key: "bruecke_vk", label: "Vollkeramik-Brücke 3-gliedrig", default: 2450 },
  { key: "teilprothese", label: "Teilprothese Modellguss (nur Privatpatienten)", default: 1300 },
  { key: "totalprothese", label: "Totalprothese je Kiefer (nur Privatpatienten)", default: 1200 },
  { key: "implantat", label: "Implantat inkl. Krone", default: 3400 },
  { key: "wk_kasse", label: "Wurzelbehandlung, Kassenleistung", default: 240 },
  { key: "wk_plus", label: "Endo-Zusatz (maschinell, Mikroskop, Längenmessung)", default: 390 },
  { key: "wk_privat", label: "Wurzelbehandlung Backenzahn als Privatleistung", default: 650 },
  { key: "zst", label: "Zahnsteinentfernung (Kasse)", default: 18 },
  { key: "pzr", label: "Professionelle Zahnreinigung", default: 110 },
  { key: "par", label: "PAR-Behandlung inkl. Nachsorge (Kasse)", default: 950 },
  { key: "schiene", label: "Aufbissschiene (Kasse)", default: 260 },
  { key: "fv_kasse", label: "Fissurenversiegelung je Zahn (Kasse)", default: 22 },
  { key: "fv_privat", label: "Fissurenversiegelung je Zahn (privat)", default: 32 },
  { key: "bleaching", label: "Bleaching", default: 390 },
  // Beispielwerte ganze Euro: Das Preisfeld der Einstellungen nimmt nur ganze Zahlen (components/ProposalPriceSettings.tsx, step 1).
  // Wert 0 bei einer Option ohne belegbaren Beispielbetrag: Dann steht statt der Karte ein Satz „… deshalb steht hier kein
  // Betrag“ (ohneBetrag); erst mit einem Preis der Praxis wird daraus eine wählbare Karte, die in die Summe zählt.
  //
  // GOZ 8000 „Klinische Funktionsanalyse einschließlich Dokumentation“ (data/amtlich/goz.json): 500 Punkte × 0,0562421 € =
  // 28,12 € × 2,3 = 64,68 €, gerundet 65 €. Nie Kassenleistung (§ 28 Abs. 2 SGB V, https://www.gesetze-im-internet.de/sgb_5/__28.html).
  { key: "funktionsanalyse", label: "Klinische Funktionsanalyse (Privatleistung, auch bei Kassenpatienten)", default: 65 },
  // Instrumentelle Funktionsanalyse (GOZ 8010 ff.): Umfang je Fall verschieden, kein belegbarer Beispielbetrag.
  { key: "funktionsanalyse_instr", label: "Instrumentelle Funktionsanalyse (Privatleistung; 0 = nur Hinweis ohne Betrag)", default: 0 },
  // Andere Schienenarten (CAD/CAM, gedruckt, Doppelschiene): Honorar z. B. GOZ 7010 (103,49 €) plus Labor; die Verbraucherzentrale
  // nennt nur „mehrere hundert Euro“. Kein belegbarer Beispielbetrag.
  { key: "schiene_privat", label: "Schiene in anderer Ausführung, Kassenpatienten privat (0 = nur Hinweis ohne Betrag)", default: 0 },
  // Zahn entfernen mit Betäubung. Kasse: BEMA 43 (10 P.) bzw. 44 (15 P.) + BEMA 40 (8 P.) × 1,3234 € (Beispiel KZV Nordrhein,
  // KCH vdek I/2026, Punktwertliste KZV Berlin: https://www.kzv-berlin.de/fileadmin/user_upload_kzv/Praxis-Service/1_Abrechnung/7_Punktwerte/2026/Punktwerte_2026_I_Ersatzkassen.pdf)
  // = 23,82 € bzw. 30,44 €. Privat: GOZ 3000 (70 P.) bzw. 3010 (110 P.) + GOZ 0090 (60 P.) × 0,0562421 € × 2,3 = 16,81 € bzw. 21,99 €.
  // Der Punktwert ist je KZV und Kasse verschieden; gerundet auf ganze Euro.
  { key: "ext_ein", label: "Zahn entfernen, einwurzelig, mit Betäubung (Kasse)", default: 24 },
  { key: "ext_mehr", label: "Zahn entfernen, mehrwurzelig, mit Betäubung (Kasse)", default: 30 },
  { key: "ext_ein_privat", label: "Zahn entfernen, einwurzelig, mit Betäubung (nur Privatpatienten)", default: 17 },
  { key: "ext_mehr_privat", label: "Zahn entfernen, mehrwurzelig, mit Betäubung (nur Privatpatienten)", default: 22 },
  // Klebebrücke (BEMA 93a: 240 P. × 1,1844 € = 284,26 € Honorar, dazu Labor nach BEL II; privat GOZ 5150 = 94,43 € plus Labor).
  // Laborkosten nicht in data/amtlich, deshalb kein belegbarer Gesamtbetrag.
  { key: "klebebruecke", label: "Klebebrücke an einem Schneidezahn (0 = nur Hinweis ohne Betrag)", default: 0 },
  // Verbraucherzentrale „Bleaching“ (https://www.verbraucherzentrale.de/wissen/gesundheit-pflege/medikamente/bleaching-moeglichkeiten-der-zahnaufhellung-12908):
  // „für das Home-Bleaching etwa 200 bis 400€“ → Mitte 300 €; „für das In-Office-Bleaching etwa 30 bis 70 Euro pro Zahn“ → 50 € je Zahn;
  // „für das Power-Bleachen mit Lampe etwa 600 bis 800 Euro“ → 700 €. Keine GOZ-Ziffer: § 6 Abs. 1 bzw. § 2 Abs. 3 GOZ.
  // In-Office-Bleaching: Die Quelle nennt nur einen Preis je Zahn; der Vorschlag kennt die Zahl der Zähne nicht. Deshalb kein
  // Beispielbetrag (0 = Satz ohne Betrag); die Praxis trägt den Preis für die ganze Behandlung ein.
  // Internes Bleaching: die Quelle nennt keinen Betrag. Laser-Bleaching (nur „bis 1.000 €“) nicht aufgenommen.
  { key: "bleaching_home", label: "Aufhellen zu Hause mit Schiene (Home-Bleaching)", default: 300 },
  { key: "bleaching_praxis", label: "Aufhellen in der Praxis (In-Office-Bleaching), Preis für die ganze Behandlung (0 = nur Hinweis ohne Betrag)", default: 0 },
  { key: "bleaching_power", label: "Aufhellen in der Praxis mit Lampe (Power-Bleaching)", default: 700 },
  { key: "bleaching_intern", label: "Aufhellen eines wurzelbehandelten Zahns von innen, je Zahn (0 = nur Hinweis ohne Betrag)", default: 0 },
  // Mundgesundheitsstatus und -plan (BEMA 174a, 20 P.) und Mundgesundheitsaufklärung (BEMA 174b, 26 P.) bei Pflegegrad oder
  // Eingliederungshilfe (G-BA-Richtlinie nach § 22a SGB V, §§ 1, 4 bis 6). Punktwert für IP/FU und BEMA 174 (KZV Berlin,
  // Vergütungsvereinbarung vdek 2026: „sowie für die Bema-Nrn. 174 (PBa, PBb)“), Beispiel KZV Nordrhein vdek I/2026: 1,5213 €.
  // 46 P. × 1,5213 € = 69,98 €, gerundet 70 €. Der Punktwert ist je KZV und Kasse verschieden.
  { key: "pflege_praev", label: "Mundgesundheitsplan und Mundpflege-Anleitung bei Pflegegrad (Kasse)", default: 70 },
  // Krankengymnastik auf zahnärztliche Verordnung bei CMD (HeilM-RL ZÄ, Diagnosegruppe CD1: bis zu 6 Einheiten je Verordnung).
  // X0501 29,63 € × 6 = 177,78 €, gerundet 178 € (Anlage 2 zum Vertrag Physiotherapie, gültig ab 01.01.2026). Manuelle Therapie
  // X1201: 35,59 € × 6 = 214 €. Vertragspreis ab 1.1.2027: KG_CMD_PREIS.
  { key: "kg_cmd", label: "Krankengymnastik bei CMD auf zahnärztliche Verordnung, 6 Einheiten (Kasse)", default: 178 },
  // Interimsprothese (Befunde 5.1 bis 5.4 der Festzuschuss-Richtlinie). Privat: Honorar z. B. GOZ 5200 (90,55 € bei 2,3)
  // plus Labor, das nicht in data/amtlich steht. Kein belegbarer Gesamtbetrag.
  { key: "interim_privat", label: "Übergangsprothese je Kiefer (nur Privatpatienten; 0 = nur Hinweis ohne Betrag)", default: 0 },
] as const;
export type PriceKey = (typeof PRICE_DEFS)[number]["key"];
export type Prices = Record<PriceKey, number>;

export const DEFAULT_PRICES = Object.fromEntries(
  PRICE_DEFS.map((d) => [d.key, d.default])
) as Prices;

/**
 * Krankengymnastik bei CMD: der voreingestellte Preis in beiden Fällen (lib/vertragspreise.ts). Ab 1.1.2027: X0501 = 30,47 € × 6 =
 * 182,82 €, gerundet 183 €. Die Einstellungen speichern alle Preise auf einmal; steht dort noch der voreingestellte Betrag, hat die
 * Praxis ihn nicht geändert.
 */
export const KG_CMD_PREIS: Voreingestellt = { price: DEFAULT_PRICES.kg_cmd, preis2027: 183 };

/** Praxis-Overrides (aus der DB, evtl. unvollständig) über die Standardwerte legen. */
export function resolvePrices(overrides: unknown): Prices {
  const out = { ...DEFAULT_PRICES };
  if (overrides && typeof overrides === "object") {
    for (const d of PRICE_DEFS) {
      const v = (overrides as Record<string, unknown>)[d.key];
      if (typeof v === "number" && Number.isFinite(v) && v >= 0) out[d.key] = v;
    }
  }
  return out;
}

export type OptionType =
  | "kasse"
  | "mehrkosten"
  | "privat"
  | "privatzusatz"
  | "regel"
  | "gleichartig"
  | "andersartig"
  /** Individuelle Gesundheitsleistung (Arztpraxen außerhalb der Zahnmedizin). */
  | "igel";

export interface ProposalOption {
  id: string;
  type: OptionType;
  name: string;
  /**
   * Verständlicher Name, nur wenn `name` ein Fachwort trägt (lib/klareNamen.ts). Reines Anzeigefeld für den
   * Vorschlags-Editor: groß `klar`, klein darunter `name`. `name` bleibt Schlüssel (Übersetzung, Schreiben, Einwilligung).
   */
  klar?: string;
  /** Kosten der Leistung in dem Fall, für den der Vorschlag gerechnet ist (PatientFactors.zuzahlungJahr). */
  total: number;
  /** Kosten in beiden Fällen, nur wo sich der voreingestellte Vertragspreis zum 1.1.2027 ändert (lib/vertragspreise.ts). */
  totalJe?: PreisJe;
  /**
   * Kosten je Bewilligungsjahr, nur bei der Regelversorgung mit den Durchschnittskosten der Festzuschuss-Richtlinie (regelPreis).
   * money nimmt sie, wenn für ein bestimmtes Jahr gerechnet wird: Wird der Plan 2027 bewilligt, gelten auch die Kosten 2027.
   */
  regelJe?: Record<ZuschussJahr, number>;
  benefits: string[];
  /** Kassenäquivalent bei Mehrkosten/Privatzusatz (§ 28 Abs. 2 SGB V). */
  base?: number;
  /** Kosten der Regelversorgung (Preis der Praxis), nur noch Rückfall, wenn kein Befund hinterlegt ist. */
  regel?: number;
  /** Festzuschuss-Befunde nach der Festzuschuss-Richtlinie (z. B. ["1.1", "1.3"]); bestimmen den Kassenanteil. */
  befunde?: string[];
  /** Wann die Kasse eine Selbstzahlerleistung doch übernimmt (Arztpraxen). */
  hinweis?: string;
  /** Kasten „Zum Nutzen“ (Arztpraxen): mit Quelle das, was die Quelle sagt, sonst neutral (lib/specialties.ts). */
  nutzen?: string;
  /** Quelle der Aussage in `nutzen` (lib/nutzenQuelle.ts). */
  nutzenQuelle?: NutzenQuellen;
  /**
   * `nutzen` ist ein Text, den die Praxis selbst zu einer eigenen Leistung eingetragen hat. Er erscheint als „Hinweis der
   * Praxis“, nicht im Kasten „Zum Nutzen“: Dort steht nur, was eine Quelle sagt, oder ein neutraler Satz.
   */
  nutzenVonPraxis?: boolean;
  /**
   * Gesetzliche Zuzahlung für Erwachsene (siehe zuzahlungBetrag). "heilmittelZusatz": Heilmittel auf derselben Verordnung
   * wie die Hauptleistung (z. B. Kompressionsbandagierung zur Lymphdrainage, Wärme zur Krankengymnastik, Hausbesuch):
   * 10 % der Kosten ohne eigene Pauschale, weil die Pauschale je Verordnung nur einmal anfällt. "arzneimittel" hat dieselben
   * Beträge wie "hilfsmittel", aber einen anderen Tag, der zählt (lib/zuzahlung.ts).
   */
  zuzahlung?: ZuzahlungAngabe;
  /** Eigene Bezeichnung der Leistungsart, z. B. "Selbstzahlerleistung" in Therapiepraxen. */
  typeLabel?: string;
  /**
   * Zusatzversicherung und Privattarif erstatten nichts. Nicht beim Bleaching: „Tarifabhängig können Zahnzusatzversicherungen
   * einen Teil der Kosten übernehmen.“ (Verbraucherzentrale, Bleaching-Seite, siehe PRICE_DEFS).
   */
  ohneErstattung?: boolean;
  /**
   * Neutraler Satz für den Patienten zu einer Option, die medizinisch nur selten passt (statt sie auszublenden).
   * Nicht `hinweis`: Der sagt, wann die Kasse zahlt.
   */
  einordnung?: string;
  /** Fester Satz statt der berechneten Aufpreis-Zeile, wo es keinen belegbaren Betrag gibt (aufpreisGegenBasis). */
  aufpreisFest?: string;
  /** Zuschlag für eine Goldlegierung an einer Regel-Variante; zählt nie zur Kassenleistung (money, Härtefall). */
  legierung?: number;
}

export interface ProposalItem {
  key: string;
  where: string;
  title: string;
  options: ProposalOption[];
  recommended: string | null;
  notes: { kind: "info" | "warn"; text: string }[];
  excluded: string[];
  /**
   * Zusatzleistung zu einer Kassenleistung (eigene Position, nur auf Wunsch): gilt erst als gewählt, wenn sie
   * ausdrücklich angekreuzt ist. `hauptKey` ist die Position der Kassenleistung, zu der sie gehört.
   */
  zusatz?: boolean;
  hauptKey?: string;
  /** Therapie-Fächer: Zahl der Behandlungen auf der Verordnung, für die Namen und Preise hier gelten (lib/verordnungsmenge.ts). */
  menge?: MengeAmPunkt;
}

export interface PatientFactors {
  age: number | null;
  insurance: "GKV" | "PKV";
  bonusYears: 0 | 5 | 10;
  haertefall: boolean;
  /** GKV: Erstattung der Zahnzusatzversicherung auf den Eigenanteil; PKV: Tariferstattung auf den Gesamtbetrag. */
  erstattungProzent: number;
  /**
   * Nach welchen Festzuschuss-Sätzen gerechnet wird. Maßgeblich ist das
   * Bewilligungsdatum des HKP durch die Kasse, nicht der Behandlungstermin.
   * Fehlt der Wert, gilt das Jahr aus defaultZuschussJahr().
   */
  zuschussJahr?: ZuschussJahr;
  /**
   * Nach welchen Beträgen die gesetzliche Zuzahlung gerechnet wird: 2026 bis 31.12.2026, 2027 ab 1.1.2027. Bei Heilmitteln
   * zählt der Tag der ersten Behandlung, bei Hilfsmitteln der Tag der Abgabe, bei Arzneimitteln der Tag, an dem das Rezept
   * eingelöst wird (lib/zuzahlung.ts). Fehlt der Wert, gilt das heutige Datum; bei einem gespeicherten Vorschlag das Datum,
   * an dem er erstellt wurde (vorschlagLesen in lib/proposalSchema.ts). So ändert sich ein Vorschlag am 1.1.2027 nicht still.
   * Am selben Fall hängen die voreingestellten Vertragspreise der Physiotherapie (lib/vertragspreise.ts).
   */
  zuzahlungJahr?: ZuzahlungJahr;
}

/** Eigene Leistung einer Arztpraxis (Einstellungen → Vorschlagspreise). */
export interface CustomOffer {
  id: string;
  anlass: string;
  name: string;
  price: number;
  kasse?: boolean;
  kasseWenn?: string;
  nutzen?: string;
  benefits?: string[];
}

/** Praxisdaten für Arztpraxen, beim Speichern in den Vorschlag übernommen. */
export interface MedInput {
  prices?: Record<string, number>;
  custom?: CustomOffer[];
}

export interface ProposalInput {
  teeth: Partial<Record<string, FindingCode>>;
  globals: Partial<Record<GlobalCode, boolean>>;
  patient: PatientFactors;
  /** Fachgebiet (lib/specialties.ts); fehlt es, gilt Zahnmedizin. */
  fach?: string;
  /** Gewählte Anlässe bei Arztpraxen. */
  anlaesse?: string[];
  /** Therapie-Fächer: Zahl der Behandlungen auf der Verordnung je Anlass, wo die Praxis sie eingetragen hat (lib/verordnungsmenge.ts). */
  anzahl?: Record<string, number>;
  med?: MedInput;
}



const pos = (n: number) => n % 10;
const toothKind = (n: number) => (pos(n) <= 3 ? "front" : pos(n) <= 5 ? "pre" : "molar");

/** Mesialer und distaler Nachbar nach FDI; 11 grenzt an 21, 41 an 31. */
export function neighbors(n: number): number[] {
  const q = Math.floor(n / 10);
  const d = pos(n);
  const out: number[] = [];
  if (d > 1) out.push(q * 10 + d - 1);
  else out.push(({ 1: 2, 2: 1, 3: 4, 4: 3 } as Record<number, number>)[q] * 10 + 1);
  if (d < 8) out.push(q * 10 + d + 1);
  return out;
}

const needsWork = (f: FindingCode | undefined) =>
  f === "zerstoert" || f === "stift" || f === "teilkrone" || f === "karies_gross" || f === "wurzel";

function emptyItem(key: string, where: string, title: string): ProposalItem {
  return { key, where, title, options: [], recommended: null, notes: [], excluded: [] };
}

/**
 * Sätze für den Patienten statt eines stillen Ausschlusses (Plan „jede Option“, 2.6). Neutral: keine Wertung,
 * kein „meist“ oder „nötig“ (lib/haltbarkeit.test.ts). Übersetzt im `content`-Wörterbuch jeder Sprache.
 */
export const ZAHN_TEXTE = {
  frontKomposit: "Im Frontzahnbereich zahlt die Kasse die zahnfarbene Komposit-Füllung.",
  frontKompositPkv: "Im Frontzahnbereich ist die Komposit-Füllung die Basisleistung.",
  frontInlay: "Ein Inlay ist im Frontzahnbereich nicht üblich. Bei sehr großem Defekt prüft Ihre Praxis, ob eine Krone in Frage kommt.",
  freiend: "Für eine Brücke fehlt am Ende der Zahnreihe der hintere Pfeilerzahn.",
  implantateEinzeln: "Implantate sind auch möglich. Ihre Praxis plant sie einzeln, deshalb steht hier kein Betrag.",
  festsitzendEinzeln: "Festsitzender Zahnersatz (Brücke oder Implantate) ist auch möglich. Ihre Praxis plant ihn einzeln, deshalb steht hier kein Betrag.",
  implantatgetragen: "Implantatgetragener Zahnersatz ist auch möglich. Ihre Praxis plant ihn einzeln, deshalb steht hier kein Betrag.",
  teleskop: "Eine Prothese mit Teleskopkronen ist auch möglich. Ihre Praxis plant sie einzeln, deshalb steht hier kein Betrag.",
  klebebruecke: "Bei einer Lücke an einem Schneidezahn ist auch eine Klebebrücke möglich. Ihre Praxis prüft, ob sie in Frage kommt.",
  wurzelBackenzahn: "Bei Backenzähnen zahlt die Kasse die Wurzelbehandlung nur unter bestimmten Bedingungen, zum Beispiel wenn damit eine geschlossene Zahnreihe erhalten bleibt. Das prüft Ihre Praxis.",
  inlayKlein: "Bei kleinem Defekt eher unüblich. Ob es in Frage kommt, entscheidet Ihre Praxis.",
  inlayDefekt: "Ob ein Inlay in Frage kommt, hängt von der Größe des Defekts ab. Das prüft Ihre Praxis.",
  pzrVorPar: "Die Zahnsteinentfernung zahlt die Kasse. Die Reihenfolge vor einer Parodontitis-Behandlung legt Ihre Praxis fest.",
  pzrVorParPkv: "Die Reihenfolge vor einer Parodontitis-Behandlung legt Ihre Praxis fest.",
  fissurErwachsene: "Bei Erwachsenen eher unüblich. Ob es in Frage kommt, entscheidet Ihre Praxis.",
  wurzelPrivat: "Nur wenn die Kasse die Wurzelbehandlung an diesem Zahn nicht übernimmt. Das prüft Ihre Praxis.",
  fissurKasse: "Bei Kindern und Jugendlichen bis 17 Jahre an den großen Backenzähnen.",
  parZusatz: "Zusätzliche Verfahren wie Laser sind als Privatleistung möglich. Ob sie in Frage kommen, bespricht Ihre Praxis mit Ihnen.",
  // Zahn entfernen bei entzündetem Nerv (Verbraucherzentrale, Wurzelbehandlung:
  // https://www.verbraucherzentrale.de/wissen/gesundheit-pflege/krankenversicherung/wurzelbehandlung-so-laeuft-sie-ab-und-das-zahlt-die-krankenkasse-111087)
  extraktionKasse: "Die gesetzliche Kasse zahlt das Entfernen des Zahns.",
  extraktion: "Wird der Zahn gezogen, entsteht eine Lücke. Wie sie versorgt wird, plant Ihre Praxis eigens.",
  // Knirschen (Verbraucherzentrale, CMD: https://www.verbraucherzentrale.de/wissen/gesundheit-pflege/krankenversicherung/was-zahlt-die-kasse-bei-kieferschmerzen-cmd-13253)
  schienePrivatKasse: "Die Kasse zahlt nur bestimmte Schienenarten. Andere Schienenarten zahlen gesetzlich Versicherte selbst.",
  schienePrivat: "Welche Schienenart in Frage kommt, entscheidet Ihre Praxis.",
  schienePrivatOhneBetrag: "Andere Schienenarten sind auch möglich, zum Beispiel CAD/CAM-gefertigt, gedruckt oder als Doppelschiene. Diese zahlen gesetzlich Versicherte selbst. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
  funktionsanalyseKasse: "Die gesetzliche Kasse darf diese Untersuchung nicht bezahlen (§ 28 Abs. 2 SGB V).",
  funktionsanalyse: "Ob diese Untersuchung vor der Schiene dazukommt, bespricht Ihre Praxis mit Ihnen.",
  funktionsanalyseInstr: "Bei weiterem Untersuchungsbedarf nach der klinischen Funktionsanalyse. Ob sie in Frage kommt, bespricht Ihre Praxis mit Ihnen.",
  funktionsanalyseInstrOhneBetrag: "Eine instrumentelle Funktionsanalyse ist auch möglich. Dabei werden die Bewegungen des Unterkiefers mit Geräten gemessen. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
  // Klebebrücke: alternative Regelversorgung zu Befund 2.1 (https://www.zm-online.de/archiv/2016/13/titel/neue-bema-leistungen);
  // 2.7 nur für den ersetzten Zahn, nicht für den Flügel (KZBV-Abrechnungshilfe Festzuschüsse 2026).
  klebebrueckeKasse: "Bei einem fehlenden Schneidezahn gibt die Kasse für die Klebebrücke den Festzuschuss für die Lücke wie bei der Brücke. Den Zuschuss für die Verblendung gibt es nur für den ersetzten Zahn, nicht für den Flügel.",
  klebebrueckeKarte: "Ob eine Klebebrücke in Frage kommt, prüft Ihre Praxis.",
  // Bleaching (Verbraucherzentrale, Quelle in PRICE_DEFS): „Die Schienen werden zu Hause täglich ein bis zwei Stunden getragen,
  // insgesamt in der Regel zwei Wochen“; internes Bleaching: „Diese Einlage wird einmal pro Woche ausgewechselt“.
  blHome: "Die Schienen werden zu Hause getragen, insgesamt in der Regel zwei Wochen (Verbraucherzentrale).",
  blPraxisOhneBetrag: "Die Zähne können auch in der Praxis aufgehellt werden (In-Office-Bleaching). Der Preis hängt davon ab, wie viele Zähne aufgehellt werden. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
  blIntern: "Nur für einzelne Zähne, die nach einer Wurzelbehandlung dunkel geworden sind. Ob es in Frage kommt, prüft Ihre Praxis.",
  blInternOhneBetrag: "Ein Zahn, der nach einer Wurzelbehandlung dunkel geworden ist, kann auch von innen aufgehellt werden (internes Bleaching). Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
  // Pflegebedürftige (G-BA-Richtlinie nach § 22a SGB V: https://www.g-ba.de/downloads/62-492-3062/RL_Pflegebeduerftige-Zahn-22a-SGV_2022-12-15_iK-2023-02-15.pdf):
  // § 7 „Die Entfernung harter Zahnbeläge erfolgt einmal im Kalenderhalbjahr.“; § 6 Abs. 6 „einmal im Kalenderhalbjahr“;
  // § 6 Abs. 2 Einbeziehung der Pflege- oder Unterstützungsperson. BEMA 107a (15 P.).
  zstPflege: "Bei Pflegegrad oder Eingliederungshilfe zahlt die Kasse die Zahnsteinentfernung einmal im Kalenderhalbjahr.",
  pflegeKasse: "Die Kasse zahlt das bei Versicherten mit Pflegegrad oder Eingliederungshilfe, einmal im Kalenderhalbjahr.",
  pflegePerson: "Unterstützt Sie jemand bei der Mundpflege, bezieht Ihre Praxis diese Pflege- oder Unterstützungsperson mit ein.",
  // Heilmittel auf zahnärztliche Verordnung (G-BA: https://www.g-ba.de/themen/veranlasste-leistungen/heilmittel/verordnung-heilmittel-vertragszahnaerztliche-versorgung/?id=154;
  // HeilM-RL ZÄ, CD1: „vorrangige Heilmittel: Krankengymnastik, Manuelle Therapie“, „bis zu 6 x/VO“, Ziel „Erlernen eines Eigenübungsprogramms“).
  kgCmdKasse: "Die Kasse zahlt sie, wenn Ihre Zahnarztpraxis eine Störung von Kiefergelenk oder Kaumuskeln feststellt und die Behandlung verordnet. Für Volljährige gilt die gesetzliche Zuzahlung.",
  kgCmd: "Die Behandlung macht eine Physiotherapiepraxis. Ob und welches Heilmittel verordnet wird (Krankengymnastik oder Manuelle Therapie), entscheidet Ihre Praxis.",
  // Interimsprothese, Befunde 5.1 bis 5.4 (FZ-RL: https://www.g-ba.de/downloads/62-492-4045/FZ-RL_2025-12-05_iK-2026-01-01.pdf):
  // „Lückengebiss nach Zahnverlust in Fällen, in denen eine endgültige Versorgung nicht sofort möglich ist“.
  interimKasse: "Die Kasse gibt dafür einen eigenen Festzuschuss, wenn die endgültige Versorgung nicht sofort möglich ist.",
  interim: "Ob eine Übergangsprothese dazukommt, entscheidet Ihre Praxis.",
  interimOhneBetrag: "Eine Übergangsprothese bis zur endgültigen Versorgung ist auch möglich. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
} as const;

/** Preis der Praxis für eine Option ohne belegbaren Beispielbetrag (PRICE_DEFS mit 0): erst mit Betrag eine Karte. */
const mitBetrag = (preis: number) => Number.isFinite(preis) && preis >= 0.5;

function toothItem(n: number, f: FindingCode, input: ProposalInput, P: Prices, anker?: { where: string; bruecke: boolean }): ProposalItem {
  const k = toothKind(n);
  const g = input.globals;
  const gkv = input.patient.insurance === "GKV";
  const r = emptyItem(`t${n}`, `Zahn ${n}`, FINDINGS[f]);
  const info = (text: string) => r.notes.push({ kind: "info", text });
  const warn = (text: string) => r.notes.push({ kind: "warn", text });
  // Privatpatienten: Name ohne Kassenwort (der Filter in buildProposal ersetzt nur „, Regelversorgung“).
  const fkName = gkv ? "Kassenfüllung (selbstadhäsiv)" : "Füllung (selbstadhäsiv)";
  // Inlays aus Keramik und Gold: Mehrkosten zur Kassenfüllung (§ 28 Abs. 2 SGB V), auch bei kleinem Defekt sichtbar.
  const inlays = (klein: boolean, einordnung?: string) => {
    const base = klein ? P.fk_klein : P.fk_gross;
    r.options.push({ id: "inlay", type: "mehrkosten", name: "Keramik-Inlay", total: klein ? P.inlay_klein : P.inlay, base, einordnung, benefits: ["Keramik, im Labor gefertigt", "wird eingeklebt", "Kasse zahlt Kassenfüllung anteilig"] });
    r.options.push({ id: "goldinlay", type: "mehrkosten", name: "Gold-Inlay", total: klein ? P.gold_inlay_klein : P.gold_inlay, base, einordnung, benefits: ["Goldlegierung, im Labor gefertigt", "wird einzementiert", "Kasse zahlt Kassenfüllung anteilig"] });
  };

  // Frontzahn: Mehrfarbentechnik zur ästhetischen Optimierung, nur auf ausdrücklichen Wunsch; Mehrkosten zur Kassenfüllung.
  const mehrfarben = (klein: boolean): ProposalOption => ({
    id: "mehrfarben", type: "mehrkosten", name: "Komposit-Füllung in Mehrfarbentechnik",
    total: klein ? P.komp_front_klein : P.komp_front_gross, base: klein ? P.fk_klein : P.fk_gross,
    benefits: ["mehrere Farbtöne, an den Zahn angepasst", "nur auf ausdrücklichen Wunsch", "Kasse zahlt Kassenfüllung anteilig"],
  });

  switch (f) {
    case "karies_klein":
    case "fuellung_defekt":
      if (k === "front") {
        r.options.push({ id: "fk", type: "kasse", name: "Komposit-Füllung", total: P.fk_klein, benefits: ["zahnfarben", "im Frontzahnbereich Kassenleistung"] });
        // Im Frontzahnbereich ist Komposit schon die Kassen- bzw. Basisleistung: kein Aufpreis-Komposit, dafür ein Satz.
        info(gkv ? ZAHN_TEXTE.frontKomposit : ZAHN_TEXTE.frontKompositPkv);
        // Jede Option sichtbar: Mehrfarbentechnik und Inlays auch vorne (Mehrkosten, § 28 Abs. 2 SGB V; BEMA 13 Nr. 1).
        r.options.push(mehrfarben(true));
        inlays(true, ZAHN_TEXTE.frontInlay);
        r.recommended = "fk";
      } else {
        r.options.push({ id: "fk", type: "kasse", name: fkName, total: P.fk_klein, benefits: ["zahnfarben, schnell gelegt"] });
        r.options.push({ id: "komp", type: "mehrkosten", name: "Mehrschicht-Komposit, adhäsiv", total: P.komp_klein, base: P.fk_klein, benefits: ["Füllung in mehreren Schichten", "mit Haftvermittler am Zahn befestigt", "Kasse zahlt Kassenfüllung anteilig"] });
        // Inlays auch bei kleinem Defekt zeigen, mit neutraler Einordnung statt Ausschluss
        inlays(true, f === "karies_klein" ? ZAHN_TEXTE.inlayKlein : ZAHN_TEXTE.inlayDefekt);
        r.recommended = "fk";
      }
      if (f === "fuellung_defekt") warn("Defekte Füllung angegeben: Die Praxis prüft, welche Füllungen ersetzt werden.");
      break;

    case "karies_gross":
      if (k === "front") {
        r.options.push({ id: "fk", type: "kasse", name: "Komposit-Füllung", total: P.fk_gross, benefits: ["zahnfarben", "Kassenleistung"] });
        // Jede Option sichtbar: Mehrfarbentechnik und Inlays auch vorne; der Satz zu Inlay und Krone steht an den Inlay-Karten.
        r.options.push(mehrfarben(false));
        inlays(false, ZAHN_TEXTE.frontInlay);
        r.recommended = "fk";
      } else {
        r.options.push({ id: "fk", type: "kasse", name: fkName, total: P.fk_gross, benefits: ["zahnfarben, schnell gelegt"] });
        r.options.push({ id: "komp", type: "mehrkosten", name: "Mehrschicht-Komposit, adhäsiv", total: P.komp_gross, base: P.fk_gross, benefits: ["zahnfarben", "Füllung in mehreren Schichten", "Kasse zahlt Kassenfüllung anteilig"] });
        inlays(false);
        r.recommended = "fk";
        if (g.bruxismus) warn("Knirschen angegeben: Die Praxis prüft Material und Schiene.");
      }
      break;

    case "wurzel":
      r.options.push({ id: "wk", type: "kasse", name: gkv ? "Wurzelbehandlung, Kassenleistung" : "Wurzelbehandlung", total: P.wk_kasse, benefits: ["Kassenleistung", "Standardinstrumente"] });
      r.options.push({ id: "wkplus", type: "privatzusatz", name: "Wurzelbehandlung mit Endo-Zusatz", total: P.wk_kasse + P.wk_plus, base: P.wk_kasse, benefits: ["maschinelle Aufbereitung", "Arbeit unter dem Mikroskop", "Kasse zahlt Grundleistung"] });
      if (k === "molar" && gkv) {
        // Backenzahn: Die Kasse zahlt nur unter Bedingungen (Behandlungsrichtlinie). Sonst ganz privat nach GOZ.
        r.options.push({ id: "wkprivat", type: "privat", name: "Wurzelbehandlung als Privatleistung", total: P.wk_privat, einordnung: ZAHN_TEXTE.wurzelPrivat, benefits: ["ganze Behandlung privat berechnet"] });
        info(ZAHN_TEXTE.wurzelBackenzahn);
      }
      // Weitere Kassenleistung: den Zahn entfernen. Die Wurzelbehandlung bleibt an Position 0 und vorgewählt; keine
      // Aufpreis-Zeile (aufpreisGegenBasis: weitere Kassenleistung). Verbraucherzentrale (Wurzelbehandlung, ZAHN_TEXTE):
      // „Wenn alle Versuche, den Zahn zu erhalten, scheitern, bleibt als letzte Möglichkeit nur noch, ihn zu ziehen.“ und
      // „Die Extraktion selbst wird von der gesetzlichen Krankenkasse bezahlt.“ Backenzahn: BEMA 44 / GOZ 3010 (mehrwurzelig),
      // sonst BEMA 43 / GOZ 3000 (einwurzelig; 14 und 24 haben oft zwei Wurzeln, dann rechnet die Praxis BEMA 44 bzw. GOZ 3010).
      r.options.push({
        id: "ext",
        type: "kasse",
        name: "Zahn entfernen (Extraktion)",
        total: k === "molar" ? (gkv ? P.ext_mehr : P.ext_mehr_privat) : gkv ? P.ext_ein : P.ext_ein_privat,
        hinweis: gkv ? ZAHN_TEXTE.extraktionKasse : undefined,
        einordnung: ZAHN_TEXTE.extraktion,
        benefits: gkv ? ["der Zahn wird gezogen", "Kassenleistung", "die Lücke plant Ihre Praxis danach eigens"] : ["der Zahn wird gezogen", "die Lücke plant Ihre Praxis danach eigens"],
      });
      r.recommended = "wk";
      // Ob danach eine Krone dazukommt, entscheidet die Praxis. Der Patient liest dazu keine Aussage der Software.
      if (k === "molar") warn("Seitenzahn mit Wurzelbehandlung: Die Praxis prüft, ob danach eine Krone dazukommt.");
      break;

    case "teilkrone": {
      // Befund 1.2: großer Substanzdefekt, aber erhaltene Zahnwand. Regelversorgung ist die metallische Teilkrone.
      const tb = ["1.2"];
      const regelTk = (plus = 0) => (gkv ? regelPreis(tb, input.patient, plus) : { total: P.teilkrone_regel + plus });
      r.options.push({ id: "tk", type: "regel", name: "Teilkrone aus Metall, Regelversorgung", ...regelTk(), regel: P.teilkrone_regel, befunde: tb, benefits: ["die gesunde Zahnwand bleibt stehen"] });
      // Goldlegierung: bei Kassenpatienten weiter Regelversorgung, nur die Legierung kostet mehr (gleicher Festzuschuss).
      const legTk = P.legierung_gold_teilkrone;
      r.options.push({ id: "tkgold", type: gkv ? "regel" : "gleichartig", name: gkv ? "Gold-Teilkrone, Regelversorgung" : "Gold-Teilkrone", ...regelTk(legTk), legierung: legTk, regel: P.teilkrone_regel, befunde: tb, benefits: ["Goldlegierung", "die gesunde Zahnwand bleibt stehen", "gleicher Festzuschuss"] });
      r.options.push({ id: "tkk", type: "gleichartig", name: "Keramik-Teilkrone", total: P.teilkrone_keramik, regel: P.teilkrone_regel, befunde: tb, benefits: ["zahnfarben, metallfrei", "die gesunde Zahnwand bleibt stehen", "gleicher Festzuschuss"] });
      r.recommended = "tk";
      info("Eine Teilkrone bedeckt nur einen Teil des Zahns.");
      if (g.bruxismus) warn("Knirschen angegeben: Die Praxis prüft Material und Schichtstärke der Keramik.");
      break;
    }

    case "stift":
    case "zerstoert": {
      // Kassenpatienten: Die Regelversorgung wird nach BEMA und BEL II abgerechnet, nicht nach dem Preis der Praxis.
      // Geschätzt wird sie mit den Durchschnittskosten der Festzuschuss-Richtlinie (100-%-Betrag des Befunds).
      // Wurzelbehandelter Zahn mit Stiftaufbau: zusätzlich Befund 1.4 (konfektionierter Stiftaufbau).
      const mitStift = f === "stift";
      const kb = mitStift ? [...kronenBefunde(n), "1.4"] : kronenBefunde(n);
      const sichtbar = VERBLENDBEREICH.has(n);
      const stiftPreis = mitStift ? P.stift : 0;
      const st = mitStift ? " mit Stiftaufbau" : "";
      if (mitStift) info(gkv ? "Der Stiftaufbau gibt der Krone Halt, wenn vom Zahn zu wenig übrig ist. Die Kasse gibt dafür einen eigenen Festzuschuss." : "Der Stiftaufbau gibt der Krone Halt, wenn vom Zahn zu wenig übrig ist.");
      const regelKr = (plus = 0) => (gkv ? regelPreis(kb, input.patient, plus) : { total: P.krone_regel + stiftPreis + plus });
      r.options.push({ id: "kr", type: "regel", name: mitStift ? "Krone mit Stiftaufbau, Regelversorgung" : "Krone, Regelversorgung", ...regelKr(), regel: P.krone_regel + stiftPreis, befunde: kb, benefits: [sichtbar ? "Metall mit Keramikverblendung auf der sichtbaren Seite" : "Metall, im Seitenzahnbereich unverblendet"] });
      // Goldlegierung statt Nichtedelmetall: bei Kassenpatienten weiter Regelversorgung (BEMA 20a/20b) mit gleichem
      // Festzuschuss; den Zuschlag für die Legierung zahlt der Patient. Privatpatienten: Wahlleistung.
      const legKr = P.legierung_gold_krone;
      const goldName = sichtbar
        ? gkv ? `Verblendete Krone auf Goldlegierung${st}, Regelversorgung` : `Verblendete Goldkrone${st}`
        : gkv ? `Goldkrone${st}, Regelversorgung` : `Goldkrone${st}`;
      r.options.push({ id: "krgold", type: gkv ? "regel" : "gleichartig", name: goldName, ...regelKr(legKr), legierung: legKr, regel: P.krone_regel + stiftPreis, befunde: kb, benefits: [sichtbar ? "Goldlegierung mit Keramikverblendung" : "Goldlegierung, unverblendet", "gleicher Festzuschuss"] });
      // Metallkeramik ist gleichartig: außerhalb des Verblendbereichs jede Verblendung, im Verblendbereich die Vollverblendung
      // (die Regelversorgung ist dort nur auf der sichtbaren Seite verblendet, BEMA 20b).
      r.options.push(
        sichtbar
          ? { id: "krvmk", type: "gleichartig", name: `Vollverblendete Metallkeramik-Krone${st}`, total: P.krone_vmk + stiftPreis, regel: P.krone_regel + stiftPreis, befunde: kb, benefits: ["Metall, rundum mit Keramik verblendet", "gleicher Festzuschuss"] }
          : { id: "krvmk", type: "gleichartig", name: `Metallkeramik-Krone (verblendet)${st}`, total: P.krone_vmk + stiftPreis, regel: P.krone_regel + stiftPreis, befunde: kb, benefits: ["Metall mit Keramikverblendung", "gleicher Festzuschuss"] }
      );
      r.options.push({ id: "krvk", type: "gleichartig", name: mitStift ? "Vollkeramik-Krone mit Stiftaufbau" : "Vollkeramik-Krone", total: P.krone_vk + stiftPreis, regel: P.krone_regel + stiftPreis, befunde: kb, benefits: ["zahnfarben, metallfrei", "gleicher Festzuschuss"] });
      // Welche Krone es wird, besprechen Praxis und Patient. Die Software vergleicht die Kronen nicht (kein „gleichwertig“).
      r.recommended = "kr";
      if (anker) {
        // Nachbar einer Lücke: Bei einer Brücke ist die Krone des Pfeilerzahns in der Brücke enthalten.
        r.options.push({ id: "anker", type: "regel", typeLabel: "In der Brücke enthalten", name: `Entfällt bei einer Brücke (${anker.where})`, total: 0, benefits: ["als Brückenpfeiler in der Brücke enthalten"] });
        if (anker.bruecke) r.recommended = "anker";
        info(`Wird dieser Zahn Pfeiler einer Brücke (${anker.where}), ist seine Krone dort enthalten. Eine eigene Krone kommt nur dazu, wenn die Lücke anders versorgt wird.`);
      }
      if (g.bruxismus) warn("Knirschen angegeben: Die Praxis prüft das Material der Krone.");
      break;
    }

    case "fehlt":
      // Lücken werden je Kiefer gemeinsam geplant (lueckenItem). Hier kommt nur der Weisheitszahn an.
      r.excluded.push("Fehlender Weisheitszahn: kein Vorschlag zum Ersatz.");
      break;

    case "fissur": {
      const age = input.patient.age;
      const kid = age != null && age < 18;
      if (kid && (pos(n) === 6 || pos(n) === 7) && gkv) {
        r.options.push({ id: "fv", type: "kasse", name: "Fissurenversiegelung", total: P.fv_kasse, benefits: ["Versiegelung der Rillen auf der Kaufläche", "Kassenleistung bis 17 Jahre"] });
        r.recommended = "fv";
      } else if (kid || !gkv) {
        // Privatleistung ohne Kasse: keine Vorauswahl (kasseZuerst)
        r.options.push({ id: "fv", type: "privat", name: "Fissurenversiegelung", total: P.fv_privat, benefits: ["Versiegelung der Rillen auf der Kaufläche"] });
      } else {
        // Kassenpatienten ab 18 oder ohne bekanntes Alter: als Privatleistung sichtbar, mit dem Satz, wann die Kasse zahlt.
        r.options.push({ id: "fv", type: "privat", name: "Fissurenversiegelung", total: P.fv_privat, hinweis: ZAHN_TEXTE.fissurKasse, einordnung: age != null ? ZAHN_TEXTE.fissurErwachsene : undefined, benefits: ["Versiegelung der Rillen auf der Kaufläche"] });
      }
      break;
    }
  }
  return r;
}

function globalItem(code: GlobalCode, input: ProposalInput, P: Prices): ProposalItem | null {
  const g = input.globals;
  const gkv = input.patient.insurance === "GKV";
  const r = emptyItem(`g${code}`, "Allgemein", GLOBAL_FINDINGS[code]);
  switch (code) {
    case "zahnstein":
      // Bei Pflegegrad oder Eingliederungshilfe zweimal im Jahr (BEMA 107a, ZAHN_TEXTE.zstPflege); nur Kassenpatienten.
      r.options.push({ id: "zst", type: "kasse", name: "Zahnsteinentfernung", total: P.zst, hinweis: gkv ? ZAHN_TEXTE.zstPflege : undefined, benefits: ["einmal im Kalenderjahr Kassenleistung", "entfernt harte Beläge"] });
      // PZR immer sichtbar; bei Parodontitis mit dem Satz, dass die Praxis die Reihenfolge festlegt.
      r.options.push({
        id: "pzr",
        type: "privat",
        name: "Professionelle Zahnreinigung",
        total: P.pzr,
        einordnung: g.psi ? (input.patient.insurance === "GKV" ? ZAHN_TEXTE.pzrVorPar : ZAHN_TEXTE.pzrVorParPkv) : undefined,
        benefits: ["auch weiche Beläge und Verfärbungen", "Zahnzwischenräume, Politur, Fluorid", "manche Zusatzversicherungen erstatten einen Teil"],
      });
      r.recommended = "zst";
      return r;
    case "psi":
      r.options.push({ id: "par", type: "kasse", name: "Parodontitis-Behandlung mit Nachsorge", total: P.par, benefits: ["Kassenleistung inklusive Nachsorge (UPT)", "Reinigung der Zahnfleischtaschen"] });
      // Kein Laser-Zusatz als Option mit Preis: Die S3-Leitlinie (AWMF 083-043) war beim Bau nicht im Wortlaut abrufbar; ohne
      // gelesene Quelle keine bezahlte Option und keine Nutzenaussage (Plan „jede Option“, 2.5). Zeigen statt verschweigen:
      // ein neutraler Satz ohne Betrag und ohne Aussage zum Nutzen.
      r.notes.push({ kind: "info", text: ZAHN_TEXTE.parZusatz });
      r.recommended = "par";
      return r;
    case "bruxismus":
      r.options.push({ id: "schiene", type: "kasse", name: "Aufbissschiene", total: P.schiene, benefits: ["herausnehmbare Schiene aus Kunststoff", "bei Indikation Kassenleistung"] });
      // Andere Schienenart nur bei Kassenpatienten (bei Privatpatienten gibt es keine Kassenschiene). Verbraucherzentrale (CMD):
      // „Alle Schienenarten, die von den oben genannten abweichen, müssen gesetzlich Versicherte selbst bezahlen“ (z. B. CAD/CAM-
      // gefertigte, gedruckte, Doppel-, Myozentrikschienen); „Privat zu zahlende Schienen können je nach Laborhonorar mehrere
      // hundert Euro kosten“. Privat statt Mehrkosten: Die Mehrkostenregel in § 28 Abs. 2 SGB V gilt nur für Füllungen.
      // Kein belegbarer Beispielbetrag: Karte erst mit Preis der Praxis, sonst ein Satz ohne Betrag.
      if (gkv) {
        if (mitBetrag(P.schiene_privat))
          r.options.push({ id: "schieneprivat", type: "privat", name: "Schiene in anderer Ausführung (z. B. CAD/CAM-gefertigt, gedruckt, Doppelschiene)", total: P.schiene_privat, hinweis: ZAHN_TEXTE.schienePrivatKasse, einordnung: ZAHN_TEXTE.schienePrivat, benefits: ["andere Herstellungsart oder Bauform als die Kassenschiene", "ganz selbst bezahlt"] });
        else r.notes.push({ kind: "info", text: ZAHN_TEXTE.schienePrivatOhneBetrag });
      }
      // Instrumentelle Funktionsanalyse (Verbraucherzentrale, CMD): „Danach kann bei weiterem Untersuchungsbedarf die
      // ‚Instrumentelle Funktionsanalyse‘ zum Einsatz kommen. Dabei werden die Funktionen im Kiefer gemessen, etwa mit Geräten zur
      // elektronischen Aufzeichnung von Unterkieferbewegungen.“ GOZ 8010 ff.; Umfang verschieden, kein belegbarer Beispielbetrag.
      // Mit Preis der Praxis eine eigene Zusatz-Position (globalZusaetze), sonst dieser Satz.
      if (!mitBetrag(P.funktionsanalyse_instr)) r.notes.push({ kind: "info", text: ZAHN_TEXTE.funktionsanalyseInstrOhneBetrag });
      r.recommended = "schiene";
      return r;
    case "bleaching": {
      // Verfahren der Zahnarztpraxis nach der Verbraucherzentrale (Quelle und Preise in PRICE_DEFS). ohneErstattung nicht gesetzt:
      // „Tarifabhängig können Zahnzusatzversicherungen einen Teil der Kosten übernehmen.“ (dieselbe Quelle).
      const wunsch = "auf ausdrücklichen Wunsch (§ 2 Abs. 3 GOZ)";
      r.options.push({ id: "bl", type: "privat", name: "Bleaching", total: P.bleaching, benefits: [wunsch] });
      // „Dabei erhält man vom Zahnarzt individuell angepasste Kunststoffschienen mit eingefülltem Karbamidperoxid-Gel.“
      r.options.push({ id: "bl_home", type: "privat", name: "Aufhellen zu Hause mit Schiene (Home-Bleaching)", total: P.bleaching_home, einordnung: ZAHN_TEXTE.blHome, benefits: ["Schienen werden in der Praxis angepasst", "Gel aus Karbamidperoxid, Anwendung zu Hause", wunsch] });
      // „Das Bleichmittel kann ausschließlich in der Zahnarztpraxis aufgetragen werden.“ Die Quelle nennt nur einen Preis je Zahn
      // (30 bis 70 €), der Befund kennt die Zahl der Zähne nicht: Karte erst mit dem Preis der Praxis für die ganze Behandlung,
      // sonst ein Satz ohne Betrag (sonst stünde ein Zahnpreis als Gesamtbetrag in Summe und Aufpreis-Zeile).
      if (mitBetrag(P.bleaching_praxis))
        r.options.push({ id: "bl_praxis", type: "privat", name: "Aufhellen in der Praxis (In-Office-Bleaching)", total: P.bleaching_praxis, benefits: ["das Mittel wird nur in der Praxis aufgetragen", "je nach Wunschfarbe mehrere Termine", wunsch] });
      else r.notes.push({ kind: "info", text: ZAHN_TEXTE.blPraxisOhneBetrag });
      // „für das Power-Bleachen mit Lampe etwa 600 bis 800 Euro“
      r.options.push({ id: "bl_power", type: "privat", name: "Aufhellen in der Praxis mit Lampe (Power-Bleaching)", total: P.bleaching_power, benefits: ["in der Praxis, mit Lampe", wunsch] });
      // „Bei einer dritten Variante werden Zähne, die durch eine Wurzelkanalbehandlung dunkel geworden sind, von innen aufgehellt.“
      // Kein Betrag in der Quelle: Karte erst mit Preis der Praxis (je Zahn), sonst ein Satz ohne Betrag.
      if (mitBetrag(P.bleaching_intern))
        r.options.push({ id: "bl_intern", type: "privat", name: "Aufhellen eines wurzelbehandelten Zahns von innen (internes Bleaching)", total: P.bleaching_intern, einordnung: ZAHN_TEXTE.blIntern, benefits: ["für einen Zahn, der nach einer Wurzelbehandlung dunkel geworden ist", "Einlage im Zahn, einmal pro Woche gewechselt", wunsch] });
      else r.notes.push({ kind: "info", text: ZAHN_TEXTE.blInternOhneBetrag });
      // Keine Vorauswahl: Sorrida merkt eine Leistung ohne Kassenanteil nie vor (kasseZuerst); „Von Ihrer Praxis vorgemerkt“
      // sieht der Patient nur bei einer Option, die die Praxis selbst angeklickt hat.
      // VO (EG) 1223/2009, Anhang III lfd. Nr. 12 (Fassung der VO (EU) 344/2013 nach RL 2011/84/EU): Zahnaufheller mit
      // mehr als 0,1 % bis 6 % Wasserstoffperoxid „Nicht bei Personen unter 18 Jahren anwenden“. Hinweis nur an die Praxis
      // (Art „warn“); bei bekanntem Alter unter 18 mit dem Alter als Anlass.
      const minderjaehrig = input.patient.age != null && input.patient.age < 18;
      r.notes.push({
        kind: "warn",
        text: minderjaehrig
          ? "Laut Geburtsdatum unter 18 Jahre alt: Zahnaufheller mit mehr als 0,1 % Wasserstoffperoxid nicht bei Personen unter 18 Jahren anwenden (VO (EG) 1223/2009, Anhang III Nr. 12)."
          : "Zahnaufheller mit mehr als 0,1 % Wasserstoffperoxid nicht bei Personen unter 18 Jahren anwenden (VO (EG) 1223/2009, Anhang III Nr. 12).",
      });
      const hasKaries = Object.values(input.teeth).some(
        (f) => f === "karies_klein" || f === "karies_gross" || f === "fuellung_defekt"
      );
      if (hasKaries) r.notes.push({ kind: "warn", text: "Karies angegeben: Die Praxis legt die Reihenfolge von Versorgung und Aufhellen fest. Füllungen hellen nicht mit auf." });
      return r;
    }
    case "raucher":
      // Nur Patientenfaktor für andere Regeln, kein eigener Befund mit Optionen.
      return null;
  }
}

/**
 * Zusatz-Positionen zu einem allgemeinen Befund: eigene Leistungen neben der Kassenleistung, keine Alternative zu ihr
 * (zusatz: true, nur auf Wunsch gewählt, wie die Zusätze in lib/fachangebote.ts).
 */
function globalZusaetze(code: GlobalCode, input: ProposalInput, P: Prices): ProposalItem[] {
  const gkv = input.patient.insurance === "GKV";
  const out: ProposalItem[] = [];
  const zusatz = (id: string, o: ProposalOption): ProposalItem => ({
    ...emptyItem(`g${code}__${id}`, "Allgemein", GLOBAL_FINDINGS[code]),
    options: [o],
    zusatz: true,
    hauptKey: `g${code}`,
  });
  if (code === "zahnstein" && gkv) {
    // Mundgesundheitsstatus, Mundgesundheitsplan und Mundgesundheitsaufklärung (BEMA 174a/174b, Preis in PRICE_DEFS) bei
    // Pflegegrad oder Eingliederungshilfe, Quelle in ZAHN_TEXTE. Kassenleistung mit Bedingung: eigene Position, nie vorgewählt.
    out.push(
      zusatz("pflege_praev", {
        id: "pflege_praev",
        type: "kasse",
        name: "Mundgesundheitsplan und Anleitung zur Mundpflege bei Pflegegrad oder Eingliederungshilfe (Mundgesundheitsstatus und Mundgesundheitsaufklärung)",
        total: P.pflege_praev,
        hinweis: ZAHN_TEXTE.pflegeKasse,
        einordnung: ZAHN_TEXTE.pflegePerson,
        benefits: ["Erhebung des Mundgesundheitsstatus mit einem Plan zur Mundpflege", "Anleitung zur Reinigung von Zähnen und Zahnersatz", "Kassenleistung"],
      })
    );
  }
  if (code === "bruxismus") {
    // Klinische Funktionsanalyse, GOZ 8000 (Preis in PRICE_DEFS). Laut Gesetz nie Kassenleistung, § 28 Abs. 2 SGB V
    // (https://www.gesetze-im-internet.de/sgb_5/__28.html): „Ebenso gehören funktionsanalytische und funktionstherapeutische
    // Maßnahmen nicht zur zahnärztlichen Behandlung; sie dürfen von den Krankenkassen auch nicht bezuschußt werden.“
    // Verbraucherzentrale (CMD, ZAHN_TEXTE): „Ebenfalls Privatleistung ist die Funktionsanalyse“; „stellt die Ärztin oder der
    // Arzt Fragen, schaut sich den Kiefer an und tastet Kaumuskeln und Kiefergelenke ab“. Kein Nutzentext.
    out.push(
      zusatz("fa", {
        id: "fa",
        type: "privat",
        name: "Untersuchung von Kiefergelenk und Kaumuskeln (klinische Funktionsanalyse)",
        total: P.funktionsanalyse,
        hinweis: gkv ? ZAHN_TEXTE.funktionsanalyseKasse : undefined,
        einordnung: ZAHN_TEXTE.funktionsanalyse,
        benefits: ["Fragen zu Beschwerden, Abtasten von Kaumuskeln und Kiefergelenken", "mit schriftlicher Dokumentation"],
      })
    );
    // Instrumentelle Funktionsanalyse: nur mit Preis der Praxis als Position, sonst ein Satz im Befund (globalItem).
    if (mitBetrag(P.funktionsanalyse_instr))
      out.push(
        zusatz("ifa", {
          id: "ifa",
          type: "privat",
          name: "Messung der Kieferbewegungen mit Geräten (instrumentelle Funktionsanalyse)",
          total: P.funktionsanalyse_instr,
          hinweis: gkv ? ZAHN_TEXTE.funktionsanalyseKasse : undefined,
          einordnung: ZAHN_TEXTE.funktionsanalyseInstr,
          benefits: ["zum Beispiel elektronische Aufzeichnung der Unterkieferbewegungen"],
        })
      );
    // Krankengymnastik auf zahnärztliche Verordnung (HeilM-RL ZÄ, CD1; Preis in PRICE_DEFS, Quelle in ZAHN_TEXTE). Nur
    // Kassenpatienten; eigene Verordnung mit Pauschale, deshalb zuzahlung "heilmittel".
    if (gkv)
      out.push(
        zusatz("kg_cmd", {
          id: "kg_cmd",
          type: "kasse",
          name: "Krankengymnastik auf Verordnung Ihrer Zahnarztpraxis bei Beschwerden an Kiefergelenk oder Kaumuskeln (6 Einheiten)",
          ...preisImVorschlag(KG_CMD_PREIS, P.kg_cmd === KG_CMD_PREIS.price ? undefined : P.kg_cmd, input.patient.zuzahlungJahr ?? zuzahlungJahrAm()),
          zuzahlung: "heilmittel",
          hinweis: ZAHN_TEXTE.kgCmdKasse,
          einordnung: ZAHN_TEXTE.kgCmd,
          benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "bis zu 6 Termine je Verordnung", "mit Anleitung zu Übungen für zu Hause"],
        })
      );
  }
  return out;
}

const SCHNEIDEZAEHNE = new Set([12, 11, 21, 22, 42, 41, 31, 32]);

/** Zusammengehörige Lücken eines Kiefers mit den Befunden der Festzuschuss-Richtlinie. */
export interface LueckenGruppe {
  kiefer: "OK" | "UK";
  /** 2 = zahnbegrenzte Lücken (Brücke), 3 = Freiend oder mehr als vier fehlende Zähne (Teilprothese), 4 = Restbestand bis drei Zähne oder zahnlos. */
  klasse: 2 | 3 | 4;
  zaehne: number[];
  /** Pfeilerzähne neben den Lücken (nur Klasse 2). */
  anker: number[];
  befunde: string[];
  /** Nur Klasse 3: warum keine Brücke (Lücke am Ende der Zahnreihe, mehr als vier Zähne, eine Lücke zu lang). */
  grund?: "freiend" | "zuViele" | "zuLang";
}

/**
 * Plant die Lücken eines Kiefers. Weisheitszähne zählen weder als fehlend noch als Pfeiler.
 * Klasse 2 (Befunde 2.1 bis 2.5, dazu 2.7 je sichtbarem ersetztem Zahn und Pfeiler): höchstens vier fehlende
 * Zähne im Kiefer, keine Lücke am Ende der Zahnreihe, je Lücke höchstens drei Zähne bzw. vier Schneidezähne.
 * Sonst einmal 3.1 je Kiefer; bei höchstens drei verbliebenen Zähnen 4.1/4.3, zahnlos 4.2/4.4.
 */
export function planKiefer(arch: readonly number[], teeth: ProposalInput["teeth"]): LueckenGruppe[] {
  const oben = Math.floor(arch[0] / 10) <= 2;
  const kiefer = oben ? "OK" : "UK";
  const row = arch.filter((n) => pos(n) !== 8);
  const fehlt = (n: number | undefined) => n != null && teeth[String(n)] === "fehlt";
  const luecken: { zaehne: number[]; anker: number[]; freiend: boolean }[] = [];
  for (let i = 0; i < row.length; i++) {
    if (!fehlt(row[i])) continue;
    let j = i;
    while (fehlt(row[j + 1])) j++;
    luecken.push({
      zaehne: row.slice(i, j + 1),
      freiend: i === 0 || j === row.length - 1,
      anker: [row[i - 1], row[j + 1]].filter((x): x is number => x != null),
    });
    i = j;
  }
  const alle = luecken.flatMap((l) => l.zaehne);
  if (!alle.length) return [];
  if (alle.length === row.length) return [{ kiefer, klasse: 4, zaehne: alle, anker: [], befunde: [oben ? "4.2" : "4.4"] }];
  if (row.length - alle.length <= 3) return [{ kiefer, klasse: 4, zaehne: alle, anker: [], befunde: [oben ? "4.1" : "4.3"] }];
  const bruecke =
    alle.length <= 4 &&
    luecken.every((l) => !l.freiend && (l.zaehne.length <= 3 || (l.zaehne.length === 4 && l.zaehne.every((z) => SCHNEIDEZAEHNE.has(z)))));
  if (!bruecke) {
    const grund = luecken.some((l) => l.freiend) ? "freiend" : alle.length > 4 ? "zuViele" : "zuLang";
    return [{ kiefer, klasse: 3, zaehne: alle, anker: [], befunde: ["3.1"], grund }];
  }

  // Lücken mit gemeinsamem Pfeiler gehören zu einer Brücke: die größte bekommt 2.1 bis 2.4, eine angrenzende Einzellücke 2.5.
  const gruppen: (typeof luecken)[] = [];
  for (const l of luecken) {
    const prev = gruppen[gruppen.length - 1];
    if (prev && prev[prev.length - 1].anker.includes(l.anker[0])) prev.push(l);
    else gruppen.push([l]);
  }
  return gruppen.map((gr) => {
    const haupt = gr.reduce((a, b) => (b.zaehne.length > a.zaehne.length ? b : a));
    const befunde = gr.map((l) => (l !== haupt && l.zaehne.length === 1 ? "2.5" : `2.${l.zaehne.length}`));
    const zaehne = gr.flatMap((l) => l.zaehne);
    const anker = [...new Set(gr.flatMap((l) => l.anker))];
    befunde.push(...[...zaehne, ...anker].filter((z) => VERBLENDBEREICH.has(z)).map(() => "2.7"));
    return { kiefer, klasse: 2 as const, zaehne, anker, befunde };
  });
}

const lueckenWo = (g: LueckenGruppe) =>
  g.zaehne.length === 1 ? `Zahn ${g.zaehne[0]}` : g.klasse === 2 ? `Zähne ${g.zaehne.join(", ")}` : g.kiefer === "OK" ? "Oberkiefer" : "Unterkiefer";

/** Schlüssel des Eintrags: Einzelzahnlücken behalten „t36“, damit gespeicherte Vorschläge ihre Wahl behalten. */
const lueckenKey = (g: LueckenGruppe) => (g.zaehne.length === 1 ? `t${g.zaehne[0]}` : g.klasse === 2 ? `l${g.zaehne.join("-")}` : `k${g.kiefer}`);

function lueckenItem(g: LueckenGruppe, input: ProposalInput, P: Prices): ProposalItem {
  const gl = input.globals;
  const gkv = input.patient.insurance === "GKV";
  const n = g.zaehne.length;
  const zahnlos = g.befunde[0] === "4.2" || g.befunde[0] === "4.4";
  const r = emptyItem(lueckenKey(g), lueckenWo(g), n === 1 ? FINDINGS.fehlt : zahnlos ? "Zahnloser Kiefer" : `${n} Zähne fehlen`);
  const info = (text: string) => r.notes.push({ kind: "info", text });
  const warn = (text: string) => r.notes.push({ kind: "warn", text });
  const implantate = n === 1 ? "Implantat mit Krone" : `${n} Implantate mit Kronen`;

  if (g.klasse === 2) {
    const glieder = n + g.anker.length;
    const faktor = glieder / 3;
    const brName = glieder === 3 ? "Brücke, Regelversorgung" : `Brücke (${glieder} Glieder), Regelversorgung`;
    r.options.push({ id: "br", type: "regel", name: brName, ...(gkv ? regelPreis(g.befunde, input.patient) : { total: Math.round(P.bruecke_regel * faktor) }), regel: P.bruecke_regel, befunde: g.befunde, benefits: ["festsitzend", "Nachbarzähne werden beschliffen"] });
    // Metallkeramik ist gleichartig: Liegt ein Zahn der Brücke (Glied oder Anker) außerhalb des Verblendbereichs, ist die
    // Verblendung dort gleichartig; liegt die ganze Brücke im Verblendbereich, die Vollverblendung (Regel: nur sichtbare Seite).
    const vollVerblendet = [...g.zaehne, ...g.anker].every((z) => VERBLENDBEREICH.has(z));
    r.options.push({
      id: "brvmk",
      type: "gleichartig",
      name: vollVerblendet
        ? glieder === 3 ? "Vollverblendete Metallkeramik-Brücke" : `Vollverblendete Metallkeramik-Brücke (${glieder} Glieder)`
        : glieder === 3 ? "Metallkeramik-Brücke (verblendet)" : `Metallkeramik-Brücke (${glieder} Glieder, verblendet)`,
      total: Math.round(P.bruecke_vmk * faktor),
      regel: P.bruecke_regel,
      befunde: g.befunde,
      benefits: ["festsitzend", vollVerblendet ? "Metall, rundum mit Keramik verblendet" : "Metall mit Keramikverblendung", "gleicher Festzuschuss"],
    });
    r.options.push({ id: "brvk", type: "gleichartig", name: glieder === 3 ? "Vollkeramik-Brücke" : `Vollkeramik-Brücke (${glieder} Glieder)`, total: Math.round(P.bruecke_vk * faktor), regel: P.bruecke_regel, befunde: g.befunde, benefits: ["zahnfarben, metallfrei", "gleicher Festzuschuss"] });
    r.options.push({ id: "impl", type: "andersartig", name: implantate, total: P.implantat * n, regel: P.bruecke_regel, befunde: g.befunde, benefits: ["Nachbarzähne bleiben unberührt", "wird im Kieferknochen verankert", "gleicher Festzuschuss"] });
    const nf = g.anker.map((x) => input.teeth[String(x)]);
    const nbZ = n === 1 ? neighbors(g.zaehne[0]) : g.anker;
    const nb = { join: () => (nbZ.length <= 2 ? nbZ.join(" und ") : `${nbZ.slice(0, -1).join(", ")} und ${nbZ[nbZ.length - 1]}`) };
    if (nf.some(needsWork)) {
      r.recommended = "br";
      // Nur für die Praxis: Der Patient liest beim Nachbarzahn selbst, dass dessen Krone in einer Brücke enthalten wäre.
      warn(`Die Nachbarzähne ${nb.join()} haben selbst einen Befund. Bei einer Brücke sind ihre Kronen in der Brücke enthalten.`);
    } else if (n === 1 && nf.every((x) => x === undefined || x === "fissur")) {
      r.recommended = "br";
      info(`Die Nachbarzähne ${nb.join()} haben keinen Befund. Für eine Brücke werden sie beschliffen, für ein Implantat nicht.`);
    } else {
      r.recommended = "br";
      // Reine Regel der Kasse, ohne Vergleich der Möglichkeiten. Privatpatienten lesen den Satz nicht.
      if (n > 1 && gkv) info("Bei mehreren fehlenden Zähnen ist die Brücke die Regelversorgung der Kasse.");
    }
    if (n === 1 && SCHNEIDEZAEHNE.has(g.zaehne[0])) {
      // Klebebrücke (Adhäsivbrücke) bei einem fehlenden Schneidezahn: „Die Adhäsivbrücke ist eine alternative Regelversorgung
      // im Rahmen des Befundes nach Nr. 2.1.“ und nur „für Adhäsivbrücken, die dem Ersatz von Schneidezähnen dienen“; „Die vormalige
      // Altersbegrenzung wurde aufgehoben“ (zm-online 2016/13, ZAHN_TEXTE). Festzuschüsse 2.1 und 2.7 (nur der ersetzte Zahn;
      // KZBV-Abrechnungshilfe 2026 zu 2.7: „nicht ansetzbar für Flügel einer Adhäsivbrücke“). Bei Kassenpatienten eine weitere
      // Regelversorgung hinter der Brücke (die Brücke bleibt vorgewählt), bei Privatpatienten eine Wahlleistung.
      // regelKosten() schätzt die dreigliedrige Brücke und passt hier nicht; kein belegbarer Gesamtbetrag (Labor nach BEL II),
      // deshalb Karte erst mit Preis der Praxis, sonst der Satz ohne Betrag. Ein- oder zweiflügelig (BEMA 93a/93b) legt die Praxis fest.
      if (mitBetrag(P.klebebruecke)) {
        r.options.push({
          id: "klebe",
          type: gkv ? "regel" : "gleichartig",
          name: "Klebebrücke (Adhäsivbrücke)",
          total: P.klebebruecke,
          regel: P.klebebruecke,
          befunde: ["2.1", "2.7"],
          hinweis: gkv ? ZAHN_TEXTE.klebebrueckeKasse : undefined,
          einordnung: ZAHN_TEXTE.klebebrueckeKarte,
          benefits: ["an einem Nachbarzahn mit einem Flügel festgeklebt", "Metallgerüst", "Festzuschuss nach Befund 2.1, wie bei der Brücke"],
        });
      } else info(ZAHN_TEXTE.klebebruecke);
    }
  } else if (g.klasse === 3) {
    r.options.push({ id: "tp", type: "regel", name: "Teilprothese (Modellguss)", ...(gkv ? regelPreis(g.befunde, input.patient) : { total: P.teilprothese }), regel: P.teilprothese, befunde: g.befunde, benefits: ["herausnehmbar", n === 1 ? "ersetzt den fehlenden Zahn" : "ersetzt alle fehlenden Zähne des Kiefers"] });
    if (n <= 3) r.options.push({ id: "impl", type: "andersartig", name: implantate, total: P.implantat * n, regel: P.teilprothese, befunde: g.befunde, benefits: ["festsitzend", "wird im Kieferknochen verankert", "Festzuschuss wie Regelversorgung"] });
    // Statt Ausschluss: was es sonst gibt, ohne Betrag (die Praxis plant es einzeln).
    if (g.grund === "freiend") {
      info(ZAHN_TEXTE.freiend);
      if (n > 3) info(ZAHN_TEXTE.implantateEinzeln);
    } else {
      info(ZAHN_TEXTE.festsitzendEinzeln);
    }
    info(ZAHN_TEXTE.teleskop);
    r.recommended = "tp";
    if (n === 1) warn("Nur der letzte Backenzahn fehlt: Die Praxis klärt im Gespräch, ob er ersetzt wird (verkürzte Zahnreihe).");
  } else {
    r.options.push({ id: "tot", type: "regel", name: zahnlos ? "Totalprothese" : "Deckprothese über den verbliebenen Zähnen", ...(gkv ? regelPreis(g.befunde, input.patient) : { total: P.totalprothese }), regel: P.totalprothese, befunde: g.befunde, benefits: ["herausnehmbar", "ersetzt alle Zähne des Kiefers"] });
    info(ZAHN_TEXTE.implantatgetragen);
    r.recommended = "tot";
  }
  if (gl.raucher && r.options.some((o) => o.id === "impl")) {
    warn("Rauchen angegeben: Die Praxis bespricht das vor einem Implantat.");
    if (r.recommended === "impl") r.recommended = g.klasse === 2 ? "br" : "tp";
  }
  if (gl.psi) warn("Parodontitis angegeben: Die Praxis legt die Reihenfolge der Behandlung fest.");
  return r;
}

/**
 * Übergangsprothese je Kiefer (Befunde 5.1 bis 5.4 der Festzuschuss-Richtlinie, Quelle in ZAHN_TEXTE): „Die Zahl der fehlenden
 * Zähne ist ausschlaggebend für den Befund nach den Nummern 5.1 bis 5.3, in dem zu versorgenden Gebiet. Befund Nummer 5.4 ist
 * nur ansetzbar bei zahnlosem Kiefer.“ Gezählt werden alle fehlenden Zähne des Kiefers ohne Weisheitszähne (wie planKiefer).
 * Zusatz-Position zur ersten Lücken-Position des Kiefers, nie vorgewählt: Die Bedingung ist „nicht sofort möglich“.
 * Privatpatienten: Karte nur mit Preis der Praxis, sonst ein Satz ohne Betrag an der Lücken-Position.
 */
export function interimBefund(gruppen: LueckenGruppe[]): string | null {
  const fehlend = gruppen.reduce((n, g) => n + g.zaehne.length, 0);
  if (!fehlend) return null;
  if (gruppen.some((g) => g.befunde[0] === "4.2" || g.befunde[0] === "4.4")) return "5.4";
  return fehlend <= 4 ? "5.1" : fehlend <= 8 ? "5.2" : "5.3";
}

function interimItem(haupt: ProposalItem, gruppen: LueckenGruppe[], input: ProposalInput, P: Prices): ProposalItem | null {
  const befund = interimBefund(gruppen);
  if (!befund) return null;
  const gkv = input.patient.insurance === "GKV";
  const name = "Übergangsprothese, bis die endgültige Versorgung möglich ist (Interimsprothese)";
  const benefits = ["herausnehmbar", "für die Zeit bis zur endgültigen Versorgung"];
  let o: ProposalOption;
  if (gkv) {
    const preis = regelPreis([befund], input.patient);
    o = { id: "interim", type: "regel", name, ...preis, regel: preis.total, befunde: [befund], hinweis: ZAHN_TEXTE.interimKasse, einordnung: ZAHN_TEXTE.interim, benefits: [...benefits, "eigener Festzuschuss (nur GKV)"] };
  } else if (mitBetrag(P.interim_privat)) {
    o = { id: "interim", type: "privat", name, total: P.interim_privat, einordnung: ZAHN_TEXTE.interim, benefits };
  } else {
    haupt.notes.push({ kind: "info", text: ZAHN_TEXTE.interimOhneBetrag });
    return null;
  }
  // Gilt für den ganzen Kiefer: bei mehreren Lücken den Kiefer nennen statt nur die erste Lücke.
  const where = gruppen.length > 1 ? (gruppen[0].kiefer === "OK" ? "Oberkiefer" : "Unterkiefer") : haupt.where;
  return { ...emptyItem(`${haupt.key}__interim`, where, haupt.title), options: [o], zusatz: true, hauptKey: haupt.key };
}

export function buildProposal(input: ProposalInput, prices: Prices): ProposalItem[] {
  const privat = input.patient.insurance === "PKV";
  if (!istZahnVorschlag(input.fach)) return mitKlarenNamen(buildMedicalProposal(input).map(kasseZuerst), privat);
  // Lücken zuerst je Kiefer planen: ein Eintrag je Lücke bzw. Kiefer statt je fehlendem Zahn.
  const gruppen = [...planKiefer(UPPER_TEETH, input.teeth), ...planKiefer(LOWER_TEETH, input.teeth)];
  const lueckeBei = new Map<number, ProposalItem>();
  const ankerVon = new Map<number, { where: string; bruecke: boolean }>();
  const ersteImKiefer = new Map<"OK" | "UK", ProposalItem>();
  for (const g of gruppen) {
    const item = lueckenItem(g, input, prices);
    lueckeBei.set(ALL_TEETH.find((n) => g.zaehne.includes(n))!, item);
    for (const a of g.anker) ankerVon.set(a, { where: item.where, bruecke: item.recommended === "br" });
    if (!ersteImKiefer.has(g.kiefer)) ersteImKiefer.set(g.kiefer, item);
  }
  // Übergangsprothese je Kiefer direkt hinter der ersten Lücken-Position des Kiefers (interimItem).
  const interimNach = new Map<ProposalItem, ProposalItem>();
  for (const [kiefer, haupt] of ersteImKiefer) {
    const it = interimItem(haupt, gruppen.filter((g) => g.kiefer === kiefer), input, prices);
    if (it) interimNach.set(haupt, it);
  }
  const items: ProposalItem[] = [];
  for (const n of ALL_TEETH) {
    const luecke = lueckeBei.get(n);
    if (luecke) items.push(luecke);
    const interim = luecke && interimNach.get(luecke);
    if (interim) items.push(interim);
    const f = input.teeth[String(n)];
    if (!f || !(f in FINDINGS)) continue;
    if (f === "fehlt" && pos(n) !== 8) continue;
    items.push(toothItem(n, f, input, prices, ankerVon.get(n)));
  }
  for (const code of Object.keys(GLOBAL_FINDINGS) as GlobalCode[]) {
    if (!input.globals[code]) continue;
    const item = globalItem(code, input, prices);
    if (item) items.push(item, ...globalZusaetze(code, input, prices));
  }
  // Privatpatienten: keine Begriffe der gesetzlichen Kasse (Festzuschuss, Kassenfüllung) in den Vorteilen und Hinweisen.
  if (input.patient.insurance === "PKV") {
    const kassenwort = /Kasse|Festzuschuss|Regelversorgung/;
    for (const it of items) {
      for (const o of it.options) {
        o.benefits = o.benefits.filter((b) => !kassenwort.test(b));
        o.name = o.name.replace(", Regelversorgung", ", Standardausführung");
      }
      it.excluded = it.excluded.filter((e) => !/Kassen(leistung|-PAR)/.test(e));
    }
  }
  return mitKlarenNamen(items.map(kasseZuerst), privat);
}

/**
 * Vorauswahl ist immer die Kassen- bzw. Regelleistung. Sorrida hebt von sich aus keine Leistung mit
 * Zuzahlung hervor; welche Option die Praxis vormerkt, entscheidet die behandelnde Person per Klick.
 * (Die Planung der Lücken oben nutzt `recommended` nur intern, um Brückenanker zuzuordnen.)
 */
export function kasseZuerst(item: ProposalItem): ProposalItem {
  if (item.zusatz) return item;
  // Die erste Kassen- bzw. Regelleistung steht immer an Position 0; sonst bleibt die Reihenfolge, wie sie ist.
  const i = item.options.findIndex(istBasis);
  const options = i > 0 ? [item.options[i], ...item.options.slice(0, i), ...item.options.slice(i + 1)] : item.options;
  // Eine Kassen-Vorauswahl aus dem Regelwerk bleibt (z. B. „in der Brücke enthalten“ beim Pfeilerzahn).
  const vorgabe = options.find((o) => o.id === item.recommended);
  if (vorgabe && istBasis(vorgabe)) return { ...item, options };
  return { ...item, options, recommended: i >= 0 ? options[0].id : null };
}

/** Kassen- bzw. Regelleistung (PKV: Basisleistung bzw. Basisversorgung). */
export const istBasis = (o: Pick<ProposalOption, "type">) => o.type === "kasse" || o.type === "regel";

/** Optionen, die gegen die Basis einen Aufpreis haben (Mehrkosten, Zusatz, gleich-/andersartig, Regel-Variante). */
const istMehrTyp = (o: ProposalOption, basis: ProposalOption | undefined) =>
  o.type === "mehrkosten" || o.type === "privatzusatz" || o.type === "gleichartig" || o.type === "andersartig" || (o.type === "regel" && o !== basis);

/**
 * Was eine Option gegenüber der Kassen- bzw. Basisleistung kostet, als neutrale Angabe (§ 630c Abs. 3 BGB).
 * Eine Regel für Zahn, Medizin und Therapie. `mehr` nur, wo die Kasse bzw. Basis wirklich einen Anteil trägt
 * (Füllung/Inlay § 28 Abs. 2 SGB V, Zahnersatz mit Festzuschuss, Hilfsmittel mit Kassenanteil). Eine IGeL oder
 * Privatleistung ist nie „Kassenleistung plus Aufpreis“, sondern eine eigene Leistung (§ 18 Abs. 8 BMV-Ä).
 * null: keine Zeile (die Basis selbst, kein Betrag, eine weitere Kassenleistung).
 */
export function aufpreisGegenBasis(
  item: ProposalItem,
  o: ProposalOption,
  p: PatientFactors,
  ctx: { zahn: boolean; alle?: ProposalItem[] }
): Aufpreis | null {
  const basis = item.options.find(istBasis);
  // 1. Fester Satz ohne Betrag, auch an der Basis (z. B. Pille ab 22: Kassenleistung, das Mittel zahlt die Frau selbst)
  if (o.aufpreisFest) return { art: "fest", text: o.aufpreisFest };
  // 2. Die Basis selbst (Identität, nicht Typ): keine Zeile
  if (o === basis) return null;
  const eigen = (x: ProposalOption) => money(x, p).eigen;
  const betrag = eigen(o);
  // 3. Nichts zu zahlen
  if (betrag < 0.5) return null;
  const mehrTyp = istMehrTyp(o, basis);
  if (p.insurance === "PKV") {
    // 4. Wahlleistung gegen die Basisleistung bzw. Basisversorgung: Zahn immer, Medizin und Therapie, wenn die Basis
    //    einen Preis hat (z. B. Grauer Star: Standardlinse 1.500 €, torische Linse 2.200 €)
    if (mehrTyp && basis && (ctx.zahn || eigen(basis) >= 0.5)) {
      const d = cent(betrag - eigen(basis));
      if (d >= 0.5) return { art: "mehr", betrag: d, bezug: basis.type === "regel" ? "basisversorgung" : "basisleistung" };
    }
    // 5. Sonst Betrag mit Hinweis auf den Tarif
    return { art: "tarif", betrag, zusatz: !!item.zusatz, ohneErstattung: !!o.ohneErstattung };
  }
  // 6. Zusatz-Position zu einer Hauptleistung
  if (item.zusatz) {
    const haupt = item.hauptKey ? ctx.alle?.find((x) => x.key === item.hauptKey) : undefined;
    return { art: "zusaetzlich", betrag, mitKasse: !!haupt?.options.some(istBasis) };
  }
  if (mehrTyp) {
    // 7. Kasse trägt einen Anteil: Unterschied zur Basis
    if (basis) {
      const d = cent(betrag - eigen(basis));
      if (d < 0.5) return null;
      return { art: "mehr", betrag: d, bezug: basis.type === "regel" ? "regelversorgung" : basis.id === "fk" ? "kassenfuellung" : "kassenleistung" };
    }
    // 8. Ohne Basis im Punkt
    return { art: "ohneKasse", betrag, zuzahlungHinweis: false };
  }
  // 9. IGeL und Privatleistung: ganz selbst gezahlt, auch neben einer Kassenleistung
  if (o.type === "igel" || o.type === "privat") {
    return { art: "ohneKasse", betrag, zuzahlungHinweis: basis?.zuzahlung === true || basis?.zuzahlung === "heilmittel" || basis?.zuzahlung === "heilmittelZusatz" };
  }
  // Eine weitere Kassenleistung: kein Aufpreis
  return null;
}

/** Aufpreis-Zeile auf Deutsch, z. B. „Aufpreis: ca. 155 € mehr als die Kassenfüllung.“ */
export const aufpreisText = (a: Aufpreis): string => aufpreisSatz(a, (n) => `ca. ${formatEuro(n)}`);

/** Kurzer Hinweis unter der Befund- bzw. Anlass-Auswahl. `kasse`: das Fach kennt eine Kassenleistung. */
export function auswahlHinweis({ pkv, kasse }: { pkv: boolean; kasse: boolean }): string {
  const satz = "Danach sehen Sie alle Möglichkeiten mit Preis.";
  if (!kasse) return satz;
  return pkv ? `${satz} Die Basisleistung steht immer zuerst.` : `${satz} Was die Kasse zahlt, steht immer zuerst.`;
}

/**
 * Beträge einer Option aus Sicht des Patienten.
 * - `eigen`: Betrag, den die Praxis dem Patienten berechnet. Bei PKV ist das der Gesamtbetrag.
 * - `kasse`: was die gesetzliche Kasse übernimmt. Bei PKV immer 0 (die Praxis rechnet mit dem Patienten ab).
 * - `erstattet`: geschätzte Erstattung durch Tarif (PKV) oder Zusatzversicherung (GKV); 0, solange kein Satz bekannt ist.
 * - `netto`: was nach dieser Erstattung bliebe (eigen − erstattet).
 * Angezeigt wird zuerst `eigen`; eine Erstattung nur als „falls“ (erstattungFalls).
 */
export interface Money {
  total: number;
  kasse: number;
  eigen: number;
  erstattet: number;
  netto: number;
}

// Festzuschuss-Sätze nach § 55 SGB V in Prozent der Regelversorgung. Das
// GKV-Beitragssatzstabilisierungsgesetz (2026) senkt sie für alle ab dem
// 1.1.2027 bewilligten Heil- und Kostenpläne um zehn Prozentpunkte; bis
// 31.12.2026 bewilligte Pläne behalten die alten Sätze. Härtefälle erhalten
// weiterhin die volle Regelversorgung (bei anderer Versorgung den doppelten Festzuschuss).
export const FESTZUSCHUSS_SAETZE = {
  2026: { 0: 0.6, 5: 0.7, 10: 0.75 },
  2027: { 0: 0.5, 5: 0.6, 10: 0.65 },
} as const;
export type ZuschussJahr = keyof typeof FESTZUSCHUSS_SAETZE;

/** Die drei Sätze eines Bewilligungsjahres als Text: ohne Bonus, mit 5 und mit 10 Jahren Bonusheft („60, 70 oder 75 %“). */
export function festzuschussSaetzeText(jahr: ZuschussJahr, trenner: "oder" | "/" = "oder"): string {
  const [a, b, c] = ([0, 5, 10] as const).map((bonus) => Math.round(FESTZUSCHUSS_SAETZE[jahr][bonus] * 100));
  return trenner === "/" ? `${a}/${b}/${c} %` : `${a}, ${b} oder ${c} %`;
}
/** Beide Jahre in einem Satz, damit nirgends nur die Sätze eines Jahres als Regel stehen. */
export const festzuschussRegelText = (): string =>
  `bis 31.12.2026 bewilligt ${festzuschussSaetzeText(2026)}, ab 1.1.2027 ${festzuschussSaetzeText(2027)}, je nach Bonusheft`;

/** Kalendertag in deutscher Zeit als "JJJJ-MM-TT": Stichtage gelten nach deutschem Datum, egal wo der Server steht. */
export const berlinTag = (d: Date = new Date()): string => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
const STICHTAG_TAG = "2026-12-31";

export function defaultZuschussJahr(today = new Date()): ZuschussJahr {
  return berlinTag(today) > STICHTAG_TAG ? 2027 : 2026;
}

/** Ob der Vergleich 2026/2027 noch eine Entscheidung beeinflussen kann. */
export function showsJahresvergleich(today = new Date()): boolean {
  return berlinTag(today) <= STICHTAG_TAG;
}

/** Verbleibende Kalendertage bis einschließlich Stichtag (0 am Stichtag selbst, negativ danach). */
export function tageBisStichtag(today = new Date()): number {
  const [y, m, d] = berlinTag(today).split("-").map(Number);
  return Math.round((Date.UTC(2026, 11, 31) - Date.UTC(y, m - 1, d)) / 86400000);
}

/**
 * Festzuschüsse bei 100 % (Härtefall) je Befund, gültig ab 1.1.2026, bundeseinheitlich.
 * Quelle: GKV-Spitzenverband „Festzuschussbeträge ab 01.01.2026“ (G-BA-Beschluss vom 05.12.2025,
 * BAnz AT 04.02.2026 B3), gegengeprüft mit der KZBV-Abrechnungshilfe 2026.
 * Dies ist die Tabelle 2026. Die Tabelle 2027 kommt aus data/festzuschuss-2027.json (G-BA-Beschluss vom 17.12.2026,
 * siehe FESTZUSCHUSS_2027). Fehlt sie, rechnet Sorrida 2027 mit diesen Beträgen und den neuen Sätzen und kennzeichnet das
 * Ergebnis als „voraussichtlich“.
 */
export const FESTZUSCHUSS_BEFUNDE: Record<string, { name: string; euro: number }> = {
  "1.1": { name: "Krone (stark zerstörter Zahn)", euro: 398.39 },
  "1.2": { name: "Teilkrone (große Substanzdefekte)", euro: 457.27 },
  "1.3": { name: "Verblendung einer Krone im sichtbaren Bereich", euro: 134.44 },
  "1.4": { name: "Konfektionierter Stiftaufbau", euro: 83.52 },
  "1.5": { name: "Gegossener Stiftaufbau", euro: 251.57 },
  "2.1": { name: "Lücke mit einem fehlenden Zahn", euro: 921.6 },
  "2.2": { name: "Lücke mit zwei fehlenden Zähnen", euro: 1051.84 },
  "2.3": { name: "Lücke mit drei fehlenden Zähnen", euro: 1174.89 },
  "2.4": { name: "Frontzahnlücke mit vier fehlenden Zähnen", euro: 1287.9 },
  "2.5": { name: "Angrenzende weitere Lücke mit einem fehlenden Zahn", euro: 511.35 },
  "2.6": { name: "Disparallele Pfeilerzähne (Zuschlag)", euro: 378.71 },
  "2.7": { name: "Verblendung eines ersetzten Zahns im sichtbaren Bereich", euro: 132.44 },
  "3.1": { name: "Teilprothese (Lückensituation II, je Kiefer)", euro: 952.15 },
  "3.2": { name: "Kombinationsversorgung, je Eckzahn oder erstem Prämolar", euro: 667.91 },
  "4.1": { name: "Restzahnbestand bis 3 Zähne, Oberkiefer", euro: 994.8 },
  "4.2": { name: "Zahnloser Oberkiefer", euro: 960.74 },
  "4.3": { name: "Restzahnbestand bis 3 Zähne, Unterkiefer", euro: 1027.99 },
  "4.4": { name: "Zahnloser Unterkiefer", euro: 1029.54 },
  // Befundgruppe 5 (Interimsversorgung), Spalte 100 % der FZ-RL ab 1.1.2026 (Quelle in ZAHN_TEXTE.interimKasse):
  // 5.1 82,28 € + 249,64 € = 331,92 €; 5.2 455,94 €; 5.3 591,32 €; 5.4 809,73 €.
  "5.1": { name: "Übergangsprothese, bis 4 fehlende Zähne je Kiefer", euro: 331.92 },
  "5.2": { name: "Übergangsprothese, 5 bis 8 fehlende Zähne je Kiefer", euro: 455.94 },
  "5.3": { name: "Übergangsprothese, über 8 fehlende Zähne je Kiefer", euro: 591.32 },
  "5.4": { name: "Übergangsprothese, zahnloser Kiefer", euro: 809.73 },
};

/**
 * Tabelle 2027 (Euro je Befund bei 100 %), eingelesen mit scripts/festzuschuss-2027-einlesen.ts aus der
 * Veröffentlichung des GKV-Spitzenverbands. null, solange data/festzuschuss-2027.json leer oder unvollständig ist:
 * Dann gilt für 2027 weiter die Tabelle 2026 mit den neuen Sätzen, und das Ergebnis heißt „voraussichtlich“.
 */
export const FESTZUSCHUSS_2027: Record<string, number> | null = tabelle2027(festzuschuss2027Datei, FESTZUSCHUSS_BEFUNDE);

/** Sind die Euro-Beträge 2027 veröffentlicht und eingelesen? */
export const festzuschuss2027Amtlich = (tabelle: Record<string, number> | null = FESTZUSCHUSS_2027): boolean => tabelle !== null;

/**
 * Das Wort für Beträge 2027: „voraussichtlich“, solange mit der Tabelle 2026 gerechnet wird; leer, sobald die
 * Tabelle 2027 eingelesen ist. `mit` setzt ein Leerzeichen davor oder dahinter, damit der Satz in beiden Fällen stimmt.
 */
export function wort2027(mit: "davor" | "dahinter" | "ohne" = "ohne", tabelle: Record<string, number> | null = FESTZUSCHUSS_2027): string {
  if (festzuschuss2027Amtlich(tabelle)) return "";
  return mit === "davor" ? " voraussichtlich" : mit === "dahinter" ? "voraussichtlich " : "voraussichtlich";
}

/** 100-%-Betrag eines Befunds für das Bewilligungsjahr: 2027 aus der eigenen Tabelle, sobald es sie gibt, sonst 2026. */
export function befundEuro(befund: string, jahr: ZuschussJahr = 2026, tabelle: Record<string, number> | null = FESTZUSCHUSS_2027): number {
  if (jahr === 2027 && tabelle) return tabelle[befund] ?? 0;
  return FESTZUSCHUSS_BEFUNDE[befund]?.euro ?? 0;
}

/** Verblendbereich der Festzuschuss-Richtlinie: Zähne 15 bis 25 und 34 bis 44. */
export const VERBLENDBEREICH = new Set([15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 34, 33, 32, 31, 41, 42, 43, 44]);

/** Befunde einer Einzelkrone: 1.1, im sichtbaren Bereich zusätzlich die Verblendung 1.3. */
export const kronenBefunde = (n: number): string[] => (VERBLENDBEREICH.has(n) ? ["1.1", "1.3"] : ["1.1"]);

/** Befunde einer Einzelzahnlücke: 2.1, je Zahn im sichtbaren Bereich (Lücke und Anker) eine Verblendung 2.7. */
export const brueckenBefunde = (n: number, anker: number[]): string[] => [
  "2.1",
  ...[n, ...anker].filter((z) => VERBLENDBEREICH.has(z)).map(() => "2.7"),
];

const cent = (x: number) => Math.round(x * 100) / 100;

/**
 * Durchschnittskosten der Regelversorgung für die Befunde (100-%-Beträge der Festzuschuss-Richtlinie).
 * Die Regelversorgung rechnet die Praxis nach BEMA und BEL II ab, nicht nach eigener Preisliste; die tatsächlichen
 * Kosten weichen je nach Punktwert der KZV und Labor leicht ab. Verbindlich ist der Heil- und Kostenplan.
 */
export const regelKosten = (befunde: string[], jahr: ZuschussJahr = 2026): number => cent(befunde.reduce((sum, b) => sum + befundEuro(b, jahr), 0));

/** Bewilligungsjahr, mit dem ein Vorschlag rechnet: das beim Patienten gewählte, sonst das heutige. */
const regelJahr = (p: { zuschussJahr?: ZuschussJahr }): ZuschussJahr => p.zuschussJahr ?? defaultZuschussJahr();

/** Preis der Regelversorgung für Kassenpatienten: Durchschnittskosten des Bewilligungsjahrs, dazu beide Jahre für den Vergleich. `plus`: Goldlegierung. */
const regelPreis = (befunde: string[], p: { zuschussJahr?: ZuschussJahr }, plus = 0): { total: number; regelJe: Record<ZuschussJahr, number> } => {
  const regelJe = { 2026: regelKosten(befunde, 2026) + plus, 2027: regelKosten(befunde, 2027) + plus };
  return { total: regelJe[regelJahr(p)], regelJe };
};

/** Festzuschuss in Euro für die Befunde einer Option; null, wenn keine Befunde hinterlegt sind. */
export function festzuschussEuro(o: Pick<ProposalOption, "befunde">, p: PatientFactors, jahr?: ZuschussJahr, tabelle: Record<string, number> | null = FESTZUSCHUSS_2027): number | null {
  if (!o.befunde?.length) return null;
  // Dasselbe Jahr für Satz und Tabelle: das angegebene, sonst das des Patienten, sonst das heutige
  const j: ZuschussJahr = jahr ?? p.zuschussJahr ?? defaultZuschussJahr();
  const q = festzuschussQuote(p, j);
  return cent(o.befunde.reduce((sum, b) => sum + cent(befundEuro(b, j, tabelle) * q), 0));
}

/** Festzuschuss-Quote: je nach Bewilligungsjahr und Bonusheft, Härtefall 100 %. */
export function festzuschussQuote(p: PatientFactors, jahr: ZuschussJahr = p.zuschussJahr ?? defaultZuschussJahr()): number {
  if (p.haertefall) return 1;
  return FESTZUSCHUSS_SAETZE[jahr][p.bonusYears];
}

/** Option rechnet mit Festzuschuss, hängt also vom Bewilligungsjahr ab. */
export const isZahnersatz = (o: ProposalOption) =>
  o.type === "regel" || o.type === "gleichartig" || o.type === "andersartig";

export function money(o: ProposalOption, p: PatientFactors, jahr?: ZuschussJahr): Money {
  // Der Vertragspreis hängt am selben Fall wie die Zuzahlung (erste Behandlung bis 31.12.2026 oder ab 1.1.2027)
  // Regelversorgung im Vergleich zweier Bewilligungsjahre: Satz, Festzuschuss und Durchschnittskosten gehören zum selben Jahr
  const total = (jahr && o.regelJe?.[jahr]) ?? o.totalJe?.[p.zuzahlungJahr ?? zuzahlungJahrAm()] ?? o.total;
  const satz = Number.isFinite(p.erstattungProzent) ? p.erstattungProzent : 0;
  const pct = o.ohneErstattung ? 0 : Math.min(100, Math.max(0, satz)) / 100;
  if (p.insurance === "PKV") {
    // Privat Versicherte bekommen die Rechnung über den Gesamtbetrag; der Tarif erstattet danach (falls bekannt).
    const erstattet = total * pct;
    return { total, kasse: 0, eigen: total, erstattet, netto: total - erstattet };
  }
  let kasse = 0;
  // Nicht das heutige Datum, sondern der Fall des Vorschlags (erste Behandlung, Abgabe, Einlösung): siehe zuzahlungJahr
  const zuzahlung = (kosten: number) => (o.zuzahlung && zahltZu(p) ? zuzahlungBetrag(o.zuzahlung, kosten, p.zuzahlungJahr ?? zuzahlungJahrAm()) : 0);
  if (o.type === "kasse") kasse = Math.max(0, total - zuzahlung(total));
  else if (o.type === "mehrkosten" || o.type === "privatzusatz") {
    kasse = Math.min(o.base ?? 0, total);
    // Hilfsmittel mit Aufzahlung: Die gesetzliche Zuzahlung fällt zusätzlich an (vom Kassenanteil).
    kasse = Math.max(0, kasse - zuzahlung(kasse));
  }
  else if (o.type === "privat" || o.type === "igel") kasse = 0;
  // Härtefall (§ 55 Abs. 2 SGB V): Die Kasse trägt die tatsächlichen Kosten der Regelversorgung, sonst den doppelten Festzuschuss.
  // Eine Goldlegierung an der Regel-Variante trägt die Kasse nie.
  else if (p.haertefall && o.type === "regel") kasse = Math.max(0, total - (o.legierung ?? 0));
  else kasse = Math.min(festzuschussEuro(o, p, jahr) ?? (o.regel ?? 0) * festzuschussQuote(p, jahr), total);
  const eigen = total - kasse;
  const erstattet = eigen * pct;
  return { total, kasse, eigen, erstattet, netto: eigen - erstattet };
}

/** Zahlt dieser Patient die gesetzliche Zuzahlung? Gesetzlich versichert und nicht unter 18 (Alter unbekannt: ja). */
export const zahltZu = (p: Pick<PatientFactors, "insurance" | "age">): boolean => p.insurance === "GKV" && (p.age == null || p.age >= 18);

/** Patient mit festem Fall für die Zuzahlung: der schon gewählte bleibt, sonst gilt der Tag. */
export const mitZuzahlungJahr = <T extends { zuzahlungJahr?: ZuzahlungJahr }>(p: T, tag: Date): T & { zuzahlungJahr: ZuzahlungJahr } => ({
  ...p,
  zuzahlungJahr: p.zuzahlungJahr ?? zuzahlungJahrAm(tag),
});

/**
 * Kassenleistung mit gesetzlicher Zuzahlung, für die kein Preis hinterlegt ist. Statt „0 €“ steht dort „gesetzliche
 * Zuzahlung“; wer nichts zuzahlt (unter 18), zahlt wirklich 0 €.
 */
export const nurZuzahlung = (o: Pick<ProposalOption, "type" | "total" | "zuzahlung">, p: Pick<PatientFactors, "insurance" | "age">): boolean =>
  o.type === "kasse" && o.total === 0 && !!o.zuzahlung && zahltZu(p);

/** Was die Texte zur Zuzahlung am Jahreswechsel über einen Vorschlag wissen müssen (zuzahlungLage). */
export interface ZuzahlungLage {
  /** Arten im Vorschlag, deren Zuzahlung vom Tag abhängt; je Art gehört ihre Regel in den Text. */
  arten: ZuzahlungArt[];
  /** Für welchen Fall gerechnet ist (für zuzahlungGilt). */
  fall: ZuzahlungFall;
  /** Der andere Fall (für zuzahlungAnders). */
  anders: ZuzahlungFall;
  /** Ob ein gezeigter Betrag vom Fall abhängt. Sonst (kein Preis hinterlegt) steht nur die Regel. */
  mitBetrag: boolean;
  /** Eigenanteil der gewählten Optionen in beiden Fällen. */
  summe: Record<ZuzahlungJahr, number>;
  /** Auch der Preis einer Leistung hängt vom Fall ab (neue Vertragspreise der Physiotherapie, lib/vertragspreise.ts). */
  neuePreise: boolean;
}

/** Eigenanteil einer Option im anderen Fall; null, wenn er sich nicht ändert (oder um weniger als 50 Cent). */
export function eigenImAnderenFall(o: ProposalOption, p: PatientFactors, heute: Date = new Date()): number | null {
  if (!zahltZu(p) || !zuzahlungArt(o.zuzahlung)) return null;
  const jahr = p.zuzahlungJahr ?? zuzahlungJahrAm(heute);
  const [jetzt, anders] = [jahr, andererFall(jahr)].map((j) => money(o, { ...p, zuzahlungJahr: j }).eigen);
  return Math.abs(anders - jetzt) < 0.5 ? null : anders;
}

/**
 * Ist für 2026 gerechnet: der höhere Eigenanteil einer Option ab 1.1.2027 und wofür er gilt („bei erster Behandlung ab
 * 1.1.2027“). Sonst null. Für Schreiben, PDF und Praxisansicht.
 */
export function eigenSpaeter(o: ProposalOption, p: PatientFactors): { bei: string; eigen: number } | null {
  const art = zuzahlungArt(o.zuzahlung);
  const jahr = p.zuzahlungJahr ?? zuzahlungJahrAm();
  const eigen = art && jahr === 2026 ? eigenImAnderenFall(o, p) : null;
  return art && eigen !== null ? { bei: zuzahlungBei(art, andererFall(jahr)), eigen } : null;
}

/** Ist eine Kassenleistung ohne hinterlegten Preis gewählt? Dann fehlt ihre Zuzahlung in der Summe, und das steht dabei. */
export const summeOhneZuzahlung = (items: ProposalItem[], choices: Record<string, string>, p: PatientFactors): boolean =>
  items.some((i) => {
    const o = chosenOption(i, choices);
    return !!o && nurZuzahlung(o, p);
  });

/**
 * Gesetzliche Zuzahlung am Jahreswechsel: Zum 1.1.2027 steigen die festen Beträge (§ 61 SGB V). Der Tag, der zählt, steht
 * beim Gespräch oft noch nicht fest; deshalb nennen alle Ansichten die Regel und für welchen Fall sie rechnen.
 * null: nichts zu sagen (Privatversicherte, Kinder, keine solche Leistung, oder den anderen Fall gibt es nicht mehr).
 * `immer`: auch dann, wenn es den anderen Fall nicht mehr gibt (Auswahl der Praxis: sonst verschwände sie beim Umschalten).
 */
export function zuzahlungLage(items: ProposalItem[], choices: Record<string, string>, p: PatientFactors, heute: Date = new Date(), immer = false): ZuzahlungLage | null {
  if (!zahltZu(p)) return null;
  const jahr = p.zuzahlungJahr ?? zuzahlungJahrAm(heute);
  const optionen = items.flatMap((i) => i.options);
  const arten = zuzahlungArten(optionen.map((o) => o.zuzahlung)).filter((a) => immer || zuzahlungBeideFaelle(a, jahr, heute));
  if (!arten.length) return null;
  const mitBetrag = optionen.some((o) => eigenImAnderenFall(o, { ...p, zuzahlungJahr: jahr }) !== null);
  const summe = (j: ZuzahlungJahr) => patientAnteile(items, choices, { ...p, zuzahlungJahr: j }).eigen;
  const art = arten.length === 1 ? arten[0] : "gemischt";
  return {
    arten,
    fall: { art, jahr },
    anders: { art, jahr: andererFall(jahr) },
    mitBetrag,
    summe: { 2026: summe(2026), 2027: summe(2027) },
    neuePreise: optionen.some((o) => o.totalJe),
  };
}

/** Die Regel je Art und, wenn ein Betrag davon abhängt, für welchen Fall die Beträge gelten (deutsche Texte: Schreiben, PDF, Bestätigung). */
export const zuzahlungHinweisText = (l: ZuzahlungLage): string => [...l.arten.map(zuzahlungRegel), ...(l.mitBetrag ? [zuzahlungGilt(l.fall)] : [])].join(" ");
/** Ist für 2026 gerechnet: die Summe ab 1.1.2027 als eigene Zeile, mit „Erste Behandlung ab 1.1.2027:“ davor. Leer, wenn sich nichts ändert. */
export const zuzahlungSummeText = (l: ZuzahlungLage | null, zusatz = ""): string =>
  l?.fall.jahr === 2026 && l.summe[2027] - l.summe[2026] >= 0.5 ? `${zuzahlungAnders(l.anders)} ca. ${formatEuro(l.summe[2027])}${zusatz}` : "";
/** Zusatz hinter einer Summe, in der die Zuzahlung einer Leistung ohne hinterlegten Preis fehlt (summeOhneZuzahlung). */
export const PLUS_ZUZAHLUNG = " zuzüglich gesetzlicher Zuzahlung";

/** Bezeichnung der Leistungsart einer Option (eigene Bezeichnung hat Vorrang). */
export function typeLabelOf(o: Pick<ProposalOption, "type" | "typeLabel">, insurance: "GKV" | "PKV"): string {
  return o.typeLabel ?? optionTypeLabel(o.type, insurance);
}

/** Wert in der Auswahl, wenn eine freiwillige Leistung ausdrücklich nicht gewünscht ist. */
export const ABGEWAEHLT = "-";
/** Meldungen für einen Vorschlag ohne Position (Editor und API, lib/proposalSchema.ts). */
export const LEER_ZAHN = "Bitte zuerst einen Zahn antippen und den Befund wählen.";
export const LEER_MEDIZIN = "Bitte zuerst ankreuzen, worum es geht.";

/** Freiwillig ist ein Punkt ohne Kassen- bzw. Basisleistung (oder eine Zusatz-Position): Der Patient kann ihn weglassen. */
export const istFreiwillig = (item: ProposalItem) =>
  !!item.zusatz || (item.options.length > 0 && !item.options.some(istBasis));

/**
 * Wahl für die Variante „geringster Eigenanteil“ (Patientenansicht, Zweitmeinungs-Vergleich): je Pflicht-Position die
 * Option mit dem geringsten Eigenanteil; freiwillige Positionen (Zusätze, Punkte ohne Kassen- bzw. Basisleistung) bleiben
 * abgewählt. Sonst zählte jeder Zusatz mit und der „geringste“ Wert läge über der reinen Kassenvariante.
 */
export function geringsteWahl(items: ProposalItem[], p: PatientFactors): Record<string, string> {
  return Object.fromEntries(
    items.map((i) => [
      i.key,
      istFreiwillig(i) ? ABGEWAEHLT : ([...i.options].sort((a, b) => money(a, p).eigen - money(b, p).eigen)[0]?.id ?? ""),
    ]),
  );
}

export function chosenOption(item: ProposalItem, choices: Record<string, string>): ProposalOption | null {
  if (!item.options.length) return null;
  const c = choices[item.key];
  if (c === ABGEWAEHLT) return null;
  if (item.zusatz) {
    // Zusatzleistung: nie von selbst gewählt. Ältere Vorschläge haben sie noch als Wahl der Hauptposition gespeichert.
    const alt = c === undefined && item.hauptKey ? choices[item.hauptKey] : undefined;
    return item.options.find((o) => o.id === c || o.id === alt) ?? null;
  }
  // Ohne ausdrückliche Wahl gilt die Kassen- bzw. Basisleistung; gibt es keine, ist nichts gewählt.
  return (
    item.options.find((o) => o.id === c) ??
    item.options.find((o) => o.id === item.recommended) ??
    item.options.find(istBasis) ??
    null
  );
}

export interface ProposalSummary {
  baseTotal: number;
  planTotal: number;
  /** Was die gesetzliche Kasse übernimmt (PKV: 0) */
  kasse: number;
  /** Betrag, den die Praxis berechnet (PKV: Gesamtbetrag) */
  eigen: number;
  /** Geschätzte Erstattung durch Tarif oder Zusatzversicherung */
  erstattet: number;
  /** eigen − erstattet */
  netto: number;
}

export interface JahresVergleich {
  /** Eigenanteil (Betrag, den die Praxis berechnet) der gewählten Optionen bei Bewilligung bis 31.12.2026. */
  netto2026: number;
  /** … bei Bewilligung ab 1.1.2027. */
  netto2027: number;
  mehrkosten: number;
  /** Ob überhaupt eine gewählte Option vom Festzuschuss abhängt. */
  betroffen: boolean;
}

/** Eigenanteil der gewählten Optionen nach den Sätzen 2026 und 2027 (nur GKV relevant). */
export function vergleicheJahre(items: ProposalItem[], choices: Record<string, string>, p: PatientFactors): JahresVergleich {
  let netto2026 = 0, netto2027 = 0, betroffen = false;
  for (const item of items) {
    const o = chosenOption(item, choices);
    if (!o) continue;
    if (p.insurance === "GKV" && isZahnersatz(o) && !p.haertefall) betroffen = true;
    netto2026 += money(o, p, 2026).eigen;
    netto2027 += money(o, p, 2027).eigen;
  }
  return { netto2026, netto2027, mehrkosten: netto2027 - netto2026, betroffen };
}

/**
 * Aufteilung aus Sicht des Patienten: was die gesetzliche Kasse voraussichtlich trägt (PKV: 0), was die Praxis
 * berechnet (PKV: Gesamtbetrag) und was Tarif oder Zusatzversicherung vielleicht erstatten. Diese eine Rechnung gilt
 * für Vorschlag, Bestätigung und Portal.
 */
export function patientAnteile(items: ProposalItem[], choices: Record<string, string>, p: PatientFactors): { kasse: number; eigen: number; erstattet: number } {
  let kasse = 0, eigen = 0, erstattet = 0;
  for (const item of items) {
    const o = chosenOption(item, choices);
    if (!o) continue;
    const m = money(o, p);
    kasse += m.kasse;
    eigen += m.eigen;
    erstattet += m.erstattet;
  }
  return { kasse, eigen, erstattet };
}

/** Eingetragener Erstattungssatz in Prozent; 0 oder ungültig heißt „unbekannt“ (null). */
export function erstattungSatz(p: Pick<PatientFactors, "erstattungProzent">): number | null {
  const s = Number.isFinite(p.erstattungProzent) ? Math.min(100, Math.max(0, p.erstattungProzent)) : 0;
  return s > 0 ? s : null;
}

/** „Falls Ihr Tarif 80 % erstattet: ca. 1.200 € Erstattung“; null, solange kein Satz eingetragen ist. */
export function erstattungFalls(p: Pick<PatientFactors, "erstattungProzent" | "insurance">, betrag: number): string | null {
  const s = erstattungSatz(p);
  if (s == null) return null;
  return `${p.insurance === "PKV" ? "Falls Ihr Tarif" : "Falls Ihre Zusatzversicherung"} ${s} % erstattet: ca. ${formatEuro(betrag)} Erstattung`;
}

/** Wort für den Betrag, den die Praxis berechnet: PKV „Gesamtbetrag“, GKV „Ihr Eigenanteil“. */
export const betragWort = (p: Pick<PatientFactors, "insurance">): string => (p.insurance === "PKV" ? "Gesamtbetrag" : "Ihr Eigenanteil");

/**
 * Basis = Kassen- bzw. Regelleistung des Punktes (istBasis), Plan = gewählte Optionen. Ein Punkt ohne Basisleistung
 * (reine Privatleistung wie Bleaching, Zusatz-Position wie die Funktionsanalyse) zählt nur im Plan; sonst wäre
 * planTotal > baseTotal falsch und vereinbarungNoetig (lib/vereinbarung.ts) übersähe die Privatleistung.
 */
export function summarize(items: ProposalItem[], choices: Record<string, string>, p: PatientFactors): ProposalSummary {
  let baseTotal = 0, planTotal = 0, kasse = 0, eigen = 0, erstattet = 0, netto = 0;
  for (const item of items) {
    const o = chosenOption(item, choices);
    if (!o) continue;
    if (item.options.some((x) => x.type === "igel")) {
      // Arztpraxen: Die IGeL kommt zur Kassenleistung hinzu; Plan zählt nur den Selbstzahleranteil.
      planTotal += o.type === "igel" ? o.total : o.type === "mehrkosten" ? o.total - (o.base ?? 0) : 0;
    } else {
      // Zahnmedizin: Basis = Kassen-/Regelleistung, Plan = gewählte Option. Ist die Wahl selbst eine Kassen- bzw.
      // Regelleistung (auch eine weitere, z. B. Extraktion statt Wurzelbehandlung, oder ein Zusatz auf Kasse), gilt sie
      // als Basis: kein Mehrbetrag. Sonst die Basisleistung des Punktes; ohne sie (Zusatz, reine Privatleistung) 0.
      const basis = istBasis(o) ? o : item.zusatz ? undefined : item.options.find(istBasis);
      baseTotal += basis?.total ?? 0;
      planTotal += o.total;
    }
    const m = money(o, p);
    kasse += m.kasse;
    eigen += m.eigen;
    erstattet += m.erstattet;
    netto += m.netto;
  }
  return { baseTotal, planTotal, kasse, eigen, erstattet, netto };
}

const TYPE_LABELS: Record<OptionType, string> = {
  kasse: "Kassenleistung",
  mehrkosten: "Mehrkostenvereinbarung",
  privat: "Privatleistung",
  privatzusatz: "Kasse + Privatzusatz",
  regel: "Regelversorgung",
  gleichartig: "Gleichartig",
  andersartig: "Andersartig",
  igel: "Selbstzahlerleistung (IGeL)",
};

export function optionTypeLabel(t: OptionType, insurance: "GKV" | "PKV"): string {
  if (insurance === "PKV") {
    if (t === "kasse") return "Basisleistung";
    if (t === "regel") return "Basisversorgung";
    if (t === "privatzusatz") return "Basis + Zusatz";
    if (t === "mehrkosten" || t === "privat" || t === "gleichartig" || t === "andersartig") return "Wahlleistung";
    if (t === "igel") return "Privatleistung";
  }
  return TYPE_LABELS[t];
}

export const formatEuro = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;

/** Zeile „Zum Nutzen“ im Schreiben, mit Quelle samt Adresse, wenn eine hinterlegt ist. Text der Praxis als „Hinweis der Praxis“. */
function nutzenZeile(o: ProposalOption): string {
  if (o.nutzenVonPraxis) return `      Hinweis der Praxis zu ${o.name}: ${o.nutzen}`;
  const quelle = quellenText(o.nutzenQuelle);
  return `      Zum Nutzen: ${o.nutzen}${quelle ? ` (${quelle})` : ""}`;
}

export function buildLetter(args: {
  items: ProposalItem[];
  choices: Record<string, string>;
  patient: PatientFactors;
  patientName: string;
  practiceName: string;
  date: Date;
  /** Fachgebiet; außerhalb der Zahnmedizin gelten die Regeln für Selbstzahlerleistungen (IGeL). */
  fach?: string;
}): string {
  const { items, choices, patientName, practiceName, date } = args;
  // Ohne gewählten Fall gilt für die gesetzliche Zuzahlung das Datum des Schreibens
  const patient = mitZuzahlungJahr(args.patient, date);
  const dental = istZahnVorschlag(args.fach);
  const therapie = isTherapie(specialty(args.fach));
  const jv = vergleicheJahre(items, choices, patient);
  // Den Vergleich nur zeigen, solange eine Bewilligung zu den alten Sätzen noch möglich ist.
  const vergleich = showsJahresvergleich(date) && jv.betroffen && (patient.zuschussJahr ?? defaultZuschussJahr(date)) === 2026;
  // Feste Sätze in den Wörtern des Fachs („Beratungsvorschlag“, „von Ihrer Apotheke vorgemerkt“), lib/fachText.ts
  const ft = (s: string) => fachText(s, args.fach);
  const behandelt = abschlussWort(args.fach) === "Behandlung";
  const L: string[] = [];
  L.push(`${practiceName}: ${ft("Ihr persönlicher Behandlungsvorschlag")}`);
  L.push(`Datum: ${datumDE(date)}`);
  L.push("");
  L.push(patientName.trim() ? `Guten Tag ${patientName},` : "Guten Tag,");
  L.push("");
  L.push(
    `vielen Dank für Ihren Besuch. ${behandelt ? "Hier finden Sie unsere Befunde und die Behandlungsmöglichkeiten, die wir mit Ihnen besprochen haben." : "Hier finden Sie die Möglichkeiten, die wir mit Ihnen besprochen haben."} ${
      patient.insurance === "PKV"
        ? dental
          ? "Bei jedem Punkt steht zuerst die Basisleistung."
          : "Wo es eine Basisleistung gibt, steht sie zuerst."
        : `${dental ? "Bei jedem Punkt steht zuerst die Leistung, die Ihre" : "Wo es eine Kassenleistung gibt, steht zuerst die Leistung, die Ihre"} Krankenkasse übernimmt${dental ? " oder bezuschusst" : ""}.`
    }`
  );
  // Gesetzliche Zuzahlung am Jahreswechsel: welche Regel dazugehört und was im anderen Fall gilt
  const zz = zuzahlungLage(items, choices, patient, date);
  // Betrag einer Option; ohne hinterlegten Preis steht die Zuzahlung in Worten statt „0 €“
  const betragVon = (o: ProposalOption, wort = "") => (nurZuzahlung(o, patient) ? `${wort && `${wort} ist die `}gesetzliche Zuzahlung` : `${wort && `${wort} `}ca. ${formatEuro(money(o, patient).eigen)}`);
  // Sind die Beträge für eine erste Behandlung bis 31.12.2026 gerechnet, steht der höhere Betrag ab 1.1.2027 gleich dabei
  const zzSpaeter = (o: ProposalOption): string => {
    const s = eigenSpaeter(o, patient);
    return s ? ` (${s.bei}: ca. ${formatEuro(s.eigen)})` : "";
  };
  // Aufpreis-Zeile unter einer Option (eine Regel für alle Fächer, aufpreisGegenBasis)
  const ctx = { zahn: dental, alle: items };
  const aufpreisZeilen = (item: ProposalItem, o: ProposalOption) => {
    const a = aufpreisGegenBasis(item, o, patient, ctx);
    if (a) L.push(`      ${aufpreisText(a)}`);
    if (o.einordnung) L.push(`      ${o.einordnung}`);
  };
  // Ausdrücklich gewählte Option eines Punktes (Wahl im Vorschlag), sonst null
  const explizit = (item: ProposalItem) => item.options.find((o) => o.id === choices[item.key]) ?? null;
  // Offen: Punkt mit Möglichkeiten, bei dem weder gewählt noch eine Kassen- bzw. Basisleistung von selbst gilt
  const offen = (item: ProposalItem) =>
    !item.zusatz && item.options.length > 0 && !explizit(item) && choices[item.key] !== ABGEWAEHLT && (item.options.length > 1 || !item.options.some(istBasis));
  let i = 0;
  for (const item of items) {
    const chosen = chosenOption(item, choices);
    if (item.zusatz && !chosen) {
      // Zusatzleistung, die (noch) nicht gewählt ist: als Möglichkeit nennen, außer die Praxis hat sie herausgenommen.
      if (choices[item.key] === ABGEWAEHLT) continue;
      const o = item.options[0];
      L.push(`   Auf Wunsch zusätzlich: ${o.name} (${typeLabelOf(o, patient.insurance)}): ${betragVon(o)}${zzSpaeter(o)}`);
      aufpreisZeilen(item, o);
      if (o.hinweis) L.push(`      ${o.name}: ${o.hinweis}`);
      if (o.nutzen) L.push(nutzenZeile(o));
      continue;
    }
    // Ohne Wahl und ohne Kassenleistung bleibt der Punkt mit allen Möglichkeiten im Schreiben, zählt aber nicht in die Summe.
    if (!chosen && (!item.options.length || choices[item.key] === ABGEWAEHLT)) continue;
    i++;
    L.push("");
    L.push(`${i}. ${item.where}: ${item.title}${item.zusatz ? " (zusätzlich gewählt)" : ""}`);
    // Nur was die Praxis ausdrücklich angeklickt hat, gilt als vorgemerkt; das Regelwerk selbst hebt nichts hervor.
    const gewaehlt = explizit(item);
    const praxisWahl = item.options.length > 1 && gewaehlt ? gewaehlt.id : null;
    item.options.forEach((o, j) => {
      const later =
        vergleich && isZahnersatz(o) && patient.insurance === "GKV" && !patient.haertefall
          ? ` (bei Bewilligung ab 1.1.2027${wort2027("davor")}: ca. ${formatEuro(money(o, patient, 2027).eigen)})`
          : zzSpaeter(o);
      L.push(
        `   ${String.fromCharCode(97 + j)}) ${o.name} (${typeLabelOf(o, patient.insurance)}): ${betragVon(o, betragWort(patient))}${later}${praxisWahl && o.id === praxisWahl ? ft("  ← von Ihrer Praxis vorgemerkt") : ""}`
      );
      aufpreisZeilen(item, o);
    });
    for (const o of item.options) {
      if (o.hinweis) L.push(`      ${o.name}: ${o.hinweis}`);
      if (o.nutzen) L.push(nutzenZeile(o));
    }
    const why = item.notes.filter((n) => n.kind === "info").map((n) => n.text);
    if (why.length) L.push(`   Zur Einordnung: ${why.join(" ")}`);
    // Nur was wirklich ausgewählt wurde, heißt „besprochene Wahl“; sonst ist die Entscheidung offen.
    if (item.options.length > 1 || !item.options.some(istBasis)) {
      L.push(gewaehlt ? `   Besprochene Wahl: ${gewaehlt.name}` : "   Noch nicht entschieden. Wir besprechen die Möglichkeiten mit Ihnen.");
    }
  }
  if (!i) {
    L.push("");
    L.push(ft("Für diesen Termin hat Ihre Praxis keine Leistungen in den Vorschlag aufgenommen."));
  }
  const s = summarize(items, choices, patient);
  L.push("");
  const offenMitBasis = items.some((it) => offen(it) && it.options.some(istBasis));
  const offenOhneBasis = items.some((it) => offen(it) && !it.options.some(istBasis));
  const wahlWort = offenMitBasis ? "bei der besprochenen Wahl; wo noch nichts entschieden ist, mit der zuerst genannten Leistung gerechnet" : "bei der besprochenen Wahl";
  const plusZuzahlung = summeOhneZuzahlung(items, choices, patient) ? PLUS_ZUZAHLUNG : "";
  // Zuerst der Betrag, den die Praxis berechnet; eine Erstattung nur als „falls“ (F2).
  L.push(
    patient.insurance === "PKV"
      ? `Gesamtbetrag ${wahlWort}: ca. ${formatEuro(s.eigen)}. Diesen Betrag berechnen wir Ihnen.`
      : `Summe Ihres Eigenanteils ${wahlWort}: ca. ${formatEuro(s.eigen)}${plusZuzahlung}`
  );
  const spaeter = zuzahlungSummeText(zz, plusZuzahlung);
  if (spaeter) L.push(spaeter);
  if (offenOhneBasis) L.push("Freiwillige Leistungen, die noch nicht gewählt sind, zählen in dieser Summe nicht mit.");
  if (offenMitBasis) {
    // Nur mit der Kassen- bzw. Basisleistung je Punkt; Punkte ohne sie zählen nicht.
    const nurKasse = items.reduce((sum, it) => {
      const b = it.zusatz ? undefined : it.options.find(istBasis);
      return sum + (b ? money(b, patient).eigen : 0);
    }, 0);
    if (Math.abs(nurKasse - s.eigen) > 0.5) L.push(`Wenn Sie überall die zuerst genannte Leistung wählen: ca. ${formatEuro(nurKasse)}`);
  }
  const falls = erstattungFalls(patient, s.erstattet);
  if (falls) {
    L.push(`${falls}. ${patient.insurance === "PKV" ? "Ob und wie viel Ihre Versicherung erstattet, klären Sie bitte vorher mit ihr." : "Bitte fragen Sie vorher bei Ihrer Zusatzversicherung nach."}`);
  } else if (patient.insurance === "PKV") {
    L.push("Wie viel Ihre Versicherung erstattet, hängt von Ihrem Tarif ab. Bitte fragen Sie vorher dort nach.");
  }
  if (vergleich && jv.mehrkosten > 0.5) {
    L.push("");
    L.push(
      `Bitte beachten: Zum 1. Januar 2027 sinkt der Festzuschuss der gesetzlichen Krankenkassen für Zahnersatz per Gesetz um zehn Prozentpunkte. Maßgeblich ist das Datum, an dem Ihre Krankenkasse den Heil- und Kostenplan bewilligt, nicht der Behandlungstermin. Wird Ihr Plan bis zum 31.12.2026 bewilligt, gilt der oben genannte Eigenanteil. Bei einer Bewilligung ab dem 1.1.2027 steigt er ${wahlWort}${wort2027("davor")} auf ca. ${formatEuro(jv.netto2027)} (ca. ${formatEuro(jv.mehrkosten)} mehr).${festzuschuss2027Amtlich() ? "" : " Die Beträge für 2027 sind vorläufig, weil die neuen Festzuschüsse erst zum Jahresende veröffentlicht werden."}`
    );
  }
  const befreit = "Kinder und Jugendliche sind befreit, ebenso Versicherte mit Befreiungsbescheid.";
  if (zz) {
    // Zum Jahreswechsel beide Fälle in Worten, in allen Fächern
    L.push("");
    L.push(`Bitte beachten: Zum 1. Januar 2027 ${zuzahlungJahrAm(date) === 2026 ? "steigt die gesetzliche Zuzahlung" : "ist die gesetzliche Zuzahlung gestiegen"}. ${zuzahlungHinweisText(zz)} ${befreit}`);
  }
  L.push("");
  if (therapie) {
    // Kein eigener Absatz (Kinder, oder den anderen Fall gibt es nicht mehr): die Regel in einem Satz
    const arten = zz ? [] : zuzahlungArten(items.flatMap((i) => i.options.map((o) => o.zuzahlung)));
    if (arten.length) {
      L.push(`Für Leistungen auf Verordnung gilt bei Volljährigen die gesetzliche Zuzahlung: ${arten.map((a) => zuzahlungKurz(a, date, patient.zuzahlungJahr)).join(" bzw. ")}. ${befreit}`);
      L.push("");
    }
    L.push(
      args.fach === "klinik"
        ? // Klinik: Wahlleistungen nach schriftlicher Vereinbarung (§ 17 KHEntgG), wahlärztliche Leistungen nach GOÄ, keine Preisliste
          "Wahlleistungen sind freiwillig. Nehmen Sie sich Zeit für Ihre Entscheidung; vor der Behandlung vereinbaren wir sie schriftlich mit Ihnen (§ 17 KHEntgG). Wahlärztliche Leistungen werden nach der Gebührenordnung für Ärzte (GOÄ) berechnet. Alle Beträge sind Schätzungen."
        : ft("Selbstzahlerleistungen sind freiwillig und werden privat nach unserer Preisliste berechnet. Nehmen Sie sich Zeit für Ihre Entscheidung; vor der Behandlung vereinbaren wir sie schriftlich mit Ihnen. Alle Beträge sind Schätzungen.")
    );
    L.push("");
    L.push("Bei Fragen rufen Sie uns gern an.");
    L.push(`Ihr Team der ${practiceName}`);
    return L.join("\n");
  }
  if (!dental) {
    // Der IGeL-Satz (schriftliche Vereinbarung, § 18 Abs. 8 BMV-Ä) nur, wenn eine Selbstzahlerleistung im Schreiben steht.
    const mitIgel = items.some((it) => choices[it.key] !== ABGEWAEHLT && it.options.some((o) => o.type === "igel" || o.type === "privat"));
    L.push(
      mitIgel
        ? "Wichtig: Selbstzahlerleistungen (IGeL) sind freiwillig und nicht Teil der Kassenleistung. Nehmen Sie sich Zeit für Ihre Entscheidung. Vor der Leistung schließen wir mit Ihnen eine schriftliche Vereinbarung mit den voraussichtlichen Kosten nach der Gebührenordnung für Ärzte (GOÄ). Alle Beträge sind Schätzungen. Diese Information erhalten Sie nach § 630c Abs. 3 BGB in Textform."
        : "Alle Beträge sind Schätzungen. Diese Information erhalten Sie nach § 630c Abs. 3 BGB in Textform."
    );
    L.push("");
    L.push("Bei Fragen rufen Sie uns gern an.");
    L.push(`Ihr Team der ${practiceName}`);
    return L.join("\n");
  }
  const kasseUeberall = patient.insurance === "GKV" && items.every((it) => !it.options.length || it.options.some((o) => o.type === "kasse" || o.type === "regel"));
  L.push(
    (kasseUeberall ? "Wichtig: Die Kassenleistung ist bei jedem Punkt möglich. " : "Wichtig: ") + "Alle Beträge sind Schätzungen. Verbindlich sind der Heil- und Kostenplan bzw. die schriftliche Mehrkostenvereinbarung, die wir vor Behandlungsbeginn mit Ihnen abschließen. Diese Information erhalten Sie nach § 630c Abs. 3 BGB in Textform."
  );
  L.push("");
  L.push("Bei Fragen rufen Sie uns gern an.");
  L.push(`Ihr Team der ${practiceName}`);
  return L.join("\n");
}

export const PROPOSAL_STATUS_LABELS: Record<string, string> = {
  ENTWURF: "Entwurf",
  BESPROCHEN: "Besprochen",
  ANGENOMMEN: "Angenommen",
  ABGELEHNT: "Abgelehnt",
};
export const PROPOSAL_STATUSES = ["ENTWURF", "BESPROCHEN", "ANGENOMMEN", "ABGELEHNT"] as const;

export function ageFromBirthDate(birthDate: Date | string | null | undefined, today = new Date()): number | null {
  if (!birthDate) return null;
  const b = new Date(birthDate);
  if (Number.isNaN(b.getTime())) return null;
  let age = today.getFullYear() - b.getFullYear();
  const m = today.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < b.getDate())) age--;
  return age;
}
