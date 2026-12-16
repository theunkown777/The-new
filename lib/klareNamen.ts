// Verständliche Namen für Optionen mit Fachwort (Entscheidung des Inhabers „Ja, alle Fächer“, 16.12.2026).
//
// Der Feldwert `name` einer Option bleibt unverändert: Er ist Schlüssel für Übersetzungen (lib/i18n), steht in
// gespeicherten Vorschlägen, im Schreiben, in der Einwilligung, im PDF und in der Abrechnung. Der verständliche Name ist
// nur ein Anzeigefeld (`klar` an der Option) für den Vorschlags-Editor: groß der verständliche Name, klein darunter der
// bisherige Name mit dem Fachwort. Patientenansicht, PDF und Übersetzungen zeigen weiter `name`.
//
// Regeln für einen verständlichen Namen:
// - Nur Namen mit echtem Fachwort bekommen einen. Ein Name, der schon verständlich ist, bleibt ohne.
// - Die Bedeutung folgt aus dem Katalog (Stichpunkte, Hinweise, Art der Leistung) oder aus dem feststehenden Wortsinn.
// - Kurz, neutral, ohne Wertung. Mengen und Einheiten in Klammern („(je Sitzung)“) und die Kennzeichnung der Kasse
//   („, Regelversorgung“) bleiben wie im Namen.
// Geprüft in lib/klareNamen.test.ts.

import type { ProposalItem, ProposalOption } from "@/lib/proposals";

/** Name der Option (genau so, wie ihn der Katalog baut) → verständlicher Name. */
export const KLARE_NAMEN: Record<string, string> = {
  // Zahnmedizin (lib/proposals.ts)
  "Komposit-Füllung": "Zahnfarbene Kunststofffüllung",
  "Kassenfüllung (selbstadhäsiv)": "Kassenfüllung, zahnfarben, selbsthaftend",
  "Füllung (selbstadhäsiv)": "Zahnfarbene Füllung, selbsthaftend",
  "Mehrschicht-Komposit, adhäsiv": "Kunststofffüllung in Schichten, geklebt",
  "Keramik-Inlay": "Einlagefüllung aus Keramik",
  "Gold-Inlay": "Einlagefüllung aus Gold",
  "Wurzelbehandlung mit Endo-Zusatz": "Wurzelbehandlung mit Zusatzleistungen",
  "Fissurenversiegelung": "Versiegelung der Kauflächen-Rillen",
  "Parodontitis-Behandlung mit Nachsorge": "Behandlung der Zahnfleischtaschen mit Nachsorge",
  "Bleaching": "Zahnaufhellung",
  "Teilprothese (Modellguss)": "Herausnehmbarer Teilersatz mit Metallgerüst",
  "Totalprothese": "Herausnehmbarer Ersatz für alle Zähne",
  "Deckprothese über den verbliebenen Zähnen": "Herausnehmbarer Ersatz über den Restzähnen",
  "Implantat mit Krone": "Künstliche Zahnwurzel mit Krone",

  // Hausarzt
  "Erweitertes Labor ohne Beschwerden (Vitamin D und Schilddrüsenwerte)": "Zusätzliche Blutwerte ohne Beschwerden (Vitamin D und Schilddrüsenwerte)",
  "Strukturiertes Behandlungsprogramm (DMP)": "Programm mit Kontrollen und Schulungen",
  // Augen
  "Glaukom-Vorsorge ohne Verdacht (Augendruck und Sehnerv)": "Früherkennung Grüner Star ohne Verdacht (Augendruck und Sehnerv)",
  "Zusätzlich OCT des Sehnervs": "Zusätzlich Schichtaufnahme des Sehnervs",
  "OCT zur Behandlung bei feuchter AMD oder diabetischem Makulaödem": "Netzhaut-Schichtaufnahme bei laufender Behandlung",
  "OCT der Netzhaut zur Früherkennung einer feuchten AMD": "Netzhaut-Schichtaufnahme zur Früherkennung",
  "Operation mit torischer Linse bei Hornhautverkrümmung (je Auge)": "Operation mit Linse für Hornhautverkrümmung (je Auge)",
  "Operation mit Multifokallinse (je Auge)": "Operation mit Mehrstärkenlinse (je Auge)",
  "Augenlasern mit Lentikelextraktion (je Auge)": "Augenlasern über kleinen Hornhautschnitt (je Auge)",
  // Haut
  "Hautkrebs-Screening": "Hautkrebs-Früherkennung",
  "Auflichtmikroskopie auffälliger Muttermale": "Vergrößerte Ansicht auffälliger Muttermale",
  "Digitale Videodermatoskopie mit Verlaufskontrolle": "Gespeicherte Hautbilder mit späterem Vergleich",
  "Trichogramm / Haaranalyse": "Haaranalyse",
  // Gynäkologie
  "HPV-Test vor dem 35. Lebensjahr": "Test auf krebsauslösende Viren vor 35",
  "Vorsorge nach Mutterschafts-Richtlinien": "Vorsorge in der Schwangerschaft",
  "Hormonstatus ohne Beschwerden": "Hormon-Blutwerte ohne Beschwerden",
  "HPV-Impfung nach STIKO (9 bis 14 Jahre, Nachholimpfung bis 17)": "Impfung gegen krebsauslösende Viren (9 bis 14 Jahre, Nachholimpfung bis 17)",
  "HPV-Impfung als Erwachsene (je Dosis)": "Impfung gegen krebsauslösende Viren als Erwachsene (je Dosis)",
  // Urologie
  "PSA-Test zur Früherkennung": "Bluttest zur Prostata-Früherkennung",
  "Inkontinenzhilfsmittel auf Rezept": "Hilfsmittel bei Blasenschwäche auf Rezept",
  "Urinkultur und gezielte Behandlung": "Urintest auf Erreger, gezielte Behandlung",
  "Immunprophylaxe (orale Impfung gegen Harnwegsinfekte)": "Schluckimpfung gegen Harnwegsinfekte",
  "Testosteron-Bestimmung ohne Beschwerden": "Testosteron-Bluttest ohne Beschwerden",
  "Vasektomie inklusive Kontrollspermiogramm": "Sterilisation beim Mann, mit Nachkontrolle",
  // Orthopädie
  "Hyaluronsäure-Injektion ins Knie (je Spritze)": "Hyaluron-Spritze ins Knie (je Spritze)",
  "Präventionskurs Rücken": "Rückenkurs zur Vorbeugung",
  // HNO
  "Schlafuntersuchung bei Verdacht auf Schlafapnoe": "Schlafuntersuchung bei Verdacht auf Atemaussetzer",
  "Schnarch-Diagnostik ohne Verdacht auf Schlafapnoe": "Schnarch-Untersuchung ohne Verdacht auf Atemaussetzer",
  "Hördiagnostik und Abklärung": "Hörtest und Abklärung",
  "Digitale Gesundheitsanwendung (DiGA) auf Rezept, falls gelistet": "Gesundheits-App auf Rezept, falls gelistet",
  "Hyposensibilisierung": "Gewöhnung an den Allergie-Auslöser",
  // Kinder
  "U1 bis U9 und J1": "Vorsorge für Kinder und Jugendliche (U1 bis U9 und J1)",
  "U10, U11 oder J2": "Weitere Vorsorge für Kinder und Jugendliche (U10, U11 oder J2)",
  // Radiologie
  "MRT mit Überweisung bei medizinischer Indikation": "MRT mit Überweisung aus medizinischem Grund",
  "MRT ohne Indikation (je Körperregion)": "MRT ohne medizinischen Grund (je Körperregion)",
  "Mammographie-Screening": "Röntgen der Brust zur Früherkennung",
  // Neurologie
  "Diagnostik und Behandlung nach Leitlinie": "Untersuchung und Behandlung nach Leitlinie",
  // Psychotherapie
  "Richtlinienpsychotherapie nach Sprechstunde": "Kassen-Psychotherapie nach Sprechstunde",
  // Gastroenterologie
  "H2-Atemtest (Laktose, Fruktose)": "Atemtest (Milchzucker, Fruchtzucker)",
  // Endokrinologie
  "Kontinuierliche Glukosemessung bei intensivierter Insulintherapie": "Zuckersensor bei intensivierter Insulinbehandlung",
  "Glukosesensor ohne Insulintherapie (je Monat)": "Zuckersensor ohne Insulinbehandlung (je Monat)",
  // Chirurgie und Ästhetik
  "Entfernung bei medizinischer Indikation": "Entfernung aus medizinischem Grund",
  "Lidkorrektur bei Einschränkung des Gesichtsfelds": "Lidkorrektur bei eingeschränkter Sicht",
  // Physiotherapie, Ergotherapie, Podologie
  "Manuelle Therapie auf Verordnung (6 Einheiten)": "Gelenkbehandlung mit den Händen auf Verordnung (6 Einheiten)",
  "Osteopathie (je Sitzung)": "Ganzheitliche Behandlung mit den Händen (je Sitzung)",
  "Sportphysiotherapie (je Sitzung)": "Physiotherapie für Sportlerinnen und Sportler (je Sitzung)",
  "Manuelle Lymphdrainage auf Verordnung": "Entstauende Massage auf Verordnung",
  "Hirnleistungstraining (10 Einheiten)": "Gedächtnis- und Konzentrationstraining (10 Einheiten)",
  "Podologische Therapie auf Verordnung (6 Behandlungen)": "Medizinische Fußbehandlung auf Verordnung (6 Behandlungen)",
  "Nagelprothetik (je Nagel)": "Kunstnagel (je Nagel)",
  // Hebamme und Pflege
  "Rufbereitschaftspauschale (Beleggeburt)": "Erreichbarkeit rund um die Geburt",
  "Pflegesachleistungen nach Pflegegrad": "Einsätze des Pflegedienstes nach Pflegegrad",
  "Behandlungspflege auf ärztliche Verordnung (z. B. Medikamente, Verbände)": "Medizinische Pflege auf ärztliche Verordnung (z. B. Medikamente, Verbände)",
  "Verhinderungs- oder Kurzzeitpflege": "Ersatz- oder Kurzzeitpflege",
  "Beratungseinsatz für Pflegegeldbezieher": "Beratungsbesuch bei Pflegegeld",
  // Apotheke
  "Erweiterte Medikationsberatung bei Polymedikation": "Beratung bei vielen Dauer-Medikamenten",
  "Rezeptfreies Präparat zur Selbstmedikation": "Rezeptfreies Mittel zur Selbstbehandlung",
  "Standardisierte Risikoerfassung hoher Blutdruck": "Blutdruckmessung nach festem Ablauf",
  "Erweiterte Einweisung in Inhalationstechnik": "Anleitung zum Inhalieren",
  "Betreuung bei oraler Tumortherapie": "Betreuung bei Tumor-Medikamenten zum Einnehmen",
  "Blutzucker oder HbA1c": "Blutzucker oder Langzeitzucker (HbA1c)",
  "Wochenblister / Verblisterung": "Wochenpackung, nach Tagen sortiert",
  // Hörakustik, Sanitätshaus, Heilpraktiker, Klinik
  "Gehörschutz-Otoplastik (Paar)": "Gehörschutz nach Ohrabdruck (Paar)",
  "Tinnitus-Gerät (Noiser) auf HNO-Verordnung": "Rauschgerät bei Ohrgeräuschen auf HNO-Verordnung",
  "Bandage oder Orthese auf Rezept": "Bandage oder Stützschiene auf Rezept",
  "Ausführliche Erstanamnese": "Ausführliches Erstgespräch zur Vorgeschichte",
  "Wahlärztliche Behandlung (geschätzt für den Aufenthalt)": "Behandlung durch leitende Ärztinnen und Ärzte (geschätzt für den Aufenthalt)",
};

/** Kronen (Zahnmedizin) ohne Stift und ohne Kennzeichnung der Kasse → verständlicher Name. Nur Namen mit Fachwort. */
const KRONEN: Record<string, string> = {
  "Verblendete Krone auf Goldlegierung": "Goldkrone mit Keramiküberzug",
  "Verblendete Goldkrone": "Goldkrone mit Keramiküberzug",
  "Vollverblendete Metallkeramik-Krone": "Metallkrone, ganz mit Keramik überzogen",
  "Metallkeramik-Krone (verblendet)": "Metallkrone mit Keramiküberzug",
  "Vollkeramik-Krone": "Krone ganz aus Keramik",
};
/** Kronen, deren Name erst mit dem Stiftaufbau ein Fachwort trägt. */
const KRONEN_NUR_MIT_STIFT = new Set(["Krone", "Goldkrone"]);

/** Brücken (Zahnmedizin) ohne Gliederzahl und ohne Kennzeichnung der Kasse. */
const BRUECKEN: Record<string, string> = {
  "Vollverblendete Metallkeramik-Brücke": "Metallbrücke, ganz mit Keramik überzogen",
  "Metallkeramik-Brücke": "Metallbrücke mit Keramiküberzug",
  "Vollkeramik-Brücke": "Brücke ganz aus Keramik",
};

const KENNZEICHNUNG = /, (Regelversorgung|Standardausführung)$/;

/** Namen mit Teilen, die sich je Befund ändern (Stiftaufbau, Gliederzahl, Zahl der Implantate). */
function klarMitMuster(name: string): string | undefined {
  const kennz = name.match(KENNZEICHNUNG)?.[0] ?? "";
  const kern = kennz ? name.slice(0, -kennz.length) : name;

  // Krone mit Stiftaufbau: „Stift“ statt „Stiftaufbau“ (der Stiftaufbau gibt der Krone Halt, siehe Hinweis am Zahn).
  const stift = kern.endsWith(" mit Stiftaufbau");
  const krone = stift ? kern.slice(0, -" mit Stiftaufbau".length) : kern;
  if (KRONEN[krone] || (stift && KRONEN_NUR_MIT_STIFT.has(krone))) {
    const basis = KRONEN[krone] ?? krone;
    const mitStift = !stift ? "" : basis.includes(",") ? ", mit Stift" : basis.includes(" mit ") ? " und Stift" : " mit Stift";
    return `${basis}${mitStift}${kennz}`;
  }

  // Brücken: „Metallkeramik-Brücke (4 Glieder, verblendet)“, „Vollkeramik-Brücke (4 Glieder)“.
  const br = kern.match(/^(.+-Brücke)(?: \((\d+) Glieder(, verblendet)?\)| \((verblendet)\))?$/);
  if (br && BRUECKEN[br[1]] && (br[1] !== "Metallkeramik-Brücke" || br[3] || br[4])) {
    return `${BRUECKEN[br[1]]}${br[2] ? ` (${br[2]} Glieder)` : ""}${kennz}`;
  }

  // Mehrere Implantate: „3 Implantate mit Kronen“.
  const impl = kern.match(/^(\d+) Implantate mit Kronen$/);
  if (impl) return `${impl[1]} künstliche Zahnwurzeln mit Kronen${kennz}`;
  return undefined;
}

/** Wörter, die mit Kasse zu tun haben: Privatversicherte lesen sie nicht (wie bei Namen und Stichpunkten). */
const KASSENWORT = /Kass/;

/** Eigene Leistungen der Praxis (Name von der Praxis) bekommen keinen verständlichen Namen von Sorrida. */
const EIGEN = /^eigen_/;

/** Verständlicher Name zu einer Option, wenn ihr Name ein Fachwort trägt; sonst undefined. */
export function klarerName(o: Pick<ProposalOption, "id" | "name">, privat = false): string | undefined {
  if (EIGEN.test(o.id)) return undefined;
  const klar = KLARE_NAMEN[o.name] ?? klarMitMuster(o.name);
  if (!klar || klar === o.name) return undefined;
  if (privat && KASSENWORT.test(klar)) return undefined;
  return klar;
}

/** Setzt `klar` an jeder Option, die einen verständlichen Namen hat (buildProposal). `name` bleibt unverändert. */
export function mitKlarenNamen(items: ProposalItem[], privat: boolean): ProposalItem[] {
  for (const it of items) {
    for (const o of it.options) {
      const klar = klarerName(o, privat);
      if (klar) o.klar = klar;
      else delete o.klar;
    }
  }
  return items;
}

/** Zugänglicher Name: erst der verständliche Name, dann das Fachwort („Zahnaufhellung, Fachbegriff: Bleaching“). */
export function nameFuerScreenreader(o: Pick<ProposalOption, "name" | "klar">): string {
  return o.klar ? `${o.klar}, Fachbegriff: ${o.name}` : o.name;
}
