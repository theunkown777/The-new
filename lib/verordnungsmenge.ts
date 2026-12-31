// Zahl der Behandlungen auf der Verordnung (Physiotherapie, Ergotherapie, Logopädie, Podologie).
//
// Voreingestellt steht sie im Namen der Leistung, z. B. „Logopädie auf Verordnung (10 Einheiten à 30 Minuten)“, und der Preis gilt
// für diese Zahl. Steht auf der Verordnung eine andere, trägt die Praxis sie im Vorschlag ein (ProposalInput.anzahl). Name, Preis
// und damit die gesetzliche Zuzahlung gelten dann für diese Zahl, überall, wo der Vorschlag erscheint. Ohne Eintrag ändert sich
// nichts, auch nicht an gespeicherten Vorschlägen.
//
// Eine Zahl je Anlass: Seine Leistungen stehen auf derselben Verordnung. Für ein ergänzendes Heilmittel (Wärme, Elektrotherapie)
// gilt die Zahl des vorrangigen: „Sofern neben dem vorrangigen Heilmittel ein ergänzendes Heilmittel verordnet wird, richtet sich
// die Höchstmenge des ergänzenden Heilmittels nach den verordneten Behandlungseinheiten des vorrangigen Heilmittels.“
// (Heilmittel-Richtlinie, § 7 Abs. 5)
//
// Preis: Vertragspreis je Behandlung (MedOption.einzelpreis) mal Zahl, auf ganze Euro gerundet wie die voreingestellten Preise.
// Ein eigener Preis der Praxis gilt für die Zahl im Namen und wird anteilig umgerechnet.
//
// Beträge „je Besuch“ (Hausbesuch) und Selbstzahlerangebote mit fester Zahl („5 Einheiten“) bleiben, wie sie sind.
// Nur Funktionen ohne Importe: lib/klareNamen.ts und lib/proposals.ts binden die Datei ein.

export type MengenWort = "Einheiten" | "Behandlungen";

/** Voreingestellte Zahl einer Leistung und das Wort dafür. */
export type Menge = { standard: number; wort: MengenWort };

/** Angaben für das Feld im Editor: welcher Anlass, welche Zahl gilt, welche voreingestellt ist. */
export type MengeAmPunkt = Menge & { anlass: string; anzahl: number };

export const ANZAHL_MIN = 1;
/** Zwei Stellen: Eine Verordnung reicht auch bei langfristigem Bedarf für höchstens 12 Wochen, also 84 Tage (§ 7 Abs. 6). */
export const ANZAHL_MAX = 99;

export const gueltigeAnzahl = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= ANZAHL_MIN && n <= ANZAHL_MAX;

const EINZAHL: Record<MengenWort, string> = { Einheiten: "Einheit", Behandlungen: "Behandlung" };

/** „10 Einheiten“, „1 Einheit“ */
export const mengenText = (anzahl: number, wort: MengenWort): string => `${anzahl} ${anzahl === 1 ? EINZAHL[wort] : wort}`;

const MENGE = /(\d{1,3}) (Einheit(?:en)?|Behandlung(?:en)?)(?=[\s,)]|$)/;

/** Zahl und Wort im Namen, z. B. „(10 Einheiten à 30 Minuten)“; null ohne Zahl. */
export function mengeImNamen(name: string): Menge | null {
  const m = name.match(MENGE);
  return m ? { standard: Number(m[1]), wort: m[2].startsWith("Einheit") ? "Einheiten" : "Behandlungen" } : null;
}

export function nameMitAnzahl(name: string, anzahl: number): string {
  const m = mengeImNamen(name);
  return m ? name.replace(MENGE, mengenText(anzahl, m.wort)) : name;
}

/** Leistung, soweit sie hier zählt (MedOption). */
type Leistung = { name: string; price: number; preis2027?: number; einzelpreis?: number; einzelpreis2027?: number };

/** Voreingestellte Zahl, wenn der Preis der Leistung für eine Zahl von Behandlungen auf Verordnung gilt; sonst null. */
export const mengeVon = (o: Pick<Leistung, "name" | "einzelpreis">): Menge | null => (o.einzelpreis == null ? null : mengeImNamen(o.name));

const malAnzahl = (einzelpreis: number, anzahl: number) => Math.round((Math.round(einzelpreis * 100) * anzahl) / 100);

/**
 * Leistung und eigener Preis der Praxis für die eingetragene Zahl. Unverändert ohne Eintrag, bei der voreingestellten Zahl, bei
 * einer ungültigen Zahl und bei Leistungen ohne Zahl.
 */
export function mitAnzahl<T extends Leistung>(o: T, anzahl: number | undefined, eigener?: number): { o: T; eigener?: number } {
  const menge = mengeVon(o);
  if (!menge || !gueltigeAnzahl(anzahl) || anzahl === menge.standard) return { o, eigener };
  return {
    o: {
      ...o,
      name: nameMitAnzahl(o.name, anzahl),
      price: malAnzahl(o.einzelpreis!, anzahl),
      ...(o.preis2027 == null ? {} : { preis2027: malAnzahl(o.einzelpreis2027!, anzahl) }),
    },
    ...(eigener == null ? {} : { eigener: Math.round((eigener * 100 * anzahl) / menge.standard) / 100 }),
  };
}

/** Angaben für das Feld im Editor, wenn eine der Leistungen für eine Zahl von Behandlungen gilt; sonst undefined. */
export function mengeAmPunkt(anlass: string, leistungen: Pick<Leistung, "name" | "einzelpreis">[], anzahl: number | undefined): MengeAmPunkt | undefined {
  const menge = leistungen.map(mengeVon).find((m) => m != null);
  return menge ? { ...menge, anlass, anzahl: gueltigeAnzahl(anzahl) ? anzahl : menge.standard } : undefined;
}

/**
 * Name ohne die Zahl der Behandlungen, damit dieselbe Leistung in der Auswertung eine Zeile bleibt, z. B. „Krankengymnastik auf
 * Verordnung“ und „Logopädie auf Verordnung (Einheiten à 30 Minuten)“. Nur Leistungen auf Verordnung: Ein Selbstzahlerangebot mit
 * „5 Einheiten“ ist ein festes Paket.
 */
export function nameOhneAnzahl(name: string): string {
  if (!/\bauf Verordnung\b/.test(name)) return name;
  const m = mengeImNamen(name);
  if (!m) return name;
  return name
    .replace(new RegExp(`${MENGE.source}(?= à )`), m.wort)
    .replace(new RegExp(` \\(${MENGE.source}\\)`), "")
    .replace(new RegExp(`, ${MENGE.source}(?=\\))`), "");
}

// -------------------------------------------------------------------------------------------------------------- Höchstmenge

/**
 * Höchstmenge je Verordnung, als Auskunft neben dem Feld. Sorrida prüft die Zahl nicht: Es gilt, was auf der Verordnung steht.
 * Quelle: Heilmittel-Richtlinie, Heilmittelkatalog („Höchstmenge je VO“), nachgelesen am 31.12.2026 in der Fassung, die seit
 * 5.8.2025 gilt (https://www.g-ba.de/downloads/62-492-3865/HeilM-RL_2025-05-15_iK-2025-08-05.pdf), und in der ab 1.1.2027
 * (https://www.g-ba.de/downloads/62-492-4270/HeilM-RL_2026-08-20_iK-2027-01-01.pdf); beide nennen dieselben Zahlen.
 * Physiotherapie: ZN und PN „bis zu 10x/VO“, alle anderen „bis zu 6x/VO“. Ergotherapie: PS2 und PS3 „bis zu 20x/VO“, alle anderen
 * „bis zu 10x/VO“. Logopädie: SP4, SP5 und SP6 „bis zu 20x/VO“, alle anderen „bis zu 10x/VO“. Podologie: DF, NF und QF „bis zu
 * 6x/VO“ (die Nagelspange hat andere Zahlen, ihr Anlass kein Feld).
 */
const HOECHSTMENGE: Record<string, string> = {
  physio: "Als Höchstmenge je Verordnung nennt der Heilmittelkatalog 6 Einheiten, in den Diagnosegruppen ZN und PN (Erkrankungen von Gehirn, Rückenmark, Nerven und Muskeln) 10 Einheiten.",
  ergo: "Als Höchstmenge je Verordnung nennt der Heilmittelkatalog 10 Einheiten, in den Diagnosegruppen PS2 und PS3 (psychische Erkrankungen) 20 Einheiten.",
  logo: "Als Höchstmenge je Verordnung nennt der Heilmittelkatalog 10 Einheiten, in den Diagnosegruppen SP4, SP5 und SP6 20 Einheiten.",
  podo: "Als Höchstmenge je Verordnung nennt der Heilmittelkatalog 6 Behandlungen.",
};

/**
 * § 7 Abs. 6: Bei langfristigem Heilmittelbedarf können Heilmittel „je Verordnung für eine Behandlungsdauer von bis zu 12 Wochen
 * verordnet werden … Die im Heilmittelkatalog angegebene Höchstmenge je Verordnung und die orientierende Behandlungsmenge sind
 * hierbei nicht bindend.“ Abs. 7: „Die Vorgaben des Absatz 6 gelten ebenso für … einen besonderen Verordnungsbedarf“.
 */
const LAENGER = "Bei langfristigem Heilmittelbedarf und bei besonderem Verordnungsbedarf ist sie nicht bindend: Dann kann eine Verordnung für bis zu 12 Wochen gelten.";

/** Auskunft zur Höchstmenge im Fach; null in Fächern ohne Heilmittel auf Verordnung. */
export const hoechstmengeText = (fach: string | null | undefined): string | null => {
  const text = HOECHSTMENGE[fach ?? ""];
  return text ? `${text} ${LAENGER}` : null;
};

/** Seite des G-BA mit der geltenden Fassung und der ab 1.1.2027. */
export const HEILMITTEL_RICHTLINIE = { name: "Heilmittel-Richtlinie des G-BA, § 7 und Heilmittelkatalog", url: "https://www.g-ba.de/richtlinien/12/" };
