// Rundgang durch Sorrida: Stationen für die Website (Startseite) und für die App der Praxis.
// Reine Daten und Logik, damit sie prüfbar bleiben (lib/rundgang.test.ts). Die Oberfläche steckt in
// components/RundgangKarte.tsx (gemeinsame Karte), components/start/Rundgang.tsx (Website) und
// components/AppRundgang.tsx (App).
//
// Regeln für alle Texte: beschreiben, nicht werben. Keine Wirkungsversprechen, keine Wertungen wie „beste“ oder
// „optimal“, keine „Empfehlung“. Kasse zuerst. Kein Satz darf versprechen, dass Sorrida von selbst Nachrichten an
// Patienten schickt. Die räumlichen Modelle kommen nicht vor (docs/GESTALTUNG.md).

import { PILOT_KURZ, PILOT_ZIEL, PRICE_SHORT, SETUP_EUR, eur } from "@/lib/pricing";
import { modulAn, pfadAn, type ModulQuelle, type Zusatzmodul } from "@/lib/module";

/**
 * Eintrag im Sitzungsspeicher der Website. Er wird nur geschrieben, wenn jemand den Rundgang beendet, und hat nur den
 * Wert „zu“ (app/datenschutz, lib/browserSpeicher.test.ts).
 */
export const RUNDGANG_SCHLUESSEL = "sorrida-rundgang";
export const RUNDGANG_ZU = "zu";
/** Anker in der Adresse, der den Rundgang auf der Startseite startet: „/#rundgang“. */
export const RUNDGANG_ANKER = "rundgang";
export const RUNDGANG_HREF = `/#${RUNDGANG_ANKER}`;
/** Parameter in der App: „/dashboard?rundgang=1“. */
export const RUNDGANG_PARAM = "rundgang";
/**
 * Ereignisse im Browser für die Führung im Gastzugang (components/DemoFuehrung.tsx). So können Knöpfe an anderer
 * Stelle die Führung wieder einblenden oder einen Schritt abhaken, ohne selbst den Speicher des Browsers anzufassen.
 */
export const FUEHRUNG_WIEDER_EREIGNIS = "sorrida:fuehrung-wieder";
export const FUEHRUNG_SCHRITT_EREIGNIS = "sorrida:fuehrung-schritt";

export interface RundgangLink {
  href: string;
  name: string;
  /** Nur zeigen, wenn der Gastzugang (/demo) für Besucher offen ist (lib/vorschau.ts, gastzugangOffen). */
  nurMitGastzugang?: boolean;
  /** Website am Handy (unter 640 px): nur die so markierten Links der Station zeigen. Die Karte ist dort niedrig, ein
   * dritter Link läge sonst verborgen unter den Knöpfen. */
  handy?: boolean;
}

export interface WebsiteStation {
  id: string;
  /** ids auf der Startseite. Zum ersten wird gescrollt, alle werden markiert. */
  anker: string[];
  titel: string;
  /** Höchstens zwei Sätze je Station. Die Karte steht immer an derselben Stelle (components/start/Rundgang.tsx). */
  text: string[];
  /** Aufzählung unter dem Text. */
  punkte?: string[];
  links?: RundgangLink[];
}

// Sechs Stationen in der Reihenfolge der Startseite: Blatt, Ablauf, Fach, Daten, Preis, So beginnen Sie.
export const RUNDGANG_WEBSITE: WebsiteStation[] = [
  {
    id: "patient",
    anker: ["blatt"],
    titel: "So sieht es Ihr Patient",
    text: [
      // Ein Absatz: So bleibt die Karte niedrig und verdeckt am Handy weniger vom Blatt.
      "So sieht die Kosteninformation für Ihre Patienten aus. Beispiel aus einer Hautarztpraxis: oben Hautkrebs-Screening als Kassenleistung für 0 €, darunter eine Selbstzahlerleistung für 35 €.",
    ],
  },
  {
    id: "ablauf",
    anker: ["ablauf"],
    titel: "So läuft es, und was Ihr Team abgibt",
    text: [
      "Fünf Schritte vom Gespräch bis vor die Abrechnung. Daneben steht, was Ihr Team ohne Sorrida von Hand erledigt.",
      "Von selbst verschickt Sorrida nichts an Patienten.",
    ],
    links: [{ href: "/vorschau", name: "Vorschau: Praxis und Patient nebeneinander" }],
  },
  {
    id: "fach",
    anker: ["fach"],
    titel: "Ihr Fach",
    text: [
      "Sorrida gibt es für Arzt-, Zahnarzt- und Therapiepraxen, vom Hausarzt bis zur Logopädie.",
      "Wählen Sie hier Ihr Fach: Sie sehen dann Anlässe, Leistungen und Regeln, etwa den Festzuschuss beim Zahnersatz oder die Zuzahlung bei Heilmitteln.",
    ],
    links: [{ href: "/leistungen", name: "Leistungen von A bis Z" }],
  },
  {
    id: "daten",
    anker: ["daten"],
    titel: "Daten, Recht, Praxissoftware",
    text: ["Im Pilot arbeiten Sie nur mit erfundenen Testdaten. Wo die Daten liegen und was es noch nicht gibt, steht offen auf „Umgang mit Daten“."],
    links: [{ href: "/vertrauen", name: "Umgang mit Daten" }],
  },
  {
    id: "preise",
    anker: ["preise"],
    titel: "Preis",
    text: [
      `Ein fester Monatspreis ab dem allgemeinen Start: ${PRICE_SHORT}.`,
      `${PILOT_KURZ}. Die Einrichtung kostet einmalig ${eur(SETUP_EUR)}, für Pilotpraxen nichts.`,
    ],
  },
  {
    id: "start",
    anker: ["start"],
    titel: "So beginnen Sie",
    text: [
      "Sie fragen einen Pilotplatz an, wir melden uns und richten Sorrida mit Ihnen ein.",
      "Sie beginnen mit erfundenen Testdaten. Echte Patientendaten erst ab dem Tag, den wir Ihnen schriftlich bestätigen.",
    ],
    links: [
      { href: "/vorschau", name: "Vorschau ohne Anmeldung" },
      { href: "/demo", name: "Demo-Praxis öffnen", nurMitGastzugang: true },
      { href: PILOT_ZIEL, name: "Pilotplatz anfragen", handy: true },
    ],
  },
];

/** Stationen der Website; Links zum Gastzugang nur, wenn er für Besucher offen ist. */
export function rundgangWebsite(gastzugang: boolean): WebsiteStation[] {
  return RUNDGANG_WEBSITE.map((s) => (s.links ? { ...s, links: s.links.filter((l) => gastzugang || !l.nurMitGastzugang) } : s));
}

// ---- App der Praxis ----

export type AppRecht = "zahlungen" | "analyse";

/**
 * Ein Absatz einer Station. Als Text gilt er immer; als Objekt nur, wenn das Modul an ist (lib/module.ts) bzw. das
 * Konto das Recht hat. So nennt der Rundgang im Pilot-Kern keine ausgeblendeten Bereiche (F4).
 */
export type AppAbsatz = string | { text: string; modul?: Zusatzmodul; recht?: "import" };
/** Text eines Absatzes, egal ob mit oder ohne Bedingung. */
export const absatzText = (a: AppAbsatz): string => (typeof a === "string" ? a : a.text);

export interface AppStation {
  id: string;
  /** Seite unter app/(app). */
  pfad: string;
  titel: string;
  text: AppAbsatz[];
  /** Nur für Konten mit diesem Recht (lib/rollen.ts, menueRechte). */
  recht?: AppRecht;
  /** Ohne Recht auf die Einstellungen der Praxis: andere Fassung (wie im Menü „Mein Konto“). */
  ohneEinstellungen?: { titel: string; text: AppAbsatz[] };
}

// Platzhalter: {personen} (Patienten, Klienten …), {abschluss} (Behandlung, Versorgung …).
// Sätze zu Zusatzmodulen stehen als eigener Absatz mit `modul`; im Pilot-Kern fallen sie weg.
export const RUNDGANG_APP: AppStation[] = [
  {
    id: "uebersicht",
    pfad: "/dashboard",
    titel: "Übersicht",
    text: [
      "Hier beginnt der Tag. Oben legen Sie einen neuen Vorschlag an: Namen eingeben und antippen.",
      "Darunter stehen vier Zahlen: Kosteninformationen, die noch nicht geöffnet sind, offene Rückmeldungen, fehlende Vermerke zur Vereinbarung und Berichte zur Freigabe.",
      "Danach sehen Sie, wie viele {personen} an welcher Station ihres Wegs stehen.",
      { text: "Nutzen Sie Termine in Sorrida, folgen die Termine von heute.", modul: "termine" },
      "Im Menü steht außerdem der Empfang für das Tablet {tabletort}.",
      { text: "Mein Bereich zeigt nur Ihre eigenen {personen} und Zahlen.", modul: "meinBereich" },
      { text: "Der Praxismanager beantwortet Fragen aus Ihren Daten nach festen Regeln.", modul: "praxismanager" },
    ],
  },
  {
    id: "eingang",
    pfad: "/eingang",
    titel: "Eingang",
    text: [
      "Was {personen} von sich aus schicken, steht hier gesammelt: abgeschickte Anamnesebögen, Antworten auf Vorschläge und bestätigte Kosteninformationen.",
      { text: "Dazu kommen gemeldete Zahlungen.", modul: "rechnungen" },
      { text: "Dazu kommen online gebuchte Termine.", modul: "termine" },
      "Jeder Eintrag sagt, was jetzt zu tun ist. Von selbst geht keine Nachricht an {personen} raus.",
    ],
  },
  {
    id: "patienten",
    pfad: "/patients",
    titel: "{personen} und Wege",
    text: [
      "Die Liste aller {personen}. Jede Zeile zeigt den Weg mit fünf Stationen: Gespräch, Vorschlag, Entscheidung, Vereinbart, Bezahlt.",
      "In der Akte stehen Vorschläge, Anamnese und Einwilligungen. Dort legen Sie auch Berichte an, auf Wunsch per Diktat.",
      { text: "In der Akte stehen auch die Rechnungen.", modul: "rechnungen" },
      { text: "In der Akte stehen auch die Termine.", modul: "termine" },
      "Neue {personen} legen Sie hier an.",
      { text: "Eine Liste aus Ihrer bisherigen Software lesen Sie hier ein.", recht: "import" },
    ],
  },
  {
    id: "abschluss",
    pfad: "/abschluss/new",
    titel: "{abschluss} abschließen",
    text: [
      "Nach dem Gespräch wählen Sie hier die Person und erfassen in einem Schritt, was besprochen wurde.",
      "Daraus entstehen der Vorschlag mit der Kassenleistung zuerst, das Schreiben für die Person und die To-dos für das Team. Für den Rundgang müssen Sie nichts ausfüllen.",
    ],
  },
  {
    id: "vorschlaege",
    pfad: "/proposals",
    titel: "Vorschläge",
    text: [
      "Alle Vorschläge mit ihrem Stand. Ein Vorschlag zeigt zuerst die Kassenleistung und dann die weiteren Leistungen mit dem Eigenanteil.",
      "Den persönlichen Link erzeugen Sie im Vorschlag. Er geht per QR-Code, SMS oder E-Mail raus, wenn Sie das auslösen.",
      "Im Menü finden Sie außerdem die Abrechnungsprüfung. Sie zeigt, was in den letzten zwölf Monaten offen oder fehlerhaft erfasst ist.",
      { text: "Die Seite Abrechnung zeigt die Abrechnungsarten Ihres Fachs.", modul: "abrechnung" },
    ],
  },
  {
    id: "termine",
    pfad: "/termine",
    titel: "Termine",
    text: [
      "Der Tagesplan der Praxis. Hier tragen Sie Termine ein, sehen Anfragen aus der Online-Buchung und führen die Warteliste.",
      "Bei der Online-Buchung sehen {personen} nur Zeiten, die frei sind.",
      { text: "Wer zur Vorsorge fällig ist, steht im Menü unter „Vorsorge fällig“.", modul: "vorsorge" },
    ],
  },
  {
    id: "zahlungen",
    pfad: "/zahlungen",
    titel: "Zahlungen",
    recht: "zahlungen",
    text: [
      "Rechnungen, offene Beträge und Raten an einem Ort. Bei Zahlung per GiroCode geht der Betrag direkt aufs Praxiskonto.",
      "Den Kontoauszug gleichen Sie hier mit den Rechnungen ab. Für die Steuerberatung gibt es den DATEV-Export.",
    ],
  },
  {
    id: "analyse",
    pfad: "/analyse",
    titel: "Analyse",
    recht: "analyse",
    text: [
      "Zahlen aus Ihren Vorschlägen und Rechnungen über die Zeit. Vergleiche nennen nur Zahl und Richtung, ohne Wertung.",
      "Sichtbar ist die Analyse nur für Konten mit Freigabe.",
    ],
  },
  {
    id: "einstellungen",
    pfad: "/settings",
    titel: "Einstellungen",
    text: [
      "Fachgebiet und Preise, Angaben der Praxis, Team und Rollen und die Anbindung an die Praxissoftware.",
      { text: "Hier richten Sie auch die Online-Termine ein.", modul: "termine" },
      "Hier finden Sie auch das Leistungsverzeichnis mit den amtlichen Leistungen Ihres Fachs. Was Ihre Praxis anbietet, übernehmen Sie von dort in Ihren Katalog.",
      "Unter Sicherheit richten Sie die Zwei-Faktor-Anmeldung ein und schalten die KI-Hilfen ein oder aus. Sie sind anfangs aus.",
    ],
    ohneEinstellungen: {
      titel: "Mein Konto",
      text: [
        "Ihr eigenes Konto: Unter Sicherheit richten Sie die Zwei-Faktor-Anmeldung ein.{lexikon}",
        "Hier finden Sie auch das Leistungsverzeichnis mit den amtlichen Leistungen Ihres Fachs.",
        "Die Einstellungen der Praxis verwaltet die Praxisleitung.",
      ],
    },
  },
  {
    id: "frag",
    pfad: "/hilfe-praxis",
    titel: "Frag Sorrida",
    text: [
      "Fragen zur Bedienung stellen Sie hier in eigenen Worten. Die Antworten kommen aus einer festen Sammlung von Hilfetexten. „Zeig mir wo“ führt zur passenden Stelle und markiert sie. Dieselbe Hilfe erreichen Sie auf jeder Seite über den Knopf „Frag Sorrida“ unten rechts.",
      "Mit Strg+K (am Mac ⌘K) suchen Sie überall nach {personen}, Vorschlägen und Seiten. Die Taste ? zeigt alle Tastenkürzel. Diesen Rundgang starten Sie auf dieser Seite jederzeit neu.",
      { text: "Die Suche findet auch Rechnungen.", modul: "rechnungen" },
    ],
  },
];

export interface AppKontext {
  /** import: „Liste einlesen“ (mit Testdaten-Sperre, lib/rollen.ts mitTestdatenSperre). Ohne Angabe: aus. */
  rechte: { zahlungen: boolean; analyse: boolean; einstellungen: boolean; import?: boolean };
  /** Eingeschaltete Module (lib/module.ts). Ohne Angabe: alle Stationen wie bisher. */
  module?: ModulQuelle;
  /** „Patienten“, „Klienten“ … (lib/fachprofile.ts) */
  personPl: string;
  /** „Behandlung“, „Versorgung“ … (lib/fachprofile.ts, abschlussWort) */
  abschluss: string;
  /** Zahnarztpraxis: nur dort gibt es das Leistungslexikon. */
  zahn?: boolean;
  /** „im Wartezimmer“, „am Beratungsplatz“ … (lib/fachWoerter.ts, tabletOrt) */
  tabletOrt?: string;
}

export interface AppStationFertig {
  id: string;
  pfad: string;
  titel: string;
  text: string[];
}

const einsetzen = (t: string, k: AppKontext) =>
  t.replaceAll("{personen}", k.personPl).replaceAll("{abschluss}", k.abschluss).replaceAll("{tabletort}", k.tabletOrt ?? "im Wartezimmer").replaceAll("{lexikon}", k.zahn ? " Dazu gibt es das Leistungslexikon zum Nachschlagen." : "");

/** Gilt dieser Absatz für das Konto? Ohne Angabe der Module zählen alle Module als an (wie bei den Stationen). */
const absatzAn = (a: AppAbsatz, k: AppKontext) =>
  typeof a === "string" || ((!a.modul || k.module === undefined || modulAn(k.module, a.modul)) && (!a.recht || !!k.rechte[a.recht]));

/** Stationen für dieses Konto: nach Rechten und Modulen gefiltert (auch einzelne Absätze), Platzhalter ersetzt. */
export function appStationen(k: AppKontext): AppStationFertig[] {
  return RUNDGANG_APP.filter((s) => (!s.recht || k.rechte[s.recht]) && (k.module === undefined || pfadAn(k.module, s.pfad))).map((s) => {
    const fassung = !k.rechte.einstellungen && s.ohneEinstellungen ? s.ohneEinstellungen : s;
    return { id: s.id, pfad: s.pfad, titel: einsetzen(fassung.titel, k), text: fassung.text.filter((a) => absatzAn(a, k)).map((a) => einsetzen(absatzText(a), k)) };
  });
}

/** Adresse einer Station in der App (n zählt ab 1). */
export const appStationHref = (stationen: AppStationFertig[], n: number) => `${stationen[n - 1]?.pfad ?? "/dashboard"}?${RUNDGANG_PARAM}=${n}`;
/** Start des Rundgangs in der App. */
export const APP_RUNDGANG_START = `/dashboard?${RUNDGANG_PARAM}=1`;

/** „?rundgang=3“ lesen: ganze Zahl zwischen 1 und der Zahl der Stationen, sonst null. */
export function rundgangNummer(wert: string | null | undefined, anzahl: number): number | null {
  if (!wert || !/^\d{1,2}$/.test(wert)) return null;
  const n = Number(wert);
  return n >= 1 && n <= anzahl ? n : null;
}

/** Hinweis auf dem Dashboard: nur echte Praxen, deren Konto (die Praxis, nicht die Person) jünger als 30 Tage ist. */
export const RUNDGANG_HINWEIS_TAGE = 30;
export function rundgangHinweisZeigen(praxisSeit: Date | null | undefined, demo: boolean, jetzt: Date = new Date()): boolean {
  if (demo || !praxisSeit) return false;
  return jetzt.getTime() - praxisSeit.getTime() < RUNDGANG_HINWEIS_TAGE * 86_400_000;
}
