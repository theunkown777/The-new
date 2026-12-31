import { isTherapie, specialty, type MedOption } from "@/lib/specialties";
import type { MedInput, PatientFactors, ProposalInput, ProposalItem, ProposalOption } from "@/lib/proposals";
// Laufzeit-Import aus lib/proposals.ts (das seinerseits buildMedicalProposal nutzt): nur innerhalb von Funktionen verwendet.
import { aufpreisGegenBasis, aufpreisText, formatEuro, kasseZuerst } from "@/lib/proposals";
import { TARIF_HINWEIS } from "@/lib/aufpreisSatz";
import { preisImVorschlag } from "@/lib/vertragspreise";
import { mengeAmPunkt, mitAnzahl } from "@/lib/verordnungsmenge";
import { zuzahlungJahrAm } from "@/lib/zuzahlung";

// Vorschläge für Arztpraxen außerhalb der Zahnmedizin: je gewähltem Anlass
// die Kassenleistung zuerst, dann Selbstzahlerleistungen (IGeL) mit Hinweis,
// wann die Kasse zahlt, und dem Kasten zum Nutzen (mit Quelle oder neutral). Empfohlen wird nur
// die Kassenleistung; eine IGeL wird erst durch die Wahl der Ärztin/des Arztes
// zur besprochenen Option.

export const CUSTOM_PREFIX = "eigen_";

/** Texte, die von der gesetzlichen Krankenkasse sprechen (nicht Pflegekasse). Bei Privatversicherten passen sie nicht. */
const KASSEN_TEXT = /\bKass|Krankenkass/;

/** Ob eine Option bei diesem Alter überhaupt erscheint (fachliche oder rechtliche Grenze; Alter unbekannt: ja). */
export function optionSichtbar(o: MedOption, age: number | null): boolean {
  if (age == null) return true;
  if (o.zeigenAbAlter != null && age < o.zeigenAbAlter) return false;
  if (o.zeigenBisAlter != null && age > o.zeigenBisAlter) return false;
  // Nur Kassenleistung (nie Selbstzahler): außerhalb der Kassen-Grenzen keine Option, sondern ein Satz am Punkt.
  if (o.nurKasse && !imKassenAlter(o, age)) return false;
  return true;
}

const imKassenAlter = (o: MedOption, age: number) =>
  (o.kasseAbAlter == null || age >= o.kasseAbAlter) && (o.kasseBisAlter == null || age <= o.kasseBisAlter);

/** Hinweis zur Kassen-Altersgrenze, z. B. „Kassenleistung erst ab 35 Jahren.“ oder „Kassenleistung bis zum 22. Geburtstag.“ */
function altersHinweis(o: MedOption, age: number | null): string | undefined {
  const ab = o.kasseAbAlter;
  const bis = o.kasseBisAlter;
  if (ab == null && bis == null) return undefined;
  if (age == null) {
    if (ab != null && bis != null) return `Kassenleistung von ${ab} bis ${bis} Jahren.`;
    return ab != null ? `Kassenleistung ab ${ab} Jahren.` : `Kassenleistung bis zum ${bis! + 1}. Geburtstag.`;
  }
  if (ab != null && age < ab) return `Kassenleistung erst ab ${ab} Jahren.`;
  if (bis != null && age > bis) return `Kassenleistung bis zum ${bis + 1}. Geburtstag.`;
  return undefined;
}

/**
 * Fester Satz statt Aufpreis-Zeile, wenn er für dieses Alter gilt (Alter unbekannt nur ohne Altersgrenze). Bei
 * Privatversicherten nur ein Satz ohne Altersgrenze und ohne Kassenwort (sonst der Tarif-Satz).
 */
function festerSatz(o: MedOption, age: number | null, pkv: boolean): string | undefined {
  if (!o.aufpreisFest) return undefined;
  const begrenzt = o.aufpreisFestAbAlter != null || o.aufpreisFestBisAlter != null;
  if (pkv && (begrenzt || KASSEN_TEXT.test(o.aufpreisFest))) return undefined;
  if (!begrenzt) return o.aufpreisFest;
  if (age == null) return undefined;
  if (o.aufpreisFestAbAlter != null && age < o.aufpreisFestAbAlter) return undefined;
  if (o.aufpreisFestBisAlter != null && age > o.aufpreisFestBisAlter) return undefined;
  return o.aufpreisFest;
}

/** `eigener`: Preis der Praxis aus den Einstellungen, sonst gilt der voreingestellte. */
function toOption(o: MedOption, eigener: number | undefined, therapie: boolean, patient: PatientFactors): ProposalOption {
  const { age } = patient;
  const pkv = patient.insurance === "PKV";
  let preis = preisImVorschlag(o, eigener, patient.zuzahlungJahr ?? zuzahlungJahrAm());
  let type: ProposalOption["type"] = o.type;
  let hinweis = o.kasseWenn;
  let name = o.name;
  // Verhütungsmittel (§ 24a SGB V): nie eine IGeL aus der Kassenleistung der Praxis.
  const mittelAufKasse = o.mittelKasseBisAlter != null && !pkv && age != null && age <= o.mittelKasseBisAlter;
  // Name ohne Kassenrezept: Typ "kasse" nur bei bekanntem Alter oder PKV; Typ "igel" immer, wenn die Kasse das Mittel nicht zahlt.
  if (o.mittelKasseBisAlter != null && o.nameOhneKassenrezept && !mittelAufKasse && (o.type === "igel" || pkv || age != null)) name = o.nameOhneKassenrezept;
  if (o.mittelKasseBisAlter != null && o.type === "igel" && mittelAufKasse) {
    // Die Kasse zahlt das Mittel; ob für das Einsetzen oder Setzen etwas dazukommt, nennt der feste Satz. Kein Betrag, keine Summe.
    type = "kasse";
    preis = { total: 0 };
    hinweis = undefined;
  }
  const alter = altersHinweis(o, age);
  if (alter) {
    // Außerhalb der Kassen-Altersgrenze wird die Kassenleistung zur Selbstzahlerleistung (nie bei nurKasse: die Option fehlt dann).
    if (o.type === "kasse" && age != null && !imKassenAlter(o, age)) type = "igel";
    hinweis = `${alter}${o.kasseWenn ? ` ${o.kasseWenn}` : ""}`;
  }
  // Privatversicherte: keine Kassen-Bezeichnung und keine Kassen-Texte; die Bezeichnung kommt aus optionTypeLabel (PKV).
  const typeLabel = o.kostentraeger === "bg"
    ? "Zahlt die Berufsgenossenschaft"
    : therapie && type === "igel"
      ? "Selbstzahlerleistung"
      : o.zuzahlung && type === "kasse" && !pkv
        ? "Kassenleistung mit Zuzahlung"
        : undefined;
  const benefits = pkv && o.kostentraeger !== "bg" ? o.benefits.filter((b) => !KASSEN_TEXT.test(b)) : o.benefits;
  if (pkv && o.kostentraeger !== "bg" && hinweis && KASSEN_TEXT.test(hinweis)) hinweis = TARIF_HINWEIS;
  const erstattung = o.ohneErstattung || o.kostentraeger === "bg" ? { ohneErstattung: true } : {};
  // Neutraler Satz an der Karte (z. B. erste Einheit in der Praxis); bei Privatversicherten nie mit Kassenwort.
  const einordnung = o.einordnung && !(pkv && KASSEN_TEXT.test(o.einordnung)) ? { einordnung: o.einordnung } : {};
  // Fester Satz (Privatversicherte nur ohne Kassenwort und Altersgrenze, sonst der Tarif-Satz).
  const fest = festerSatz(o, age, pkv)?.replace("{preis}", `ca. ${formatEuro(preis.total)}`);
  const aufpreisFest = fest ? { aufpreisFest: fest } : {};
  // Gesetzliche Zuzahlung (§ 61 SGB V) nur für gesetzlich Versicherte: Bei Privatversicherten stünde sonst an einer
  // 0-€-Karte das Kassenwort „gesetzliche Zuzahlung“ (PatientProposalView, kostenuebersicht, vorlesen) und im Schreiben
  // der Satz zur Zuzahlung auf Verordnung.
  const zuzahlung = pkv ? undefined : o.zuzahlung;
  // Festbetrag + Aufzahlung (z. B. höherwertiges Hörgerät): Kasse zahlt den Anteil, Patient die Differenz.
  if (o.kasseAnteil != null && type === "igel") {
    return { id: o.id, type: "mehrkosten", base: o.kasseAnteil, name, ...preis, benefits, hinweis, nutzen: o.nutzen, nutzenQuelle: o.nutzenQuelle, zuzahlung, typeLabel: pkv ? undefined : "Kassenanteil + Aufzahlung", ...erstattung, ...aufpreisFest, ...einordnung };
  }
  return { id: o.id, type, name, ...preis, benefits, hinweis, nutzen: o.nutzen, nutzenQuelle: o.nutzenQuelle, zuzahlung, typeLabel, ...erstattung, ...aufpreisFest, ...einordnung };
}

/** Hinweise am Punkt: bei Privatversicherten ohne Kassenwörter (Satz mit Kassenwort wird zum Tarif-Hinweis, einmal). */
function hinweiseAmPunkt(texte: string[], pkv: boolean): string[] {
  if (!pkv) return texte;
  const out: string[] = [];
  for (const t of texte) {
    const x = KASSEN_TEXT.test(t) ? TARIF_HINWEIS : t;
    if (!out.includes(x)) out.push(x);
  }
  return out;
}

export function buildMedicalProposal(input: ProposalInput): ProposalItem[] {
  const med = input.med ?? {};
  const spec = specialty(input.fach);
  const chosen = new Set(input.anlaesse ?? []);
  const items: ProposalItem[] = [];

  for (const a of spec?.anlaesse ?? []) {
    if (!chosen.has(a.id)) continue;
    const age = input.patient.age;
    const pkv = input.patient.insurance === "PKV";
    // Ohne belegbaren Beispielbetrag (ohneBetrag) wird eine Option erst mit dem Preis der Praxis zur Karte. Bis dahin steht
    // ihr Satz am Punkt; eine Karte mit 0 € stünde sonst als „0 €“ da und zählte falsch in die Summe.
    const ohneBetrag = (o: MedOption) => !!o.ohneBetrag && !((med.prices?.[o.id] ?? o.price) >= 0.5);
    // Nur-GKV-Leistungen (nurGkv) fehlen bei Privatversicherten ganz, ohne Satz am Punkt.
    const sichtbarAlle = a.options.filter((o) => optionSichtbar(o, age) && !(pkv && o.nurGkv));
    const sichtbar = sichtbarAlle.filter((o) => !ohneBetrag(o));
    const ohneBetragSaetze = sichtbarAlle.filter(ohneBetrag).map((o) => (pkv && o.ohneBetragPkv ? o.ohneBetragPkv : o.ohneBetrag!));
    // Fällt eine Kassenleistung wegen ihrer Altersgrenze weg (nurKasse), steht ihr Satz als Hinweis am Punkt.
    const ausserhalb = a.options
      .filter((o) => !sichtbarAlle.includes(o) && o.nurKasse && o.ausserhalbSatz)
      .map((o) => (pkv && o.ausserhalbSatzPkv ? o.ausserhalbSatzPkv : o.ausserhalbSatz!));
    // Zahl der Behandlungen auf der Verordnung, wenn die Praxis eine andere als die voreingestellte eingetragen hat.
    const anzahl = input.anzahl?.[a.id];
    const alle = sichtbar.map((o) => {
      const x = mitAnzahl(o, anzahl, med.prices?.[o.id]);
      return { roh: o, opt: toOption(x.o, x.eigener, isTherapie(spec), input.patient) };
    });
    // Zusatzleistungen (z. B. Auflichtmikroskopie zum Hautkrebs-Screening) werden eigene Positionen zum Ankreuzen,
    // damit die Kassenleistung daneben gewählt bleibt. Voraussetzung: Es bleibt eine Hauptleistung übrig.
    // Auch eine Kassenleistung kann Zusatz sein (z. B. Gürtelrose-Impfung neben den übrigen Impfungen): Beide sind wählbar.
    const istZusatz = (x: (typeof alle)[number]) => !!x.roh.zusatz;
    const haupt = alle.filter((x) => !istZusatz(x));
    const zusaetze = haupt.length ? alle.filter(istZusatz) : [];
    const amPunkt = zusaetze.length ? haupt : alle;
    const options = amPunkt.map((x) => x.opt);
    const kasse = options.find((o) => o.type === "kasse");
    const mitMenge = (xs: typeof alle) => {
      const menge = mengeAmPunkt(a.id, xs.map((x) => x.roh), anzahl);
      return menge ? { menge } : {};
    };
    items.push({
      key: `a_${a.id}`,
      where: a.bereich,
      title: a.label,
      options,
      recommended: kasse?.id ?? null,
      notes: hinweiseAmPunkt([...ausserhalb, ...ohneBetragSaetze, ...(a.notes ?? [])], pkv).map((text) => ({ kind: "info" as const, text })),
      excluded: [],
      ...mitMenge(amPunkt),
    });
    for (const z of zusaetze) {
      items.push({ key: `a_${a.id}__${z.opt.id}`, where: a.bereich, title: a.label, options: [z.opt], recommended: null, notes: [], excluded: [], zusatz: true, hauptKey: `a_${a.id}`, ...mitMenge([z]) });
    }
  }

  // Eigene Leistungen der Praxis, gruppiert nach ihrem Anlass.
  const groups = new Map<string, ProposalOption[]>();
  for (const c of med.custom ?? []) {
    if (!chosen.has(`${CUSTOM_PREFIX}${c.id}`)) continue;
    const list = groups.get(c.anlass) ?? [];
    list.push({
      id: `${CUSTOM_PREFIX}${c.id}`,
      type: c.kasse ? "kasse" : "igel",
      name: c.name,
      total: c.price,
      benefits: c.benefits ?? [],
      hinweis: c.kasseWenn,
      nutzen: c.nutzen,
      // Text der Praxis, keine Angabe mit Quelle: erscheint als „Hinweis der Praxis“ (lib/proposals.ts ProposalOption)
      ...(c.nutzen ? { nutzenVonPraxis: true } : {}),
      typeLabel: isTherapie(spec) && !c.kasse ? "Selbstzahlerleistung" : undefined,
    });
    groups.set(c.anlass, list);
  }
  let i = 0;
  for (const [anlass, options] of groups) {
    items.push({
      key: `e_${i++}`,
      where: "Leistung der Praxis",
      title: anlass,
      options: [...options].sort((x, y) => (x.type === y.type ? 0 : x.type === "kasse" ? -1 : 1)),
      recommended: options.find((o) => o.type === "kasse")?.id ?? null,
      notes: [],
      excluded: [],
    });
  }
  return items;
}

/** Beispielpatient der Website: gesetzlich versichert, Alter unbekannt (alle Altersgrenzen als Hinweis). */
export const WEBSITE_PATIENT: PatientFactors = { age: null, insurance: "GKV", bonusYears: 0, haertefall: false, erstattungProzent: 0 };

/** Aufpreis-Zeilen eines Anlasses für einen Patienten (Options-ID → Satz). */
function aufpreiseFuer(fach: string, anlassId: string, patient: PatientFactors): Record<string, string> {
  const items = buildMedicalProposal({ teeth: {}, globals: {}, patient, fach, anlaesse: [anlassId] }).map(kasseZuerst);
  const out: Record<string, string> = {};
  for (const it of items) {
    for (const o of it.options) {
      const a = aufpreisGegenBasis(it, o, patient, { zahn: false, alle: items });
      if (a) out[o.id] = aufpreisText(a);
    }
  }
  return out;
}

/**
 * Aufpreis-Zeilen eines Anlasses für die Website-Fachseite (Paket 5): Options-ID → Satz, z. B.
 * „Ohne Kassenanteil: Sie zahlen ca. 1.800 € ganz selbst.“ Dieselbe Regel wie im Vorschlag (aufpreisGegenBasis),
 * mit Beispielpreisen, GKV und Alter unbekannt. Ist eine Kassenleistung nur in einem Alter Kassenleistung (z. B.
 * Darmspiegelung ab 50), steht die Zeile für das Alter außerhalb davor: „Jünger als 50 Jahre? Ohne Kassenanteil: …“.
 * Optionen ohne Zeile (Kassenleistung ohne Altersgrenze) fehlen.
 */
export function websiteAufpreise(fach: string, anlassId: string): Record<string, string> {
  const out = aufpreiseFuer(fach, anlassId, WEBSITE_PATIENT);
  const anlass = specialty(fach)?.anlaesse.find((a) => a.id === anlassId);
  for (const o of anlass?.options ?? []) {
    if (out[o.id] || o.nurKasse) continue;
    const grenzen: [number, string][] = [];
    if (o.kasseAbAlter != null)
      grenzen.push([o.kasseAbAlter - 1, o.zeigenAbAlter != null && o.zeigenAbAlter < o.kasseAbAlter ? `Mit ${o.zeigenAbAlter} bis ${o.kasseAbAlter - 1} Jahren?` : `Jünger als ${o.kasseAbAlter} Jahre?`]);
    const bis = o.kasseBisAlter ?? o.mittelKasseBisAlter;
    if (bis != null) grenzen.push([bis + 1, `Älter als ${bis} Jahre?`]);
    const zeilen = grenzen.flatMap(([age, frage]) => {
      const z = aufpreiseFuer(fach, anlassId, { ...WEBSITE_PATIENT, age })[o.id];
      return z ? [`${frage} ${z}`] : [];
    });
    if (zeilen.length) out[o.id] = zeilen.join(" ");
  }
  return out;
}
