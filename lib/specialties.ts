import { ZUSATZ_ANLAESSE } from "@/lib/fachangebote";
import { NUTZEN_FRAGEN, igelMonitor, type NutzenQuellen } from "@/lib/nutzenQuelle";
import type { ZuzahlungAngabe } from "@/lib/zuzahlung";
// Fachgebiete für Arztpraxen. Sorrida begann als Zahnarzt-Werkzeug; in
// anderen Fächern heißt das Gegenstück zur Mehrkostenvereinbarung
// "Individuelle Gesundheitsleistung" (IGeL): vom Patienten selbst bezahlt,
// nach GOÄ berechnet, nur mit schriftlicher Vereinbarung vor der Leistung
// (§ 18 Abs. 8 BMV-Ä).
//
// Grundsätze wie beim Zahnarzt, hier noch strenger:
// - Die Kassenleistung steht immer zuerst, mit dem Hinweis, wann die Kasse zahlt.
// - Der Kasten „Zum Nutzen“ (Feld `nutzen`) beschreibt, er bewertet nicht. Eine Aussage zu Nutzen, Studienlage
//   oder Rechtslage steht dort nur mit Quelle (Feld `nutzenQuelle`, lib/nutzenQuelle.ts) und gibt wieder, was die
//   Quelle sagt, z. B. „Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „…“ mit „tendenziell negativ“.“
//   Ohne Quelle steht dort nur ein neutraler Satz („Fragen Sie in der Praxis, …“) oder eine reine
//   Abrechnungstatsache („keine Kassenleistung“), keine eigene Aussage zu Nutzen, Wirkung oder Therapie.
//   Geprüft in lib/haltbarkeit.test.ts.
// - Sorrida empfiehlt keine IGeL von sich aus. Vorgemerkt ist nur, was die Ärztin oder der Arzt anklickt.
// - Preise sind Beispielwerte im üblichen GOÄ-Rahmen und in den Einstellungen anpassbar.

export type MedOptionType = "kasse" | "igel";

/** Reiseimpfungen: Der Preis gilt je Impfung, der Impfstoff kommt dazu. Kein Endpreis in der Aufpreis-Zeile. */
const REISEIMPFUNG_SATZ = "Sie zahlen {preis} je Impfung selbst, dazu den Impfstoff. Den Preis des Impfstoffs nennt Ihre Praxis.";

export interface MedOption {
  id: string;
  name: string;
  type: MedOptionType;
  /**
   * Beispielpreis in Euro für Selbstzahler (bei Kassenleistung der Wert für Privatversicherte). Therapie: bei Kassenleistungen der
   * Vertragspreis, auch Grundlage der gesetzlichen Zuzahlung.
   */
  price: number;
  /**
   * Voreingestellter Preis bei erster Behandlung ab 1.1.2027, wo der Vertrag dann einen neuen Preis hat (Physiotherapie).
   * `price` gilt weiter für eine erste Behandlung bis 31.12.2026. Regel und Quelle: lib/vertragspreise.ts.
   */
  preis2027?: number;
  /**
   * Vertragspreis je Behandlung in Euro. Nur bei Behandlungen auf Verordnung, deren Zahl im Namen steht („(10 Einheiten)“): `price`
   * gilt für diese Zahl. Trägt die Praxis im Vorschlag eine andere ein, rechnet Sorrida damit (lib/verordnungsmenge.ts).
   */
  einzelpreis?: number;
  /** Wie `einzelpreis`, für `preis2027`. */
  einzelpreis2027?: number;
  benefits: string[];
  /** Wann die Kasse die Leistung doch übernimmt. */
  kasseWenn?: string;
  /** Ab diesem Alter Kassenleistung (z. B. Hautkrebs-Screening ab 35). */
  kasseAbAlter?: number;
  /** Bis zu diesem Alter Kassenleistung (z. B. Pille bis 21, also bis zum 22. Geburtstag); älter: Selbstzahlerleistung. */
  kasseBisAlter?: number;
  /**
   * Option nur in diesem Alter zeigen: fachliche oder rechtliche Grenze (z. B. Zulassung, Impfempfehlung). Alter unbekannt:
   * zeigen. Nicht für „passt selten“ – das ist ein Hinweis, kein Ausblenden.
   */
  zeigenAbAlter?: number;
  zeigenBisAlter?: number;
  /**
   * Nur als Kassenleistung innerhalb von `kasseAbAlter`/`kasseBisAlter`, nie als Selbstzahlerleistung (z. B. Mammographie:
   * Röntgen zur Früherkennung nur im Programm, BrKrFrühErkV § 1). Außerhalb steht `ausserhalbSatz` als Hinweis am Punkt.
   */
  nurKasse?: true;
  ausserhalbSatz?: string;
  /**
   * Leistung, die es nur in der gesetzlichen Krankenversicherung gibt (z. B. DMP nach § 137f SGB V, Akutbehandlung nach
   * der Psychotherapie-Richtlinie, Arzneimittel nach § 34 Abs. 2 SGB V, DiGA nach § 33a SGB V, Videotherapie nach den
   * Heilmittel-Verträgen § 125 SGB V). Privatversicherte sehen sie nicht: Eine 0-€-Karte „Basisleistung“ wäre dort falsch,
   * weil die Praxis nach GOÄ berechnet und der Tarif entscheidet (lib/medicalProposals.ts).
   */
  nurGkv?: true;
  /** Fassung von `ausserhalbSatz` für Privatversicherte (ohne Kassenwörter). */
  ausserhalbSatzPkv?: string;
  /**
   * Fester Satz statt der berechneten Aufpreis-Zeile, wo es keinen belegbaren Betrag gibt (z. B. Pille ab 22). Mit
   * `aufpreisFestAbAlter`/`aufpreisFestBisAlter` nur in diesem Alter (Alter unbekannt: berechnete Zeile). `{preis}`
   * steht für den Preis der Praxis („ca. 15 €“). Privatversicherte bekommen ihn nur ohne Altersgrenze und ohne Kassenwort.
   */
  aufpreisFest?: string;
  aufpreisFestAbAlter?: number;
  aufpreisFestBisAlter?: number;
  /**
   * Verhütungsmittel (§ 24a SGB V): Bis zu diesem Alter zahlt die Kasse das verschreibungspflichtige Mittel (Abs. 2).
   * Beratung, Untersuchung und Verordnung bleiben in jedem Alter Kassenleistung (Abs. 1), deshalb wird daraus nie eine
   * IGeL. Typ "kasse" (Pille): bleibt Kassenleistung, heißt außerhalb der Grenze und bei PKV `nameOhneKassenrezept`.
   * Typ "igel" (Spirale, Stäbchen inklusive Einlage): bei GKV bis zur Grenze Kassenleistung ohne Betrag (der feste
   * Satz nennt, was die Praxis klärt); sonst Selbstzahlerleistung. Mit `nameOhneKassenrezept` heißt auch sie außerhalb
   * der Grenze, bei PKV und bei unbekanntem Alter anders (Dreimonatsspritze: „zzgl. Mittel aus der Apotheke“).
   */
  mittelKasseBisAlter?: number;
  nameOhneKassenrezept?: string;
  /** Kasten „Zum Nutzen“: mit Quelle das, was die Quelle sagt; ohne Quelle nur neutral (siehe Kopf der Datei). */
  nutzen?: string;
  /** Quelle der Aussage in `nutzen`; Pflicht, sobald dort eine Aussage zu Nutzen, Studienlage oder Recht steht. */
  nutzenQuelle?: NutzenQuellen;
  /**
   * Gesetzliche Zuzahlung für Erwachsene. Welcher Tag über die Beträge entscheidet, steht mit Quellen in lib/zuzahlung.ts.
   * true/"heilmittel" = 10 % der Kosten + 10 € je Verordnung, bei erster Behandlung ab 1.1.2027 + 15 €;
   * "heilmittelZusatz" = Heilmittel auf derselben Verordnung wie die Hauptleistung (Zusatz, z. B. Kompressionsbandagierung,
   * Wärme, Hausbesuch): nur 10 % der Kosten, die Pauschale je Verordnung rechnet schon die Hauptleistung;
   * "hilfsmittel" = 10 %, mindestens 5 €, höchstens 10 €, bei Abgabe ab 1.1.2027 mindestens 7,50 €, höchstens 15 €;
   * "arzneimittel" = dieselben Beträge je Packung, es zählt der Tag, an dem das Rezept eingelöst wird.
   */
  zuzahlung?: ZuzahlungAngabe;
  /** Neutraler Satz an der Karte, z. B. wo die erste Einheit stattfindet (ProposalOption.einordnung). Keine Wertung. */
  einordnung?: string;
  /**
   * Kein belegbarer Beispielbetrag (Preis 0): Statt einer Karte steht dieser Satz am Punkt, bis die Praxis in den
   * Einstellungen einen Preis einträgt; dann wird die Option eine wählbare Karte, die in die Summe zählt
   * (lib/medicalProposals.ts). `ohneBetragPkv`: Fassung ohne Kassenwort für Privatversicherte.
   */
  ohneBetrag?: string;
  ohneBetragPkv?: string;
  /** Kassenanteil (Festbetrag), wenn der Patient ein höherwertiges Produkt wählt und nur die Differenz zahlt. */
  kasseAnteil?: number;
  /**
   * Zusatz zur Kassenleistung desselben Anlasses: wird zusätzlich angeboten und ersetzt die Kassenleistung nicht
   * (z. B. Auflichtmikroskopie zum Hautkrebs-Screening). Ohne Angabe ist die Leistung eine Alternative.
   */
  zusatz?: boolean;
  /** Keine Erstattung durch die Versicherung vorbelegen (z. B. rezeptfreie Präparate, Messungen in der Apotheke). */
  ohneErstattung?: boolean;
  /** Wer zahlt, wenn es nicht die Krankenkasse ist: "bg" = Berufsgenossenschaft (Arbeits- und Wegeunfall). */
  kostentraeger?: "bg";
}

export interface Anlass {
  id: string;
  label: string;
  /** Ort/Kategorie wie "Vorsorge" (entspricht "Zahn 36" beim Zahnarzt). */
  bereich: string;
  options: MedOption[];
  notes?: string[];
  /** Nur auf ausdrücklichen Wunsch des Patienten (z. B. Ästhetik). */
  nurAufWunsch?: boolean;
  /** Nur für ein Geschlecht (z. B. Prostata nur Männer, Verhütung nur Frauen). */
  geschlecht?: "W" | "M";
  /** Altersgrenzen, z. B. Kassenleistung erst ab 35 oder Kinderangebot bis 17. */
  abAlter?: number;
  bisAlter?: number;
}

export interface Specialty {
  id: string;
  name: string;
  /** "Ihrer Augenärztin oder Ihrem Augenarzt" */
  arztDativ: string;
  /** Kurzbezeichnung für Website und Auswahl. */
  kurz: string;
  /** Ärztliches Fach oder Gesundheitsberuf (Therapie): bestimmt Regeln und Wortwahl. */
  beruf?: "arzt" | "therapie";
  /** Gruppe auf der Startseite: Versorger wie Hörakustik, Optik, Pflege, Kliniken. */
  gruppe?: "versorgung";
  /** Kurzer Text für die Kachel auf der Startseite. */
  teaser?: string;
  marketing: { headline: string; problem: string; beispiel: string };
  anlaesse: Anlass[];
}

export const DENTAL_ID = "zahn";

/** Tag, an dem die Quellen im Kasten „Zum Nutzen“ gelesen wurden (Abruf, nicht Datum der Bewertung). */
const NUTZEN_STAND = "17.11.2026";
/**
 * Bewertungen des IGeL-Monitors (Medizinischer Dienst Bund), Titel und Stufe wie auf der jeweiligen Seite. Wo die Seite
 * die Bewertung auf eine Gruppe beschränkt, steht diese als letzte Angabe (`geltung`) und wörtlich im Satz.
 * Welche Bewertungen des IGeL-Monitors zu welchem Angebot gehören und welche bewusst nicht: lib/igelMonitor.test.ts.
 * `stichwort` (ein Teil des Titels) nur, wo ein Angebot zwei IGeL mit verschiedener Bewertung umfasst: Die Kurzfassung im
 * Editor sagt damit, welche Bewertung wozu gehört (lib/nutzenQuelle.ts nutzenKurz).
 */
const G_NICHT_SCHWANGER = "für nicht-schwangere Erwachsene ohne Beschwerden";
const IGEL = {
  vitaminD: { ...igelMonitor("Früherkennungsuntersuchung auf Vitamin-D-Mangel", "frueherkennungsuntersuchung-auf-vitamin-d-mangel", NUTZEN_STAND, "unklar", "für Erwachsene ohne Anzeichen eines Mangels"), stichwort: "Vitamin-D-Mangel" },
  schilddrueseBlut: { ...igelMonitor("Blutuntersuchung zur Früherkennung von Schilddrüsenfunktionsstörungen", "blutuntersuchung-zur-frueherkennung-von-schilddruesenfunktionsstoerungen", NUTZEN_STAND, "tendenziell negativ", G_NICHT_SCHWANGER), stichwort: "Schilddrüse" },
  schilddrueseUltraschall: igelMonitor("Ultraschall zur Früherkennung von Veränderungen der Schilddrüse", "ultraschall-zur-frueherkennung-von-veraenderungen-der-schilddruese", NUTZEN_STAND, "tendenziell negativ", G_NICHT_SCHWANGER),
  amdOct: igelMonitor("OCT zur Früherkennung einer feuchten, altersbedingten Makuladegeneration (nAMD)", "oct-zur-frueherkennung-einer-feuchten-altersbedingten-makuladegeneration-namd", NUTZEN_STAND, "tendenziell negativ"),
  eierstoecke: { ...igelMonitor("Ultraschall der Eierstöcke zur Krebsfrüherkennung", "ultraschall-der-eierstoecke-zur-krebsfrueherkennung", NUTZEN_STAND, "negativ"), stichwort: "Eierstöcke" },
  gebaermutter: { ...igelMonitor("Ultraschall zur Früherkennung von Gebärmutterkörperkrebs", "ultraschall-zur-frueherkennung-von-gebaermutterkoerperkrebs", NUTZEN_STAND, "tendenziell negativ"), stichwort: "Gebärmutter" },
  brust: igelMonitor("Ultraschall der Brust zur Krebsfrüherkennung", "ultraschall-der-brust-zur-krebsfrueherkennung", NUTZEN_STAND, "unklar", "für erwachsene Frauen ohne erhöhtes Brustkrebs-Risiko"),
  psa: igelMonitor("PSA-Test zur Früherkennung von Prostatakrebs", "psa-test-zur-frueherkennung-von-prostatakrebs", NUTZEN_STAND, "tendenziell negativ"),
  nieren: igelMonitor("Ultraschall der Nieren zur Früherkennung von Nierenkrebs", "ultraschall-der-nieren-zur-frueherkennung-von-nierenkrebs", NUTZEN_STAND, "tendenziell negativ", "für Erwachsene ohne Beschwerden und ohne beruflich oder familiär erhöhtes Risiko"),
  blase: igelMonitor("Ultraschall der Blase zur Früherkennung von Harnblasenkrebs", "ultraschall-der-blase-zur-frueherkennung-von-harnblasenkrebs", NUTZEN_STAND, "tendenziell negativ", "für Erwachsene ohne Beschwerden und ohne beruflich oder genetisch erhöhtes Risiko"),
  ekg: igelMonitor("EKG zur Früherkennung einer koronaren Herzerkrankung", "ekg-zur-frueherkennung-einer-koronaren-herzerkrankung", NUTZEN_STAND, "tendenziell negativ", "für Menschen ohne Beschwerden"),
  halsschlagadern: igelMonitor("Ultraschall der Halsschlagadern zur Schlaganfallvorsorge", "ultraschall-der-halsschlagadern-zur-schlaganfallvorsorge", NUTZEN_STAND, "tendenziell negativ", "für Menschen ohne Beschwerden"),
  demenz: igelMonitor("Hirnleistungs-Check zur Früherkennung einer Demenz", "hirnleistungs-check-zur-frueherkennung-einer-demenz", NUTZEN_STAND, "tendenziell negativ", "für Menschen unter 70 Jahren ohne Anzeichen einer Demenz"),
  spirometrie: igelMonitor("Spirometrie zur Überprüfung der Lungenfunktion", "spirometrie-zur-ueberpruefung-der-lungenfunktion", NUTZEN_STAND, "tendenziell negativ", "für Menschen ohne Atembeschwerden"),
  akupunkturSchwangerschaft: igelMonitor("Akupunktur in der Schwangerschaft", "akupunktur-in-der-schwangerschaft", NUTZEN_STAND, "unklar"),
  toxoplasmose: igelMonitor("Toxoplasmose-Test bei Schwangeren", "toxoplasmose-test-bei-schwangeren", NUTZEN_STAND, "unklar"),
  akupunkturMigraene: { ...igelMonitor("Akupunktur zur Vorbeugung von Migräneanfällen", "akupunktur-zur-vorbeugung-von-migraeneanfaellen", NUTZEN_STAND, "tendenziell positiv"), stichwort: "Migräne" },
  akupunkturSpannungskopfschmerz: { ...igelMonitor("Akupunktur zur Vorbeugung von Spannungskopfschmerzen", "akupunktur-zur-vorbeugung-von-spannungskopfschmerzen", NUTZEN_STAND, "unklar"), stichwort: "Spannungskopfschmerzen" },
  osteopathie: igelMonitor("Osteopathie bei unspezifischen Kreuzschmerzen", "osteopathie-bei-unspezifischen-kreuzschmerzen", NUTZEN_STAND, "unklar"),
  stosswelleTennisarm: igelMonitor("Stoßwellentherapie beim Tennisarm", "stosswellentherapie-beim-tennisarm", NUTZEN_STAND, "unklar"),
  stosswelleKalkschulter: igelMonitor("Stoßwellentherapie der Kalkschulter", "stosswellentherapie-der-kalkschulter", NUTZEN_STAND, "unklar"),
  // Abruf am 15.12.2026: Die Seite bewertet die Behandlung von Sehnenreizungen (Tendinopathie), nicht von Gelenken.
  eigenblutSehne: igelMonitor("Eigenbluttherapie bei Tendinopathie", "eigenbluttherapie-bei-tendinopathie", "15.12.2026", "tendenziell negativ"),
  // Abruf am 16.12.2026.
  streptokokken: igelMonitor("Streptokokken-Test in der Schwangerschaft", "streptokokken-test-in-der-schwangerschaft", "16.12.2026", "unklar"),
  prostataUltraschall: igelMonitor("Ultraschall zur Früherkennung von Prostatakrebs", "ultraschall-zur-frueherkennung-von-prostatakrebs", "16.12.2026", "tendenziell negativ"),
  laserKrampfadern: igelMonitor("Laser-Behandlung von Krampfadern", "laser-behandlung-von-krampfadern", "16.12.2026", "unklar", "im Vergleich zur Operation"),
  brustMrt: igelMonitor("MRT der Brust zur Krebsfrüherkennung", "mrt-der-brust-zur-krebsfrueherkennung", "16.12.2026", "unklar", "für erwachsene Frauen ohne erhöhtes Brustkrebs-Risiko"),
  m2pk: igelMonitor("M2-PK-Test zur Früherkennung von Darmkrebs", "m2-pk-test-zur-frueherkennung-von-darmkrebs", "16.12.2026", "unklar", "für Menschen ab einem Alter von 50 Jahren ohne erhöhtes Darmkrebsrisiko"),
};
const NUTZEN_HALSSCHLAGADERN = "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Ultraschall der Halsschlagadern zur Schlaganfallvorsorge“ für Menschen ohne Beschwerden mit „tendenziell negativ“.";
const NUTZEN_BRUST = "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Ultraschall der Brust zur Krebsfrüherkennung“ für erwachsene Frauen ohne erhöhtes Brustkrebs-Risiko mit „unklar“.";
/**
 * Lungenkrebs-Früherkennung mit Niedrigdosis-CT (hausarzt/checkup, pneumo/lunge). KBV
 * (https://www.kbv.de/praxis/patientenversorgung/praevention/lungenkrebs-screening, Start 1. April 2026): Versicherte, „die das
 * 50. Lebensjahr, aber noch nicht das 76. Lebensjahr vollendet haben“, mindestens 25 Jahre ohne lange Unterbrechung geraucht,
 * „einen Zigarettenkonsum von mindestens 15 sogenannten „Packungsjahren““; KBV PraxisInfoSpezial Lungenkrebs-Früherkennung
 * (https://www.kbv.de/documents/infothek/publikationen/praxisinfo/praxisinfospezial-lungenkrebs-frueherkennung.pdf): „Bei
 * ehemaligen starken Raucherinnen und Rauchern sollte der Rauchstopp weniger als zehn Jahre zurückliegen.“ (Lungenkrebs-
 * Früherkennungs-Verordnung); „aktiven und ehemaligen starken Raucherinnen und Rauchern“. Eignung durch Fachärzte für Allgemeinmedizin oder
 * Innere Medizin (EBM 01876, 01875), das CT macht die Radiologie mit Genehmigung (EBM 01871). Programm der GKV: nurGkv.
 */
const LDCT_BERATUNG: Omit<MedOption, "id"> = {
  nurGkv: true, zusatz: true, zeigenAbAlter: 50, zeigenBisAlter: 75, type: "kasse", price: 0,
  name: "Beratung zur Lungenkrebs-Früherkennung mit Niedrigdosis-CT (für aktive und ehemalige starke Raucherinnen und Raucher)",
  benefits: ["Prüfung, ob Sie teilnehmen können, und Überweisung", "das CT macht eine Radiologie-Praxis mit Genehmigung"],
  kasseWenn: "Nur von 50 bis 75 Jahren, wenn Sie mindestens 25 Jahre ohne lange Unterbrechung geraucht haben, auf mindestens 15 Packungsjahre kommen und noch rauchen oder vor weniger als zehn Jahren aufgehört haben. Alle zwölf Monate möglich.",
};

export const ALLE_SPECIALTIES: Specialty[] = [
  {
    id: "hausarzt",
    name: "Allgemeinmedizin und hausärztliche Innere Medizin",
    kurz: "Hausarztpraxis",
    arztDativ: "Ihrer Hausärztin oder Ihrem Hausarzt",
    marketing: {
      headline: "Check-up, Reisemedizin, Sportuntersuchung: klar getrennt, was die Kasse zahlt",
      problem: "Patienten fragen nach Zusatzleistungen und wissen nicht, was ihre Kasse übernimmt. Am Empfang kostet die Erklärung jedes Mal Zeit.",
      beispiel: "Check-up ab 35 als Kassenleistung, Reiseimpfungen mit Hinweis auf Erstattung der Kasse.",
    },
    anlaesse: [
      {
        id: "checkup",
        label: "Gesundheits-Check-up",
        bereich: "Vorsorge",
        options: [
          { id: "checkup35", name: "Gesundheits-Check-up", type: "kasse", price: 70, kasseAbAlter: 18, benefits: ["Kassenleistung: von 18 bis 34 einmal, ab 35 alle drei Jahre", "Blutdruck, Blutzucker, Cholesterin, Urin"] },
          { id: "labor_plus", zusatz: true, name: "Erweitertes Labor ohne Beschwerden (Vitamin D und Schilddrüsenwerte)", type: "igel", price: 45, benefits: ["auf Wunsch, ohne Anlass"], kasseWenn: "Bei Beschwerden oder begründetem Verdacht Kassenleistung.", nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Früherkennungsuntersuchung auf Vitamin-D-Mangel“ für Erwachsene ohne Anzeichen eines Mangels mit „unklar“ und die IGeL „Blutuntersuchung zur Früherkennung von Schilddrüsenfunktionsstörungen“ für nicht-schwangere Erwachsene ohne Beschwerden mit „tendenziell negativ“.", nutzenQuelle: [IGEL.vitaminD, IGEL.schilddrueseBlut] },
          { id: "us_abdomen", zusatz: true, name: "Ultraschall der Bauchorgane ohne Beschwerden", type: "igel", price: 50, benefits: ["ohne Strahlung"], kasseWenn: "Bei Beschwerden Kassenleistung.", nutzen: NUTZEN_FRAGEN },
          // KBV (https://www.kbv.de/praxis/patientenversorgung/praevention/hautkrebs-frueherkennung): „Ab dem Alter von 35 Jahren
          // haben gesetzlich Krankenversicherte Anspruch auf eine Früherkennungsuntersuchung auf Hautkrebs.“, „Alle zwei Jahre kann
          // diese Untersuchung wiederholt werden.“; mit dem Check-up zusammen EBM 01732 + 01746, nur mit Genehmigung der KV.
          { id: "ha_hks_checkup", nurGkv: true, zusatz: true, zeigenAbAlter: 35, name: "Hautkrebs-Früherkennung zusammen mit dem Check-up", type: "kasse", price: 0, benefits: ["Untersuchung der gesamten Haut", "Kassenleistung ab 35 alle zwei Jahre"], kasseWenn: "Nur in Praxen mit Genehmigung der Kassenärztlichen Vereinigung.", einordnung: "Kann im selben Termin wie der Check-up stattfinden." },
          { id: "ha_lungenkrebs_ldct", ...LDCT_BERATUNG },
        ],
      },
      {
        id: "reise",
        label: "Reisevorbereitung mit Impfschutz",
        bereich: "Reisemedizin",
        options: [
          { id: "reiseberatung", name: "Reisemedizinische Beratung", type: "igel", price: 30, benefits: ["Impfplan und Malariaschutz für Ihr Reiseziel"], kasseWenn: "Manche Krankenkassen erstatten Reiseimpfungen als Satzungsleistung. Bitte vorher bei der Kasse fragen." },
          { id: "reiseimpfung", name: "Reiseimpfungen nach Plan (je Impfung, zzgl. Impfstoff)", type: "igel", price: 15, aufpreisFest: REISEIMPFUNG_SATZ, benefits: ["Impfschutz passend zum Reiseziel"], kasseWenn: "Manche Krankenkassen erstatten Reiseimpfungen als Satzungsleistung. Bitte vorher bei der Kasse fragen." },
          // test.de (https://www.test.de/Reiseimpfungen-Wie-viel-die-Krankenkasse-zahlt-1858473-0/): „Hier lohnt ein Blick in den
          // Impfpass.“ und zu den Standardimpfungen „Solche Impfungen werden als gesetzliche Leistung von allen Krankenkassen
          // vollständig übernommen.“ Schutzimpfungs-Richtlinie, für Versicherte 0 €.
          { id: "ha_reise_standard", nurGkv: true, zusatz: true, name: "Fällige Standardimpfungen vor der Reise (z. B. Tetanus, Diphtherie, Masern)", type: "kasse", price: 0, benefits: ["Kontrolle des Impfpasses", "Kassenleistung, auch vor einer Reise"], kasseWenn: "Gilt für Standardimpfungen nach Impfkalender. Impfungen nur für das Reiseziel zahlen manche Kassen freiwillig." },
        ],
      },
      {
        id: "sport",
        label: "Sportmedizinische Untersuchung",
        bereich: "Sport",
        options: [
          { id: "sportcheck", name: "Sportmedizinische Untersuchung mit Belastungs-EKG", type: "igel", price: 120, benefits: ["vor Wettkampf, Marathon oder Neubeginn"], kasseWenn: "Bei Herzbeschwerden Kassenleistung." },
          // Leistungskatalog: impfungen-reisemedizin-tauchtauglichkeit (Selbstzahler, GOÄ)
          { id: "tauchtauglichkeit", name: "Tauchtauglichkeits-Untersuchung", type: "igel", price: 90, benefits: ["Untersuchung vor dem Tauchen, mit Bescheinigung"] },
          // Wie kardio/ka_sport_kasse. krankenkassen.de (https://www.krankenkassen.de/gesetzliche-krankenkassen/leistungen-gesetzliche-krankenkassen/vorsorge-beim-arzt/sportmedizinisch/):
          // „Gibt es auffällige Befunde, werden weitere Untersuchungen vorgeschlagen.“ und „Die Kosten solcher Untersuchungen aus
          // medizinischen Gründen übernimmt dann die Krankenkasse.“
          { id: "ha_sport_kasse", nurGkv: true, zusatz: true, name: "Weitere Untersuchung bei auffälligem Befund oder Beschwerden", type: "kasse", price: 0, benefits: ["Kassenleistung bei Beschwerden, Vorerkrankung oder auffälligem Befund"], kasseWenn: "Die Kasse zahlt Untersuchungen aus medizinischem Grund." },
        ],
      },
    ],
  },
  {
    id: "augen",
    name: "Augenheilkunde",
    kurz: "Augenarztpraxis",
    arztDativ: "Ihrer Augenärztin oder Ihrem Augenarzt",
    marketing: {
      headline: "Glaukom-Vorsorge und OCT schriftlich erklärt, mit Preis und klarer Grenze zur Kassenleistung",
      problem: "Zur Glaukom-Früherkennung haben Patienten Fragen. Sie braucht eine klare Aufklärung, damit sich niemand überrumpelt fühlt.",
      beispiel: "Untersuchung bei Verdacht als Kassenleistung, Vorsorge ohne Verdacht als Selbstzahlerleistung mit Preis.",
    },
    anlaesse: [
      {
        id: "glaukom",
        label: "Glaukom (Grüner Star): Früherkennung",
        bereich: "Vorsorge",
        options: [
          { id: "glaukom_kasse", name: "Augendruck und Sehnerv bei Verdacht oder Risiko", type: "kasse", price: 40, benefits: ["Kassenleistung bei Verdacht, Risikofaktoren oder Beschwerden"] },
          { id: "glaukom_igel", name: "Glaukom-Vorsorge ohne Verdacht (Augendruck und Sehnerv)", type: "igel", price: 40, benefits: ["Messung des Augendrucks", "Beurteilung des Sehnervs"] },
          { id: "glaukom_oct", zusatz: true, name: "Zusätzlich OCT des Sehnervs", type: "igel", price: 60, benefits: ["Schichtaufnahme des Sehnervs", "Bilder lassen sich später vergleichen"] },
        ],
      },
      {
        id: "netzhaut",
        label: "Netzhaut und Makula",
        bereich: "Netzhaut",
        options: [
          { id: "oct_kasse", name: "OCT zur Behandlung bei feuchter AMD oder diabetischem Makulaödem", type: "kasse", price: 80, benefits: ["Kassenleistung zur Steuerung der Behandlung"] },
          { id: "oct_igel", name: "OCT der Netzhaut zur Früherkennung einer feuchten AMD", type: "igel", price: 80, benefits: ["Schichtaufnahme der Netzhaut"], nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „OCT zur Früherkennung einer feuchten, altersbedingten Makuladegeneration (nAMD)“ mit „tendenziell negativ“.", nutzenQuelle: IGEL.amdOct },
          // IGeL-Monitor, Merkblatt (https://igel-monitor.de/fileadmin/user_upload/Merkblatt_OCT_Makula.pdf): „Das bezahlen die
          // Krankenkassen (GKV): OCT-Untersuchung, wenn ein Verdacht auf eine nAMD besteht; OCT-Untersuchung während einer
          // Behandlung einer nAMD; keine Früherkennung.“ Bedingte Kassenleistung: Zusatz, nurGkv.
          { id: "oct_verdacht", nurGkv: true, zusatz: true, name: "OCT der Netzhaut bei Verdacht auf feuchte AMD", type: "kasse", price: 0, benefits: ["Kassenleistung bei Verdacht auf eine feuchte AMD", "Schichtaufnahme der Netzhaut"], kasseWenn: "Die Kasse zahlt die OCT bei Verdacht auf eine feuchte AMD und während der Behandlung. Zur Früherkennung ohne Verdacht zahlt sie nicht." },
        ],
      },
      {
        id: "fuehrerschein",
        label: "Sehtest oder Gutachten für den Führerschein",
        bereich: "Bescheinigung",
        options: [
          { id: "sehtest_fs", name: "Sehtest mit Bescheinigung für die Fahrerlaubnis", type: "igel", price: 35, benefits: ["Bescheinigung für die Führerscheinstelle"] },
          // Gruppe 2 (C, C1, CE, C1E, D, D1, DE, D1E, Fahrgastbeförderung): Anlage 6 Nr. 2.1 FeV (https://lxgesetze.de/fev/AL-6,
          // gelesen 16.12.2026; gesetze-im-internet.de war nicht erreichbar): „Untersuchung durch einen Augenarzt, einen Arzt mit
          // der Gebietsbezeichnung „Arbeitsmedizin“, …“, auch „einen Augenoptikerbetrieb nach § 67 Absatz 4“. Geprüft werden
          // Tagessehschärfe, Farbensehen, Gesichtsfeld, Stereosehen, Kontrast- oder Dämmerungssehen (Nr. 2.1.1/2.1.2).
          // Preis: GOÄ (data/amtlich/goae.json) 1201 (89 Pkt) + 1226 (182) + 1216 (91) + 1228 (61) + 1234 (91) = 514 Pkt
          // × 0,0582873 € = 29,96 € × 2,3 = 68,91 €, gerundet 69 € (Preisfeld der Einstellungen: ganze Euro). Ohne die
          // Bescheinigung (GOÄ 70 fehlt in goae.json).
          { id: "sehtest_fs_cd", name: "Untersuchung der Augen für Lkw- und Busführerschein (Klassen C und D) mit Bescheinigung", type: "igel", price: 69, benefits: ["Sehschärfe, Gesichtsfeld, Farbsehen, räumliches Sehen und Dämmerungssehen", "Bescheinigung nach dem Muster der Fahrerlaubnis-Verordnung"], kasseWenn: "Die Kasse zahlt nicht. Auch andere Stellen dürfen diese Untersuchung machen, z. B. Arbeitsmedizin, Gesundheitsamt oder ein Augenoptiker (nach § 67 Abs. 4 Fahrerlaubnis-Verordnung)." },
          // Gruppe 1 (z. B. Klasse B), Anlage 6 Nr. 1.2 FeV (Quelle wie oben): „Besteht der Bewerber den Sehtest nicht, ist eine
          // augenärztliche Untersuchung erforderlich.“ Umfang nach Befund (Sehschärfe, Gesichtsfeld, Dämmerungs- oder
          // Kontrastsehen, Blendempfindlichkeit, Diplopie). GOÄ 70/80/85 fehlen in goae.json: kein belegbarer Beispielbetrag,
          // deshalb Preis 0 und ohneBetrag (Karte erst mit Preis der Praxis).
          {
            id: "au_fs_gutachten", name: "Untersuchung beim Augenarzt nach nicht bestandenem Sehtest (Führerschein)", type: "igel", price: 0,
            benefits: ["Prüfung, ob die Sehwerte für den Führerschein reichen", "Bescheinigung für die Führerscheinstelle"],
            kasseWenn: "Die Untersuchung und die Bescheinigung für die Führerscheinstelle zahlt die Kasse nicht. Den Preis nennt Ihre Praxis nach dem Umfang der Untersuchung.",
            ohneBetrag: "Besteht jemand den Sehtest für den Führerschein nicht, ist nach der Fahrerlaubnis-Verordnung eine Untersuchung beim Augenarzt erforderlich. Die Untersuchung und die Bescheinigung für die Führerscheinstelle zahlt die Kasse nicht. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
            ohneBetragPkv: "Besteht jemand den Sehtest für den Führerschein nicht, ist nach der Fahrerlaubnis-Verordnung eine Untersuchung beim Augenarzt erforderlich. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
          },
        ],
      },
      {
        // § 33 Abs. 9 SGB V: Wählt die Versicherte eine Intraokularlinse über das Notwendige hinaus, trägt sie die Mehrkosten
        // der Linse; die Kasse zahlt die Operation und den Preis der Standardlinse (kasseAnteil). Leistungskatalog:
        // augenheilkunde-grauer-star-op („Sonderlinsen … gegen Aufpreis“). Preise sind Beispielpreise.
        id: "katarakt",
        label: "Grauer Star (Operation)",
        bereich: "Operation",
        options: [
          { id: "kat_standard", name: "Operation mit Standardlinse (je Auge)", type: "kasse", price: 1500, benefits: ["Kassenleistung", "die getrübte Linse wird ersetzt"] },
          { id: "kat_torisch", name: "Operation mit torischer Linse bei Hornhautverkrümmung (je Auge)", type: "igel", price: 2200, kasseAnteil: 1500, benefits: ["Linse für Augen mit Hornhautverkrümmung", "Kasse zahlt die Operation und den Preis der Standardlinse"] },
          { id: "kat_multifokal", name: "Operation mit Multifokallinse (je Auge)", type: "igel", price: 2900, kasseAnteil: 1500, benefits: ["Linse mit mehreren Brennpunkten für Nähe und Ferne", "Kasse zahlt die Operation und den Preis der Standardlinse"] },
          // Verbraucherzentrale (https://www.verbraucherzentrale.de/wissen/gesundheit-pflege/aerztinnen-und-kliniken/grauer-star-was-die-krankenkasse-zahlt-und-was-praxen-privat-abrechnen-duerfen-12878):
          // „Zum Einsatz kommen ebenfalls sogennannte Blaufilter-Linsen und EDoF-Linsen.“, „Diese sind teurer als Monofokal-Linsen.“,
          // „Selbst tragen müssen Versicherte nur die Mehrkosten der Sonderlinse“; § 33 Abs. 9 SGB V. Kein amtlicher Betrag: ohneBetrag,
          // kasseAnteil wie kat_torisch, damit nach dem Preis der Praxis nur die Differenz als Eigenanteil erscheint.
          {
            id: "kat_edof", name: "Operation mit EDOF-Linse (erweiterte Tiefenschärfe, je Auge)", type: "igel", price: 0, kasseAnteil: 1500,
            benefits: ["Linse mit erweiterter Tiefenschärfe (EDOF)", "Kasse zahlt die Operation und den Preis der Standardlinse"],
            kasseWenn: "Die Kasse zahlt die Operation und den Preis der Standardlinse. Die Mehrkosten der Linse zahlen Sie selbst (§ 33 Abs. 9 SGB V).",
            ohneBetrag: "Eine EDOF-Linse kostet mehr als die Standardlinse. Die Kasse zahlt die Operation. Die Mehrkosten der Linse zahlen Sie selbst. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
            ohneBetragPkv: "Eine EDOF-Linse kostet mehr als die Standardlinse. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
          },
          // Verbraucherzentrale (Seite oben): „Auch Leistungen, die unabhängig von der Operation anfallen, dürfen privat berechnet
          // werden, zum Beispiel die optische Biometrie zur Berechnung der Linsenstärke.“, „IGeL wie die optische Biometrie (Laser)
          // … sind freiwillig.“; Kassenleistung ist die „akustische Biometrie“. Keine eigene Ziffer in goae.json: ohneBetrag.
          {
            id: "kat_biometrie", zusatz: true, name: "Optische Messung des Auges zur Berechnung der Linse (optische Biometrie)", type: "igel", price: 0,
            benefits: ["Messung des Auges mit Licht statt Ultraschall"],
            kasseWenn: "Die Kasse zahlt die Messung mit Ultraschall (akustische Biometrie). Die optische Messung ist freiwillig.",
            ohneBetrag: "Die optische Messung zur Berechnung der Linse ist freiwillig. Die Kasse zahlt die Messung mit Ultraschall. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
            ohneBetragPkv: "Ihre Praxis nennt den Preis für die optische Messung zur Berechnung der Linse einzeln, deshalb steht hier kein Betrag.",
          },
        ],
        notes: ["Die Kasse zahlt die Operation mit einer Standardlinse. Bei einer Sonderlinse zahlen Sie die Mehrkosten der Linse selbst (§ 33 Abs. 9 SGB V). Zusätzliche Untersuchungen dafür rechnet die Praxis privat ab."],
      },
    ],
  },
  {
    id: "haut",
    name: "Dermatologie",
    kurz: "Hautarztpraxis",
    arztDativ: "Ihrer Hautärztin oder Ihrem Hautarzt",
    marketing: {
      headline: "Hautkrebs-Screening ab 35 auf Kasse, Leistungen auf Wunsch mit Preis",
      problem: "Unter 35, Auflichtmikroskopie, Videodermatoskopie: Patienten verstehen nicht, warum dieselbe Untersuchung mal kostet und mal nicht.",
      beispiel: "Screening nach Alter automatisch als Kasse oder Selbstzahler, Auflicht und Video mit Preis.",
    },
    anlaesse: [
      {
        id: "hautkrebs",
        label: "Hautkrebs-Früherkennung",
        bereich: "Vorsorge",
        options: [
          { id: "hks", name: "Hautkrebs-Screening", type: "kasse", price: 40, kasseAbAlter: 35, benefits: ["Kassenleistung ab 35 alle zwei Jahre", "Untersuchung der gesamten Haut"] },
          { id: "auflicht", zusatz: true, name: "Auflichtmikroskopie auffälliger Muttermale", type: "igel", price: 35, benefits: ["vergrößerte Ansicht der Pigmentmale"], kasseWenn: "Bei verdächtigen Malen Kassenleistung." },
          { id: "video", zusatz: true, name: "Digitale Videodermatoskopie mit Verlaufskontrolle", type: "igel", price: 90, benefits: ["Bilder werden gespeichert und beim nächsten Termin verglichen"], kasseWenn: "Bei vielen auffälligen Malen fragen manche Kassen nach Einzelfallprüfung." },
        ],
        notes: ["Verdächtige Hautstellen werden immer zulasten der Kasse abgeklärt."],
      },
      {
        id: "aesthetik",
        label: "Patient wünscht ästhetische Behandlung",
        bereich: "Ästhetik",
        nurAufWunsch: true,
        options: [
          { id: "peeling", name: "Chemisches Peeling", type: "igel", price: 120, benefits: ["Peeling der oberen Hautschicht"] },
          { id: "laser_gefaesse", name: "Laserbehandlung kleiner Gefäße", type: "igel", price: 150, benefits: ["für Besenreiser und Äderchen im Gesicht"] },
          // S1-Leitlinie DDG/BVDD (https://derma.de/fileadmin/derma/1_derma.de_WebRoot/Aerzte/Leitlinien/Kurzpraesentationen/AEsthetische_Botulinumtoxin_Therapie_Praesentation.pdf):
          // „Zulassung für die kombinierte Behandlung von Glabellafalten, Stirnfalten und Krähenfüße haben folgende Produkte …“.
          // Kasse: Anlage II AM-RL, „Verbesserung des Aussehens“: „Clostridium botulinum Toxin Typ A“ (apotheke adhoc,
          // https://www.apotheke-adhoc.de/rubriken/detail/apo-tipp/lifestyle-arzneimittel-zu-lasten-der-gkv-anlage-ii-am-rl/).
          // Kein hergeleiteter Betrag: ohneBetrag.
          {
            id: "haut_botulinum", name: "Faltenbehandlung mit Botulinum (Stirn, Zornesfalte oder Krähenfüße)", type: "igel", price: 0,
            benefits: ["Spritzen in die Gesichtsmuskulatur"], kasseWenn: "Die Kasse zahlt nicht.",
            ohneBetrag: "Die Faltenbehandlung mit Botulinum zahlt die Kasse nicht. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
            ohneBetragPkv: "Ihre Praxis nennt den Preis für die Faltenbehandlung mit Botulinum einzeln, deshalb steht hier kein Betrag.",
          },
          // Ärzte Zeitung, 29.10.2021 (https://www.aerztezeitung.de/Medizin/Sinnvoller-Arztvorbehalt-bei-Hyaluron-Filler-424071.html):
          // NiSV, „Damit sind Betreiber entsprechender Studios bei der Entfernung von Tätowierungen und Permanent-Makeup außen vor.“
          // krankenkasseninfo.de, 17.04.2024 (https://www.krankenkasseninfo.de/ratgeber/magazin/61860/tattoos-entfernen-zahlt-das-meine-krankenkasse.html):
          // „Da der Eingriff ästhetisch motiviert ist, wird er in der Regel nicht von den Krankenkassen übernommen.“ Keine Ziffer: ohneBetrag.
          {
            id: "haut_tattoo", name: "Entfernung einer Tätowierung oder von Permanent-Make-up (je Sitzung)", type: "igel", price: 0,
            benefits: ["Behandlung in mehreren Sitzungen"],
            kasseWenn: "Die Kasse zahlt in der Regel nicht. Die Entfernung mit Laser darf seit 2021 nur eine Ärztin oder ein Arzt machen (NiSV).",
            ohneBetrag: "Die Entfernung einer Tätowierung oder von Permanent-Make-up zahlt die Kasse in der Regel nicht. Ihre Praxis nennt den Preis je Sitzung einzeln, deshalb steht hier kein Betrag.",
            ohneBetragPkv: "Ihre Praxis nennt den Preis für die Entfernung einer Tätowierung oder von Permanent-Make-up je Sitzung einzeln, deshalb steht hier kein Betrag.",
          },
        ],
      },
    ],
  },
  {
    id: "gyn",
    name: "Frauenheilkunde und Geburtshilfe",
    kurz: "Frauenarztpraxis",
    arztDativ: "Ihrer Frauenärztin oder Ihrem Frauenarzt",
    marketing: {
      headline: "Vorsorge, Ultraschall, Schwangerschaft: ohne Druck, Aussagen zum Nutzen nur mit Quelle",
      problem: "Zum vaginalen Ultraschall als Früherkennung haben Patientinnen Fragen. Er braucht eine klare Aufklärung.",
      beispiel: "Krebsfrüherkennung auf Kasse, Ultraschall ohne Beschwerden mit Preis und der Bewertung des IGeL-Monitors.",
    },
    anlaesse: [
      {
        id: "krebsvorsorge",
        geschlecht: "W",
        label: "Krebsfrüherkennung Gebärmutter und Eierstöcke",
        bereich: "Vorsorge",
        options: [
          {
            id: "kfu_gyn", name: "Krebsfrüherkennung mit Abstrich", type: "kasse", price: 40, benefits: ["Kassenleistung ab 20; ab 35 alle drei Jahre mit HPV-Test"],
            // Krebsfrüherkennungs-Richtlinie: ab 20 Jahren; davor keine Früherkennung als Selbstzahlerleistung anbieten.
            kasseAbAlter: 20, nurKasse: true,
            ausserhalbSatz: "Die Krebsfrüherkennung beim Frauenarzt zahlt die Kasse ab 20 Jahren. Bei Beschwerden zahlt die Kasse die Untersuchung in jedem Alter.",
            ausserhalbSatzPkv: "Die Krebsfrüherkennung beim Frauenarzt beginnt mit 20 Jahren. Bei Beschwerden untersucht Ihre Ärztin in jedem Alter.",
          },
          { id: "us_vaginal", zusatz: true, name: "Ultraschall von Gebärmutter und Eierstöcken ohne Beschwerden", type: "igel", price: 50, benefits: ["ohne Strahlung"], kasseWenn: "Bei Beschwerden oder auffälligem Befund Kassenleistung.", nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Ultraschall der Eierstöcke zur Krebsfrüherkennung“ mit „negativ“ und die IGeL „Ultraschall zur Früherkennung von Gebärmutterkörperkrebs“ mit „tendenziell negativ“.", nutzenQuelle: [IGEL.eierstoecke, IGEL.gebaermutter] },
          { id: "hpv_u35", zusatz: true, name: "HPV-Test vor dem 35. Lebensjahr", type: "igel", price: 45, benefits: ["Nachweis krebsauslösender Viren"], kasseWenn: "Ab 35 Teil der Kassenleistung, bei auffälligem Abstrich auch vorher.", nutzen: NUTZEN_FRAGEN },
        ],
      },
      {
        id: "brust",
        geschlecht: "W",
        label: "Brust-Früherkennung",
        bereich: "Vorsorge",
        options: [
          { id: "brust_tast", name: "Tastuntersuchung der Brust", type: "kasse", price: 20, kasseAbAlter: 30, benefits: ["Kassenleistung ab 30 jährlich"] },
          { id: "brust_us", zusatz: true, name: "Ultraschall der Brust ohne Befund", type: "igel", price: 50, benefits: ["ohne Strahlung"], kasseWenn: "Bei Tastbefund oder Verdacht Kassenleistung.", nutzen: NUTZEN_BRUST, nutzenQuelle: IGEL.brust },
          // krankenkassen.de (https://www.krankenkassen.de/gesetzliche-krankenkassen/leistungen-gesetzliche-krankenkassen/vorsorge-beim-arzt/discovering-hands/):
          // „Die taktile Brustuntersuchung dauert zwischen 30 und 60 Minuten.“, Auswertung „im Anschluss direkt von einem Facharzt“;
          // DAK (https://www.dak.de/dak/leistungen/krebsvorsorge/discovering-hands_45078): Erstattung bei Risikofaktoren. Kein belegter
          // aktueller Betrag: ohneBetrag.
          {
            id: "brust_mtu", zusatz: true, name: "Tastuntersuchung der Brust durch eine Medizinische Tastuntersucherin (MTU, 30 bis 60 Minuten)", type: "igel", price: 0,
            benefits: ["Tastuntersuchung durch blinde oder sehbehinderte, dafür ausgebildete Frauen", "Auswertung durch eine Fachärztin oder einen Facharzt"],
            kasseWenn: "Manche Krankenkassen zahlen sie als freiwillige Leistung, einige nur bei Risikofaktoren (z. B. Brustkrebs in der Familie). Bitte vorher bei der Kasse fragen.",
            einordnung: "Zusätzlich zur Tastuntersuchung durch die Ärztin oder den Arzt, kein Ersatz dafür.",
            // Satz nennt die Leistung: Er steht allein am Punkt, neben der Kassen-Tastuntersuchung (wie au_fs_gutachten).
            ohneBetrag: "Eine Tastuntersuchung der Brust durch eine Medizinische Tastuntersucherin (MTU) ist zusätzlich möglich. Manche Krankenkassen zahlen sie. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
            ohneBetragPkv: "Eine Tastuntersuchung der Brust durch eine Medizinische Tastuntersucherin (MTU) ist zusätzlich möglich. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
            nutzen: NUTZEN_FRAGEN,
          },
        ],
      },
      {
        id: "schwangerschaft",
        geschlecht: "W", abAlter: 14, bisAlter: 50,
        label: "Schwangerschaft: Zusatzuntersuchungen",
        bereich: "Schwangerschaft",
        options: [
          { id: "mutterschaft", name: "Vorsorge nach Mutterschafts-Richtlinien", type: "kasse", price: 0, benefits: ["Kassenleistung, inklusive drei Ultraschall-Untersuchungen"] },
          { id: "toxo", zusatz: true, name: "Toxoplasmose-Test", type: "igel", price: 25, benefits: ["Bestimmung von Antikörpern im Blut"], kasseWenn: "Bei Verdacht auf eine Infektion Kassenleistung.", nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Toxoplasmose-Test bei Schwangeren“ mit „unklar“.", nutzenQuelle: IGEL.toxoplasmose },
          // Kein Ultraschall „auf Wunsch“ ohne medizinischen Zweck: § 10 NiSV verbietet, bei der Anwendung von
          // Ultraschall zu nichtmedizinischen Zwecken (§ 2 Abs. 2 Nr. 1 NiSV) einen Fötus zu exponieren;
          // Ordnungswidrigkeit nach § 12 Nr. 10 NiSV. Das frühere Angebot „Zusätzlicher Ultraschall (auch 3D)
          // auf Wunsch“ ist deshalb entfernt.
          // G-BA, FAQ NIPT (https://www.g-ba.de/themen/methodenbewertung/schwangerschaft-mutterschaft/faqs-nipt/): „kann zulasten der
          // gesetzlichen Krankenkasse angewendet werden“, wenn „die Ungewissheit für die Schwangere eine unzumutbare Belastung
          // darstellt“; Versicherteninformation (g-ba.de/downloads/40-268-7478/): „Vor einem NIPT muss eine ausführliche ärztliche
          // Beratung stattfinden.“, „Der NIPT wird ab der 10. Schwangerschaftswoche angeboten.“
          { id: "nipt_kasse", nurGkv: true, zusatz: true, name: "Bluttest auf Trisomie 13, 18 und 21 (nicht-invasiver Pränataltest, NIPT) im begründeten Einzelfall", type: "kasse", price: 0, benefits: ["Blutentnahme bei der Schwangeren, ab der 10. Schwangerschaftswoche", "mit ärztlicher Beratung und der Versicherteninformation des G-BA"], kasseWenn: "Nur wenn sich in der Schwangerenbetreuung die Frage nach einer Trisomie stellt und die Ungewissheit für Sie eine unzumutbare Belastung ist.", einordnung: "Vor dem Test berät Sie Ihre Ärztin oder Ihr Arzt ausführlich." },
          // IGeL-Monitor (Seite streptokokken-test-in-der-schwangerschaft): „Er kostet in der Regel zwischen 10 und 30 Euro.“, Mitte
          // 20 €. krankenkassen.de (https://www.krankenkassen.de/gesetzliche-krankenkassen/leistungen-gesetzliche-krankenkassen/geburt-kinder/b-streptokokken-test/):
          // Kassenleistung „bei einem Verdacht auf eine Infektion und anderen Risikofaktoren“ und „wenn eine Frühgeburt droht“.
          { id: "gbs_test", zusatz: true, name: "Test auf B-Streptokokken vor der Geburt", type: "igel", price: 20, benefits: ["Abstrich aus Scheide und Enddarm zwischen der 35. und 37. Schwangerschaftswoche"], kasseWenn: "Bei Verdacht auf eine Infektion, anderen Risikofaktoren oder drohender Frühgeburt Kassenleistung. Manche Kassen zahlen ihn als Satzungsleistung.", nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Streptokokken-Test in der Schwangerschaft“ mit „unklar“.", nutzenQuelle: IGEL.streptokokken },
          // TK (https://www.tk.de/techniker/versicherung/tk-leistungen/schwangerschaft-und-familie/leistungen-schwangerschaft-geburt/untersuchungen-leistungen-schwangerschaft/nackenfaltenmessung-zusaetzliche-untersuchungen-schwangerschaft-2007818):
          // „Nein, sogenannte individuelle Gesundheitsleistungen ("IGeL") wie die Nackenfaltenmessung zahlen wir nicht.“ G-BA,
          // Versicherteninformation: „zwischen der 12. und 14. Schwangerschaftswoche“, Ultraschall und Blutabnahme, schätzt „die
          // Wahrscheinlichkeit für bestimmte Trisomien“ ab. Preise widersprechen sich, GOÄ-Ultraschall fehlt in goae.json: ohneBetrag.
          {
            id: "nackenfalte", zusatz: true, name: "Ersttrimester-Screening mit Messung der Nackenfalte (Ultraschall und Blutentnahme)", type: "igel", price: 0,
            benefits: ["Ultraschall und Blutentnahme zwischen der 12. und 14. Schwangerschaftswoche"],
            einordnung: "Das Ergebnis schätzt die Wahrscheinlichkeit für bestimmte Trisomien ab, es ist keine Diagnose.",
            ohneBetrag: "Ein Ersttrimester-Screening mit Messung der Nackenfalte zahlt die Kasse in der Regel nicht. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
            ohneBetragPkv: "Ihre Praxis nennt den Preis für ein Ersttrimester-Screening mit Messung der Nackenfalte einzeln, deshalb steht hier kein Betrag.",
            nutzen: NUTZEN_FRAGEN,
          },
        ],
      },
    ],
  },
  {
    id: "uro",
    name: "Urologie",
    kurz: "Urologische Praxis",
    arztDativ: "Ihrer Urologin oder Ihrem Urologen",
    marketing: {
      headline: "PSA-Test schriftlich erklärt",
      problem: "Zum PSA-Test haben Patienten Fragen. Die Antwort braucht Zeit, die im Termin fehlt.",
      beispiel: "Tastuntersuchung ab 45 auf Kasse, PSA-Test mit Preis und der Bewertung des IGeL-Monitors.",
    },
    anlaesse: [
      {
        id: "prostata",
        geschlecht: "M",
        label: "Prostatakrebs-Früherkennung",
        bereich: "Vorsorge",
        options: [
          { id: "prostata_tast", name: "Tastuntersuchung der Prostata", type: "kasse", price: 20, kasseAbAlter: 45, benefits: ["Kassenleistung ab 45 jährlich"] },
          { id: "psa", zusatz: true, name: "PSA-Test zur Früherkennung", type: "igel", price: 30, benefits: ["Bluttest auf das prostataspezifische Antigen"], kasseWenn: "Bei Beschwerden, Verdacht oder zur Verlaufskontrolle Kassenleistung.", nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „PSA-Test zur Früherkennung von Prostatakrebs“ mit „tendenziell negativ“.", nutzenQuelle: IGEL.psa },
          { id: "us_uro", zusatz: true, name: "Ultraschall von Nieren und Blase ohne Beschwerden", type: "igel", price: 45, benefits: ["ohne Strahlung"], kasseWenn: "Bei Beschwerden Kassenleistung.", nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Ultraschall der Nieren zur Früherkennung von Nierenkrebs“ für Erwachsene ohne Beschwerden und ohne beruflich oder familiär erhöhtes Risiko und die IGeL „Ultraschall der Blase zur Früherkennung von Harnblasenkrebs“ für Erwachsene ohne Beschwerden und ohne beruflich oder genetisch erhöhtes Risiko jeweils mit „tendenziell negativ“.", nutzenQuelle: [IGEL.nieren, IGEL.blase] },
          // IGeL-Monitor, Merkblatt (https://igel-monitor.de/fileadmin/user_upload/Merkblatt_US_Prostata.pdf): „transrektale Ultraschall
          // (TRUS) als IGeL“, „Kosten: etwa 20 bis 60 Euro.“ (Mitte 40 €), Kasse „bei auffälligem Tastbefund auch PSA-Test und Ultraschall“.
          { id: "uro_trus", zusatz: true, name: "Ultraschall der Prostata über den Enddarm ohne Beschwerden (transrektaler Ultraschall, TRUS)", type: "igel", price: 40, benefits: ["ohne Strahlung"], kasseWenn: "Bei auffälligem Tastbefund Kassenleistung.", nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Ultraschall zur Früherkennung von Prostatakrebs“ mit „tendenziell negativ“.", nutzenQuelle: IGEL.prostataUltraschall },
        ],
      },
    ],
  },
  {
    id: "ortho",
    name: "Orthopädie und Unfallchirurgie",
    kurz: "Orthopädische Praxis",
    arztDativ: "Ihrer Orthopädin oder Ihrem Orthopäden",
    marketing: {
      headline: "Stoßwelle, Hyaluron, Knochendichte: zuerst sagen, wann die Kasse zahlt",
      problem: "Stoßwelle und Akupunktur sind mal Kasse, mal Selbstzahler, je nach Diagnose. Patienten fragen, ob die Kasse zahlt.",
      beispiel: "Stoßwelle bei Fersensporn als Kassenleistung kenntlich, Hyaluron mit Preis.",
    },
    anlaesse: [
      {
        id: "gelenkschmerz",
        label: "Chronische Gelenk- oder Sehnenschmerzen",
        bereich: "Schmerztherapie",
        options: [
          { id: "ortho_kasse", name: "Behandlung nach Leitlinie (z. B. Physiotherapie, Medikamente)", type: "kasse", price: 0, benefits: [] },
          { id: "eswt", zusatz: true, name: "Stoßwellentherapie (je Sitzung)", type: "igel", price: 80, benefits: ["ohne Operation, in der Regel 3 bis 5 Sitzungen"], kasseWenn: "Bei Fersenschmerz (Plantarfasziitis) nach erfolgloser Vorbehandlung Kassenleistung.", nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Stoßwellentherapie beim Tennisarm“ und die IGeL „Stoßwellentherapie der Kalkschulter“ jeweils mit „unklar“.", nutzenQuelle: [IGEL.stosswelleTennisarm, IGEL.stosswelleKalkschulter] },
          { id: "hyaluron", zusatz: true, name: "Hyaluronsäure-Injektion ins Knie (je Spritze)", type: "igel", price: 90, benefits: ["Spritze in das Kniegelenk"], nutzen: NUTZEN_FRAGEN },
          { id: "akupunktur", zusatz: true, name: "Akupunktur", type: "igel", price: 40, benefits: ["Ergänzung zur Schmerztherapie"], kasseWenn: "Bei chronischen Rücken- oder Knieschmerzen Kassenleistung." },
          // Leistungskatalog: orthopaedie-unfallchirurgie-eigenbluttherapie-gelenk (ACP/PRP, Selbstzahler)
          { id: "prp_sehne", zusatz: true, name: "Eigenbluttherapie (PRP) bei Sehnenbeschwerden (je Spritze)", type: "igel", price: 150, benefits: ["Spritze mit aufbereitetem eigenem Blut an die Sehne"], nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Eigenbluttherapie bei Tendinopathie“ mit „tendenziell negativ“.", nutzenQuelle: IGEL.eigenblutSehne },
          // Zweitmeinungs-Richtlinie (https://www.g-ba.de/downloads/62-492-4256/Zm-RL_2026-08-20_iK_2026-11-11.pdf): Eingriffe Knie-TEP,
          // Hüft-TEP und Schulterarthroskopie, Orthopädie als Zweitmeiner; „Die Zweitmeinung ist … Bestandteil der vertragsärztlichen
          // Versorgung.“; nicht dort, „durch die oder durch den der Eingriff durchgeführt“ wird; Aufklärung „in der Regel mindestens 10
          // Tage vor dem geplanten Eingriff“; Kosten der Befundunterlagen „trägt die Krankenkasse“. Zweitmeiner auch in Kliniken (§ 7),
          // Untersuchung nur, falls erforderlich (§ 8 Abs. 2).
          { id: "or_zweitmeinung_gelenk", nurGkv: true, zusatz: true, name: "Ärztliche Zweitmeinung vor einer geplanten Gelenk-Operation (Knie- oder Hüftgelenkersatz, Schulterspiegelung)", type: "kasse", price: 0, benefits: ["Kassenleistung: Beratung durch eine zweite Fachärztin oder einen zweiten Facharzt, mit Untersuchung, falls erforderlich", "Befundunterlagen auf Wunsch, die Kosten trägt die Kasse"], kasseWenn: "Nur wenn Ihnen eine Ärztin oder ein Arzt zu dieser Operation rät. Die zweite Meinung gibt eine Ärztin oder ein Arzt mit Genehmigung der Kassenärztlichen Vereinigung, in einer Praxis oder Klinik, aber nicht dort, wo operiert werden soll.", einordnung: "Die Praxis, die zur Operation rät, informiert Sie in der Regel mindestens 10 Tage vorher über dieses Recht." },
          // betanet (https://www.betanet.de/reha-sport-und-funktionstraining.html): „Funktionstraining: In der Regel etwa 12 Monate“,
          // „Reha-Sport: In der Regel etwa 50 Übungseinheiten in 18 Monaten“; vdek (Seite bei osteoporose/or_osteo_rehasport): nach
          // Verordnung und Bewilligung der Kasse.
          { id: "or_gelenk_rehasport", nurGkv: true, zusatz: true, name: "Funktionstraining oder Rehasport auf Verordnung", type: "kasse", price: 0, benefits: ["Training in der Gruppe", "Antrag mit Verordnung der Ärztin oder des Arztes (Muster 56)"], kasseWenn: "Die Krankenkasse muss vorher zustimmen.", einordnung: "Funktionstraining in der Regel etwa 12 Monate, Rehasport etwa 50 Übungseinheiten in 18 Monaten." },
        ],
      },
      {
        id: "osteoporose",
        label: "Osteoporose-Abklärung",
        bereich: "Knochen",
        options: [
          { id: "dxa_kasse", name: "Knochendichtemessung (DXA) bei Verdacht", type: "kasse", price: 50, benefits: ["Kassenleistung nach Knochenbruch ohne Unfall oder bei begründetem Verdacht"] },
          // Keine DXA „zur Vorsorge“: Röntgen bei Menschen ohne Krankheitszeichen und ohne konkreten Verdacht ist
          // Früherkennung (§ 5 Abs. 16 StrlSchG) und nach § 84 Abs. 1 StrlSchG nur zulässig, wenn eine Rechtsverordnung
          // sie vorsieht. Verordnungen nach § 84 Abs. 2 gibt es nur für Brustkrebs (Mammographie) und Lungenkrebs
          // (Niedrigdosis-CT), nicht für die Osteoporose (gesetze-im-internet.de, Stand 17.11.2026; die BfS-Bewertung
          // nach § 84 Abs. 3, BAnz AT 27.04.2026 B2, ist keine Zulassung). Siehe auch radiologie/knochen.
          // Zusätze auf Kasse (nie vorgewählt). KV Westfalen-Lippe, Merkblatt DMP Osteoporose vom 19.02.2024
          // (https://www.kvwl.de/fileadmin/user_upload/pdf/Mitglieder/Rechtsquellen_und_Vertraege/Osteoporose/Informationsblatt_DMP_Osteoporose__ohne_SNR_Haltearbeit_Endfassung_19022024.pdf):
          // „Basislabor zur Abklärung anderer häufiger metabolischer Knochenerkrankungen“ (Anlage 19 DMP-A-RL). Laborziffern je
          // nach Umfang verschieden: kein Privat-Beispielpreis.
          { id: "or_osteo_labor", zusatz: true, name: "Blutwerte zur Abklärung anderer Knochenerkrankungen (Basislabor)", type: "kasse", price: 0, benefits: ["Blutentnahme und Laborwerte zur Knochenabklärung"], kasseWenn: "Kassenleistung bei Verdacht auf Osteoporose." },
          // KBV (https://www.kbv.de/praxis/patientenversorgung/dmp): „Das DMP Osteoporose wird seit 2023 in einigen Regionen
          // umgesetzt.“ und „Die Teilnahme an einem DMP ist für Patientinnen und Patienten freiwillig und kostenlos.“ KVWL-Merkblatt
          // (oben): Frauen ab 50, Männer ab 60, „Gesicherte Diagnose einer medikamentös behandlungsbedürftigen Osteoporose“.
          { id: "or_osteo_dmp", nurGkv: true, zusatz: true, zeigenAbAlter: 50, name: "Behandlungsprogramm Osteoporose (DMP)", type: "kasse", price: 0, benefits: ["regelmäßige Kontrollen", "Beratung zu Bewegung, Sturzvorbeugung und Medikamenten"], kasseWenn: "Für Frauen ab 50 und Männer ab 60 mit gesicherter Osteoporose, die mit Medikamenten behandelt wird. Das Programm gibt es nicht in allen Regionen. Die Teilnahme ist freiwillig." },
          // vdek (https://www.vdek.com/content/vdeksite/vertragspartner/vorsorge-rehabilitation/Reha-Sport.html): Vertragsärzte
          // „verordnen bei medizinischer Notwendigkeit Rehabilitationssport bzw. Funktionstraining“, die Kassen zahlen „nach
          // Bewilligung“. KVWL-Merkblatt: „Funktionstraining oder Rehabilitationssport vor langfristigen Einsatz von Physiotherapie!“
          { id: "or_osteo_rehasport", nurGkv: true, zusatz: true, name: "Rehasport oder Funktionstraining auf Verordnung", type: "kasse", price: 0, benefits: ["Training in der Gruppe", "Antrag mit Verordnung der Ärztin oder des Arztes (Muster 56)"], kasseWenn: "Die Krankenkasse muss vorher zustimmen." },
          // AM-RL Anlage I Nr. 11 (https://www.g-ba.de/downloads/83-691-869/AM-RL-I-OTC-2024-01-20.pdf): Calcium und Vitamin D „nur zur
          // Behandlung der manifesten Osteoporose“, „nur zeitgleich zur Steroidtherapie … mindestens sechsmonatigen Steroidtherapie in
          // einer Dosis von wenigstens 7,5 mg Prednisolonäquivalent“ oder bei Bisphosphonaten, Denosumab u. a., „wenn gemäß
          // Fachinformation des Hauptarzneimittels“ vorausgesetzt. Zuzahlung je Packung.
          { id: "or_osteo_calcium_vitd", nurGkv: true, zusatz: true, name: "Calcium und Vitamin D auf Kassenrezept bei Osteoporose", type: "kasse", price: 0, zuzahlung: "arzneimittel", benefits: ["Kassenrezept, Zuzahlung je Packung in der Apotheke"], kasseWenn: "Nur bei festgestellter Osteoporose, während einer Kortison-Behandlung über voraussichtlich mindestens sechs Monate (mindestens 7,5 mg Prednisolon oder eine vergleichbare Dosis am Tag) oder wenn ein Osteoporose-Medikament laut Fachinformation diese Begleitmittel voraussetzt. Sonst zahlen Sie die rezeptfreien Präparate selbst.", einordnung: "Nicht zur Abklärung." },
        ],
      },
    ],
  },
  {
    id: "hno",
    name: "Hals-Nasen-Ohrenheilkunde",
    kurz: "HNO-Praxis",
    arztDativ: "Ihrer HNO-Ärztin oder Ihrem HNO-Arzt",
    marketing: {
      headline: "Hörtest und Schnarchdiagnostik: Kasse bei Beschwerden, sonst klar mit Preis",
      problem: "Ob ein Hörtest oder eine Schlafuntersuchung Kassenleistung ist, hängt am Anlass. Das zu erklären kostet Zeit.",
      beispiel: "Schlafapnoe-Verdacht auf Kasse, Schnarchdiagnostik ohne Verdacht mit Preis.",
    },
    anlaesse: [
      {
        id: "hoeren",
        label: "Hörtest",
        bereich: "Hören",
        options: [
          { id: "audio_kasse", name: "Hörtest bei Beschwerden", type: "kasse", price: 30, benefits: ["Kassenleistung bei Hörminderung, Ohrgeräuschen oder Schwindel"] },
          { id: "audio_igel", name: "Hörtest zur Vorsorge ohne Beschwerden", type: "igel", price: 30, benefits: ["Ausgangswert für spätere Vergleiche"] },
          // Hilfsmittel-Richtlinie (https://www.g-ba.de/downloads/62-492-3815/HilfsM-RL_2025-02-20_iK-2025-05-16.pdf): Grenzwerte für
          // Hörverlust und Sprachverstehen; „Die erstmalige Abgabe von Hörhilfen … setzt eine Verordnung … voraus“. § 33 Abs. 1 SGB V:
          // „Wählen Versicherte Hilfsmittel …, die über das Maß des Notwendigen hinausgehen, haben sie die Mehrkosten … selbst zu tragen.“
          { id: "audio_hoergeraet", nurGkv: true, zusatz: true, name: "Verordnung von Hörgeräten auf Kassenrezept, wenn der Hörtest die Grenzwerte erreicht", type: "kasse", price: 0, zuzahlung: "hilfsmittel", benefits: ["Kassenrezept mit gesetzlicher Zuzahlung"], kasseWenn: "Die Kasse zahlt Hörgeräte, wenn Hörverlust und Sprachverstehen die Grenzwerte der Hilfsmittel-Richtlinie erreichen. Wählen Sie beim Hörakustiker ein Gerät über das Maß des Notwendigen hinaus, zahlen Sie die Mehrkosten selbst.", einordnung: "Das Gerät passt ein Hörakustiker an." },
        ],
      },
      {
        id: "schnarchen",
        label: "Schnarchen",
        bereich: "Schlaf",
        options: [
          { id: "polygraphie", name: "Schlafuntersuchung bei Verdacht auf Schlafapnoe", type: "kasse", price: 150, benefits: ["Kassenleistung bei Atemaussetzern, Tagesmüdigkeit"] },
          { id: "schnarch_igel", name: "Schnarch-Diagnostik ohne Verdacht auf Schlafapnoe", type: "igel", price: 120, benefits: ["Ursachensuche, Beratung zu Schienen und Maßnahmen"] },
          // G-BA, Pressemitteilung 911 (https://www.g-ba.de/presse/pressemitteilungen-meldungen/911/): „Führt die Überdrucktherapie
          // nicht zum Behandlungserfolg, ist zukünftig auch die Unterkiefer-Protrusionsschiene zulasten der gesetzlichen
          // Krankenversicherung einsetzbar“; Nr. 954 (…/954/): „Nach diesem Modell wird die Schiene von Zahntechnikerinnen und
          // Zahntechnikern angefertigt.“ Kein Betrag in der HNO-Praxis: nurGkv, Preis 0.
          { id: "schnarch_ups", nurGkv: true, zusatz: true, name: "Schiene für den Unterkiefer bei Schlafapnoe, wenn die Behandlung mit Atemmaske nicht gelingt (Unterkiefer-Protrusionsschiene)", type: "kasse", price: 0, benefits: ["Kassenleistung bei Schlafapnoe nach erfolgloser Maskentherapie"], kasseWenn: "Die Kasse zahlt die Schiene bei Schlafapnoe, wenn die Behandlung mit Atemmaske nicht gelingt.", einordnung: "Die Schiene bekommen Sie in einer Zahnarztpraxis, angefertigt wird sie im zahntechnischen Labor." },
        ],
      },
    ],
  },
  {
    id: "kinder",
    name: "Kinder- und Jugendmedizin",
    kurz: "Kinderarztpraxis",
    arztDativ: "Ihrer Kinderärztin oder Ihrem Kinderarzt",
    marketing: {
      headline: "U10, U11, J2: Eltern sehen sofort, ob ihre Kasse zahlt",
      problem: "Ob U10, U11 und J2 bezahlt werden, hängt von der Kasse ab. Eltern fragen jedes Mal neu.",
      beispiel: "U-Untersuchungen auf Kasse, Zusatzuntersuchungen mit Hinweis auf Selektivverträge.",
    },
    anlaesse: [
      {
        id: "vorsorge_kind",
        bisAlter: 17,
        label: "Vorsorgeuntersuchungen",
        bereich: "Vorsorge",
        options: [
          { id: "u_kasse", name: "U1 bis U9 und J1", type: "kasse", price: 0, benefits: [] },
          { id: "u_extra", zusatz: true, name: "U10, U11 oder J2", type: "igel", price: 50, benefits: ["Entwicklung, Schule, Pubertät"], kasseWenn: "Manche Krankenkassen zahlen sie über Verträge mit den Kinderärzten. Bitte vorher bei der Kasse fragen." },
        ],
      },
      {
        id: "sport_kind",
        label: "Sport oder Reise",
        bereich: "Bescheinigung",
        options: [
          { id: "sporttaugl", name: "Sporttauglichkeits-Bescheinigung", type: "igel", price: 30, benefits: ["für Verein oder Wettkampf"] },
          { id: "reiseimpf_kind", name: "Reiseimpfungen (je Impfung, zzgl. Impfstoff)", type: "igel", price: 15, aufpreisFest: REISEIMPFUNG_SATZ, benefits: ["Schutz für das Reiseland"], kasseWenn: "Manche Krankenkassen erstatten Reiseimpfungen als Satzungsleistung. Bitte vorher bei der Kasse fragen." },
          // Aufklärungsbogen einer Kinder- und Jugendarztpraxis auf kinderaerzte-im-netz.de
          // (https://www.kinderaerzte-im-netz.de/media/6963b28ab49d38d33e74f36e/source/reiseimpfberatung-pdf..pdf): „Eine solche
          // Reiseimpfberatung ist keine Regelleistung der Krankenkassen.“, „Die Kosten dafür betragen 25,00 Euro (nach
          // Gebührenordnung für Ärzte – GOÄ).“ Gegenprobe GOÄ 3: 150 Pkt × 0,0582873 € × 2,3 = 20,11 €.
          { id: "ki_reiseberatung", zusatz: true, name: "Reisemedizinische Beratung für Kinder (Reiseimpfberatung)", type: "igel", price: 25, benefits: ["Impfplan für Reiseziel, Reiseart und Reisezeit", "schriftliche Zusammenfassung"], kasseWenn: "Manche Krankenkassen erstatten die Beratung. Bitte vorher bei der Kasse fragen." },
          // Quelle wie hausarzt/ha_reise_standard (test.de, Reiseimpfungen).
          { id: "ki_reise_standard", nurGkv: true, zusatz: true, name: "Fällige Impfungen nach Impfkalender vor der Reise", type: "kasse", price: 0, benefits: ["Kontrolle des Impfpasses", "Kassenleistung, auch vor einer Reise"], kasseWenn: "Gilt für Impfungen nach Impfkalender. Impfungen nur für das Reiseziel zahlen manche Kassen freiwillig." },
        ],
      },
    ],
  },
  {
    id: "kardio",
    name: "Kardiologie",
    kurz: "Kardiologische Praxis",
    arztDativ: "Ihrer Kardiologin oder Ihrem Kardiologen",
    marketing: {
      headline: "Vorsorge ohne Beschwerden? Erst die Bewertung mit Quelle, dann der Preis",
      problem: "Gesunde fragen nach Herz-Checks. Ob die Kasse zahlt, hängt an Beschwerden und Risikofaktoren.",
      beispiel: "Abklärung bei Beschwerden auf Kasse, Belastungs-EKG ohne Beschwerden mit Preis und der Bewertung des IGeL-Monitors.",
    },
    anlaesse: [
      {
        id: "herzcheck",
        label: "Herz-Check ohne Beschwerden",
        bereich: "Vorsorge",
        options: [
          { id: "kardio_kasse", name: "Abklärung bei Beschwerden oder Risikofaktoren", type: "kasse", price: 0, benefits: [] },
          { id: "ergometrie", name: "Belastungs-EKG ohne Beschwerden", type: "igel", price: 70, benefits: ["zeigt die Belastbarkeit des Herzens"], nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „EKG zur Früherkennung einer koronaren Herzerkrankung“ für Menschen ohne Beschwerden mit „tendenziell negativ“.", nutzenQuelle: IGEL.ekg },
          { id: "carotis", name: "Ultraschall der Halsschlagadern ohne Beschwerden", type: "igel", price: 60, benefits: ["sucht nach Ablagerungen"], nutzen: NUTZEN_HALSSCHLAGADERN, nutzenQuelle: IGEL.halsschlagadern },
          // praktischArzt (https://www.praktischarzt.de/untersuchungen/echokardiographie/): Kasse „nur, wenn ein Verdacht auf eine
          // Krankheit des Herzens vorliegt“, sonst IGeL, „zwischen 40 und 80 Euro“ (Mitte 60 €). GOÄ-Ultraschall fehlt in goae.json.
          { id: "echo_igel", name: "Herzultraschall ohne Beschwerden (Echokardiographie)", type: "igel", price: 60, benefits: ["ohne Strahlung"], kasseWenn: "Bei Verdacht auf eine Herzerkrankung Kassenleistung.", nutzen: NUTZEN_FRAGEN },
        ],
      },
    ],
  },
  {
    id: "radiologie",
    name: "Radiologie",
    kurz: "Radiologische Praxis",
    teaser: "MRT ohne Indikation, Mammographie, Knochendichte",
    arztDativ: "Ihrer Radiologin oder Ihrem Radiologen",
    marketing: {
      headline: "MRT auf Wunsch? Erst sagen, was die Kasse zahlt",
      problem: "Selbstzahler-MRTs und Vorsorgeuntersuchungen werden am Telefon angefragt. Die Erklärung, was die Kasse zahlt und was nicht, kostet Zeit am Empfang.",
      beispiel: "Untersuchung mit Überweisung auf Kasse, Wunsch-MRT mit Preis.",
    },
    anlaesse: [
      {
        // Nur MRT: CT ist Röntgen und braucht die rechtfertigende Indikation durch eine fachkundige Ärztin oder einen
        // fachkundigen Arzt (§ 83 Abs. 3 StrlSchG); ohne Krankheitszeichen und Verdacht ist es Früherkennung (§ 84 Abs. 1).
        id: "mrt_wunsch",
        label: "MRT auf eigenen Wunsch",
        bereich: "Schnittbild",
        options: [
          { id: "mrt_kasse", name: "MRT mit Überweisung bei medizinischer Indikation", type: "kasse", price: 450, benefits: ["Kassenleistung mit Überweisung"] },
          { id: "mrt_igel", name: "MRT ohne Indikation (je Körperregion)", type: "igel", price: 450, benefits: ["ohne Strahlung"], nutzen: NUTZEN_FRAGEN },
          { id: "ganzkoerper_mrt", name: "Ganzkörper-MRT zur Vorsorge", type: "igel", price: 950, benefits: ["Übersicht über viele Organe"], nutzen: NUTZEN_FRAGEN },
          // GOÄ 5731 „Ergänzende Serie(n)“ (data/amtlich/goae.json): 1000 Pkt × 0,0582873 € × 1,8 = 104,92 €, gerundet 105 €; je
          // Sitzung nur einmal berechnungsfähig, ohne Kontrastmittel.
          { id: "mrt_zusatzserie", zusatz: true, name: "Zusätzliche Aufnahmeserie(n) zum MRT ohne Indikation, z. B. mit Kontrastmittel oder Darstellung der Gefäße (einmal je Untersuchung)", type: "igel", price: 105, benefits: ["zusätzliche Bilder nach der ersten Serie"], einordnung: "Ob zusätzliche Aufnahmen dazukommen, entscheidet die Radiologin oder der Radiologe. Der Betrag enthält das Kontrastmittel nicht.", nutzen: NUTZEN_FRAGEN },
        ],
      },
      {
        id: "mamma",
        geschlecht: "W",
        label: "Brustkrebs-Früherkennung",
        bereich: "Vorsorge",
        options: [
          {
            id: "mammo_screening", name: "Mammographie-Screening", type: "kasse", price: 90, benefits: ["Kassenleistung von 50 bis 75 alle zwei Jahre, mit Einladung"],
            // Röntgen zur Früherkennung nur im Programm (BrKrFrühErkV § 1, §§ 25, 25a SGB V), nie als Selbstzahlerleistung.
            // G-BA-Beschluss vom 15.10.2026: Frauen von 45 bis 49 voraussichtlich ab 1.8.2027 auf eigene Anmeldung, Einladung ab
            // 1.1.2028 (g-ba.de, Thema „Mammographie-Screening 45plus“, gelesen 15.12.2026). Bis dahin gilt 50 bis 75.
            kasseAbAlter: 50, kasseBisAlter: 75, nurKasse: true,
            ausserhalbSatz: "Das Mammographie-Screening gibt es als Kassenleistung von 50 bis 75 Jahren mit Einladung. Frauen von 45 bis 49 Jahren können sich voraussichtlich ab August 2027 selbst anmelden. Außerhalb dieses Programms entscheidet Ihre Ärztin bei Beschwerden oder Verdacht.",
            ausserhalbSatzPkv: "Die Mammographie zur Früherkennung gibt es im Screening-Programm von 50 bis 75 Jahren mit Einladung. Frauen von 45 bis 49 Jahren können sich voraussichtlich ab August 2027 selbst anmelden. Außerhalb dieses Programms entscheidet Ihre Ärztin bei Beschwerden oder Verdacht.",
          },
          { id: "mamma_us", zusatz: true, name: "Ultraschall der Brust ergänzend", type: "igel", price: 60, benefits: ["ohne Strahlung"], kasseWenn: "Bei Tastbefund oder Verdacht Kassenleistung.", nutzen: NUTZEN_BRUST, nutzenQuelle: IGEL.brust },
          // IGeL-Monitor (Seite mrt-der-brust-zur-krebsfrueherkennung, gelesen 16.12.2026): „Kassen bezahlen die MRT als
          // Früherkennungsuntersuchung nicht.“ Preis: GOÄ 5721 (4000 Pkt) + 5731 (1000 Pkt) = 5000 Pkt × 0,0582873 € × 1,8 = 524,59 €,
          // gerundet 525 €, ohne Kontrastmittel (Spanne des IGeL-Monitors 230 bis 600 €). Ohne Röntgen: § 84 StrlSchG gilt nicht.
          { id: "mamma_mrt", zusatz: true, name: "MRT der Brust zur Früherkennung", type: "igel", price: 525, benefits: ["ohne Strahlung", "mit Kontrastmittel über die Vene"], kasseWenn: "Als Früherkennung zahlt die Kasse die MRT der Brust nicht.", einordnung: "Der Betrag enthält das Kontrastmittel nicht.", nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „MRT der Brust zur Krebsfrüherkennung“ für erwachsene Frauen ohne erhöhtes Brustkrebs-Risiko mit „unklar“.", nutzenQuelle: IGEL.brustMrt },
        ],
      },
      {
        id: "knochen",
        label: "Knochendichte",
        bereich: "Knochen",
        options: [
          { id: "dxa_rad_kasse", name: "Knochendichtemessung (DXA) bei Verdacht", type: "kasse", price: 50, benefits: ["Kassenleistung nach Bruch ohne Unfall oder bei begründetem Verdacht"] },
          // Keine DXA „zur Vorsorge“ (Früherkennung mit Röntgenstrahlung, § 84 Abs. 1 StrlSchG; siehe ortho/osteoporose).
        ],
      },
    ],
  },
  {
    id: "neuro",
    name: "Neurologie",
    kurz: "Neurologische Praxis",
    teaser: "Gedächtnis-Check, Kopfschmerz, Gefäß-Ultraschall",
    arztDativ: "Ihrer Neurologin oder Ihrem Neurologen",
    marketing: {
      headline: "Gedächtnis-Check und Gefäß-Ultraschall: offen sagen, wann es Kassenleistung ist",
      problem: "Besorgte Angehörige fragen nach Demenz-Tests, Gesunde nach Gefäß-Checks. Beides braucht Zeit für die Erklärung.",
      beispiel: "Abklärung bei Beschwerden auf Kasse, Check ohne Beschwerden mit Preis und der Bewertung des IGeL-Monitors.",
    },
    anlaesse: [
      {
        id: "gedaechtnis",
        label: "Gedächtnis und Konzentration",
        bereich: "Diagnostik",
        options: [
          { id: "demenz_kasse", name: "Abklärung bei Beschwerden oder Verdacht", type: "kasse", price: 0, benefits: [] },
          { id: "demenz_check", name: "Gedächtnis-Check ohne Beschwerden", type: "igel", price: 80, benefits: ["Tests zu Gedächtnis und Aufmerksamkeit"], nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Hirnleistungs-Check zur Früherkennung einer Demenz“ für Menschen unter 70 Jahren ohne Anzeichen einer Demenz mit „tendenziell negativ“.", nutzenQuelle: IGEL.demenz },
          // HeilM-RL (https://www.g-ba.de/downloads/62-492-3865/HeilM-RL_2025-05-15_iK-2025-08-05.pdf), PS4 Dementielle Syndrome:
          // „Hirnleistungstraining/ neuro-psychologisch orientierte Behandlung“, „bis zu 10x/VO“, „Verordnung nur aufgrund einer
          // psychiatrischen, neurologischen oder neuropsychologischen Eingangsdiagnostik.“ Preis: X4104 = 59,27 € × 10 = 592,70 €
          // (data/amtlich/heilmittel.json, Stand 29.06.2026), gerundet 593 €.
          { id: "neuro_ergo_hirnleistung", zusatz: true, name: "Hirnleistungstraining in der Ergotherapie auf Verordnung bei Demenz (10 Einheiten à 45 Minuten)", type: "kasse", price: 593, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Übungen zu Gedächtnis, Aufmerksamkeit und Orientierung"], kasseWenn: "Nur bei festgestellter Demenz, nach Untersuchung in der neurologischen, psychiatrischen oder neuropsychologischen Praxis.", einordnung: "Die Behandlung macht eine Ergotherapie-Praxis." },
        ],
      },
      {
        id: "gefaesse",
        label: "Gefäß-Ultraschall ohne Beschwerden",
        bereich: "Vorsorge",
        options: [
          { id: "neuro_kasse", name: "Ultraschall bei Beschwerden oder Risikofaktoren", type: "kasse", price: 0, benefits: [] },
          { id: "neuro_carotis", name: "Ultraschall der Halsschlagadern ohne Beschwerden", type: "igel", price: 60, benefits: ["sucht nach Ablagerungen"], nutzen: NUTZEN_HALSSCHLAGADERN, nutzenQuelle: IGEL.halsschlagadern },
        ],
      },
      {
        id: "kopfschmerz",
        label: "Chronischer Kopfschmerz",
        bereich: "Schmerz",
        options: [
          { id: "kopf_kasse", name: "Diagnostik und Behandlung nach Leitlinie", type: "kasse", price: 0, benefits: [] },
          { id: "kopf_akupunktur", zusatz: true, name: "Akupunktur bei Kopfschmerz", type: "igel", price: 40, benefits: ["Ergänzung zur Behandlung"], kasseWenn: "Akupunktur ist nur bei chronischen Rücken- oder Knieschmerzen Kassenleistung.", nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Akupunktur zur Vorbeugung von Migräneanfällen“ mit „tendenziell positiv“ und die IGeL „Akupunktur zur Vorbeugung von Spannungskopfschmerzen“ mit „unklar“.", nutzenQuelle: [IGEL.akupunkturMigraene, IGEL.akupunkturSpannungskopfschmerz] },
        ],
      },
    ],
  },
  {
    id: "psych",
    name: "Psychiatrie und Psychotherapie",
    kurz: "Psychotherapeutische Praxis",
    teaser: "Kassenplatz, Kostenerstattung, Selbstzahler-Sitzungen",
    arztDativ: "Ihrer Therapeutin oder Ihrem Therapeuten",
    marketing: {
      headline: "Kassenplatz, Kostenerstattung oder Selbstzahler: Patienten verstehen ihre Wege",
      problem: "Lange Wartezeiten führen zu vielen Anfragen. Die Erklärung von Sprechstunde, Kostenerstattung und Selbstzahler-Sitzungen wiederholt sich jeden Tag.",
      beispiel: "Richtlinienpsychotherapie auf Kasse, Kostenerstattung als Weg erklärt, Selbstzahler-Sitzung mit Preis.",
    },
    anlaesse: [
      {
        id: "therapieplatz",
        label: "Psychotherapie",
        bereich: "Behandlung",
        options: [
          { id: "richtlinie", name: "Richtlinienpsychotherapie nach Sprechstunde", type: "kasse", price: 0, benefits: ["Kassenleistung, nach Sprechstunde und Antrag"] },
          // KBV (https://www.kbv.de/praxis/patientenversorgung/psychotherapie, abgerufen 16.12.2026): „Die Akutbehandlung kann als
          // Einzeltherapie bis zu 24-mal á 25 Minuten im Krankheitsfall (= vier Quartale)“; „Die Akutbehandlung ist nicht
          // genehmigungspflichtig, die Kasse muss aber informiert werden.“; „Die Akutbehandlungsstunden werden auf die Stunden der
          // Kurz- oder Langzeittherapie angerechnet“. EBM-GOP 35152, ohne Eigenanteil (Preis 0 wie „richtlinie“). Weitere
          // Kassenleistung hinter der Richtlinientherapie: Die bleibt vorgewählt.
          {
            id: "akutbehandlung", nurGkv: true, name: "Psychotherapeutische Akutbehandlung (bis zu 24 Termine à 25 Minuten)", type: "kasse", price: 0,
            benefits: ["Kassenleistung ohne Antrag, die Praxis meldet sie der Kasse", "nach der Psychotherapeutischen Sprechstunde, ohne Genehmigung der Kasse"],
            kasseWenn: "Bei Kindern, Jugendlichen und Menschen mit geistiger Behinderung bis zu 30 Termine, wenn Bezugspersonen einbezogen werden.",
            einordnung: "Bei einer akuten psychischen Krise, nach der Sprechstunde. Die Termine werden auf eine spätere Kurz- oder Langzeittherapie angerechnet.",
          },
          { id: "selbstzahler_sitzung", name: "Selbstzahler-Sitzung (je 50 Minuten)", type: "igel", price: 110, benefits: ["auf eigene Rechnung, ohne Kassenplatz"], kasseWenn: "Bei langer Wartezeit kann die Kasse die Kosten einer Privatpraxis erstatten (Kostenerstattung nach § 13 Abs. 3 SGB V). Vorher bei der Kasse beantragen." },
          // KBV (https://www.kbv.de/praxis/verordnungen/diga): „Ärzte und Psychotherapeuten können eine DiGA verordnen …“, „Eine
          // Zuzahlungspflicht für Versicherte besteht nicht.“; Verlaufskontrolle z. B. „elona therapy Depression“ (GOP 01479), „somnio“.
          { id: "psych_diga", nurGkv: true, zusatz: true, name: "App auf Rezept (digitale Gesundheitsanwendung, DiGA), z. B. bei Depression, Angst- oder Schlafstörung, falls gelistet", type: "kasse", price: 0, benefits: ["Verordnung auf Kassenrezept, ohne Zuzahlung", "nur Apps aus dem Verzeichnis des BfArM"], kasseWenn: "Nur für Erkrankungen, für die eine App im Verzeichnis des BfArM steht. Manche Apps gibt es nur ergänzend zu einer Psychotherapie." },
        ],
      },
      {
        id: "coaching",
        label: "Beratung ohne Krankheitswert",
        bereich: "Beratung",
        nurAufWunsch: true,
        options: [
          { id: "coaching_sitzung", name: "Beratung, z. B. Stressbewältigung (je Sitzung)", type: "igel", price: 90, benefits: ["für Belastungen ohne Krankheitswert"], nutzen: "Keine Krankenbehandlung und keine Kassenleistung." },
          // Leistungskatalog: psychiatrie-psychotherapie-psychosomatik-paartherapie (Selbstzahler)
          { id: "paartherapie", name: "Paartherapie (je Sitzung)", type: "igel", price: 120, benefits: ["Gespräch zu zweit mit der Therapeutin oder dem Therapeuten"], nutzen: "Keine Krankenbehandlung und keine Kassenleistung." },
        ],
      },
    ],
  },
  {
    id: "gastro",
    name: "Gastroenterologie",
    kurz: "Gastroenterologische Praxis",
    teaser: "Darmkrebs-Vorsorge, Atemtests, Ultraschall",
    arztDativ: "Ihrer Gastroenterologin oder Ihrem Gastroenterologen",
    marketing: {
      headline: "Darmkrebs-Vorsorge: ab 50 auf Kasse, davor mit Preis",
      problem: "Jüngere Patienten wollen eine Darmspiegelung, ältere wissen nicht, dass sie Anspruch haben. Beides kostet Erklärzeit.",
      beispiel: "Vorsorge ab 50 als Kassenleistung, Darmspiegelung vor 50 mit Hinweis, wann die Kasse trotzdem zahlt.",
    },
    anlaesse: [
      {
        id: "darm",
        label: "Darmkrebs-Vorsorge",
        bereich: "Vorsorge",
        options: [
          { id: "koloskopie", name: "Vorsorge-Darmspiegelung", type: "kasse", price: 300, kasseAbAlter: 50, benefits: ["Kassenleistung ab 50 Jahren"] },
          // Ab 50 Kassenleistung (Krebsfrüherkennungs-Richtlinie), davor Selbstzahlerleistung mit Hinweis.
          { id: "ifobt", name: "Stuhltest auf verstecktes Blut", type: "kasse", price: 30, kasseAbAlter: 50, benefits: ["Test zu Hause"] },
          // IGeL-Monitor (Seite m2-pk-test-zur-frueherkennung-von-darmkrebs, gelesen 16.12.2026): „kostet in der Regel zwischen 30
          // und 45 Euro“, Mitte 37,50 €, gerundet 38 €. Keine Kassenleistung.
          { id: "ga_m2pk", zusatz: true, name: "M2-PK-Stuhltest auf Wunsch (Enzymtest im Stuhl)", type: "igel", price: 38, benefits: ["Stuhlprobe zu Hause", "Selbstzahlerleistung"], kasseWenn: "Die Kasse zahlt den Test auf verstecktes Blut, nicht diesen Test.", nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „M2-PK-Test zur Früherkennung von Darmkrebs“ für Menschen ab einem Alter von 50 Jahren ohne erhöhtes Darmkrebsrisiko mit „unklar“.", nutzenQuelle: IGEL.m2pk },
        ],
        notes: ["Bei Beschwerden oder familiärer Belastung ist die Darmspiegelung auch vor 50 Kassenleistung."],
      },
      {
        id: "unvertraeglich",
        label: "Nahrungsmittel-Unverträglichkeit",
        bereich: "Diagnostik",
        options: [
          { id: "atemtest_kasse", name: "Atemtest bei Beschwerden", type: "kasse", price: 45, benefits: [] },
          { id: "atemtest_igel", name: "Atemtest ohne Beschwerden", type: "igel", price: 45, benefits: ["Laktose oder Fruktose"], nutzen: NUTZEN_FRAGEN },
        ],
      },
    ],
  },
  {
    id: "pneumo",
    name: "Pneumologie",
    kurz: "Lungenfachpraxis",
    teaser: "Lungenfunktion, Rauchstopp, Schlafapnoe",
    arztDativ: "Ihrer Lungenfachärztin oder Ihrem Lungenfacharzt",
    marketing: {
      headline: "Lungen-Check und Rauchstopp: zeigen, was die Kasse übernimmt",
      problem: "Raucher fragen nach Checks, Schnarcher nach Schlaftests. Die Antwort hängt am Anlass und an der Kasse.",
      beispiel: "Lungenfunktion bei Beschwerden auf Kasse, Rauchstopp-Kurs mit Hinweis auf Zuschüsse der Kassen.",
    },
    anlaesse: [
      {
        id: "lunge",
        label: "Lungen-Check",
        bereich: "Diagnostik",
        options: [
          { id: "lufu_kasse", name: "Lungenfunktion bei Beschwerden", type: "kasse", price: 40, benefits: ["Kassenleistung bei Husten, Atemnot"] },
          { id: "lufu_igel", name: "Lungenfunktion ohne Beschwerden (z. B. Raucher-Check)", type: "igel", price: 40, benefits: ["Ausgangswert für spätere Vergleiche"], nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Spirometrie zur Überprüfung der Lungenfunktion“ für Menschen ohne Atembeschwerden mit „tendenziell negativ“.", nutzenQuelle: IGEL.spirometrie },
          // Eignung stellen auch Fachärztinnen und Fachärzte der Inneren Medizin fest (KBV, siehe LDCT_BERATUNG).
          { id: "pn_lungenkrebs_ldct", ...LDCT_BERATUNG },
        ],
      },
      {
        id: "rauchstopp",
        label: "Rauchstopp",
        bereich: "Prävention",
        options: [
          { id: "rauchstopp_kurs", name: "Rauchentwöhnungskurs", type: "igel", price: 150, benefits: ["Gruppenkurs über mehrere Wochen"], kasseWenn: "Krankenkassen bezuschussen zertifizierte Präventionskurse (§ 20 SGB V). Die Höhe legt jede Kasse fest." },
          // Arzneimittel-Richtlinie § 14a, Anlage IIa, in Kraft seit 20.08.2025 (G-BA:
          // https://www.g-ba.de/themen/arzneimittel/arzneimittel-richtlinie-anlagen/arzneimittel-zur-tabakentwoehnung/): „Versicherte,
          // die unter einer schweren Tabakabhängigkeit leiden und an einem evidenzbasierten Programm zur Tabakentwöhnung“; nur
          // Nicotin und Vareniclin, nach einem Rückfall „frühestens nach drei Jahren erneut Anspruch“. aponet: Bupropion und Cytisin
          // nicht verordnungsfähig. Kein Praxispreis; Zuzahlung je Packung in der Apotheke (zuzahlung "arzneimittel").
          { id: "rauchstopp_medikament", nurGkv: true, zusatz: true, name: "Medikamente zur Rauchentwöhnung auf Rezept (Nikotinersatz oder Vareniclin)", type: "kasse", price: 0, zuzahlung: "arzneimittel", benefits: ["Nikotinpflaster, -kaugummi oder Vareniclin", "Kassenrezept mit Zuzahlung"], kasseWenn: "Nur bei schwerer Tabakabhängigkeit und wenn Sie an einem anerkannten Programm zur Rauchentwöhnung teilnehmen (z. B. einer App auf Rezept). Nach einem Rückfall frühestens nach drei Jahren wieder. Bupropion und Cytisin zahlt die Kasse nicht." },
          // G-BA (Seite wie oben): „DiGA zur Tabakentwöhnung werden für die Indikation des Abhängigkeitssyndroms (F17.2)“ …
          // „Sind DiGA dauerhaft in das Verzeichnis aufgenommen, mindestens für die Indikation F17.2“ – sie gelten als Programm.
          // Welche App heute gelistet ist, steht im Verzeichnis des BfArM, deshalb „falls gelistet“.
          { id: "rauchstopp_diga", nurGkv: true, zusatz: true, name: "App zur Rauchentwöhnung auf Rezept (DiGA), falls gelistet", type: "kasse", price: 0, benefits: ["Programm zur Rauchentwöhnung als App", "zählt als Programm für die Medikamente auf Kassenrezept"], kasseWenn: "Nur Apps, die im Verzeichnis des BfArM dauerhaft für Tabakabhängigkeit gelistet sind." },
        ],
      },
    ],
  },
  {
    id: "endo",
    name: "Endokrinologie und Diabetologie",
    kurz: "Diabetologische Praxis",
    teaser: "Schilddrüse, Glukosesensor, Ernährungsberatung",
    arztDativ: "Ihrer Diabetologin oder Ihrem Diabetologen",
    marketing: {
      headline: "Glukosesensor, Schilddrüse, Ernährung: klar, was die Kasse übernimmt",
      problem: "Patienten fragen nach Sensoren und Checks, deren Kostenübernahme von der Therapie abhängt.",
      beispiel: "Sensor bei intensivierter Insulintherapie auf Kasse, sonst mit Preis; Ernährungsberatung mit Hinweis auf Zuschüsse.",
    },
    anlaesse: [
      {
        id: "glukose",
        label: "Glukosesensor",
        bereich: "Diabetes",
        options: [
          { id: "cgm_kasse", name: "Kontinuierliche Glukosemessung bei intensivierter Insulintherapie", type: "kasse", price: 0, benefits: ["Kassenleistung nach Antrag"] },
          { id: "cgm_igel", name: "Glukosesensor ohne Insulintherapie (je Monat)", type: "igel", price: 60, benefits: ["Verlauf des Zuckers im Alltag sehen"], nutzen: NUTZEN_FRAGEN },
        ],
      },
      {
        id: "schilddruese",
        label: "Schilddrüse",
        bereich: "Diagnostik",
        options: [
          { id: "sd_kasse", name: "Ultraschall und Blutwerte bei Beschwerden oder Befund", type: "kasse", price: 0, benefits: [] },
          { id: "sd_igel", name: "Schilddrüsen-Check ohne Beschwerden", type: "igel", price: 50, benefits: ["Ultraschall und Blutwerte"], nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Ultraschall zur Früherkennung von Veränderungen der Schilddrüse“ und die IGeL „Blutuntersuchung zur Früherkennung von Schilddrüsenfunktionsstörungen“ jeweils für nicht-schwangere Erwachsene ohne Beschwerden mit „tendenziell negativ“.", nutzenQuelle: [IGEL.schilddrueseUltraschall, IGEL.schilddrueseBlut] },
        ],
      },
      {
        id: "ernaehrung",
        label: "Ernährungsberatung",
        bereich: "Prävention",
        options: [
          { id: "ernaehrung_beratung", name: "Ernährungsberatung (je Termin)", type: "igel", price: 60, benefits: ["persönlicher Plan"], kasseWenn: "Manche Krankenkassen zahlen mit ärztlicher Bescheinigung einen Zuschuss. Bitte vorher bei der Kasse fragen." },
          // Zusatz (keine Vorwahl): nur bei Diabetes im DMP. DAK (https://www.dak.de/dak/leistungen/dmp-diabetes_87136): „Bei den
          // freiwilligen Schulungen im Rahmen des DMP erhalten Sie verständliche und praxisnahe Informationen rund um Ihren Diabetes,
          // die Ernährung, die Glukosekontrolle und viele weitere Themen.“ KBV (https://www.kbv.de/praxis/patientenversorgung/dmp).
          // Schulungsziffern regional (z. B. KV Baden-Württemberg 99227, data/amtlich/kv_regional.json): kein Privatpreis.
          { id: "ernaehrung_dmp_schulung", nurGkv: true, zusatz: true, name: "Diabetes-Schulung im Behandlungsprogramm (DMP)", type: "kasse", price: 0, benefits: ["Schulung zu Diabetes, Ernährung und Zuckerkontrolle", "freiwillige Teilnahme"], kasseWenn: "Nur bei Diabetes und Teilnahme am Behandlungsprogramm (DMP)." },
          // PTAheute, 04.03.2026 (https://www.ptaheute.de/aktuelles/2026/03/04/diga-bei-adipositas-lebensstilintervention-mit-evidenz):
          // „Die beiden Adipositas-Apps Oviva und zanadio haben mittlerweile eine dauerhafte Listung im DiGA-Verzeichnis des BfArM“.
          // DiGA nach § 33a SGB V: nurGkv, „falls gelistet“ wie hausarzt/ha_diga.
          { id: "endo_adipositas_diga", nurGkv: true, zusatz: true, name: "App auf Rezept bei Adipositas (digitale Gesundheitsanwendung, DiGA), falls gelistet", type: "kasse", price: 0, benefits: ["Programm zu Ernährung und Bewegung als App", "Verordnung auf Kassenrezept"], kasseWenn: "Nur bei Adipositas und nur für Apps, die im Verzeichnis des BfArM dafür gelistet sind." },
        ],
      },
    ],
  },
  {
    id: "chirurgie",
    name: "Chirurgie, Phlebologie und Proktologie",
    kurz: "Chirurgische Praxis",
    teaser: "Krampfadern, Besenreiser, Hautveränderungen",
    arztDativ: "Ihrer Chirurgin oder Ihrem Chirurgen",
    marketing: {
      headline: "Medizinisch notwendig oder kosmetisch? Die Grenze klar zeigen",
      problem: "Ob eine Krampfader oder ein Muttermal auf Kasse behandelt wird, hängt am Befund. Patienten wollen das vorher wissen.",
      beispiel: "Behandlung bei Beschwerden auf Kasse, kosmetische Eingriffe mit Preis und ohne Druck.",
    },
    anlaesse: [
      {
        id: "venen",
        label: "Krampfadern und Besenreiser",
        bereich: "Venen",
        options: [
          { id: "venen_kasse", name: "Behandlung von Krampfadern bei Beschwerden", type: "kasse", price: 0, benefits: [] },
          { id: "besenreiser", zusatz: true, name: "Verödung von Besenreisern (je Sitzung)", type: "igel", price: 120, benefits: ["Behandlung aus kosmetischem Wunsch"], nutzen: "Behandlung aus kosmetischem Wunsch, keine Kassenleistung." },
          // IGeL-Monitor (Seite laser-behandlung-von-krampfadern, gelesen 16.12.2026): „Richtwert um die 1350 Euro, üblich sind einige
          // hundert bis einige tausend Euro“; „eine sehr dünne Lasersonde in die Vene eingeschoben“; Kasse bei Beschwerden: Operation
          // (Stripping). Einzelne Kassen über Verträge (TK, https://www.tk.de/techniker/versicherung/tk-leistungen/weitere-leistungen/igv-vertraege/krampfadernbehandlung-mittels-kathetergestutzen-verfahren-2089978).
          { id: "venen_laser", name: "Laser-Behandlung von Krampfadern (endovenöse Laserablation)", type: "igel", price: 1350, benefits: ["Eine dünne Lasersonde verschließt die Vene von innen, ambulant und mit Ultraschall überwacht"], kasseWenn: "Einige Krankenkassen zahlen über besondere Verträge bei teilnehmenden Praxen. Bitte vorher bei der Kasse fragen.", einordnung: "Selbstzahler-Alternative zur Operation, die die Kasse bei Beschwerden zahlt.", nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Laser-Behandlung von Krampfadern“ im Vergleich zur Operation mit „unklar“.", nutzenQuelle: IGEL.laserKrampfadern },
          // Hilfsmittelverzeichnis Produktgruppe 17.06 (z. B. 17.06.01.1 Wadenstrümpfe KKL II, data/amtlich/hilfsmittel.json).
          { id: "venen_kompression", nurGkv: true, zusatz: true, name: "Kompressionsstrümpfe auf Rezept", type: "kasse", price: 0, zuzahlung: "hilfsmittel", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Anmessen im Sanitätshaus oder in der Apotheke"], kasseWenn: "Mit ärztlicher Verordnung als Hilfsmittel." },
        ],
      },
      {
        id: "haut_entfernung",
        label: "Entfernung von Hautveränderungen",
        bereich: "Kleine Eingriffe",
        options: [
          { id: "entfernung_kasse", name: "Entfernung bei medizinischer Indikation", type: "kasse", price: 0, benefits: ["Kassenleistung, z. B. bei Verdacht oder Beschwerden"] },
          { id: "entfernung_kosmetisch", name: "Entfernung aus kosmetischen Gründen", type: "igel", price: 150, benefits: ["ambulant, örtliche Betäubung"] },
        ],
      },
    ],
  },
  {
    id: "aesthetik",
    name: "Plastische und Ästhetische Chirurgie",
    kurz: "Ästhetische Praxis",
    teaser: "Nur auf Wunsch: Falten, Lider, Haut",
    arztDativ: "Ihrer Fachärztin oder Ihrem Facharzt",
    marketing: {
      headline: "Ästhetik ohne Druck: Preis, Ablauf und Bedenkzeit in Textform",
      problem: "Bei Wunschleistungen erwarten Patienten Klarheit über Kosten und Risiken, schriftlich und ohne Verkaufsgespräch.",
      beispiel: "Medizinisch begründete Eingriffe mit Hinweis auf Kostenzusage, Wunschbehandlungen mit Preis und Bedenkzeit.",
    },
    anlaesse: [
      {
        id: "gesicht",
        label: "Behandlung im Gesicht auf Wunsch",
        bereich: "Ästhetik",
        nurAufWunsch: true,
        options: [
          { id: "botulinum", name: "Faltenbehandlung mit Botulinum (Stirn)", type: "igel", price: 300, benefits: ["Spritzen in die Stirnmuskulatur"] },
          { id: "filler", name: "Hyaluron-Unterspritzung (je Spritze)", type: "igel", price: 350, benefits: ["Unterspritzung mit Hyaluronsäure"] },
          // Leitlinie wie haut/haut_botulinum (derma.de): „Zulassung für die Behandlung der Glabellafalten …“ und „… der Krähenfüße
          // …“; Kasse: Anlage II AM-RL (apotheke adhoc, Seite bei haut_botulinum). Kein hergeleiteter Betrag: ohneBetrag.
          {
            id: "botulinum_augen", zusatz: true, name: "Faltenbehandlung mit Botulinum (Zornesfalte und Krähenfüße)", type: "igel", price: 0,
            benefits: ["Spritzen zwischen den Augenbrauen und seitlich der Augen"], kasseWenn: "Die Kasse zahlt nicht.",
            ohneBetrag: "Die Faltenbehandlung mit Botulinum zahlt die Kasse nicht. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
            ohneBetragPkv: "Ihre Praxis nennt den Preis für die Faltenbehandlung mit Botulinum einzeln, deshalb steht hier kein Betrag.",
          },
          // DGÄPC, Presseinfo 14.11.2025 (https://presseportal.de/pm/167299/6158359): „Auf Platz 4 liegen Gesichts- und Halsliftings“.
          // Verbraucherzentrale (https://www.verbraucherzentrale.de/wissen/gesundheit-pflege/aerztinnen-und-kliniken/schoenheitsoperationen-krankenkassen-uebernehmen-nur-selten-die-kosten-13852):
          // „übernehmen die gesetzlichen Krankenkassen keine Kosten“, bei Komplikationen „hat die gesetzliche Krankenkasse die
          // Versicherten in angemessener Höhe an den Kosten zu beteiligen“ (§ 52 Abs. 2 SGB V). Keine Ziffer: ohneBetrag.
          {
            id: "facelift", name: "Gesichts- und Halsstraffung (Facelift)", type: "igel", price: 0,
            benefits: ["Operation an Gesicht und Hals"],
            kasseWenn: "Die Kasse zahlt nicht. Muss eine Komplikation nach dem Eingriff behandelt werden, beteiligt die Kasse Sie an diesen Kosten (§ 52 Abs. 2 SGB V).",
            ohneBetrag: "Eine Gesichts- und Halsstraffung zahlt die Kasse nicht. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
            ohneBetragPkv: "Ihre Praxis nennt den Preis für eine Gesichts- und Halsstraffung einzeln, deshalb steht hier kein Betrag.",
          },
        ],
      },
      {
        id: "lider",
        label: "Schlupflider",
        bereich: "Lider",
        options: [
          { id: "lider_kasse", name: "Lidkorrektur bei Einschränkung des Gesichtsfelds", type: "kasse", price: 0, benefits: ["Kassenleistung nach Prüfung und Kostenzusage"] },
          { id: "lider_aesthetik", name: "Lidstraffung aus ästhetischen Gründen", type: "igel", price: 2500, benefits: ["ambulant, örtliche Betäubung"] },
          // Uniklinik Aachen (https://www.ukaachen.de/fileadmin/files/klinik-plastische-chirurgie/Infoblatt_Lidstraffung.pdf): „Mit der
          // Lidplastik wird die überschüssige Haut an Ober- und/oder Unterlidern entfernt.“ Aus ästhetischen Gründen keine
          // Kassenleistung (Verbraucherzentrale, Seite bei aesthetik/facelift). GOÄ 1311 deckt nur einen Teil: ohneBetrag.
          {
            id: "lider_unterlid", zusatz: true, name: "Unterlidstraffung bei Tränensäcken aus ästhetischen Gründen", type: "igel", price: 0,
            benefits: ["Entfernung überschüssiger Haut am Unterlid"], kasseWenn: "Die Kasse zahlt nicht, wenn der Eingriff aus ästhetischen Gründen erfolgt.",
            ohneBetrag: "Eine Unterlidstraffung aus ästhetischen Gründen zahlt die Kasse nicht. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
            ohneBetragPkv: "Ihre Praxis nennt den Preis für eine Unterlidstraffung einzeln, deshalb steht hier kein Betrag.",
          },
        ],
      },
    ],
  },
  {
    id: "physio",
    name: "Physiotherapie und Osteopathie",
    kurz: "Physiotherapie-Praxis",
    beruf: "therapie",
    teaser: "Verordnung mit Zuzahlung, Selbstzahler, Kurse",
    arztDativ: "Ihrer Physiotherapeutin oder Ihrem Physiotherapeuten",
    marketing: {
      headline: "Rezept zu Ende: Selbstzahler-Einheiten mit Preis zeigen",
      problem: "Nach dem Ende der Verordnung fragen Patienten, was weitere Einheiten kosten und was die Kasse erstattet.",
      beispiel: "Krankengymnastik auf Verordnung mit gesetzlicher Zuzahlung, Folgeeinheiten als Selbstzahler, Osteopathie mit Hinweis auf Kassenzuschüsse.",
    },
    anlaesse: [
      {
        id: "ruecken",
        label: "Rücken- oder Gelenkbeschwerden",
        bereich: "Behandlung",
        // `preis2027` bei allen Heilmitteln hier: Vertragspreis ab 1.1.2027 (Anlage 2 zum Vertrag nach § 125 Abs. 1 SGB V für
        // Physiotherapie, Lesefassung gültig ab 01.01.2027, https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung/ambulante-leistungen/heilmittel/vertraege-125abs1/physiotherapie/20261125-physiotherapie-vertrag-125-anlage-2.pdf),
        // auch in data/amtlich/heilmittel.json. Ohne `preis2027` ist der gerundete Betrag gleich geblieben. lib/vertragspreise.test.ts rechnet nach.
        options: [
          // Ab 1.1.2027: X0501 = 30,47 € × 6 = 182,82 €, gerundet 183 €. Die 180 € davor sind ein Beispielpreis; der Vertrag hatte bis
          // 31.12.2026 29,63 € × 6 = 177,78 €. Für eine andere Zahl als 6 rechnet Sorrida auch davor mit dem Vertragspreis.
          { id: "kg_rezept", name: "Krankengymnastik auf Verordnung (6 Einheiten)", type: "kasse", price: 180, einzelpreis: 29.63, preis2027: 183, einzelpreis2027: 30.47, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung"] },
          // Leistungskatalog: therapieberufe-heilmittel-manuelle-therapie (Heilmittel auf Verordnung)
          // Ab 1.1.2027: X1201 = 36,60 € × 6 = 219,60 €, gerundet 220 €. Die 200 € davor sind ein Beispielpreis; der Vertrag
          // hatte bis 31.12.2026 35,59 € × 6 = 213,54 €. Er bleibt, damit sich Vorschläge aus dem Dezember nicht ändern. Für eine
          // andere Zahl als 6 rechnet Sorrida auch davor mit dem Vertragspreis.
          { id: "mt_rezept", name: "Manuelle Therapie auf Verordnung (6 Einheiten)", type: "kasse", price: 200, einzelpreis: 35.59, preis2027: 220, einzelpreis2027: 36.6, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "gezielte Mobilisation von Gelenken"] },
          // Heilmittelkatalog WS und EX (HeilM-RL, https://www.g-ba.de/downloads/62-492-2324/HeilM-RL_2020-10-15_iK-2021-01-01.pdf):
          // „Vorrangige Heilmittel: - KG - KG Gruppe - KG-Gerät … - MT … Höchstmenge je VO: - bis zu 6x/VO“. KG-Gerät ist mit *)
          // gekennzeichnet (§ 17 Abs. 2: „eine zusätzliche, abgeschlossene Weiterbildung oder Fortbildung erforderlich“).
          // Preis: X0507 = 55,81 € × 6 = 334,86 € (Anlage 2, gültig ab 01.01.2026), gerundet 335 €. Ab 1.1.2027: 57,39 € × 6 =
          // 344,34 €, gerundet 344 €.
          { id: "kgg_rezept", name: "Krankengymnastik am Gerät auf Verordnung (gerätegestützte Krankengymnastik, 6 Einheiten)", type: "kasse", price: 335, einzelpreis: 55.81, preis2027: 344, einzelpreis2027: 57.39, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Training an Geräten unter Anleitung"], kasseWenn: "Nur in Praxen mit der Fortbildung für gerätegestützte Krankengymnastik." },
          // Heilmittelkatalog WS und EX (Quelle oben): „Vorrangige Heilmittel: … - KMT … Orientierende Behandlungsmenge: - bis zu 18
          // Einheiten davon jeweils bis zu 12 Einheiten für … - Massagetherapien“. Preis: X0106 = 21,63 € × 6 = 129,78 €
          // (Anlage 2, gültig ab 01.01.2026), gerundet 130 €. Ab 1.1.2027: 22,24 € × 6 = 133,44 €, gerundet 133 €.
          { id: "kmt_rezept", name: "Massage auf Verordnung (klassische Massagetherapie, 6 Einheiten)", type: "kasse", price: 130, einzelpreis: 21.63, preis2027: 133, einzelpreis2027: 22.24, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Massage der Muskulatur"], kasseWenn: "Der Heilmittelkatalog nennt als Richtwert bis zu 12 Massage-Einheiten im Verordnungsfall." },
          // Ergänzendes Heilmittel auf derselben Verordnung (HeilM-RL § 24 Abs. 3, Quelle oben): „Die Wärme- oder Kälteapplikation
          // kann mit Ausnahme der Ultraschallwärmetherapie nur als therapeutisch erforderliche Ergänzung in Kombination mit
          // Krankengymnastik, Manueller Therapie, Übungsbehandlung, Chirogymnastik oder Massagetherapie verordnet werden“.
          // Preis: X1501 Warmpackung = 16,16 € × 6 = 96,96 € (Anlage 2, gültig ab 01.01.2026), gerundet 97 €. Ab 1.1.2027:
          // 16,62 € × 6 = 99,72 €, gerundet 100 €. Zuzahlung ohne zweite Pauschale je Verordnung ("heilmittelZusatz").
          { id: "waerme_rezept", zusatz: true, name: "Wärmepackung, z. B. Fango, zusätzlich auf Verordnung (Wärmetherapie, 6 Einheiten)", type: "kasse", price: 97, einzelpreis: 16.16, preis2027: 100, einzelpreis2027: 16.62, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "nur zusammen mit Krankengymnastik, Manueller Therapie oder Massage"], kasseWenn: "Nur wenn die Wärme auf der Verordnung steht." },
          { id: "kg_selbst", zusatz: true, name: "Weitere Krankengymnastik als Selbstzahler (6 Einheiten)", type: "igel", price: 270, benefits: ["ohne Unterbrechung weiterbehandeln"], kasseWenn: "Mit neuer Verordnung wieder Kassenleistung." },
          { id: "osteopathie", zusatz: true, name: "Osteopathie (je Sitzung)", type: "igel", price: 90, benefits: ["manuelle Behandlung"], kasseWenn: "Manche Krankenkassen erstatten einen Teil als Zusatzleistung, teils nur mit ärztlicher Bescheinigung. Bitte vorher bei der Kasse fragen.", nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Osteopathie bei unspezifischen Kreuzschmerzen“ mit „unklar“.", nutzenQuelle: IGEL.osteopathie },
          // HeilM-RL WS (Quelle oben; aktuelle Fassung 62-492-3865 inhaltlich gleich): „Vorrangige Heilmittel: - KG - KG Gruppe“,
          // „bis zu 6x/VO“. Preis: X0601 KG Gruppe (2-5 Patienten) = 13,26 € × 6 = 79,56 € (Anlage 2, gültig ab 01.01.2026),
          // gerundet 80 €. Ab 1.1.2027: 13,64 € × 6 = 81,84 €, gerundet 82 €. Weitere Kassenleistung hinter kg_rezept (bleibt vorgewählt).
          { id: "kg_gruppe_rezept", name: "Krankengymnastik in der Gruppe auf Verordnung (2 bis 5 Personen, 6 Einheiten)", type: "kasse", price: 80, einzelpreis: 13.26, preis2027: 82, einzelpreis2027: 13.64, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Übungen in einer kleinen Gruppe"] },
          // HeilM-RL WS „Ergänzende Heilmittel: … Elektrotherapie“; „maximal ein … ergänzendes Heilmittel“. Preis: X1302 = 8,43 € × 6 =
          // 50,58 € (Anlage 2, gültig ab 01.01.2026), gerundet 51 €. Ab 1.1.2027: 8,67 € × 6 = 52,02 €, gerundet 52 €.
          { id: "elektro_rezept", zusatz: true, name: "Elektrotherapie zusätzlich auf Verordnung (6 Einheiten)", type: "kasse", price: 51, einzelpreis: 8.43, preis2027: 52, einzelpreis2027: 8.67, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Behandlung mit Strom über Elektroden auf der Haut"], kasseWenn: "Nur wenn die Elektrotherapie auf der Verordnung steht.", einordnung: "Je Verordnung höchstens ein ergänzendes Heilmittel, also Wärme oder Elektrotherapie." },
          // KV Sachsen, Preisliste Physiotherapie ab 01/2026 (https://www.kvsachsen.de/fileadmin/KV-Sachsen_Website/01_Praxen/Verordnungen/Heilmittel/251222_Preisliste_Physiotherapie_ab_01_2026_Blanko.pdf):
          // „Hausbesuch inkl. Wegegeld X9950 22,78 €“, in einer sozialen Einrichtung X9951 13,09 € je Person; gerundet 23 €.
          // Ab 1.1.2027: 23,42 € (X9951: 13,46 €), gerundet weiter 23 €.
          // HeilM-RL § 11: Hausbesuch nur, wenn die Patientin die Praxis aus medizinischen Gründen nicht aufsuchen kann.
          { id: "ph_hb", zusatz: true, name: "Behandlung als Hausbesuch auf Verordnung (je Besuch)", type: "kasse", price: 23, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Behandlung zu Hause oder im Heim"], kasseWenn: "Nur wenn der Hausbesuch auf der Verordnung steht.", einordnung: "In einer Einrichtung, z. B. im Pflegeheim, gilt ein eigener Betrag je Person." },
          // AOK, Handout Videobehandlung Physiotherapie (https://www.aok.de/gp/fileadmin/user_upload/Heilmittel/Physiotherapie/Handouts_Videobehandlung_Physio_BF.pdf):
          // erste Behandlung „immer als Präsenztermin“, X0521 „bis zur Hälfte der verordneten Behandlungseinheiten“, vom Verordner
          // ausschließbar. X0521 = X0501: zählt zu den verordneten Einheiten, kein zusätzlicher Betrag (wie ergo_video).
          { id: "ph_video", nurGkv: true, zusatz: true, name: "Einheiten per Video auf Verordnung (Videotherapie)", type: "kasse", price: 0, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Termin per Video von zu Hause"], kasseWenn: "Der erste Termin findet in der Praxis statt. Video nur, wenn Sie und die Praxis zustimmen und die Ärztin oder der Arzt Video nicht ausgeschlossen hat.", einordnung: "Bei Krankengymnastik bis zur Hälfte der Einheiten, bei Manueller Therapie eine Einheit." },
        ],
      },
      {
        id: "praevention",
        label: "Training und Prävention",
        bereich: "Prävention",
        options: [
          { id: "kgg_karte", name: "Gerätetraining unter Anleitung (10 Termine)", type: "igel", price: 150, benefits: ["Training an Geräten"], kasseWenn: "Gerätegestützte Krankengymnastik ist mit Verordnung Kassenleistung." },
          { id: "rueckenkurs", name: "Rückenkurs (8 Termine)", type: "igel", price: 120, benefits: ["in der Gruppe"], kasseWenn: "Krankenkassen bezuschussen zertifizierte Präventionskurse (§ 20 SGB V). Die Höhe legt jede Kasse fest." },
          // Leistungskatalog: therapieberufe-heilmittel-sportphysiotherapie (Selbstzahler)
          { id: "sportphysio", name: "Sportphysiotherapie (je Sitzung)", type: "igel", price: 60, benefits: ["Behandlung und Übungen für Sportlerinnen und Sportler"] },
        ],
      },
    ],
  },
  {
    id: "ergo",
    name: "Ergotherapie",
    kurz: "Ergotherapie-Praxis",
    beruf: "therapie",
    teaser: "Verordnung mit Zuzahlung, Folgeeinheiten, Hirnleistung",
    arztDativ: "Ihrer Ergotherapeutin oder Ihrem Ergotherapeuten",
    marketing: {
      headline: "Weiterbehandeln, wenn das Rezept endet: mit Preis statt Verlegenheit",
      problem: "Angehörige fragen, was die Behandlung ohne neues Rezept kostet. Eine schriftliche Übersicht beantwortet das, bevor die Behandlung weitergeht.",
      beispiel: "Ergotherapie auf Verordnung mit Zuzahlung, Folgeeinheiten und Hirnleistungstraining als Selbstzahler.",
    },
    anlaesse: [
      {
        id: "ergo_behandlung",
        label: "Ergotherapie",
        bereich: "Behandlung",
        options: [
          // Vier Behandlungen nach HeilM-RL §§ 36 bis 39 (Fundstelle bei ergo_gruppe), im Heilmittelkatalog je „bis zu 10x/VO“.
          // Vertragspreise je Einheit für Behandlungen ab 01.07.2026 (data/amtlich/heilmittel.json; Anlage 2, Fassung vom 29.06.2026):
          // X4102 motorisch-funktionell = 59,27 €, X4103 sensomotorisch-perzeptiv = 79,03 €, X4104 Hirnleistungstraining = 59,27 €,
          // X4105 psychisch-funktionell = 98,79 €. Zehn Einheiten: 592,70 €, 790,30 €, 592,70 € und 987,90 €, gerundet 593 €, 790 €,
          // 593 € und 988 €.
          // https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung/ambulante-leistungen/heilmittel/vertraege-125abs1/ergotherapie/20260629-vertrag-125-ergotherapie-anlage-2.pdf
          // Therapiezeit: Anlage 1, Lesefassung vom 16.03.2026: 30, 45, mindestens 30 und 60 Minuten. Vor- und Nachbereitung und
          // Dokumentation kommen hinzu und sind im Preis enthalten.
          // https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung/ambulante-leistungen/heilmittel/vertraege-125abs1/ergotherapie/20260316-ergotherapie-125-absatz-1-sgb-v-anlage-1-final.pdf
          // Die Kennung ergo_rezept bleibt bei der motorisch-funktionellen Behandlung: So bleiben gespeicherte Vorschläge, die Wahl des
          // Patienten und eigene Preise der Praxis gültig.
          { id: "ergo_rezept", name: "Motorisch-funktionelle Behandlung auf Verordnung (10 Einheiten)", type: "kasse", price: 593, einzelpreis: 59.27, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung, für Kinder ohne Zuzahlung", "Übungen für Beweglichkeit, Muskelkraft und Geschicklichkeit"], einordnung: "30 Minuten Therapiezeit je Einheit." },
          { id: "ergo_sensomotorisch", name: "Sensomotorisch-perzeptive Behandlung auf Verordnung (10 Einheiten)", type: "kasse", price: 790, einzelpreis: 79.03, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung, für Kinder ohne Zuzahlung", "Übungen für Wahrnehmung, Gleichgewicht und Bewegung"], einordnung: "45 Minuten Therapiezeit je Einheit." },
          { id: "ergo_hirnleistung", name: "Hirnleistungstraining auf Verordnung (10 Einheiten)", type: "kasse", price: 593, einzelpreis: 59.27, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung, für Kinder ohne Zuzahlung", "Übungen für Aufmerksamkeit, Gedächtnis und Orientierung"], einordnung: "Mindestens 30 Minuten Therapiezeit je Einheit." },
          { id: "ergo_psychisch", name: "Psychisch-funktionelle Behandlung auf Verordnung (10 Einheiten)", type: "kasse", price: 988, einzelpreis: 98.79, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung, für Kinder ohne Zuzahlung", "Hilfe bei Antrieb, Gefühlen und Tagesablauf"], einordnung: "60 Minuten Therapiezeit je Einheit." },
          // Videotherapie: X4122 bis X4125 (data/amtlich/heilmittel.json, Stand 29.06.2026; X4122 = X4102 = 59,27 €). KV
          // Baden-Württemberg (https://www.kvbawue.de/kvbw/aktuelles/news-artikel/heilmittelbehandlungen-per-video-jetzt-auch-in-der-ergotherapie-moeglich):
          // „Die Preise der telemedizinischen Leistungen im Bereich Ergotherapie sind dieselben wie bei der Behandlung in Präsenz.
          // Der erste Termin einer Ergotherapie erfordert immer eine Präsenzbehandlung.“ Nicht per Video: thermische Leistungen,
          // temporäre Schiene, verordnete Hausbesuche. Zählt zu den verordneten Einheiten: kein zusätzlicher Betrag (Preis 0).
          { id: "ergo_video", nurGkv: true, zusatz: true, name: "Einheiten per Video auf Verordnung (Videotherapie)", type: "kasse", price: 0, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung, für Kinder ohne Zuzahlung", "Termin per Video von zu Hause"], kasseWenn: "Der erste Termin findet in der Praxis statt. Video nur, wenn Sie und die Praxis zustimmen und die Ärztin oder der Arzt Video nicht ausgeschlossen hat.", einordnung: "Nicht für Wärme- oder Kälteanwendungen, Schienen und verordnete Hausbesuche." },
          { id: "ergo_selbst", zusatz: true, name: "Weitere Einheiten als Selbstzahler (je Einheit)", type: "igel", price: 55, benefits: ["ohne Unterbrechung weiterbehandeln"], kasseWenn: "Mit neuer Verordnung wieder Kassenleistung." },
          // „ohne Verordnung“ im Namen: So ist die Selbstzahlerleistung nicht mit der Kassenleistung ergo_hirnleistung zu verwechseln.
          { id: "hirnleistung", zusatz: true, name: "Hirnleistungstraining ohne Verordnung (10 Einheiten)", type: "igel", price: 450, benefits: ["Gedächtnis und Konzentration üben"], kasseWenn: "Mit Verordnung Kassenleistung." },
          // HeilM-RL (https://www.g-ba.de/downloads/62-492-2324/HeilM-RL_2020-10-15_iK-2021-01-01.pdf; Fassung 62-492-3865 inhaltlich
          // gleich) § 36 Abs. 4: „Die Behandlung kann als Einzel- oder Gruppenbehandlung verordnet werden.“ Preis: X4209 (3-6 Patienten)
          // = 20,75 € × 10 = 207,50 € (data/amtlich/heilmittel.json, Stand 29.06.2026), gerundet 208 €. Hinter den vier Einzelbehandlungen.
          // Der Betrag gilt nur für die motorisch-funktionelle Behandlung: X4210 und X4211 = 27,66 €, X4212 = 48,41 € je Einheit.
          { id: "ergo_gruppe", name: "Ergotherapie in der Gruppe auf Verordnung (3 bis 6 Personen, 10 Einheiten)", type: "kasse", price: 208, einzelpreis: 20.75, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung, für Kinder ohne Zuzahlung", "Behandlung in einer kleinen Gruppe"], einordnung: "Betrag für die motorisch-funktionelle Behandlung in der Gruppe. Für andere Behandlungen in der Gruppe gilt ein anderer Betrag." },
          // HeilM-RL: „Thermotherapie (Wärme- oder Kältetherapie) nach § 24 ist zusätzlich zu einer motorisch-funktionellen oder
          // sensomotorisch-perzeptiven Behandlung als ergänzendes Heilmittel“ verordnungsfähig; nicht per Video (KV BW, Quelle bei
          // ergo_video). Preis: X4301 = 8,86 € × 10 = 88,60 €, gerundet 89 €.
          { id: "ergo_thermisch", zusatz: true, name: "Wärme- oder Kälteanwendung zusätzlich auf Verordnung (thermische Anwendung, 10 Einheiten)", type: "kasse", price: 89, einzelpreis: 8.86, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung, für Kinder ohne Zuzahlung", "nur zusammen mit motorisch-funktioneller oder sensomotorisch-perzeptiver Behandlung"], kasseWenn: "Nur wenn die Wärme- oder Kälteanwendung auf der Verordnung steht.", einordnung: "Nicht per Video." },
          // HeilM-RL: temporäre ergotherapeutische Schienen „können … zusammen mit dem Heilmittel auf demselben Vordruck“ verordnet
          // werden. X4405 (bis 400 €) und X4406 (nach Kostenvoranschlag) ohne festen Betrag: ohneBetrag.
          // Keine Zuzahlung, deshalb hier kein `zuzahlung`: Vertrag Ergotherapie nach § 125 Abs. 1 SGB V, § 8 Abs. 1 (https://www.aok.de/gp/fileadmin/user_upload/Heilmittel/Ergotherapie/20260316_Ergotherapie_125_Vertrag_Lesefassung.pdf):
          // „Eine Zuzahlung für die ergotherapeutische Schiene sowie für die Übermittlung des Therapieberichts wird nicht erhoben.“
          // Ebenso Anlage 2, Teil B Abs. 4: „Auf die ergotherapeutische temporäre Schiene (X4405, X4406) … werden keine Zuzahlungen
          // erhoben.“ (https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung_1/ambulante_leistungen/heilmittel/vertraege_125abs1/ergotherapie/20260629_Vertrag_125_Ergotherapie_Anlage_2.pdf)
          {
            id: "ergo_schiene", zusatz: true, name: "Schiene für die Behandlung auf Verordnung (temporäre ergotherapeutische Schiene)", type: "kasse", price: 0,
            benefits: ["Kassenleistung ohne gesetzliche Zuzahlung", "Schiene zum Lagern oder Unterstützen, in der Praxis angepasst"],
            kasseWenn: "Nur wenn die Schiene auf der Verordnung steht.", einordnung: "Nur zusammen mit motorisch-funktioneller oder sensomotorisch-perzeptiver Behandlung. Nicht per Video.",
            // Kassenleistung ohne Betrag: Der Satz nennt Leistung und Kassenregel (keine Zuzahlung für die Schiene).
            ohneBetrag: "Eine Schiene für die Behandlung kann mit auf der Verordnung stehen. Dann ist sie Kassenleistung, und Sie zahlen für die Schiene keine gesetzliche Zuzahlung. Die Kosten hängen von der Schiene ab, deshalb steht hier kein Betrag.",
            ohneBetragPkv: "Eine Schiene für die Behandlung kann mit auf der Verordnung stehen. Die Kosten hängen von der Schiene ab. Ihre Praxis nennt sie einzeln, deshalb steht hier kein Betrag.",
          },
        ],
        // HeilM-RL § 13 Abs. 2 Buchst. g: Auf der Verordnung steht das „Heilmittel gemäß dem Katalog“, § 10: Heilmittel können „als Einzel-
        // oder Gruppentherapie verordnet werden“. § 13a: Bei der Blankoverordnung (§ 125a SGB V, in der Ergotherapie seit 01.04.2024)
        // wählt die Therapeutin oder der Therapeut das Heilmittel. Die Preise für eine Einzelbehandlung sind bis auf 1 Cent dieselben:
        // 19,76 € je 15 Minuten, Vor- und Nachbereitung mitgezählt (3 × 19,76 € = 59,28 €).
        // Analyse des ergotherapeutischen Bedarfs: X4002 = 43,16 €, bei der Blankoverordnung 49,65 €; 10 % davon sind 4,32 € und 4,97 €.
        // Sie ist „je Verordnungsfall bei Therapiebeginn im Rahmen der ersten Verordnung einmal zusätzlich ohne gesonderte Verordnung
        // abrechenbar“. Keine Zusatz-Option: „Auf Wunsch zusätzlich“ (so heißen Zusätze in der App) träfe nicht zu.
        // https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung/ambulante-leistungen/heilmittel/vertraege-nach-125a/ergo/20260629-vertrag-125a-ergotherapie-anlage-2.pdf
        // Die Sätze 2 und 3 gelten nur für gesetzlich Versicherte und nennen die Kasse: Bei Privatversicherten steht dort der Tarif-Hinweis.
        notes: [
          "Welche Behandlung es ist und ob sie allein oder in der Gruppe stattfindet, steht auf der Verordnung.",
          "Bei einer Blankoverordnung wählt Ihre Praxis die Behandlung aus. Auch dann zahlt die Kasse.",
          "Bei der ersten Verordnung kann einmal die Analyse des Bedarfs dazukommen (Gespräch über Ziele und Therapieplan). Sie ist in den Beträgen nicht enthalten. Die Kasse zahlt sie, Ihre gesetzliche Zuzahlung dafür: ca. 4 bis 5 €, für Kinder nichts.",
        ],
      },
    ],
  },
  {
    id: "logo",
    name: "Logopädie",
    kurz: "Logopädie-Praxis",
    beruf: "therapie",
    teaser: "Sprachtherapie auf Rezept, Stimmtraining",
    arztDativ: "Ihrer Logopädin oder Ihrem Logopäden",
    marketing: {
      headline: "Sprachtherapie auf Rezept und Stimmtraining für Berufe: beides klar erklärt",
      problem: "Eltern und Berufstätige fragen, was die Kasse zahlt. Stimmtraining ohne Diagnose ist Selbstzahlerleistung.",
      beispiel: "Therapie auf Verordnung (für Kinder ohne Zuzahlung), Stimmtraining für Sprechberufe mit Preis.",
    },
    anlaesse: [
      {
        id: "sprache",
        label: "Sprach-, Sprech- oder Stimmtherapie",
        bereich: "Behandlung",
        options: [
          // Einzeltherapie in drei Längen: HeilM-RL (Fundstelle bei ergo_gruppe) § 30 Abs. 2 „als 30-, 45- und 60-minütige Behandlung …
          // verordnungsfähig“, im Heilmittelkatalog „bis zu 10x/VO“ (SP4 bis SP6 „bis zu 20x/VO“).
          // Vertragspreise je Einheit für Behandlungen ab 01.07.2026 (data/amtlich/heilmittel.json; Anlage 2, Fassung vom 12.02.2026):
          // 33102 (30 Minuten) = 57,06 €, 33103 (45 Minuten) = 76,06 €, 33104 (60 Minuten) = 95,10 €. Zehn Einheiten: 570,60 €, 760,60 €
          // und 951,00 €, gerundet 571 €, 761 € und 951 €. Vor- und Nachbereitung und Dokumentation (15 Minuten) sind im Preis enthalten.
          // https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung/ambulante-leistungen/heilmittel/vertraege-125abs1/sssst/anlagen/20260212-vertrag-125-sssst-anlage-2-verguetungsvereinbarung.pdf
          // 30 Minuten stehen zuerst: „Sind keine Minutenangaben vorhanden, dann gelten 30 Minuten als verordnet.“ (Anlage 3a, Fassung vom
          // 02.03.2026, Buchst. g1)
          // https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung/ambulante-leistungen/heilmittel/vertraege-125abs1/sssst/anlagen/20260501-sssst-anlage-3a-notwendige-angaben-auf-der-heilmittelverordnung.pdf
          // Die Kennung logo_rezept bleibt bei den 30 Minuten: So bleiben gespeicherte Vorschläge, die Wahl des Patienten und eigene Preise
          // der Praxis gültig.
          { id: "logo_rezept", name: "Logopädie auf Verordnung (10 Einheiten à 30 Minuten)", type: "kasse", price: 571, einzelpreis: 57.06, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung, für Kinder ohne Zuzahlung"] },
          { id: "logo_45", name: "Logopädie auf Verordnung (10 Einheiten à 45 Minuten)", type: "kasse", price: 761, einzelpreis: 76.06, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung, für Kinder ohne Zuzahlung"] },
          { id: "logo_60", name: "Logopädie auf Verordnung (10 Einheiten à 60 Minuten)", type: "kasse", price: 951, einzelpreis: 95.1, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung, für Kinder ohne Zuzahlung"] },
          // Videotherapie: 33122/33123 (telemedizinisch, 33123 = 33103 = 76,06 €, data/amtlich/heilmittel.json, gültig ab
          // 01.07.2026). AOK, Übergangsvereinbarung Stimm-, Sprech-, Sprach- und Schlucktherapie vom 01.09.2022, § 7a
          // (https://www.aok.de/gp/fileadmin/user_upload/Heilmittel/Stimm-_Sprech_und_Sprachtherapie/Uebergangsvereinbarung_Stimm__Sprech_Sprach_Schlucktherapie.PDF):
          // „Telemedizinische Leistungen können nur im gegenseitigen Einverständnis … schriftlich vereinbart werden.“ und „muss die
          // erste Therapieeinheit in Präsenz abgegeben werden. Dies gilt auch für die Erst- und Bedarfsdiagnostik“. Ausgeschlossen
          // (§ 7a Abs. 4): Aspirationsgefahr, Tonlosigkeit, nicht ausgeglichene Hörminderung, stark schwankende Beschwerden, Kinder
          // unter 4 und Kinder unter 14, die in ihrer Fördereinrichtung behandelt werden; deshalb nicht bei „logo_schlucken“.
          // Zählt zu den verordneten Einheiten: kein zusätzlicher Betrag (Preis 0). Vor Übernahme neuer Fassungen mit dem
          // aktuellen Vertrag abgleichen.
          { id: "logo_video", nurGkv: true, zusatz: true, name: "Einheiten per Video auf Verordnung (Videotherapie)", type: "kasse", price: 0, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Termin per Video von zu Hause"], kasseWenn: "Die erste Einheit und die Diagnostik finden in der Praxis statt. Video nur, wenn Sie und die Praxis schriftlich zustimmen.", einordnung: "Nicht bei Gefahr des Verschluckens, Tonlosigkeit, nicht ausgeglichener Hörminderung, stark schwankenden Beschwerden, bei Kindern unter 4 und bei Kindern unter 14, die in ihrer Fördereinrichtung behandelt werden." },
          { id: "stimmtraining", zusatz: true, name: "Stimmtraining für Sprechberufe (5 Einheiten)", type: "igel", price: 300, benefits: ["für Lehrkräfte, Vortragende, Callcenter"], nutzen: "Training ohne Krankheitswert, keine Kassenleistung." },
          // 39901 Hausbesuch, Einsatzpauschale inkl. Wegegeld = 23,06 € je Besuch (data/amtlich/heilmittel.json, gültig ab 01.07.2026),
          // gerundet 23 €, wie logo/lo_schluck_hb. HeilM-RL § 11: nur bei ärztlich verordnetem Hausbesuch; nicht per Video (§ 7a).
          { id: "logo_hb", zusatz: true, name: "Behandlung als Hausbesuch auf Verordnung (je Besuch)", type: "kasse", price: 23, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung, für Kinder ohne Zuzahlung", "Behandlung zu Hause oder im Heim"], kasseWenn: "Nur wenn die Ärztin oder der Arzt den Hausbesuch auf der Verordnung angekreuzt hat.", einordnung: "Nicht per Video." },
          // HeilM-RL: „Ferner ist eine Verordnung als Gruppentherapie als 45- und 90-minütige Behandlung möglich.“ (SP1 „bis zu
          // 10x/VO“). Preis: 33222 Gruppe 3-5 Patienten, 45 Minuten = 34,24 € × 10 = 342,40 € (data/amtlich/heilmittel.json, gültig
          // ab 01.07.2026), gerundet 342 €. Hinter den drei Einzeltherapien.
          { id: "logo_gruppe", name: "Logopädie in der Gruppe auf Verordnung (3 bis 5 Personen, 10 Einheiten à 45 Minuten)", type: "kasse", price: 342, einzelpreis: 34.24, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung, für Kinder ohne Zuzahlung", "Therapie in einer kleinen Gruppe"] },
        ],
        // Auf der Verordnung steht beides: „Das „Heilmittel“ setzt sich zusammen aus Art der Therapie, Therapiezeit und Einzel- oder
        // Gruppentherapie.“ (Anlage 3a, Buchst. g1, Fundstelle bei logo_rezept)
        // Eine Blankoverordnung gibt es in der Logopädie nicht: „Derzeit gibt es für die Heilmittelbereiche
        // „Physiotherapie“ und „Ergotherapie“ Verträge nach § 125a SGB V“ (GKV-Spitzenverband, nachgelesen am 31.12.2026)
        // https://www.gkv-spitzenverband.de/krankenversicherung/bmg-berichte-blankoverordnung-36872.html
        // Erstdiagnostik: 33010 = 120,86 €, 10 % davon sind 12,09 €. Anlage 1 (Fassung vom 02.03.2026), Teil 2 Nr. 1.1: Sie „erfolgt vor
        // Beginn der ersten Therapieeinheit im Rahmen der ersten Verordnung eines Verordnungsfalles einmal ohne gesonderte ärztliche
        // Verordnung. Erstdiagnostik und Therapie erfolgen nicht am selben Tag.“ Keine Zusatz-Option, wie die Analyse bei ergo_behandlung.
        // https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung/ambulante-leistungen/heilmittel/vertraege-125abs1/sssst/anlagen/20260701-sssst-vertrag-125-anlage-1.pdf
        // Satz 2 nennt die Kasse: Bei Privatversicherten steht dort der Tarif-Hinweis.
        notes: [
          "Wie lange eine Einheit dauert und ob sie allein oder in der Gruppe stattfindet, steht auf der Verordnung.",
          "Bei der ersten Verordnung kommt vor der ersten Einheit einmal die Erstdiagnostik dazu (Untersuchung, 60 Minuten, an einem eigenen Tag). Sie ist in den Beträgen nicht enthalten. Die Kasse zahlt sie, Ihre gesetzliche Zuzahlung dafür: ca. 12 €, für Kinder nichts.",
        ],
      },
    ],
  },
  {
    id: "podo",
    name: "Podologie",
    kurz: "Podologie-Praxis",
    beruf: "therapie",
    teaser: "Diabetischer Fuß auf Rezept, Fußpflege privat",
    arztDativ: "Ihrer Podologin oder Ihrem Podologen",
    marketing: {
      headline: "Diabetischer Fuß auf Rezept, Fußpflege privat: ohne Diskussion am Tresen",
      problem: "Ob podologische Behandlung Kassenleistung ist, hängt an der Diagnose. Das ist für Patienten schwer zu erkennen.",
      beispiel: "Podologische Therapie auf Verordnung mit Zuzahlung, medizinische Fußpflege ohne Verordnung mit Preis.",
    },
    anlaesse: [
      {
        id: "fuss",
        label: "Fußbehandlung",
        bereich: "Behandlung",
        options: [
          // Klein und groß nach Vertragspreis (data/amtlich/heilmittel.json, Preise für Behandlungen ab 01.07.2026): 78010 „Podologische
          // Behandlung (klein)“ = 36,10 €, 78020 „Podologische Behandlung (groß)“ = 51,92 €, dazu vor jeder Behandlung 78030
          // „Podologische Befundung“ = 3,57 €. Je Verordnung bis zu 6 Behandlungen (Heilmittelkatalog, Diagnosegruppen DF, NF, QF):
          // klein 6 × 39,67 € = 238,02 €, groß 6 × 55,49 € = 332,94 €, gerundet 238 € und 333 €.
          // Welche gilt: Vertrag nach § 125 Abs. 1 SGB V, Anlage 1a (Fassung vom 17.06.2024), Teil 1 Nr. 4: „Die „Podologische Behandlung
          // (klein)“ umfasst alle podologischen Leistungen mit einer Therapiezeit von bis zu 20 Minuten. Bei Podologischen
          // Komplexbehandlungen mit einer Therapiezeit von mehr als 20 Minuten kann die Leistung „Podologische Behandlung (groß)“
          // abgerechnet werden.“ Die Befundung gibt es „im Vorfeld jeder Behandlung“ (Teil 2 Nr. 4.2).
          // https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung/ambulante-leistungen/heilmittel/vertraege-125abs1/podologie/20240725-anlage-1a-leistungsbeschreibung-lesefassung-b.pdf
          // „Die Therapiezeit wird bei einer verordneten podologischen Komplexbehandlung vom Leistungserbringer ermittelt.“
          // (Fragen-Antworten-Katalog, Stand 24.05.2023, Nr. 24)
          // https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung/ambulante-leistungen/heilmittel/vertraege-125abs1/podologie/20230524-podologie-fak-bf.pdf
          // Nicht enthalten: die einmalige Eingangsbefundung (78040 = 23,11 €, Teil 2 Nr. 4.1), die es beim ersten Mal statt der Befundung gibt.
          // Die Kennung podo_rezept bleibt bei der kleinen Behandlung: So bleiben gespeicherte Vorschläge, die Wahl des Patienten und
          // eigene Preise der Praxis gültig.
          { id: "podo_rezept", name: "Kleine podologische Behandlung auf Verordnung (6 Behandlungen)", type: "kasse", price: 238, einzelpreis: 39.67, zuzahlung: true, benefits: ["Kassenleistung, z. B. bei diabetischem Fußsyndrom", "Hornhaut, Nägel oder beides", "Mit Prüfung der Füße vor jeder Behandlung (Befundung)"], einordnung: "Bis 20 Minuten Therapiezeit je Behandlung." },
          { id: "podo_gross", name: "Große podologische Behandlung auf Verordnung (6 Behandlungen)", type: "kasse", price: 333, einzelpreis: 55.49, zuzahlung: true, benefits: ["Kassenleistung, z. B. bei diabetischem Fußsyndrom", "Hornhaut und Nägel zusammen", "Mit Prüfung der Füße vor jeder Behandlung (Befundung)"], kasseWenn: "Nur wenn die Komplexbehandlung (Hornhaut und Nägel) auf der Verordnung steht.", einordnung: "Mehr als 20 Minuten Therapiezeit je Behandlung." },
          // Hausbesuch: 79933 „Hausbesuch, ärztlich verordnet, inkl. Wegegeld“ = 25,54 € (im Heim 79934 = 16,66 €;
          // data/amtlich/heilmittel.json, Preise für Behandlungen ab 01.07.2026), gerundet 26 €. HeilM-RL § 11 Abs. 1
          // (https://www.g-ba.de/downloads/62-492-2324/HeilM-RL_2020-10-15_iK-2021-01-01.pdf): „Die Verordnung eines Hausbesuchs ist
          // nur dann zulässig, wenn die Patientin oder der Patient aus medizinischen Gründen die Therapeutin oder den Therapeuten
          // nicht aufsuchen kann …“. Auf derselben Verordnung: Zuzahlung ohne zweite Pauschale ("heilmittelZusatz").
          { id: "podo_hb", zusatz: true, name: "Podologische Behandlung als Hausbesuch auf Verordnung (je Besuch)", type: "kasse", price: 26, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Behandlung zu Hause oder im Heim"], kasseWenn: "Nur wenn der Hausbesuch auf der Verordnung steht.", einordnung: "Nicht zur Fußpflege ohne Verordnung." },
          { id: "fusspflege", name: "Medizinische Fußpflege ohne Verordnung (je Behandlung)", type: "igel", price: 35, benefits: ["Nägel, Hornhaut, Hühneraugen"], kasseWenn: "Bei diabetischem Fußsyndrom und einigen weiteren Diagnosen mit Verordnung Kassenleistung." },
        ],
        notes: ["Ob klein oder groß, richtet sich nach der Verordnung und der Therapiezeit (ohne Vor- und Nachbereitung). Die Therapiezeit ermittelt Ihre Praxis."],
      },
    ],
  },
  {
    id: "hebamme",
    name: "Hebammenhilfe",
    kurz: "Hebammenpraxis",
    beruf: "therapie",
    gruppe: "versorgung",
    teaser: "Kurse auf Kasse, Partnergebühr, Zusatzangebote",
    arztDativ: "Ihrer Hebamme",
    marketing: {
      headline: "Was die Kasse in Schwangerschaft und Wochenbett zahlt, und was nicht",
      problem: "Werdende Eltern fragen nach Kursen, Partnergebühr und Zusatzangeboten. Die Antworten wiederholen sich bei jeder Familie.",
      beispiel: "Geburtsvorbereitung und Wochenbett auf Kasse, Partnergebühr und Babymassage mit Hinweis auf Zuschüsse.",
    },
    anlaesse: [
      {
        id: "geburt",
        geschlecht: "W",
        label: "Geburtsvorbereitung und Wochenbett",
        bereich: "Begleitung",
        options: [
          { id: "gv_kurs", name: "Geburtsvorbereitungskurs und Wochenbettbetreuung", type: "kasse", price: 0, benefits: ["Kassenleistung für die Schwangere"] },
          { id: "partner", zusatz: true, name: "Partnergebühr für den Geburtsvorbereitungskurs", type: "igel", price: 90, benefits: ["Begleitperson nimmt teil"], kasseWenn: "Manche Krankenkassen erstatten die Partnergebühr; bitte nachfragen." },
          { id: "babymassage", zusatz: true, name: "Babymassage-Kurs", type: "igel", price: 90, benefits: ["in der Gruppe, mehrere Termine"], kasseWenn: "Einige Kassen bezuschussen Kurse rund um die Geburt." },
          { id: "akupunktur_geburt", zusatz: true, name: "Akupunktur zur Geburtsvorbereitung (je Sitzung)", type: "igel", price: 25, benefits: ["ab der 36. Woche"], nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Akupunktur in der Schwangerschaft“ mit „unklar“.", nutzenQuelle: IGEL.akupunkturSchwangerschaft },
        ],
      },
    ],
  },
  {
    id: "pflege",
    name: "Ambulante Pflege",
    kurz: "Pflegedienst",
    beruf: "therapie",
    gruppe: "versorgung",
    teaser: "Pflegesachleistung, Entlastungsbetrag, Privatleistungen",
    arztDativ: "Ihrem Pflegedienst",
    marketing: {
      headline: "Was die Pflegekasse zahlt und was darüber hinaus kostet, für Angehörige verständlich",
      problem: "Angehörige verstehen Pflegegrade, Sachleistungsbeträge und Entlastungsbetrag kaum. Unklare Rechnungen kosten Vertrauen.",
      beispiel: "Pflegesachleistung nach Pflegegrad, Behandlungspflege auf Verordnung, zusätzliche Stunden mit Preis und Hinweis auf den Entlastungsbetrag.",
    },
    anlaesse: [
      {
        id: "pflegeplan",
        label: "Pflege und Betreuung zu Hause",
        bereich: "Pflege",
        options: [
          { id: "sachleistung", name: "Pflegesachleistungen nach Pflegegrad", type: "kasse", price: 0, benefits: ["Pflegekasse zahlt bis zum Höchstbetrag des Pflegegrads"] },
          { id: "behandlungspflege", name: "Behandlungspflege auf ärztliche Verordnung (z. B. Medikamente, Verbände)", type: "kasse", price: 0, benefits: ["Krankenkasse zahlt"] },
          { id: "betreuung_privat", zusatz: true, name: "Zusätzliche Betreuung über den Höchstbetrag hinaus (je Stunde)", type: "igel", price: 40, benefits: ["Begleitung, Gesellschaft, Entlastung der Angehörigen"], kasseWenn: "Der Entlastungsbetrag der Pflegekasse kann dafür eingesetzt werden." },
          { id: "hauswirtschaft", zusatz: true, name: "Hauswirtschaftliche Hilfe privat (je Stunde)", type: "igel", price: 35, benefits: ["Einkauf, Wäsche, Reinigung"], kasseWenn: "Der Entlastungsbetrag der Pflegekasse kann dafür eingesetzt werden." },
        ],
      },
    ],
  },
  {
    id: "apotheke",
    name: "Apotheke",
    kurz: "Apotheke",
    beruf: "therapie",
    gruppe: "versorgung",
    teaser: "Rezept mit Zuzahlung, Medikationsberatung, Selbstmedikation",
    arztDativ: "Ihrer Apotheke",
    marketing: {
      headline: "Zuzahlung, Medikationsberatung, Selbstmedikation: Kunden sehen, was sie zahlen",
      problem: "Kunden kennen ihren Anspruch auf pharmazeutische Dienstleistungen kaum und wundern sich über Zuzahlungen.",
      beispiel: "Arzneimittel auf Rezept mit gesetzlicher Zuzahlung, Medikationsberatung als Kassenleistung bei vielen Medikamenten, Messungen als Selbstzahler.",
    },
    anlaesse: [
      {
        id: "rezept",
        label: "Arzneimittel und Beratung",
        bereich: "Arzneimittel",
        options: [
          { id: "rx_kasse", name: "Arzneimittel auf Kassenrezept (je Packung)", type: "kasse", price: 40, zuzahlung: "arzneimittel", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung"] },
          { id: "medikationsberatung", name: "Erweiterte Medikationsberatung bei Polymedikation", type: "kasse", price: 0, benefits: ["Kassenleistung bei dauerhaft mindestens fünf Wirkstoffen"] },
          { id: "otc", zusatz: true, name: "Rezeptfreies Präparat zur Selbstmedikation", type: "igel", price: 12, ohneErstattung: true, benefits: ["mit Beratung in der Apotheke"] },
          { id: "messung", zusatz: true, name: "Blutzucker- oder Cholesterinmessung", type: "igel", price: 8, ohneErstattung: true, benefits: ["Ergebnis in wenigen Minuten"], nutzen: "Ersetzt keine ärztliche Untersuchung." },
        ],
      },
    ],
  },
  {
    id: "hoerakustik",
    name: "Hörakustik",
    kurz: "Hörakustik",
    beruf: "therapie",
    gruppe: "versorgung",
    teaser: "Hörgerät ohne Aufzahlung oder mit Mehrkosten",
    arztDativ: "Ihrer Hörakustikerin oder Ihrem Hörakustiker",
    marketing: {
      headline: "Hörgerät ohne Aufzahlung oder höherwertig: die Differenz offen zeigen",
      problem: "Kunden fragen, wie viel die Kasse übernimmt und was ein höherwertiges Gerät wirklich zusätzlich kostet. Die Erklärung des Festbetrags braucht Zeit.",
      beispiel: "Aufzahlungsfreies Kassengerät immer zuerst, höherwertige Geräte mit Kassenanteil und Eigenanteil.",
    },
    anlaesse: [
      {
        id: "hoergeraet",
        label: "Hörgeräteversorgung",
        bereich: "Hörgeräte",
        options: [
          { id: "hg_kasse", name: "Hörgerät ohne Aufzahlung (je Ohr)", type: "kasse", price: 750, zuzahlung: "hilfsmittel", benefits: ["Kassenversorgung ohne Aufzahlung", "gesetzliche Zuzahlung"] },
          { id: "hg_plus", name: "Höherwertiges Hörgerät (je Ohr)", type: "igel", price: 1650, kasseAnteil: 750, zuzahlung: "hilfsmittel", benefits: ["z. B. Akku, Bluetooth, weitere Hörprogramme"] },
        ],
        notes: ["Ein aufzahlungsfreies Gerät muss immer angeboten werden; die Mehrkosten eines anderen Geräts tragen Sie nur, wenn Sie es ausdrücklich wählen."],
      },
    ],
  },
  {
    id: "optik",
    name: "Augenoptik",
    kurz: "Augenoptik",
    beruf: "therapie",
    gruppe: "versorgung",
    teaser: "Kassenzuschuss für Gläser, Gleitsicht, Zusatzoptionen",
    arztDativ: "Ihrer Augenoptikerin oder Ihrem Augenoptiker",
    marketing: {
      headline: "Wann die Kasse Brillengläser bezuschusst, und was Extras kosten",
      problem: "Kunden fragen, ob ihnen ein Kassenzuschuss zusteht, und wollen Zusatzoptionen einordnen können.",
      beispiel: "Hinweis auf den Kassenzuschuss für Kinder und bei starker Sehschwäche, Gleitsicht und Extras mit Preis.",
    },
    anlaesse: [
      {
        id: "brille",
        label: "Neue Brille",
        bereich: "Brille",
        options: [
          { id: "einstaerke", name: "Einstärkenbrille (Gläser und Fassung)", type: "igel", price: 180, benefits: ["für Ferne oder Nähe"], kasseWenn: "Für Kinder und Jugendliche sowie bei starker Sehschwäche zahlt die Kasse die Gläser bis zum Festbetrag; die Fassung zahlen alle selbst." },
          { id: "gleitsicht", name: "Gleitsichtbrille", type: "igel", price: 600, benefits: ["Ferne und Nähe in einem Glas"] },
          { id: "blaufilter", name: "Zusätzlicher Blaulichtfilter", type: "igel", price: 60, benefits: ["Beschichtung der Gläser"] },
        ],
      },
    ],
  },
  {
    id: "sanitaetshaus",
    name: "Sanitätshaus und Orthopädietechnik",
    kurz: "Sanitätshaus",
    beruf: "therapie",
    gruppe: "versorgung",
    teaser: "Einlagen, Kompression: Festbetrag plus Aufzahlung",
    arztDativ: "Ihrem Sanitätshaus",
    marketing: {
      headline: "Festbetrag, Zuzahlung, Aufzahlung: Hilfsmittel ohne Missverständnisse",
      problem: "Bei Einlagen und Kompressionsstrümpfen verwechseln Kunden gesetzliche Zuzahlung und freiwillige Aufzahlung. Das führt zu Diskussionen an der Kasse.",
      beispiel: "Versorgung auf Verordnung mit gesetzlicher Zuzahlung, Komfortvarianten mit Kassenanteil und klarer Aufzahlung.",
    },
    anlaesse: [
      {
        id: "einlagen",
        label: "Einlagen",
        bereich: "Hilfsmittel",
        options: [
          { id: "einlage_kasse", name: "Einlagen auf Verordnung", type: "kasse", price: 80, zuzahlung: "hilfsmittel", benefits: ["Kassenversorgung mit gesetzlicher Zuzahlung"] },
          { id: "einlage_komfort", name: "Einlagen mit Komfortausstattung", type: "igel", price: 140, kasseAnteil: 80, zuzahlung: "hilfsmittel", benefits: ["z. B. für Sportschuhe oder besonders dünn"] },
        ],
      },
      {
        id: "kompression",
        label: "Kompressionsstrümpfe",
        bereich: "Hilfsmittel",
        options: [
          { id: "kompr_kasse", name: "Kompressionsstrümpfe auf Verordnung", type: "kasse", price: 90, zuzahlung: "hilfsmittel", benefits: ["Kassenversorgung mit gesetzlicher Zuzahlung"] },
          { id: "kompr_mode", name: "Kompressionsstrümpfe in Modefarbe oder mit Muster", type: "igel", price: 120, kasseAnteil: 90, zuzahlung: "hilfsmittel", benefits: ["gleiche Kompressionsklasse, andere Farbe oder Muster"] },
        ],
      },
    ],
  },
  {
    id: "heilpraktiker",
    name: "Heilpraktik und Naturheilkunde",
    kurz: "Heilpraktiker-Praxis",
    beruf: "therapie",
    gruppe: "versorgung",
    teaser: "Privatleistungen, Erstattung durch Zusatzversicherung",
    arztDativ: "Ihrer Heilpraktikerin oder Ihrem Heilpraktiker",
    marketing: {
      headline: "Privat und transparent: Preise vorab, Erstattung klar benannt",
      problem: "Heilpraktiker-Leistungen zahlt die gesetzliche Krankenkasse nicht. Patienten wollen vorher wissen, was es kostet und was ihre Zusatzversicherung erstattet.",
      beispiel: "Jede Leistung mit Preis und Hinweis auf Erstattung durch Zusatzversicherungen.",
    },
    anlaesse: [
      {
        id: "naturheil",
        label: "Naturheilkundliche Behandlung",
        bereich: "Behandlung",
        options: [
          { id: "hp_anamnese", name: "Ausführliche Erstanamnese", type: "igel", price: 80, benefits: ["etwa 60 Minuten"], kasseWenn: "Gesetzliche Kassen zahlen nicht. Manche privaten Zusatzversicherungen für Heilpraktiker erstatten einen Teil. Bitte vorher dort fragen." },
          { id: "hp_akupunktur", name: "Akupunktur (je Sitzung)", type: "igel", price: 50, benefits: ["etwa 30 Minuten"], kasseWenn: "Manche privaten Zusatzversicherungen erstatten einen Teil. Bitte vorher dort fragen." },
          { id: "hp_verfahren", name: "Weitere naturheilkundliche Verfahren (je Sitzung)", type: "igel", price: 60, benefits: ["nach Absprache"], nutzen: NUTZEN_FRAGEN },
        ],
      },
    ],
  },
  {
    id: "klinik",
    name: "Klinik und Krankenhaus (Wahlleistungen)",
    kurz: "Klinik",
    beruf: "therapie",
    gruppe: "versorgung",
    teaser: "Ein- oder Zweibettzimmer, Wahlarzt, Zuzahlung",
    arztDativ: "Ihrer Klinik",
    marketing: {
      headline: "Wahlleistungen vor der Aufnahme klären, nicht am Krankenbett",
      problem: "Patienten entscheiden über Einbettzimmer und Wahlarzt oft unter Zeitdruck bei der Aufnahme und erleben danach Überraschungen auf der Rechnung.",
      beispiel: "Allgemeine Krankenhausleistung mit gesetzlicher Zuzahlung, Wahlleistungen mit Preis je Tag und Hinweis auf Zusatzversicherungen, vorab per Link.",
    },
    anlaesse: [
      {
        id: "aufenthalt",
        label: "Stationärer Aufenthalt",
        bereich: "Aufnahme",
        options: [
          { id: "allgemein", name: "Allgemeine Krankenhausleistung", type: "kasse", price: 0, benefits: ["Kassenleistung: allgemeine Krankenhausleistungen nach § 2 Abs. 2 KHEntgG", "gesetzliche Zuzahlung je Tag, höchstens 28 Tage im Jahr"] },
          { id: "zweibett", zusatz: true, name: "Zweibettzimmer (je Tag)", type: "igel", price: 60, benefits: ["Zimmer mit zwei Betten"], kasseWenn: "Manche privaten Zusatzversicherungen übernehmen das. Bitte vorher dort fragen." },
          { id: "einbett", zusatz: true, name: "Einbettzimmer (je Tag)", type: "igel", price: 110, benefits: ["eigenes Zimmer"], kasseWenn: "Manche privaten Zusatzversicherungen übernehmen das. Bitte vorher dort fragen." },
          { id: "wahlarzt", zusatz: true, name: "Wahlärztliche Behandlung (geschätzt für den Aufenthalt)", type: "igel", price: 800, benefits: ["Behandlung durch die leitenden Ärztinnen und Ärzte"], kasseWenn: "Manche privaten Zusatzversicherungen übernehmen das. Bitte vorher dort fragen.", nutzen: "§ 2 Abs. 2 Satz 1 KHEntgG: „Allgemeine Krankenhausleistungen sind die Krankenhausleistungen, die unter Berücksichtigung der Leistungsfähigkeit des Krankenhauses im Einzelfall nach Art und Schwere der Krankheit für die medizinisch zweckmäßige und ausreichende Versorgung des Patienten notwendig sind.“ § 17 Abs. 1 Satz 1 KHEntgG: „Neben den Entgelten für die voll- und teilstationäre Behandlung dürfen andere als die allgemeinen Krankenhausleistungen als Wahlleistungen gesondert berechnet werden, wenn die allgemeinen Krankenhausleistungen durch die Wahlleistungen nicht beeinträchtigt werden und die gesonderte Berechnung mit dem Krankenhaus vereinbart ist.“", nutzenQuelle: [{ name: "§ 2 Abs. 2 Satz 1 KHEntgG", url: "https://www.gesetze-im-internet.de/khentgg/__2.html", stand: NUTZEN_STAND }, { name: "§ 17 Abs. 1 Satz 1 KHEntgG", url: "https://www.gesetze-im-internet.de/khentgg/__17.html", stand: NUTZEN_STAND }] },
        ],
        notes: ["Wahlleistungen werden vor der Erbringung schriftlich vereinbart."],
      },
    ],
  },
];

/** Vorerst ausgeblendet (Entscheidung 11.11.2026): die Versorgung, also Hebammen, Pflege, Apotheke,
 *  Hörakustik, Augenoptik, Sanitätshaus, Heilpraktiker und Kliniken. Die Daten bleiben vollständig
 *  erhalten; zum Wieder-Einblenden die Gruppe hier aus der Liste nehmen. */
export const AUSGEBLENDETE_GRUPPEN: string[] = ["versorgung"];
export const istSichtbar = (s: Specialty) => !s.gruppe || !AUSGEBLENDETE_GRUPPEN.includes(s.gruppe);
/** Die Fachrichtungen, die die Website und die Auswahl anbieten. */
export const SPECIALTIES: Specialty[] = ALLE_SPECIALTIES.filter(istSichtbar);

// Kacheltexte für die bestehenden Fächer.
const TEASER: Record<string, string> = {
  hausarzt: "Check-up, Reisemedizin, Sportuntersuchung",
  augen: "Glaukom-Vorsorge, OCT, Führerschein-Sehtest",
  haut: "Hautkrebs-Screening, Auflicht, Ästhetik auf Wunsch",
  gyn: "Krebsfrüherkennung, Ultraschall, Schwangerschaft",
  uro: "Prostata-Früherkennung, PSA-Test",
  ortho: "Stoßwelle, Hyaluron, Akupunktur, Knochendichte",
  hno: "Hörtest, Schnarchen und Schlafapnoe",
  kinder: "U10, U11, J2, Sport und Reise",
  kardio: "Herz-Check, Belastungs-EKG, Carotis",
};
for (const s of ALLE_SPECIALTIES) s.teaser ??= TEASER[s.id];

// Ergänzende Anlässe je Fach (lib/fachangebote.ts) anhängen; IDs bleiben eindeutig.
for (const s of ALLE_SPECIALTIES) {
  const extra = ZUSATZ_ANLAESSE[s.id] ?? [];
  for (const a of extra) if (!s.anlaesse.some((x) => x.id === a.id)) s.anlaesse.push(a);
}

export const isTherapie = (s: Specialty | null | undefined) => s?.beruf === "therapie";

export const SPECIALTY_IDS = [DENTAL_ID, ...ALLE_SPECIALTIES.map((s) => s.id), "andere"] as const;
/** Fächer, mit denen eine neue Praxis oder ein Gastzugang entstehen darf: nur sichtbare (ohne ausgeblendete Gruppen). */
export const NEU_WAEHLBARE_IDS = [DENTAL_ID, ...SPECIALTIES.map((s) => s.id), "andere"] as const;

export function specialty(id: string | null | undefined): Specialty | null {
  return ALLE_SPECIALTIES.find((s) => s.id === id) ?? null;
}

/** Ob das Fach überhaupt Kassenleistungen anbietet (nein z. B. bei Heilpraktikern): Sätze wie „Kasse zuerst“ nur dann. */
export function bietetKasse(fach: string | null | undefined): boolean {
  const s = specialty(fach);
  return !s || s.anlaesse.some((a) => a.options.some((o) => o.type === "kasse"));
}

export const SPECIALTY_LABELS: Record<string, string> = {
  [DENTAL_ID]: "Zahnmedizin",
  ...Object.fromEntries(ALLE_SPECIALTIES.map((s) => [s.id, s.name])),
  andere: "Andere Fachrichtung (nur eigene Leistungen)",
};

/**
 * Fächer in Gruppen für jede Auswahl (Demo, Registrierung, Website): ärztliche Praxen, Zahnmedizin,
 * Therapie. Sorrida ist für alle Fächer da, deshalb steht keins als Voreinstellung vorn.
 */
export const FACH_GRUPPEN: { titel: string; faecher: { id: string; name: string; kurz: string }[] }[] = [
  { titel: "Ärztliche Praxen", faecher: SPECIALTIES.filter((s) => s.beruf !== "therapie").map((s) => ({ id: s.id, name: s.name, kurz: s.kurz })) },
  { titel: "Zahnärztliche Praxen", faecher: [{ id: DENTAL_ID, name: "Zahnmedizin", kurz: "Zahnmedizin" }] },
  { titel: "Therapie und Gesundheitsberufe", faecher: SPECIALTIES.filter((s) => s.beruf === "therapie").map((s) => ({ id: s.id, name: s.name, kurz: s.kurz })) },
].filter((g) => g.faecher.length > 0);

/** Auswahl bei der Anmeldung: nur sichtbare Fächer (ausgeblendete Gruppen fehlen). */
export const SPECIALTY_AUSWAHL: Record<string, string> = {
  ...Object.fromEntries(FACH_GRUPPEN.flatMap((g) => g.faecher.map((f) => [f.id, f.name]))),
  andere: "Andere Fachrichtung (nur eigene Leistungen)",
};

/** Zahnmedizin nur bei ausdrücklichem Fach "zahn". Fehlt das Fach, ist nichts zahnärztlich, sondern neutral. */
export function isDental(fach: string | null | undefined): boolean {
  return fach === DENTAL_ID;
}

/**
 * Nur für gespeicherte Vorschläge (input.fach): Zahnvorschläge tragen seit jeher kein fach, alle anderen Fächer
 * speichern ihr Fach mit (app/api/proposals setzt es aus der Praxis). Ohne fach ist ein Vorschlag also ein
 * Zahnvorschlag. Für das Fach einer Praxis gilt isDental.
 */
export function istZahnVorschlag(fach: string | null | undefined): boolean {
  return !fach || fach === DENTAL_ID;
}
