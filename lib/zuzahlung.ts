// Gesetzliche Zuzahlung (§ 61 SGB V): die Beträge bis 31.12.2026 und ab 1.1.2027, der Tag, der dafür zählt, und die
// deutschen Sätze dazu. Eine Stelle für Rechnung und Wortlaut, in Praxis- und Patientenansicht, Schreiben, PDF, Website.
// Die Übersetzungen stehen in lib/i18n (zuzahlungTitel, zuzahlungRegel, zuzahlungGilt, zuzahlungAnders).
//
// Welcher Tag zählt (Adressen: ZUZAHLUNG_QUELLEN, nachgelesen am 29.12.2026). Das Datum der Verordnung zählt nirgends.
// - Heilmittel: der erste Behandlungstag der Verordnung. So steht es in allen vier Verträgen nach § 125 Abs. 1 SGB V, jeweils
//   in § 8 (Physiotherapie Abs. 4, Ergotherapie Abs. 3, Logopädie Abs. 2, Podologie Abs. 2). Für die 15 € sagt es die
//   Vergütungsvereinbarung Physiotherapie ab 1.1.2027 noch einmal ausdrücklich. Die 10 % richten sich nach dem Tag der
//   einzelnen Behandlung; der Satz ist vor und nach dem 1.1.2027 gleich.
// - Hilfsmittel: der Tag der Abgabe (GKV-Spitzenverband, Rundschreiben 2026/694 vom 17.12.2026).
// - Arzneimittel: der Tag, an dem das Rezept eingelöst wird (Landesapothekerverband Baden-Württemberg, 30.11.2026).
// Das Gesetz selbst nennt nur das Inkrafttreten (BGBl. 2026 I Nr. 228, Art. 1 Nr. 23, Art. 8 Abs. 2).
import { datumDE } from "@/lib/datum";

/** Welche Beträge gelten: 2026 steht für „bis 31.12.2026“, 2027 für „ab 1.1.2027“. */
export type ZuzahlungJahr = 2026 | 2027;

/** Angabe an einer Option; `true` heißt dasselbe wie "heilmittel". */
export type ZuzahlungAngabe = boolean | "heilmittel" | "heilmittelZusatz" | "hilfsmittel" | "arzneimittel";

/** Arten, deren Betrag vom Tag abhängt. */
export type ZuzahlungArt = "heilmittel" | "hilfsmittel" | "arzneimittel";

/**
 * Art einer Option, deren Zuzahlung vom Tag abhängt. null: keine Zuzahlung oder nur 10 % der Kosten ("heilmittelZusatz"),
 * die vor und nach dem 1.1.2027 gleich sind.
 */
export const zuzahlungArt = (z: ZuzahlungAngabe | undefined): ZuzahlungArt | null =>
  !z || z === "heilmittelZusatz" ? null : z === true ? "heilmittel" : z;
/** Regel, die zu einer Option gehört. Ein Zusatz mit nur 10 % ("heilmittelZusatz") steht auf der Verordnung der Hauptleistung. */
export const zuzahlungRegelArt = (z: ZuzahlungAngabe | undefined): ZuzahlungArt | null => (z === "heilmittelZusatz" ? "heilmittel" : zuzahlungArt(z));
/** Arten von Leistungen, ohne Wiederholung, in fester Reihenfolge. */
export const zuzahlungArten = (angaben: (ZuzahlungAngabe | undefined)[]): ZuzahlungArt[] =>
  (["heilmittel", "hilfsmittel", "arzneimittel"] as const).filter((a) => angaben.some((z) => zuzahlungRegelArt(z) === a));

/** Welche Beträge an einem Kalendertag in Deutschland gelten. */
export const zuzahlungJahrAm = (tag: Date = new Date()): ZuzahlungJahr => (datumDE(tag, {}, "sv-SE") >= "2027-01-01" ? 2027 : 2026);

/** Zeitpunkt oder gleich das Jahr der Beträge. */
type Wann = Date | ZuzahlungJahr;
const jahrVon = (wann: Wann): ZuzahlungJahr => (typeof wann === "number" ? wann : zuzahlungJahrAm(wann));

/** Der jeweils andere Fall. */
export const andererFall = (jahr: ZuzahlungJahr): ZuzahlungJahr => (jahr === 2026 ? 2027 : 2026);

// ---------------------------------------------------------------------------------------------------------------- Beträge

/**
 * Fester Betrag je Verordnung bei Heilmitteln (Verordnungsblattgebühr): 10 €, ab 1.1.2027 15 €. `wann` ist der Tag der
 * ersten Behandlung, nicht das Datum der Verordnung und nicht der heutige Tag (siehe oben).
 */
export const heilmittelPauschale = (wann: Wann = new Date()) => (jahrVon(wann) === 2027 ? 15 : 10);
/** Text zur Heilmittel-Zuzahlung, passend zum Tag der ersten Behandlung. */
export const heilmittelZuzahlungText = (wann: Wann = new Date()) => `10 % der Kosten plus ${heilmittelPauschale(wann)} € je Verordnung`;
/** Gesetzliche Zuzahlung bei Heilmitteln: 10 % der Kosten plus fester Betrag je Verordnung (§ 32 Abs. 2, § 61 SGB V). */
export const heilmittelZuzahlung = (total: number, wann: Wann = new Date()) => total * 0.1 + heilmittelPauschale(wann);

/**
 * Grenzen der Zuzahlung bei Hilfs- und Arzneimitteln: bis 31.12.2026 mindestens 5 €, höchstens 10 €; ab 1.1.2027
 * mindestens 7,50 €, höchstens 15 €. `wann` ist der Tag der Abgabe (Hilfsmittel) bzw. der Einlösung (Rezept).
 */
export const hilfsmittelGrenzen = (wann: Wann = new Date()) => (jahrVon(wann) === 2027 ? { min: 7.5, max: 15 } : { min: 5, max: 10 });
/** Betrag mit Cent nur, wo es welche gibt: „5 €“, „7,50 €“. */
const eur = (n: number) => `${n.toLocaleString("de-DE", { minimumFractionDigits: n % 1 ? 2 : 0 })} €`;
const grenzenText = (wann: Wann) => {
  const g = hilfsmittelGrenzen(wann);
  return `mindestens ${eur(g.min)}, höchstens ${eur(g.max)}`;
};
/** Text zur Zuzahlung bei Hilfs- und Arzneimitteln, passend zum Tag. */
export const hilfsmittelZuzahlungText = (wann: Wann = new Date()) => `10 % des Preises, ${grenzenText(wann)}`;
/** Hilfs- und Arzneimittel: 10 % innerhalb der Grenzen, nie mehr als die Kosten (§ 61 SGB V). */
export const hilfsmittelZuzahlung = (total: number, wann: Wann = new Date()) => {
  const g = hilfsmittelGrenzen(wann);
  return Math.min(total, Math.min(g.max, Math.max(g.min, total * 0.1)));
};

/**
 * Zusatz-Heilmittel auf derselben Verordnung wie die Hauptleistung: nur 10 % der Kosten. Den festen Betrag je Verordnung
 * (§ 61 Satz 3 SGB V: „10 vom Hundert der Kosten sowie 10 Euro je Verordnung“) rechnet schon die Hauptleistung.
 */
export const heilmittelZusatzZuzahlung = (total: number) => total * 0.1;

/** Zuzahlung einer Option in Euro. `wann`: der Tag, der zählt (siehe oben), oder gleich das Jahr der Beträge. */
export function zuzahlungBetrag(z: ZuzahlungAngabe | undefined, total: number, wann: Wann = new Date()): number {
  if (!z) return 0;
  if (z === "heilmittelZusatz") return heilmittelZusatzZuzahlung(total);
  return zuzahlungArt(z) === "heilmittel" ? heilmittelZuzahlung(total, wann) : hilfsmittelZuzahlung(total, wann);
}

/** Zuzahlung einer Art als Text, z. B. „10 % der Kosten plus 10 € je Verordnung“. */
export const zuzahlungText = (art: ZuzahlungArt, wann: Wann = new Date()): string =>
  art === "heilmittel" ? heilmittelZuzahlungText(wann) : hilfsmittelZuzahlungText(wann);

// ------------------------------------------------------------------------------------------------- Beide Fälle in Worten

/**
 * Bis wann eine Verordnung mit erster Behandlung im Dezember 2026 noch laufen kann: „Eine Verordnung … mit mehr als 6
 * Behandlungseinheiten [verliert] 6 Monate nach dem ersten Behandlungstag ihre Gültigkeit“ (Vertrag Physiotherapie, § 7
 * Abs. 3a). So lange nennen die Texte beide Fälle, danach nur noch die Beträge ab 2027.
 */
const LETZTER_TAG_VERORDNUNG_2026 = "2027-06-30";

/**
 * Gehören beide Fälle in den Text? Sind die Beträge für 2026 gerechnet, immer: Wer den Vorschlag im Januar liest, soll sehen,
 * wofür sie gelten. Sind sie für 2027 gerechnet, nur solange es den alten Fall noch geben kann.
 */
export function zuzahlungBeideFaelle(art: ZuzahlungArt, jahr: ZuzahlungJahr, heute: Date = new Date()): boolean {
  if (jahr === 2026) return true;
  return datumDE(heute, {}, "sv-SE") <= (art === "heilmittel" ? LETZTER_TAG_VERORDNUNG_2026 : "2026-12-31");
}

const ZEIT: Record<ZuzahlungJahr, string> = { 2026: "bis 31.12.2026", 2027: "ab 1.1.2027" };

/** Wofür die Beträge gelten: die eine Art des Vorschlags oder mehrere zusammen. */
export type ZuzahlungFall = { art: ZuzahlungArt | "gemischt"; jahr: ZuzahlungJahr };

export const ZUZAHLUNG_TITEL = "Gesetzliche Zuzahlung zum Jahreswechsel";

/** Die Regel für Patienten: welcher Tag zählt und was in beiden Fällen gilt. */
export function zuzahlungRegel(art: ZuzahlungArt): string {
  const [alt, neu] = [zuzahlungText(art, 2026), zuzahlungText(art, 2027)];
  switch (art) {
    case "heilmittel":
      return `Bei einer Behandlung auf Verordnung zählt der Tag der ersten Behandlung. Ist sie bis 31.12.2026, sind es ${alt}. Ist sie ab 1.1.2027, sind es ${neu}.`;
    case "hilfsmittel":
      return `Bei einem Hilfsmittel zählt der Tag, an dem Sie es bekommen. Ist das bis 31.12.2026, sind es ${alt}. Ist das ab 1.1.2027, sind es ${neu}.`;
    case "arzneimittel":
      return `Bei einem Arzneimittel zählt der Tag, an dem Sie das Rezept einlösen. Ist das bis 31.12.2026, sind es ${alt}. Ist das ab 1.1.2027, sind es ${neu}.`;
  }
}

const TAG_PRAXIS: Record<ZuzahlungArt, string> = {
  heilmittel: "Bei Heilmitteln zählt der Tag der ersten Behandlung, nicht das Datum der Verordnung.",
  hilfsmittel: "Bei Hilfsmitteln zählt der Tag der Abgabe, nicht das Datum der Verordnung oder der Genehmigung.",
  arzneimittel: "Bei Arzneimitteln zählt der Tag, an dem das Rezept eingelöst wird.",
};
/** Dieselbe Regel für die Praxis. */
export const zuzahlungRegelPraxis = (art: ZuzahlungArt): string =>
  `${TAG_PRAXIS[art]} Bis 31.12.2026: ${zuzahlungText(art, 2026)}. Ab 1.1.2027: ${zuzahlungText(art, 2027)}.`;

/** Für welchen Fall die gezeigten Beträge gelten. */
export function zuzahlungGilt({ art, jahr }: ZuzahlungFall): string {
  switch (art) {
    case "heilmittel":
      return `Die Beträge hier gelten für eine erste Behandlung ${ZEIT[jahr]}.`;
    case "hilfsmittel":
      return `Die Beträge hier gelten, wenn Sie das Hilfsmittel ${ZEIT[jahr]} bekommen.`;
    case "arzneimittel":
      return `Die Beträge hier gelten, wenn Sie das Rezept ${ZEIT[jahr]} einlösen.`;
    case "gemischt":
      return `Die Beträge hier gelten für die Zeit ${ZEIT[jahr]}.`;
  }
}

/** Beschriftung vor dem Betrag des anderen Falls, z. B. „Erste Behandlung ab 1.1.2027:“. */
export function zuzahlungAnders({ art, jahr }: ZuzahlungFall): string {
  switch (art) {
    case "heilmittel":
      return `Erste Behandlung ${ZEIT[jahr]}:`;
    case "hilfsmittel":
      return `Hilfsmittel ${ZEIT[jahr]} bekommen:`;
    case "arzneimittel":
      return `Rezept ${ZEIT[jahr]} eingelöst:`;
    case "gemischt":
      return jahr === 2026 ? "Bis 31.12.2026:" : "Ab 1.1.2027:";
  }
}

/** Frage an die Praxis, für welchen Fall gerechnet wird. */
export const ZUZAHLUNG_FRAGE: Record<ZuzahlungFall["art"], string> = {
  heilmittel: "Wann ist die erste Behandlung?",
  hilfsmittel: "Wann wird das Hilfsmittel abgegeben?",
  arzneimittel: "Wann wird das Rezept eingelöst?",
  gemischt: "Für welche Zeit gelten die Beträge?",
};
/** Die beiden Antworten auf ZUZAHLUNG_FRAGE. */
export const ZUZAHLUNG_ANTWORT: Record<ZuzahlungJahr, string> = ZEIT;

/** Name der Art, wo mehrere nebeneinander stehen. */
export const ZUZAHLUNG_NAME: Record<ZuzahlungArt, string> = { heilmittel: "Heilmittel", hilfsmittel: "Hilfsmittel", arzneimittel: "Arzneimittel" };

const BEI: Record<ZuzahlungFall["art"], string> = {
  heilmittel: "bei erster Behandlung",
  hilfsmittel: "bei Abgabe des Hilfsmittels",
  arzneimittel: "bei Einlösung des Rezepts",
  gemischt: "in der Zeit",
};
/** Ein Fall mitten im Satz oder in Klammern, z. B. „bei erster Behandlung ab 1.1.2027“. */
export const zuzahlungBei = (art: ZuzahlungFall["art"], jahr: ZuzahlungJahr): string => `${BEI[art]} ${ZEIT[jahr]}`;

/**
 * Kurz für Praxis und Website: der Betrag und, solange beide vorkommen können, der andere Fall, z. B. „10 % der Kosten plus
 * 10 € je Verordnung, bei erster Behandlung ab 1.1.2027 plus 15 €“.
 */
export function zuzahlungKurz(art: ZuzahlungArt, heute: Date = new Date(), jahr: ZuzahlungJahr = zuzahlungJahrAm(heute)): string {
  const text = zuzahlungText(art, jahr);
  if (!zuzahlungBeideFaelle(art, jahr, heute)) return text;
  const anders = andererFall(jahr);
  return art === "heilmittel"
    ? `${text}, ${zuzahlungBei(art, anders)} plus ${heilmittelPauschale(anders)} €`
    : `${text}; ${zuzahlungBei(art, anders)} ${grenzenText(anders)}`;
}

// ------------------------------------------------------------------------------------------------------------- Quellen

/** Öffentliche Quellen zum Tag, der zählt (abgerufen am 29.12.2026). */
export const ZUZAHLUNG_QUELLEN = {
  gesetz: {
    name: "GKV-Beitragssatzstabilisierungsgesetz, BGBl. 2026 I Nr. 228 (Artikel 1 Nr. 23: neuer § 61 SGB V ab 1.1.2027)",
    url: "https://www.recht.bund.de/bgbl/1/2026/228/VO.html",
  },
  physio: {
    name: "Vertrag Physiotherapie nach § 125 Abs. 1 SGB V, § 8 Abs. 4",
    url: "https://www.aok.de/gp/fileadmin/user_upload/Heilmittel/Physiotherapie/Physiotherapie_Vertrag_Lesefassung_nach_Ergaenzungsvereinbarung.pdf",
  },
  physio2027: {
    name: "Vergütungsvereinbarung Physiotherapie, gültig ab 1.1.2027, Seite 2",
    url: "https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung/ambulante-leistungen/heilmittel/vertraege-125abs1/physiotherapie/20261125-physiotherapie-vertrag-125-anlage-2.pdf",
  },
  ergo: {
    name: "Vertrag Ergotherapie nach § 125 Abs. 1 SGB V, § 8 Abs. 1 und 3",
    url: "https://www.aok.de/gp/fileadmin/user_upload/Heilmittel/Ergotherapie/20260316_Ergotherapie_125_Vertrag_Lesefassung.pdf",
  },
  logo: {
    name: "Vertrag Stimm-, Sprech-, Sprach- und Schlucktherapie nach § 125 Abs. 1 SGB V, § 8 Abs. 2",
    url: "https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung_1/ambulante_leistungen/heilmittel/vertraege_125abs1/sssst/20260501_SSSST_Vertrag_nach_125_Absatz_1_SGB_V.pdf",
  },
  podo: {
    name: "Vertrag Podologie nach § 125 Abs. 1 SGB V, § 8 Abs. 2",
    url: "https://www.aok.de/gp/fileadmin/user_upload/Heilmittel/Podologie/Podologie_vertrag_125_vertrag_lesefassung.pdf",
  },
  hilfsmittel: {
    name: "GKV-Spitzenverband, Rundschreiben 2026/694 vom 17.12.2026 zur Zuzahlung bei Hilfsmitteln",
    url: "https://www.aok.de/gp/fileadmin/user_upload/Hilfsmittel/Hilfsmittel_Zuzalung_RS.pdf",
  },
  arzneimittel: {
    name: "Landesapothekerverband Baden-Württemberg, Presseinformation vom 30.11.2026",
    url: "https://www.apotheker.de/download/8269/Presseinformation_Hoehere_Arzneimittelzuzahlungen_ab_2027_Jetzt_noch_Geld_sparen_.pdf",
  },
} as const;

/** Quelle zu einer Regel: bei Heilmitteln der Vertrag des Fachs, sonst (z. B. in der Arztpraxis) alle vier; dazu das Gesetz. */
export function zuzahlungQuellen(art: ZuzahlungArt, fach?: string | null): { name: string; url: string }[] {
  const q = ZUZAHLUNG_QUELLEN;
  const vertraege = { physio: [q.physio, q.physio2027], ergo: [q.ergo], logo: [q.logo], podo: [q.podo] };
  const regel =
    art === "heilmittel"
      ? (vertraege[fach as keyof typeof vertraege] ?? [q.physio, q.physio2027, q.ergo, q.logo, q.podo])
      : [q[art]];
  return [...regel, q.gesetz];
}
