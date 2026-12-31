// Ergänzende Anlässe je Fach, damit jede Richtung ihr ganzes Leistungsspektrum
// abbildet (Apotheke ist mehr als Arzneimittel, Urologie behandelt auch
// Frauen, Optik mehr als Brillen …). Preise sind Beispielwerte im üblichen
// Rahmen und in den Einstellungen anpassbar. Kassenregeln mit Stand 2026,
// geprüft u. a. bei Verbraucherzentrale, Kassen und Bundesgesundheitsministerium;
// wo eine Regel je Kasse verschieden ist, steht das dabei.

import type { Anlass } from "@/lib/specialties";
import { NUTZEN_FRAGEN, igelMonitor } from "@/lib/nutzenQuelle";

/**
 * Fester Satz bei Spirale und Stäbchen unter 22 (GKV): Die Kasse zahlt das Mittel (§ 24a Abs. 2 SGB V). Ob für das
 * Einsetzen etwas dazukommt, klärt die Praxis; deshalb steht dort kein Betrag (lib/medicalProposals.ts toOption).
 */
/** IGeL-Monitor, Abruf 17.11.2026 (wie IGEL.osteopathie in lib/specialties.ts; die Datei hier kann sie nicht einbinden). */
const IGEL_OSTEOPATHIE = igelMonitor("Osteopathie bei unspezifischen Kreuzschmerzen", "osteopathie-bei-unspezifischen-kreuzschmerzen", "17.11.2026", "unklar");

const VERHUETUNG_UNTER_22 = "Bis zum 22. Geburtstag zahlt die Kasse das Verhütungsmittel. Ob für das Einsetzen etwas dazukommt, sagt Ihnen Ihre Praxis.";
/** Wie VERHUETUNG_UNTER_22, für die Dreimonatsspritze (gesetzt, nicht eingesetzt). */
const SPRITZE_UNTER_22 = "Bis zum 22. Geburtstag zahlt die Kasse das Verhütungsmittel. Ob für das Setzen der Spritze etwas dazukommt, sagt Ihnen Ihre Praxis.";

export const ZUSATZ_ANLAESSE: Record<string, Anlass[]> = {
  kardio: [
    {
      id: "rhythmus", label: "Herzrhythmusstörung und Vorhofflimmern", bereich: "Rhythmus",
      options: [
        { id: "ka_lzekg", name: "Langzeit-EKG und Abklärung", type: "kasse", price: 0, benefits: ["Kassenleistung bei Beschwerden oder Verdacht"] },
        { id: "ka_smartwatch", name: "Auswertung von Smartwatch-EKGs ohne Beschwerden", type: "igel", price: 40, benefits: ["Einordnung eigener Aufzeichnungen"], nutzen: NUTZEN_FRAGEN },
      ],
    },
    {
      id: "sportkardio", abAlter: 14, label: "Sportkardiologische Untersuchung", bereich: "Sport",
      options: [
        { id: "ka_sport", name: "Belastungs-EKG und Herzultraschall vor Leistungssport", type: "igel", price: 180, benefits: ["Untersuchung vor intensivem Training"], kasseWenn: "Bei Beschwerden oder Vorerkrankung Kassenleistung." },
        // Basischeck ohne Herzultraschall. krankenkassen.de
        // (https://www.krankenkassen.de/gesetzliche-krankenkassen/leistungen-gesetzliche-krankenkassen/vorsorge-beim-arzt/sportmedizinisch/):
        // „Der Basischeck besteht weiter in der Regel aus einer Ganzkörperuntersuchung, einem Ruhe-EKG, einem Belastungs-EKG und
        // einem Lungenfunktionstest.“ DAK (https://www.dak.de/dak/leistungen/vorsorge/sportmedizinische-untersuchung_10740): „Die
        // sportmedizinische Untersuchung gehört zu unseren PLUS-Leistungen.“ (Zuschuss 60 € alle zwei Jahre).
        // Preis: GOÄ (data/amtlich/goae.json) 8 (260 Pkt) + 652 (445 Pkt) = 705 Pkt × 0,0582873 € = 41,09 € × 2,3 = 94,51 €,
        // gerundet 95 €. Ohne Lungenfunktion (GOÄ 605 fehlt in goae.json), der Name sagt es.
        { id: "ka_sport_basis", name: "Sport-Check ohne Herzultraschall (Untersuchung, Ruhe- und Belastungs-EKG)", type: "igel", price: 95, benefits: ["Ganzkörperuntersuchung, Ruhe- und Belastungs-EKG", "ohne Herzultraschall"], kasseWenn: "Manche Krankenkassen geben einen Zuschuss. Bitte vorher bei der Kasse fragen." },
        // Folgeuntersuchung nach dem Check, keine Alternative dazu: Zusatz, nie vorgewählt (der Check bleibt Selbstzahlerleistung).
        // krankenkassen.de (oben): „Gibt es auffällige Befunde, werden weitere Untersuchungen vorgeschlagen.“ und „Die Kosten
        // solcher Untersuchungen aus medizinischen Gründen übernimmt dann die Krankenkasse.“ nurGkv: Bei Privatversicherten
        // berechnet die Praxis eine Folgeuntersuchung nach GOÄ; dafür gibt es keinen Beispielbetrag, eine 0-€-Karte wäre falsch.
        { id: "ka_sport_kasse", nurGkv: true, zusatz: true, name: "Weitere Untersuchung bei auffälligem Befund oder Beschwerden", type: "kasse", price: 0, benefits: ["Kassenleistung bei Beschwerden, Vorerkrankung oder auffälligem Befund"], kasseWenn: "Die Kasse zahlt Untersuchungen aus medizinischem Grund." },
      ],
    },
  ],
  ergo: [
    {
      id: "ergo_hausbesuch", label: "Ergotherapie zu Hause", bereich: "Hausbesuch",
      options: [
        { id: "er_hb", name: "Behandlung als Hausbesuch auf Verordnung", type: "kasse", price: 0, zuzahlung: "heilmittel", benefits: ["wenn der Weg in die Praxis nicht möglich ist"] },
        // X4107 (data/amtlich/heilmittel.json): „Die Beratung zur Integration in das häusliche und soziale Umfeld kann einmal pro
        // Verordnungsfall oder orientierender Behandlungsmenge als Einzeltherapie erbracht werden und erfordert keine gesonderte
        // Verordnung. Diese Leistungsposition ist in der Anzahl der verordneten Therapien enthalten.“
        // Preis: X4107 158,05 € + Hausbesuch X9952 28,69 € = 186,74 € (Stand 2026), gerundet 187 €. Je nach Behandlungsart auch
        // X4108 (182,51 €), X4109 oder X4112 (je 158,05 €). Eine Einheit der Verordnung neben er_hb (Zusatz, keine Alternative):
        // Zuzahlung ohne zweite Pauschale ("heilmittelZusatz").
        { id: "er_hb_beratung", zusatz: true, name: "Beratung zu Hause zum Alltag in Wohnung und Umfeld (Beratung zur Integration in das häusliche und soziale Umfeld, 120 Minuten)", type: "kasse", price: 187, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung, für Kinder ohne Zuzahlung", "einmal im Verordnungsfall, ohne eigene Verordnung"], kasseWenn: "Zählt als eine der verordneten Einheiten, nicht als zusätzliche Einheit." },
        // X9952 Hausbesuch inkl. Wegegeld = 28,69 € je Besuch (data/amtlich/heilmittel.json, Stand 29.06.2026; KVSH,
        // https://www.kvsh.de/fileadmin/user_upload/dokumente/Praxis/Verordnungen/Heilmittel/Heilmittelpreise_1.7.2026.pdf), gerundet
        // 29 €; in einer sozialen Einrichtung 18,71 € je Person. In er_hb_beratung schon enthalten.
        { id: "er_hb_pauschale", zusatz: true, name: "Anfahrt zum Hausbesuch auf Verordnung (Einsatzpauschale inkl. Wegegeld, je Besuch)", type: "kasse", price: 29, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung, für Kinder ohne Zuzahlung", "je Hausbesuchstermin"], kasseWenn: "Nur wenn der Hausbesuch auf der Verordnung steht.", einordnung: "In einer Einrichtung, z. B. im Pflegeheim, gilt ein eigener Betrag je Person. Beim Beratungstermin zu Hause ist die Pauschale im Betrag schon enthalten." },
      ],
    },
    {
      id: "ergo_privat", label: "Selbstzahlerangebote", bereich: "Privat",
      options: [
        { id: "er_lern", name: "Konzentrations- und Lerntraining (Kind)", type: "igel", price: 55, benefits: ["Einzelstunde"] },
        { id: "er_hand", name: "Handtherapie ohne Verordnung", type: "igel", price: 60, benefits: ["nach Verletzung oder Überlastung"] },
        // HeilM-RL SB 1 (u. a. „traumatischen Gelenkerkrankungen/ Operationsfolgen“), vorrangig motorisch-funktionelle Behandlung,
        // „bis zu 10x/VO“. Preis: X4102 = 59,27 € × 10 = 592,70 € (data/amtlich/heilmittel.json, Stand 29.06.2026), gerundet 593 €.
        { id: "er_hand_kasse", zusatz: true, name: "Handtherapie auf Verordnung (motorisch-funktionelle Behandlung, 10 Einheiten)", type: "kasse", price: 593, einzelpreis: 59.27, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung, für Kinder ohne Zuzahlung", "wenn Ärztin oder Arzt eine Erkrankung oder Verletzung an Hand oder Gelenken feststellt"], kasseWenn: "Ohne Verordnung bleibt Handtherapie eine Selbstzahlerleistung.", einordnung: "Nur mit Verordnung nach ärztlicher Untersuchung." },
      ],
    },
  ],
  logo: [
    {
      id: "logo_schlucken", label: "Schluckstörung", bereich: "Schlucken",
      options: [
        { id: "lo_schluck", name: "Schlucktherapie auf Verordnung", type: "kasse", price: 0, zuzahlung: "heilmittel", benefits: ["z. B. nach Schlaganfall"] },
        // 39901 „Ärztlich verordneter Hausbesuch … in deren oder dessen Privathaushalt (einschl. Einrichtungen des „Betreuten
        // Wohnens“), in einer Kurzzeitpflege i. S. des § 42 SGB XI oder in einer sozialen Einrichtung … Einsatzpauschale inkl.
        // Wegegeld“ = 23,06 € je Besuch (data/amtlich/heilmittel.json, gültig ab 01.07.2026), gerundet 23 €. HeilM-RL § 11 Abs. 1
        // (https://www.g-ba.de/downloads/62-492-2324/HeilM-RL_2020-10-15_iK-2021-01-01.pdf): „Die Verordnung eines Hausbesuchs ist nur
        // dann zulässig, wenn …“. Auf derselben Verordnung: Zuzahlung ohne zweite Pauschale ("heilmittelZusatz").
        { id: "lo_schluck_hb", zusatz: true, name: "Schlucktherapie als Hausbesuch auf Verordnung (je Besuch)", type: "kasse", price: 23, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "auch im Pflegeheim oder in der Kurzzeitpflege"], kasseWenn: "Nur wenn die Ärztin oder der Arzt den Hausbesuch auf der Verordnung angekreuzt hat." },
      ],
    },
    {
      id: "logo_stimme_beruf", abAlter: 16, label: "Stimmtraining für Sprechberufe", bereich: "Stimme",
      options: [
        { id: "lo_stimmtraining", name: "Stimmtraining ohne Erkrankung (je Einheit)", type: "igel", price: 65, benefits: ["für Lehrkräfte, Callcenter, Bühne"] },
        // Heilmittelkatalog ST2 (HeilM-RL, https://www.g-ba.de/downloads/62-492-2324/HeilM-RL_2020-10-15_iK-2021-01-01.pdf):
        // „ST2 Funktionell bedingte Erkrankungen der Stimme … Stimmtherapie-30 Stimmtherapie-45 Stimmtherapie-60 … Höchstmenge je
        // VO: - bis zu 10x/VO“. Preis: 33103 Einzel-Therapie 45 Minuten = 76,06 € × 10 = 760,60 € (data/amtlich/heilmittel.json,
        // gültig ab 01.07.2026), gerundet 761 €. Eigene Verordnung: volle Zuzahlung mit Pauschale.
        // Zusatz statt Hauptoption: Kassenleistung nur mit ärztlich festgestellter Stimmstörung. Als Hauptoption wäre sie bei
        // jedem Stimmtraining ohne Erkrankung vorgewählt.
        { id: "lo_stimme_kasse", zusatz: true, name: "Stimmtherapie auf Verordnung bei Stimmstörung (10 Einheiten à 45 Minuten)", type: "kasse", price: 761, einzelpreis: 76.06, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "wenn Ärztin oder Arzt eine Stimmstörung feststellt, z. B. Heiserkeit oder Stimme hält nicht durch"], kasseWenn: "Ohne Stimmstörung bleibt Stimmtraining eine Selbstzahlerleistung.", einordnung: "Nur mit Verordnung nach ärztlicher Untersuchung, z. B. in der HNO-Praxis." },
      ],
    },
  ],
  podo: [
    {
      id: "nagelspange", label: "Eingewachsener Nagel", bereich: "Nagel",
      options: [
        { id: "po_spange_kasse", name: "Nagelkorrekturspange auf Verordnung", type: "kasse", price: 0, zuzahlung: "heilmittel", benefits: ["Heilmittel bei entsprechender Diagnose"] },
        { id: "po_spange_privat", name: "Nagelkorrekturspange privat", type: "igel", price: 70, benefits: ["ohne Operation"] },
      ],
    },
    {
      id: "fusspflege", label: "Kosmetische Fußpflege", bereich: "Pflege",
      options: [
        { id: "po_fusspflege", name: "Medizinische Fußpflege ohne Verordnung", type: "igel", price: 35, benefits: ["Nägel, Hornhaut, Pflege"] },
        // Leistungskatalog: therapieberufe-heilmittel-nagelprothetik (Selbstzahler)
        { id: "po_nagelprothetik", name: "Nagelprothetik (je Nagel)", type: "igel", price: 40, benefits: ["Kunstnagel nach Nagelverlust"] },
      ],
    },
  ],
  heilpraktiker: [
    {
      id: "akupunktur_hp", label: "Akupunktur", bereich: "Behandlung",
      options: [
        { id: "hp_akup", name: "Akupunktur (je Sitzung)", type: "igel", price: 55, benefits: ["Orientierung am Gebührenverzeichnis für Heilpraktiker"], kasseWenn: "Manche privaten Zusatzversicherungen erstatten einen Teil. Bitte vorher dort fragen." },
      ],
    },
  ],
  uro: [
    {
      id: "inkontinenz", label: "Blasenschwäche und Inkontinenz", bereich: "Blase",
      options: [
        { id: "uro_inko_diag", name: "Abklärung (Urin, Ultraschall, Restharn)", type: "kasse", price: 0, benefits: ["Kassenleistung bei Beschwerden"] },
        { id: "uro_inko_bb", name: "Beckenbodentraining in der Physiotherapie", type: "kasse", price: 0, zuzahlung: "heilmittel", benefits: ["Heilmittel auf Verordnung"] },
        { id: "uro_inko_hm", name: "Inkontinenzhilfsmittel auf Rezept", type: "kasse", price: 0, zuzahlung: "hilfsmittel", benefits: ["Kassenleistung mit Zuzahlung"] },
        { id: "uro_inko_magnet", zusatz: true, name: "Magnetstimulation des Beckenbodens", type: "igel", price: 40, benefits: ["ohne Ausziehen, im Sitzen"], nutzen: NUTZEN_FRAGEN },
        // Hilfsmittelverzeichnis 09.37.03.0 „Inkontinenztherapiegeräte mit Therapiespeicher“ und 09.37.03.1 „… mit Biofeedback“
        // (data/amtlich/hilfsmittel.json); andere Produktgruppe als uro_inko_hm (PG 15).
        { id: "uro_inko_estim", nurGkv: true, zusatz: true, name: "Gerät zur Elektrostimulation des Beckenbodens für zu Hause auf Rezept (Inkontinenztherapiegerät)", type: "kasse", price: 0, zuzahlung: "hilfsmittel", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "auch mit Biofeedback"], kasseWenn: "Mit ärztlicher Verordnung als Hilfsmittel." },
      ],
    },
    {
      id: "hwi", label: "Wiederkehrende Harnwegsinfekte", bereich: "Blase",
      options: [
        { id: "uro_hwi_kultur", name: "Urinkultur und gezielte Behandlung", type: "kasse", price: 0, benefits: [] },
        { id: "uro_hwi_immun", zusatz: true, name: "Immunprophylaxe (orale Impfung gegen Harnwegsinfekte)", type: "igel", price: 60, benefits: ["Kapseln zum Einnehmen"], kasseWenn: "Manche Kassen erstatten auf Antrag." },
        // TK (https://www.tk.de/techniker/krankheit-und-behandlungen/erkrankungen/behandlungen-und-medizin/gynaekologische-und-urologische-erkrankungen/blasenentzuendungen-vorbeugen-2017340):
        // „Frauen, die immer wieder Blasenentzündungen haben, können Antibiotika in einer niedrigen Dosierung vorbeugend einnehmen.“
        // „… häufig über 3 bis 6 Monate.“ Arzneimittel auf Kassenrezept, Zuzahlung je Packung.
        { id: "uro_hwi_ab", nurGkv: true, zusatz: true, name: "Vorbeugende Antibiotika in niedriger Dosis über mehrere Monate auf Kassenrezept", type: "kasse", price: 0, zuzahlung: "arzneimittel", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung je Packung", "Einnahme häufig über 3 bis 6 Monate"], einordnung: "Beschrieben für Frauen mit immer wiederkehrenden Blasenentzündungen." },
      ],
    },
    {
      id: "maennergesundheit", geschlecht: "M", label: "Männergesundheit und Erektionsstörung", bereich: "Männergesundheit",
      options: [
        { id: "uro_ed_diag", name: "Abklärung der Ursache (Labor, Gefäße, Hormone)", type: "kasse", price: 0, benefits: ["Kassenleistung bei Beschwerden"] },
        { id: "uro_ed_swt", zusatz: true, name: "Stoßwellentherapie bei Erektionsstörung (je Sitzung)", type: "igel", price: 150, benefits: ["ohne Medikamente"], nutzen: NUTZEN_FRAGEN },
        // Leistungskatalog: urologie-andrologie-testosteron-check (Kasse nur bei medizinischer Indikation, sonst Selbstzahler)
        { id: "uro_testosteron", zusatz: true, name: "Testosteron-Bestimmung ohne Beschwerden", type: "igel", price: 30, benefits: ["Blutwert"], kasseWenn: "Bei Beschwerden oder Verdacht Kassenleistung.", nutzen: NUTZEN_FRAGEN },
        // betanet (https://www.betanet.de/erektile-dysfunktion.html): „Die Krankenkassen zahlen deshalb keine Medikamente zur
        // Behandlung einer ED.“ (§ 34 Abs. 1 SGB V). Bezahlt wird in der Apotheke: ohneBetrag. Für Privatversicherte keine Aussage
        // in der Quelle, deshalb kein ohneErstattung.
        {
          id: "uro_ed_tabletten", zusatz: true, name: "Tabletten gegen Erektionsstörung auf Privatrezept", type: "igel", price: 0,
          benefits: ["Beratung und Verordnung"],
          ohneBetrag: "Tabletten gegen Erektionsstörung zahlt die Kasse nicht. Den Preis nennt die Apotheke, deshalb steht hier kein Betrag.",
          ohneBetragPkv: "Den Preis für Tabletten gegen Erektionsstörung nennt die Apotheke, deshalb steht hier kein Betrag.",
        },
        // betanet (Seite oben): „Die Vakuumerektionshilfe ist im GKV-Hilfsmittelverzeichnis gelistet“, „Voraussetzung ist eine ärztliche
        // Verordnung.“ Hilfsmittelverzeichnis 99.27.02.0 „Vakuum-Erektionssysteme“ (data/amtlich/hilfsmittel.json).
        { id: "uro_ed_vakuum", nurGkv: true, zusatz: true, name: "Vakuumpumpe als Erektionshilfe auf Rezept (Vakuum-Erektionssystem)", type: "kasse", price: 0, zuzahlung: "hilfsmittel", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "ohne Medikamente"], kasseWenn: "Mit ärztlicher Verordnung als Hilfsmittel." },
      ],
    },
    {
      id: "vasektomie", geschlecht: "M", abAlter: 18, label: "Vasektomie (Sterilisation des Mannes)", bereich: "Männergesundheit",
      options: [
        { id: "uro_vasek", name: "Vasektomie inklusive Kontrollspermiogramm", type: "igel", price: 550, benefits: ["ambulant, in örtlicher Betäubung"], kasseWenn: "Die Kasse zahlt nur aus medizinischem Grund." },
      ],
    },
  ],
  gyn: [
    {
      id: "verhuetung", geschlecht: "W", abAlter: 12, bisAlter: 55, label: "Verhütung", bereich: "Verhütung",
      options: [
        // § 24a SGB V: Beratung, Untersuchung und Verordnung sind in jedem Alter Kassenleistung (Abs. 1). Das
        // verschreibungspflichtige Mittel zahlt die Kasse bis zum vollendeten 22. Lebensjahr (Abs. 2); danach zahlt die Frau
        // die Pille in der Apotheke selbst (Privatrezept). Die Praxis rechnet dafür keine IGeL ab.
        {
          id: "gyn_pille", name: "Pille auf Kassenrezept", type: "kasse", price: 0, mittelKasseBisAlter: 21,
          nameOhneKassenrezept: "Beratung und Verordnung der Pille (Privatrezept)",
          benefits: ["Beratung, Untersuchung und Verordnung"], kasseWenn: "Bis zum 22. Geburtstag gibt es das Mittel auf Kassenrezept, ab 18 mit Zuzahlung.",
          aufpreisFest: "Das Mittel zahlen Sie in der Apotheke selbst.", aufpreisFestAbAlter: 22,
        },
        // Barmer (https://www.barmer.de/unsere-leistungen/leistungen-a-z/familie/empfaengnisverhuetung-1055564): „hormonhaltige Verhütungspflaster oder Spirale für Versicherte unter 22 Jahren“, auch Verhütungsringe.
        // Aufbau wie gyn_pille; weitere Kassenleistung hinter der Pille (die bleibt vorgewählt).
        {
          id: "gyn_ring_pflaster", name: "Verhütungsring oder Verhütungspflaster auf Kassenrezept", type: "kasse", price: 0, mittelKasseBisAlter: 21,
          nameOhneKassenrezept: "Beratung und Verordnung von Verhütungsring oder Verhütungspflaster (Privatrezept)",
          benefits: ["Beratung, Untersuchung und Verordnung"], kasseWenn: "Bis zum 22. Geburtstag gibt es das Mittel auf Kassenrezept, ab 18 mit Zuzahlung.",
          aufpreisFest: "Das Mittel zahlen Sie in der Apotheke selbst.", aufpreisFestAbAlter: 22, einordnung: "Alternative zur Pille, gleiche Kassenregel.",
        },
        {
          id: "gyn_spirale", name: "Hormon- oder Kupferspirale inklusive Einlage", type: "igel", price: 350, mittelKasseBisAlter: 21, benefits: ["Verhütung über mehrere Jahre"], kasseWenn: "Bis zum 22. Geburtstag zahlt die Kasse das Verhütungsmittel auf Kassenrezept.",
          aufpreisFest: VERHUETUNG_UNTER_22, aufpreisFestBisAlter: 21,
        },
        // Leistungskatalog: gynaekologie-geburtshilfe-verhuetungsstaebchen (Selbstzahler)
        {
          id: "gyn_staebchen", name: "Verhütungsstäbchen inklusive Einlage", type: "igel", price: 300, mittelKasseBisAlter: 21, benefits: ["Hormonstäbchen im Oberarm, Verhütung über mehrere Jahre"], kasseWenn: "Bis zum 22. Geburtstag zahlt die Kasse das Verhütungsmittel auf Kassenrezept.",
          aufpreisFest: VERHUETUNG_UNTER_22, aufpreisFestBisAlter: 21,
        },
        // DAK (https://www.dak.de/dak/gesundheit/familie-leben/sexualitaet/verhuetung/dreimonatsspritze_155790): Mittel „etwa 20 bis 50
        // Euro“, dazu für das Setzen der Injektion eine Gebühr „von etwa 15 Euro“; Folgeinjektion spätestens nach 14 Wochen. Mittel bis
        // zum 22. Geburtstag auf Kassenrezept (§ 24a Abs. 2 SGB V; Barmer, Quelle bei gyn_ring_pflaster).
        // Aufbau wie gyn_spirale.
        {
          // Bis 21 (GKV) zahlt die Kasse das Mittel: neutraler Name, sonst nameOhneKassenrezept mit dem Mittel aus der Apotheke.
          id: "gyn_spritze", name: "Dreimonatsspritze (je Spritze)", nameOhneKassenrezept: "Dreimonatsspritze (je Spritze, zzgl. Mittel aus der Apotheke)",
          type: "igel", price: 15, mittelKasseBisAlter: 21, benefits: ["Spritze in der Praxis, die nächste spätestens nach 14 Wochen"], kasseWenn: "Bis zum 22. Geburtstag zahlt die Kasse das Verhütungsmittel auf Kassenrezept.",
          aufpreisFest: SPRITZE_UNTER_22, aufpreisFestBisAlter: 21,
        },
      ],
    },
    {
      id: "wechseljahre", geschlecht: "W", abAlter: 40, label: "Wechseljahre", bereich: "Hormone",
      options: [
        { id: "gyn_wj_ber", name: "Beratung und Behandlung bei Beschwerden", type: "kasse", price: 0, benefits: [] },
        { id: "gyn_wj_horm", name: "Hormonstatus ohne Beschwerden", type: "igel", price: 60, benefits: ["Blutwerte"], nutzen: NUTZEN_FRAGEN },
        // Mobil Krankenkasse (https://mobil-krankenkasse.de/unsere-leistungen/krankheiten-und-behandlungen/therapien/lasertherapie-vaginale-Erkrankungen.html):
        // „Wir übernehmen die Kosten für die Lasertherapie bei den Erkrankungen Lichen sclerosus und vulvovaginale Atrophie.“, in
        // teilnehmenden Praxen; Magazin 04-2024: „In der Regel sind drei Anwendungen im Abstand von vier bis sechs Wochen …“. Kein
        // belegter Betrag: ohneBetrag.
        {
          id: "gyn_wj_laser", zusatz: true, name: "Lasertherapie der Scheide bei Trockenheit in den Wechseljahren (vaginale Lasertherapie, je Sitzung)", type: "igel", price: 0,
          benefits: ["Laser-Applikator in der Scheide", "in der Regel drei Sitzungen im Abstand von vier bis sechs Wochen"],
          kasseWenn: "Einzelne Krankenkassen zahlen bei vulvovaginaler Atrophie oder Lichen sclerosus in teilnehmenden Praxen.",
          ohneBetrag: "Eine Lasertherapie der Scheide bei Trockenheit ist auch möglich. Einzelne Krankenkassen zahlen sie in teilnehmenden Praxen. Ihre Praxis nennt den Preis je Sitzung einzeln, deshalb steht hier kein Betrag.",
          ohneBetragPkv: "Eine Lasertherapie der Scheide bei Trockenheit ist auch möglich. Ihre Praxis nennt den Preis je Sitzung einzeln, deshalb steht hier kein Betrag.",
          nutzen: NUTZEN_FRAGEN,
        },
      ],
    },
    {
      id: "hpv", geschlecht: "W", abAlter: 9, bisAlter: 45, label: "HPV-Impfung", bereich: "Impfung",
      options: [
        // STIKO: 9 bis 14 Jahre, Nachholimpfung bis 17. Ab 18 die Impfung als Erwachsene.
        { id: "gyn_hpv_kasse", name: "HPV-Impfung nach STIKO (9 bis 14 Jahre, Nachholimpfung bis 17)", type: "kasse", price: 0, zeigenBisAlter: 17, benefits: [] },
        { id: "gyn_hpv_privat", name: "HPV-Impfung als Erwachsene (je Dosis)", type: "igel", price: 160, zeigenAbAlter: 18, benefits: ["Impfung gegen humane Papillomviren"], kasseWenn: "Manche Krankenkassen erstatten die Impfung auch später. Bitte vorher bei der Kasse fragen." },
      ],
    },
  ],
  hausarzt: [
    {
      id: "impfen", label: "Impfungen nach STIKO", bereich: "Impfung",
      options: [
        { id: "ha_impf_stiko", name: "Standard- und Auffrischimpfungen (z. B. Tetanus, Grippe ab 60)", type: "kasse", price: 0, benefits: ["Kassenleistung nach Schutzimpfungs-Richtlinie"] },
        // STIKO: Standardimpfung ab 60, Indikationsimpfung bei erhöhtem Risiko ab 50 (daher sichtbar ab 50). Eigener Punkt
        // zusätzlich zu den übrigen Impfungen, auch als Kassenleistung (lib/medicalProposals.ts); zwischen 50 und 59 ohne
        // erhöhtes Risiko Selbstzahlerleistung. Preis: Beispiel für zwei Impfdosen (Privatversicherte, Selbstzahler).
        { id: "ha_impf_gs", zusatz: true, name: "Gürtelrose-Impfung (zwei Impfdosen)", type: "kasse", price: 460, kasseAbAlter: 60, zeigenAbAlter: 50, kasseWenn: "Bei erhöhtem Risiko ab 50 Kassenleistung.", benefits: ["Kassenleistung ab 60, bei erhöhtem Risiko ab 50"] },
        // G-BA, Pressemitteilung 1203 (https://www.g-ba.de/presse/pressemitteilungen-meldungen/1203/): „alle gesetzlich
        // Versicherten ab einem Alter von 75 Jahren“, „Versicherte mit deutlich erhöhtem Risiko für einen schweren
        // RSV-Erkrankungsverlauf ab einem Alter von 60 Jahren“, auch „bei Bewohnerinnen und Bewohnern von Pflegeinrichtungen“.
        // Preis: Arexvy 1 Stück, „Verkaufspreis: 230,56 €“ (DocMorris, abgerufen 16.12.2026), gerundet 231 €; die Impfung selbst
        // berechnet die Praxis nach GOÄ dazu (Ziffer nicht in data/amtlich/goae.json). Aufbau wie ha_impf_gs.
        { id: "ha_impf_rsv", zusatz: true, name: "RSV-Impfung für Ältere (eine Impfdosis)", type: "kasse", price: 231, kasseAbAlter: 75, zeigenAbAlter: 60, kasseWenn: "Ab 60 Kassenleistung bei deutlich erhöhtem Risiko für einen schweren Verlauf und im Pflegeheim.", benefits: ["einmalige Impfung", "Kassenleistung ab 75, mit erhöhtem Risiko ab 60"], einordnung: "Der Betrag ist der Preis des Impfstoffs. Die Impfung selbst berechnet die Praxis dazu." },
      ],
    },
    {
      id: "chroniker", label: "Chronische Erkrankung (Diabetes, KHK, Asthma, COPD)", bereich: "Chronisch",
      options: [
        { id: "ha_dmp", name: "Strukturiertes Behandlungsprogramm (DMP)", type: "kasse", price: 0, benefits: ["regelmäßige Kontrollen, Schulungen"] },
        // KBV (https://www.kbv.de/praxis/patientenversorgung/dmp): „Die Teilnahme an einem DMP ist für Patientinnen und Patienten
        // freiwillig und kostenlos.“ Weitere Kassenleistung hinter ha_dmp (ha_dmp bleibt vorgewählt).
        { id: "ha_regelversorgung", name: "Behandlung ohne Teilnahme am Programm", type: "kasse", price: 0, benefits: ["Behandlung bei der Hausärztin oder dem Hausarzt wie bisher"], kasseWenn: "Die Teilnahme am Programm (DMP) ist freiwillig." },
        // Pharmazeutische Zeitung, 12.02.2026 (https://www.pharmazeutische-zeitung.de/diabetes-app-mit-glucose-tracking-dauerhaft-gelistet-162696/):
        // „Diese DiGA kann nicht-insulinpflichtigen Patienten mit Typ-2-Diabetes für drei Monate verordnet werden“,
        // „Erstattungsfähigkeit zulasten der Gesetzlichen Krankenversicherung.“ Für KHK, Asthma, COPD nicht geprüft: „falls gelistet“.
        { id: "ha_diga", nurGkv: true, zusatz: true, name: "App auf Rezept (digitale Gesundheitsanwendung, DiGA), falls für die Erkrankung eine gelistet ist", type: "kasse", price: 0, benefits: ["Verordnung auf Kassenrezept", "nur Apps aus dem Verzeichnis des BfArM"], kasseWenn: "Beispiel: Für Typ-2-Diabetes ohne Insulin gibt es eine dauerhaft gelistete App, die für drei Monate verordnet werden kann." },
        // § 31a SGB V (https://www.gesetze-im-internet.de/sgb_5/__31a.html, gelesen bei https://dejure.org/gesetze/SGB_V/31a.html):
        // „Versicherte, die gleichzeitig mindestens drei verordnete Arzneimittel anwenden, haben Anspruch auf Erstellung und
        // Aushändigung eines Medikationsplans in Papierform“; elektronischer Medikationsplan nach § 334 SGB V.
        { id: "ha_medikationsplan", nurGkv: true, zusatz: true, name: "Medikationsplan auf Papier und elektronisch (ab drei verordneten Arzneimitteln)", type: "kasse", price: 0, benefits: ["Liste aller Medikamente mit Einnahme", "auf Papier und in der elektronischen Patientenakte"], kasseWenn: "Nur wenn Sie gleichzeitig mindestens drei verordnete Arzneimittel anwenden." },
      ],
    },
  ],
  haut: [
    {
      id: "haare", label: "Haarausfall", bereich: "Haare",
      options: [
        { id: "haut_haar_diag", name: "Abklärung der Ursache", type: "kasse", price: 0, benefits: ["Kassenleistung bei krankhaftem Haarausfall"] },
        { id: "haut_trichogramm", zusatz: true, name: "Trichogramm / Haaranalyse", type: "igel", price: 45, benefits: ["Zählung der Haarwachstumsphasen"] },
        // § 34 Abs. 1 SGB V (https://www.gesetze-im-internet.de/sgb_5/__34.html): ausgeschlossen sind Arzneimittel, die überwiegend
        // „… zur Verbesserung des Haarwuchses dienen.“ Bezahlt wird in der Apotheke, Preis je Mittel: ohneBetrag, ohneErstattung.
        // Patiententexte sagen „für den Haarwuchs“ (ohne das Wort „besser“).
        {
          id: "haut_haar_mittel", zusatz: true, ohneErstattung: true, name: "Mittel für den Haarwuchs auf Privatrezept", type: "igel", price: 0,
          benefits: ["Rezept, das Sie in der Apotheke selbst bezahlen"],
          kasseWenn: "Arzneimittel, die überwiegend dem Haarwuchs dienen, zahlt die Kasse nicht (§ 34 Abs. 1 SGB V). Die Abklärung der Ursache bleibt Kassenleistung.",
          ohneBetrag: "Mittel für den Haarwuchs zahlt die Kasse nicht. Sie bezahlen sie in der Apotheke. Der Preis hängt vom Mittel ab, deshalb steht hier kein Betrag.",
          ohneBetragPkv: "Mittel für den Haarwuchs bezahlen Sie in der Apotheke. Der Preis hängt vom Mittel ab, deshalb steht hier kein Betrag.",
        },
      ],
    },
    {
      id: "akne", label: "Akne und Hautbild", bereich: "Haut",
      options: [
        { id: "haut_akne_kasse", name: "Medizinische Aknetherapie", type: "kasse", price: 0, benefits: ["Kassenleistung bei Akne"] },
        { id: "haut_peeling", zusatz: true, name: "Chemisches Peeling (je Sitzung)", type: "igel", price: 90, benefits: ["Peeling der oberen Hautschicht"], nutzen: NUTZEN_FRAGEN },
      ],
    },
  ],
  augen: [
    {
      id: "trockenes_auge", label: "Trockenes Auge", bereich: "Oberfläche",
      options: [
        { id: "au_trocken_kasse", name: "Untersuchung und Behandlung", type: "kasse", price: 0, benefits: ["Kassenleistung bei Beschwerden"] },
        { id: "au_ipl", zusatz: true, name: "Lidrandbehandlung mit Lichtimpulsen (IPL, je Sitzung)", type: "igel", price: 120, benefits: ["bei Funktionsstörung der Liddrüsen"], nutzen: NUTZEN_FRAGEN },
        // AM-RL Anlage I Nr. 41 (https://www.g-ba.de/downloads/83-691-869/AM-RL-I-OTC-2024-01-20.pdf) und Anlage V, Fassung vom
        // 08.12.2026 (https://www.g-ba.de/downloads/83-691-1146/AM-RL-V_2026-12-08.pdf, z. B. HYLO-GEL): „Synthetische
        // Tränenflüssigkeit bei Autoimmun-Erkrankungen (Sjögren-Syndrom …), Fehlen oder Schädigung der Tränendrüse, Fazialisparese
        // oder bei Lagophthalmus.“ Zuzahlung je Packung nach § 61 SGB V ("arzneimittel").
        { id: "au_traenenersatz", nurGkv: true, zusatz: true, name: "Tränenersatzmittel auf Kassenrezept bei bestimmten Erkrankungen (z. B. Sjögren-Syndrom, Fazialisparese)", type: "kasse", price: 0, zuzahlung: "arzneimittel", benefits: ["Kassenrezept mit gesetzlicher Zuzahlung je Packung"], kasseWenn: "Tränenersatzmittel zahlt die Kasse nur bei bestimmten Erkrankungen, zum Beispiel Sjögren-Syndrom, Fazialisparese oder fehlender Tränendrüse, und nur für Mittel, die dafür zugelassen sind." },
      ],
    },
    {
      id: "lasern", abAlter: 18, label: "Augenlasern und Linsenchirurgie auf Wunsch", bereich: "Refraktive Chirurgie",
      options: [
        { id: "au_vorunters", name: "Voruntersuchung zur Eignung", type: "igel", price: 150, benefits: ["Untersuchung vor einem Eingriff"] },
        // Leistungskatalog: weitere-selbstzahler-eingriffe-augenlasern-prk-lasek, -lasik-femto-lasik, -smile, -linsentausch
        { id: "au_prk", name: "Augenlasern an der Oberfläche (PRK/LASEK, je Auge)", type: "igel", price: 1300, benefits: ["Laser auf der Hornhautoberfläche, auch bei dünner Hornhaut"], kasseWenn: "Die Kasse zahlt nicht." },
        { id: "au_lasik", name: "Augenlasern mit LASIK (je Auge)", type: "igel", price: 1800, benefits: ["Laserbehandlung der Hornhaut"], kasseWenn: "Die Kasse zahlt nicht." },
        { id: "au_lentikel", name: "Augenlasern mit Lentikelextraktion (je Auge)", type: "igel", price: 2300, benefits: ["Laserbehandlung über einen kleinen Schnitt in der Hornhaut"], kasseWenn: "Die Kasse zahlt nicht." },
        { id: "au_linsentausch", name: "Linsentausch auf Wunsch (je Auge)", type: "igel", price: 2800, benefits: ["Kunstlinse bei starker Fehlsichtigkeit"], kasseWenn: "Bei Grauem Star zahlt die Kasse die Operation mit einer Standardlinse." },
        // Augenklinik (https://www.augenklinik.de/behandlung/sehen-ohne-brille.html): Linse, „die bei starker Fehlsichtigkeit zusätzlich
        // zur natürlichen Augenlinse in das Auge implantiert werden kann“. Leistungskatalog: weitere-selbstzahler-eingriffe-linsentausch
        // („Selbstzahler (keine Kassenleistung)“). Keine eigene Ziffer in goae.json: ohneBetrag.
        {
          id: "au_phake", name: "Zusatzlinse im Auge bei starker Fehlsichtigkeit (phake Linse, je Auge)", type: "igel", price: 0,
          benefits: ["Kunstlinse zusätzlich zur eigenen Linse"], kasseWenn: "Die Kasse zahlt nicht.", einordnung: "Die eigene Linse bleibt im Auge.",
          ohneBetrag: "Eine Zusatzlinse bei starker Fehlsichtigkeit zahlt die Kasse nicht. Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.",
          ohneBetragPkv: "Ihre Praxis nennt den Preis für eine Zusatzlinse bei starker Fehlsichtigkeit einzeln, deshalb steht hier kein Betrag.",
        },
      ],
    },
  ],
  hno: [
    {
      id: "tinnitus", label: "Tinnitus", bereich: "Ohr",
      options: [
        { id: "hno_tin_diag", name: "Hördiagnostik und Abklärung", type: "kasse", price: 0, benefits: [] },
        { id: "hno_tin_app", name: "Digitale Gesundheitsanwendung (DiGA) auf Rezept, falls gelistet", type: "kasse", price: 0, benefits: ["Kassenleistung auf Verordnung"] },
        // Hilfsmittel-Richtlinie § 24 (https://www.g-ba.de/downloads/62-492-3815/HilfsM-RL_2025-02-20_iK-2025-05-16.pdf): Tinnitusgerät
        // bei chronischem Tinnitus „nach durchgeführter Bestimmung der Tinnitusfrequenz“; kombiniertes Gerät nur, „wenn die
        // Hörgeräteversorgung allein zur Minderung der Tinnitus…“ nicht reicht; Kontrolle „nach einer Erprobungsphase von mindestens
        // vier Wochen“ (Abs. 2). Vgl. hoerakustik/hk_noiser.
        { id: "hno_tin_geraet", nurGkv: true, zusatz: true, name: "Tinnitusgerät (Rauschgerät) auf Kassenrezept bei chronischem Tinnitus", type: "kasse", price: 0, zuzahlung: "hilfsmittel", benefits: ["Kassenrezept mit gesetzlicher Zuzahlung", "Kontrolle nach einer Erprobungsphase von mindestens vier Wochen"], kasseWenn: "Die Kasse zahlt das Gerät bei chronischem Tinnitus nach Messung der Tinnitusfrequenz. Bei gleichzeitiger Hörminderung zahlt sie ein kombiniertes Gerät nur, wenn ein Hörgerät allein nicht reicht." },
      ],
    },
    {
      id: "allergie", label: "Heuschnupfen und Allergie", bereich: "Nase",
      options: [
        { id: "hno_allergietest", name: "Allergietest", type: "kasse", price: 0, benefits: ["Kassenleistung bei Beschwerden"] },
        { id: "hno_hypo", name: "Hyposensibilisierung", type: "kasse", price: 0, benefits: ["Kassenleistung, über 3 Jahre"] },
        // TK (https://www.tk.de/techniker/gesundheit-und-medizin/behandlungen-und-medizin/allergien-und-unvertraeglichkeiten/hyposensibilisierung-bei-heuschnupfen-2107794):
        // „nehmen Sie das Extrakt in Form von Tropfen oder Tabletten selbstständig zu Hause ein.“, „Beide Behandlungsmethoden dauern
        // etwa drei Jahre.“ Barmer (https://www.barmer.de/unsere-leistungen/leistungen-a-z/vorsorge/hyposensibilisierung-1055534):
        // Kassenleistung. Weitere Kassenleistung hinter dem Allergietest (bleibt vorgewählt), Zuzahlung je Packung.
        { id: "hno_slit", name: "Hyposensibilisierung mit Tropfen oder Tabletten zu Hause (sublinguale Immuntherapie)", type: "kasse", price: 0, zuzahlung: "arzneimittel", benefits: ["Kassenleistung, über etwa 3 Jahre", "Tropfen oder Tabletten unter die Zunge statt Spritzen"] },
      ],
    },
  ],
  ortho: [
    {
      id: "ruecken", label: "Rückenschmerzen", bereich: "Wirbelsäule",
      options: [
        { id: "or_ruecken_kasse", name: "Untersuchung, Physiotherapie auf Verordnung", type: "kasse", price: 0, zuzahlung: "heilmittel", benefits: ["Physiotherapie auf Verordnung der Ärztin oder des Arztes"] },
        { id: "or_akupunktur", name: "Akupunktur bei chronischem Kreuzschmerz", type: "kasse", price: 0, benefits: ["Kassenleistung bei mindestens 6 Monaten Beschwerden"] },
        { id: "or_rueckenkurs", zusatz: true, name: "Präventionskurs Rücken", type: "igel", price: 120, benefits: ["Kasse bezuschusst zertifizierte Kurse"] },
        // Zweitmeinungs-Richtlinie (Quelle bei gelenkschmerz/or_zweitmeinung_gelenk), Eingriff Wirbelsäule: Osteosynthese,
        // Spondylodese, Dekompression, Bandscheibe; „Nicht umfasst sind Eingriffe, die aufgrund von akuten traumatischen Ereignissen
        // oder aufgrund von akut auftretenden neurologischen Komplikationen notwendig sind.“, auch nicht bei Tumorerkrankungen.
        { id: "or_zweitmeinung_ws", nurGkv: true, zusatz: true, name: "Ärztliche Zweitmeinung vor einer geplanten Operation an der Wirbelsäule", type: "kasse", price: 0, benefits: ["Kassenleistung: Beratung durch eine zweite Fachärztin oder einen zweiten Facharzt, mit Untersuchung, falls erforderlich", "Befundunterlagen auf Wunsch, die Kosten trägt die Kasse"], kasseWenn: "Nur wenn Ihnen eine Ärztin oder ein Arzt zu dieser Operation rät, zum Beispiel an der Bandscheibe oder zur Versteifung. Die zweite Meinung gibt eine Ärztin oder ein Arzt mit Genehmigung der Kassenärztlichen Vereinigung, in einer Praxis oder Klinik, aber nicht dort, wo operiert werden soll.", einordnung: "Nicht bei Operationen nach einem Unfall, bei plötzlichen Nervenausfällen oder bei Tumoren." },
        // betanet und vdek wie ortho/or_gelenk_rehasport.
        { id: "or_ruecken_rehasport", nurGkv: true, zusatz: true, name: "Funktionstraining oder Rehasport auf Verordnung", type: "kasse", price: 0, benefits: ["Training in der Gruppe", "Antrag mit Verordnung der Ärztin oder des Arztes (Muster 56)"], kasseWenn: "Die Krankenkasse muss vorher zustimmen.", einordnung: "Funktionstraining in der Regel etwa 12 Monate, Rehasport etwa 50 Übungseinheiten in 18 Monaten." },
        // IGeL-Monitor (Seite osteopathie-bei-unspezifischen-kreuzschmerzen): „Die gesetzlichen Krankenkassen übernehmen die Kosten für
        // osteopathische Behandlungen nicht.“, „Allerdings erhalten manche Patientinnen und Patienten von ihrer Krankenkasse einen
        // Zuschuss.“, Kosten „zwischen 80 und 150 Euro pro Behandlungseinheit“ (kein amtlicher Betrag, keine GOÄ-Ziffer): ohneBetrag.
        {
          id: "or_osteopathie", zusatz: true, name: "Osteopathie (je Sitzung)", type: "igel", price: 0,
          benefits: ["manuelle Behandlung durch die Ärztin oder den Arzt mit Zusatzausbildung"],
          ohneBetrag: "Osteopathie zahlt die Kasse nicht, manche Krankenkassen geben einen Zuschuss. Ihre Praxis nennt den Preis je Sitzung, deshalb steht hier kein Betrag.",
          ohneBetragPkv: "Ihre Praxis nennt den Preis für Osteopathie je Sitzung einzeln, deshalb steht hier kein Betrag.",
          nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Osteopathie bei unspezifischen Kreuzschmerzen“ mit „unklar“.", nutzenQuelle: IGEL_OSTEOPATHIE,
        },
      ],
    },
    {
      id: "arbeitsunfall", label: "Arbeits- oder Wegeunfall", bereich: "Unfall",
      options: [
        { id: "or_bg", name: "Behandlung über die Berufsgenossenschaft", type: "kasse", kostentraeger: "bg", price: 0, benefits: ["keine Zuzahlung, Abrechnung mit der BG"] },
        // DGUV-Rundschreiben D 23/2025 vom 11.11.2025, Vordruck F 2410
        // (https://www.dguv.de/medien/landesverbaende/de/rundschreiben/lv3_nordost/archiv_d2025/lv3-d23-25.pdf): „Die EAP umfasst als
        // Komplextherapie stets Physiotherapie, Physikalische Therapie und Medizinische Trainingstherapie.“ und „Die erste
        // EAP-Verordnung sowie eine EAP-Verordnung über die sechste Woche hinaus bedürfen jeweils einer Kostenzusage des
        // Unfallversicherungsträgers.“ UV-GOÄ (data/amtlich/uvgoae.json) ohne eigene EAP-Vergütung: Preis 0.
        { id: "or_bg_eap", zusatz: true, name: "Physiotherapie mit Gerätetraining über die BG (Erweiterte Ambulante Physiotherapie, EAP)", type: "kasse", kostentraeger: "bg", price: 0, benefits: ["Physiotherapie, physikalische Therapie und Trainingstherapie zusammen", "Abrechnung mit der BG"], kasseWenn: "Verordnet die Durchgangsärztin oder der Durchgangsarzt. Die BG sagt die Kosten vorher zu." },
      ],
    },
  ],
  kinder: [
    {
      id: "impfen_kind", bisAlter: 17, label: "Impfungen nach STIKO", bereich: "Impfung",
      options: [
        { id: "ki_impf", name: "Impfungen nach Impfkalender", type: "kasse", price: 0, benefits: [] },
        // Keine Impfung, sondern Antikörper (passive Immunisierung), deshalb ein eigener Punkt. BMG
        // (https://www.bundesgesundheitsministerium.de/themen/praevention/impfungen/schutz-vor-rsv-infektionen/rsv-prophylaxe-neugeborene-und-saeuglinge):
        // STIKO „empfiehlt allen Neugeborenen und Säuglingen in ihrer ersten RSV-Saison eine einmalige RSV-Prophylaxe.“; „Säuglinge
        // haben durch die RSV-Prophylaxeverordnung bis zur Vollendung des ersten Lebensjahres einen Versorgungsanspruch.“ Kinder bis
        // 24 Monate mit hohem Risiko auch in der zweiten Saison, deshalb sichtbar bis 1 Jahr. Ärztliche Leistung GOP 01941
        // (data/amtlich/kv_regional.json, z. B. HB 01941 „RSV-Prophylaxe“). Kein Privat-Beispielpreis (Preis des Mittels nicht belegt).
        { id: "ki_rsv", zusatz: true, zeigenBisAlter: 1, name: "Antikörper gegen RSV für Säuglinge (RSV-Prophylaxe)", type: "kasse", price: 0, benefits: ["einmalige Gabe in der ersten RSV-Saison", "Antikörper, keine Impfung"], kasseWenn: "Kassenleistung bis zum 1. Geburtstag. Kinder mit hohem Risiko bekommen sie auch in der zweiten RSV-Saison auf Kasse." },
        // DAK (https://www.dak.de/dak/leistungen/praevention-und-vorsorge/impfungen/meningokokken-b-impfung-kinder_233366): „Die STIKO
        // empfiehlt die Nachholimpfung bis zum fünften Geburtstag.“ und „Bei der DAK-Gesundheit kannst du die Meningokokken-B-Impfung
        // bis zum 18. Geburtstag deines Kindes nachholen.“ Preis: Bexsero 1X0,5 ml, „Verkaufspreis: 120,24 €“ (DocMorris, abgerufen
        // 16.12.2026), gerundet 120 € je Dosis; die Impfung selbst berechnet die Praxis nach GOÄ dazu.
        { id: "ki_menb_ab5", zusatz: true, zeigenAbAlter: 5, name: "Meningokokken-B-Impfung ab dem 5. Geburtstag (je Impfdosis, zzgl. Impfung)", type: "igel", price: 120, benefits: ["Impfung gegen Meningokokken der Gruppe B"], kasseWenn: "Bis zum 5. Geburtstag Kassenleistung (Impfkalender). Danach erstatten manche Krankenkassen sie bis zum 18. Geburtstag. Bitte vorher bei der Kasse fragen.", einordnung: "Der Betrag ist der Preis des Impfstoffs je Dosis. Die Impfung selbst berechnet die Praxis dazu." },
      ],
    },
    {
      id: "u10", abAlter: 7, bisAlter: 17, label: "Zusätzliche Vorsorge (U10, U11, J2)", bereich: "Vorsorge",
      options: [
        { id: "ki_u10", name: "U10, U11 oder J2", type: "igel", price: 50, benefits: ["Entwicklung, Schule, Pubertät"], kasseWenn: "Manche Krankenkassen zahlen über Sonderverträge. Bitte vorher bei der Kasse fragen." },
      ],
    },
  ],
  gastro: [
    {
      id: "atemtest", label: "Unverträglichkeit und Reizdarm", bereich: "Darm",
      options: [
        { id: "ga_atemtest", name: "H2-Atemtest (Laktose, Fruktose)", type: "kasse", price: 0, benefits: ["Kassenleistung bei Beschwerden"] },
        // Monitor Versorgungsforschung (https://www.monitor-versorgungsforschung.de/?p=69304): „„Cara Care für IBS“ wird seit
        // November 2023 von allen gesetzlichen Krankenkassen in Deutschland dauerhaft erstattet“; PTAheute, 19.02.2025
        // (https://www.ptaheute.de/aktuelles/2025/02/19/cara-care-r-erste-diga-bei-reizdarm). Ob heute noch gelistet: „falls gelistet“.
        { id: "ga_reizdarm_diga", nurGkv: true, zusatz: true, name: "App auf Rezept bei Reizdarm (digitale Gesundheitsanwendung, DiGA), falls gelistet", type: "kasse", price: 0, benefits: ["Verordnung auf Kassenrezept", "nur Apps aus dem Verzeichnis des BfArM"], kasseWenn: "Nur bei Reizdarm und nur für Apps, die im Verzeichnis des BfArM dafür gelistet sind." },
      ],
    },
  ],
  physio: [
    {
      id: "lymph", label: "Lymphödem", bereich: "Lymphe",
      options: [
        { id: "ph_mld", name: "Manuelle Lymphdrainage auf Verordnung", type: "kasse", price: 0, zuzahlung: "heilmittel", benefits: ["Heilmittel"] },
        // HeilM-RL § 18 Nr. 7 (https://www.g-ba.de/downloads/62-492-2324/HeilM-RL_2020-10-15_iK-2021-01-01.pdf): „Ist eine
        // Kompressionsbandagierung (Lymphologischer Kompressionsverband) erforderlich, kann diese in Ergänzung der MLD erfolgen. …
        // Erforderliche Kompressionsbinden sind gesondert als Verbandmittel zu verordnen“. KV Baden-Württemberg, 30.09.2024
        // (https://www.kvbawue.de/kvbw/aktuelles/news-artikel/mehr-flexibilitaet-bei-der-verordnung-von-manueller-lymphdrainage-ab-1-oktober-2024):
        // „die beiden vorrangigen Heilmittel „MLD“ und „MLD + Kompressionsbandagierung“ aufgenommen“.
        // Preis: X0204 „Kompressionsbandagierung einer Extremität“ = 22,92 € je Arm oder Bein und Behandlung
        // (Anlage 2, gültig ab 01.01.2026), gerundet 23 €; bei zwei Extremitäten zweimal. Ab 1.1.2027 (`preis2027`, Quelle bei
        // physio/ruecken in lib/specialties.ts): 23,57 €, gerundet 24 €. Auf derselben Verordnung wie die MLD: Zuzahlung ohne
        // zweite Pauschale ("heilmittelZusatz").
        { id: "ph_mld_kompr", zusatz: true, name: "Kompressionsverband nach der Lymphdrainage auf Verordnung (Kompressionsbandagierung, je Arm oder Bein)", type: "kasse", price: 23, preis2027: 24, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Verband direkt im Anschluss an die Lymphdrainage"], kasseWenn: "Die Binden verordnet die Ärztin oder der Arzt gesondert als Verbandmittel.", einordnung: "Nur zusammen mit der Lymphdrainage und nur, wenn der Verband mit verordnet ist." },
        // HeilM-RL LY (Quelle oben): „Ergänzende Heilmittel: - Wärmetherapie (insbesondere heiße Rolle)“, „maximal ein … ergänzendes
        // Heilmittel“. Preis: X1530 Heiße Rolle = 13,47 € × 6 = 80,82 € (Anlage 2, gültig ab 01.01.2026), gerundet 81 €. Ab
        // 1.1.2027: 13,85 € × 6 = 83,10 €, gerundet 83 €.
        { id: "ph_mld_waerme", zusatz: true, name: "Wärme mit heißer Rolle zusätzlich auf Verordnung (Wärmetherapie, 6 Einheiten)", type: "kasse", price: 81, einzelpreis: 13.47, preis2027: 83, einzelpreis2027: 13.85, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "nur zusammen mit der Lymphdrainage"], kasseWenn: "Nur wenn die Wärme auf der Verordnung steht.", einordnung: "Je Verordnung höchstens ein ergänzendes Heilmittel." },
        // Hausbesuch X9950 = 22,78 € je Besuch (KV Sachsen, Quelle bei physio/ph_hb), gerundet 23 €. Ab 1.1.2027: 23,42 €, gerundet weiter 23 €.
        { id: "ph_mld_hb", zusatz: true, name: "Lymphdrainage als Hausbesuch auf Verordnung (je Besuch)", type: "kasse", price: 23, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Behandlung zu Hause oder im Heim"], kasseWenn: "Nur wenn der Hausbesuch auf der Verordnung steht.", einordnung: "In einer Einrichtung, z. B. im Pflegeheim, gilt ein eigener Betrag je Person." },
      ],
    },
    {
      id: "beckenboden", label: "Beckenboden", bereich: "Becken",
      options: [
        { id: "ph_bb", name: "Beckenbodentraining auf Verordnung", type: "kasse", price: 0, zuzahlung: "heilmittel", benefits: ["Heilmittel"] },
        { id: "ph_bb_kurs", zusatz: true, name: "Beckenbodenkurs (Gruppe)", type: "igel", price: 110, benefits: ["Kasse bezuschusst zertifizierte Präventionskurse"] },
        // HeilM-RL SO2 (https://www.g-ba.de/downloads/62-492-2324/HeilM-RL_2020-10-15_iK-2021-01-01.pdf): „Vorrangige Heilmittel: - KG -
        // KG Gruppe“, „bis zu 6x/VO“, „Ergänzende Heilmittel: - Elektrotherapie“. Preise (Anlage 2, gültig ab 01.01.2026):
        // X0601 = 13,26 € × 6 = 79,56 €, gerundet 80 €; X1302 = 8,43 € × 6 = 50,58 €, gerundet 51 €. Ab 1.1.2027: 13,64 € × 6 =
        // 81,84 €, gerundet 82 €; 8,67 € × 6 = 52,02 €, gerundet 52 €. Gruppe hinter ph_bb.
        { id: "ph_bb_gruppe", name: "Beckenbodentraining in der Gruppe auf Verordnung (Krankengymnastik in der Gruppe, 6 Einheiten)", type: "kasse", price: 80, einzelpreis: 13.26, preis2027: 82, einzelpreis2027: 13.64, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Übungen in einer kleinen Gruppe"] },
        { id: "ph_bb_elektro", zusatz: true, name: "Elektrotherapie zusätzlich auf Verordnung (6 Einheiten)", type: "kasse", price: 51, einzelpreis: 8.43, preis2027: 52, einzelpreis2027: 8.67, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Behandlung mit Strom über Elektroden"], kasseWenn: "Nur wenn die Elektrotherapie auf der Verordnung steht." },
        // AOK-Handout Videobehandlung (Quelle bei physio/ph_video): X0521 bis zur Hälfte der Einheiten, erster Termin in Präsenz.
        { id: "ph_bb_video", nurGkv: true, zusatz: true, name: "Einheiten per Video auf Verordnung (Videotherapie)", type: "kasse", price: 0, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Termin per Video von zu Hause"], kasseWenn: "Der erste Termin findet in der Praxis statt. Video nur, wenn Sie und die Praxis zustimmen und die Ärztin oder der Arzt Video nicht ausgeschlossen hat.", einordnung: "Bis zur Hälfte der verordneten Einheiten." },
      ],
    },
  ],
  apotheke: [
    {
      id: "pdl", label: "Pharmazeutische Dienstleistungen", bereich: "Beratung",
      options: [
        { id: "apo_pdl_poly", name: "Erweiterte Medikationsberatung bei Polymedikation", type: "kasse", price: 0, benefits: ["ab 5 dauerhaft verordneten Wirkstoffen, einmal im Jahr"] },
        { id: "apo_pdl_rr", name: "Standardisierte Risikoerfassung hoher Blutdruck", type: "kasse", price: 0, benefits: ["für Kunden mit Blutdruckmedikation"] },
        { id: "apo_pdl_inh", name: "Erweiterte Einweisung in Inhalationstechnik", type: "kasse", price: 0, benefits: ["bei neuem Inhalator oder Wechsel"] },
        { id: "apo_pdl_tx", name: "Betreuung nach Organtransplantation", type: "kasse", price: 0, benefits: ["Medikationsanalyse und Gespräch"] },
        { id: "apo_pdl_onko", name: "Betreuung bei oraler Tumortherapie", type: "kasse", price: 0, benefits: ["Medikationsanalyse und Gespräch"] },
      ],
    },
    {
      id: "impfen_apo", abAlter: 18, label: "Impfen in der Apotheke", bereich: "Impfung",
      options: [
        { id: "apo_grippe", name: "Grippeimpfung", type: "kasse", price: 0, benefits: ["für Erwachsene, Kassenleistung nach STIKO-Empfehlung"] },
        { id: "apo_covid", name: "COVID-19-Auffrischimpfung", type: "kasse", price: 0, benefits: ["für Erwachsene nach STIKO-Empfehlung"] },
      ],
    },
    {
      id: "hilfsmittel_apo", label: "Hilfs- und Pflegehilfsmittel", bereich: "Hilfsmittel",
      options: [
        { id: "apo_kompr", name: "Kompressionsstrümpfe anmessen", type: "kasse", price: 0, zuzahlung: "hilfsmittel", benefits: ["auf Rezept"] },
        { id: "apo_phm", name: "Pflegehilfsmittel zum Verbrauch (Handschuhe, Desinfektion)", type: "kasse", price: 0, benefits: ["bis 42 € im Monat von der Pflegekasse, ab Pflegegrad 1"] },
        { id: "apo_messgeraet", zusatz: true, name: "Blutdruckmessgerät mit Einweisung", type: "igel", price: 60, benefits: ["validiertes Oberarmgerät"] },
      ],
    },
    {
      id: "check_apo", label: "Gesundheitscheck", bereich: "Messung",
      options: [
        // Abruf der Seite des IGeL-Monitors am 17.11.2026 (wie lib/specialties.ts NUTZEN_STAND); Abgleich: lib/igelMonitor.test.ts
        { id: "apo_check_bz", name: "Blutzucker oder HbA1c", type: "igel", price: 10, benefits: ["Ergebnis in Minuten"], nutzen: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „HbA1c-Bestimmung zur Früherkennung eines Typ-2-Diabetes“ mit „unklar“. Ersetzt keine ärztliche Untersuchung.", nutzenQuelle: igelMonitor("HbA1c-Bestimmung zur Früherkennung eines Typ-2-Diabetes", "hba1c-bestimmung-zur-frueherkennung-eines-typ-2-diabetes", "17.11.2026", "unklar") },
        { id: "apo_check_chol", name: "Cholesterin", type: "igel", price: 10, benefits: ["Ergebnis in Minuten"], nutzen: "Ersetzt keine ärztliche Untersuchung." },
      ],
    },
    {
      id: "service_apo", label: "Service rund um Arzneimittel", bereich: "Service",
      options: [
        { id: "apo_bote", name: "Botendienst für Rezeptarzneimittel", type: "kasse", price: 0, benefits: ["Lieferung nach Hause"] },
        { id: "apo_blister", zusatz: true, name: "Wochenblister / Verblisterung", type: "igel", price: 15, benefits: ["fertig sortiert für jeden Tag"] },
        { id: "apo_reise", zusatz: true, name: "Reiseapotheke und Reiseberatung", type: "igel", price: 25, benefits: ["passend zum Reiseziel"] },
        { id: "apo_kosmetik", zusatz: true, name: "Hautanalyse und Pflegeberatung", type: "igel", price: 0, benefits: ["kostenlose Beratung, Produkte als Selbstzahler"] },
      ],
    },
  ],
  optik: [
    {
      id: "kontaktlinsen", label: "Kontaktlinsen", bereich: "Kontaktlinsen",
      options: [
        { id: "op_kl_anp", name: "Kontaktlinsenanpassung", type: "igel", price: 60, benefits: ["Messung, Probetragen, Schulung"], kasseWenn: "Die Kasse zahlt nur bei medizinischer Notwendigkeit, z. B. Keratokonus." },
        { id: "op_kl_abo", name: "Monatslinsen im Jahresabo", type: "igel", price: 240, benefits: ["Lieferung nach Hause"] },
      ],
    },
    {
      id: "fuehrerschein_op", abAlter: 16, label: "Sehtest für den Führerschein", bereich: "Sehtest",
      options: [
        { id: "op_sehtest_fs", name: "Sehtest mit Bescheinigung", type: "igel", price: 6.43, benefits: ["feste Gebühr nach Gebührenordnung"] },
      ],
    },
    {
      id: "kinderbrille", bisAlter: 17, label: "Kinderbrille", bereich: "Brille",
      options: [
        { id: "op_kind_glas", name: "Brillengläser auf Verordnung", type: "kasse", price: 0, benefits: ["Kasse zahlt bis 18 den Festbetrag"] },
        { id: "op_kind_fass", zusatz: true, name: "Kinderfassung", type: "igel", price: 60, benefits: ["Fassung in Kindergröße"] },
      ],
    },
  ],
  hoerakustik: [
    {
      id: "hoertest_hk", label: "Hörtest", bereich: "Hören",
      options: [
        { id: "hk_test", name: "Hörtest im Fachgeschäft", type: "igel", price: 0, benefits: ["kostenlos, ersetzt keine HNO-Untersuchung"] },
      ],
    },
    {
      id: "gehoerschutz", label: "Gehörschutz nach Maß", bereich: "Gehörschutz",
      options: [
        { id: "hk_gs", name: "Gehörschutz-Otoplastik (Paar)", type: "igel", price: 150, benefits: ["für Musik, Motorrad, Arbeit"] },
      ],
    },
    {
      id: "tinnitus_hk", label: "Tinnitus-Versorgung", bereich: "Hören",
      options: [
        { id: "hk_noiser", name: "Tinnitus-Gerät (Noiser) auf HNO-Verordnung", type: "kasse", price: 0, zuzahlung: "hilfsmittel", benefits: ["Kassenleistung mit Zuzahlung"] },
      ],
    },
  ],
  sanitaetshaus: [
    {
      id: "bandagen", label: "Bandagen und Orthesen", bereich: "Gelenke",
      options: [
        { id: "sh_bandage", name: "Bandage oder Orthese auf Rezept", type: "kasse", price: 0, zuzahlung: "hilfsmittel", benefits: ["Kassenleistung mit Zuzahlung"] },
      ],
    },
    {
      id: "mobilitaet", label: "Rollator, Rollstuhl, Pflegebett", bereich: "Mobilität",
      options: [
        { id: "sh_rollator", name: "Standardrollator auf Rezept", type: "kasse", price: 0, zuzahlung: "hilfsmittel", benefits: [] },
        { id: "sh_rollator_leicht", name: "Leichtgewicht-Rollator (Aufpreis)", type: "igel", price: 120, benefits: ["leichter, faltbar"], kasseAnteil: 0 },
      ],
    },
    {
      id: "brustprothetik", geschlecht: "W", label: "Brustprothetik nach Operation", bereich: "Prothetik",
      options: [
        { id: "sh_brust", name: "Brustprothese und Spezial-BH auf Rezept", type: "kasse", price: 0, zuzahlung: "hilfsmittel", benefits: [] },
      ],
    },
    {
      id: "stoma", label: "Stoma- und Inkontinenzversorgung", bereich: "Versorgung",
      options: [
        { id: "sh_stoma", name: "Stoma- oder Inkontinenzartikel auf Rezept", type: "kasse", price: 0, zuzahlung: "hilfsmittel", benefits: ["diskrete Lieferung"] },
      ],
    },
  ],
  pflege: [
    {
      id: "entlastung", label: "Entlastung im Alltag", bereich: "Entlastung",
      options: [
        { id: "pf_entlast", name: "Betreuung und Haushaltshilfe über den Entlastungsbetrag", type: "kasse", price: 0, benefits: ["131 € im Monat von der Pflegekasse, ab Pflegegrad 1"] },
        { id: "pf_vhp", name: "Verhinderungs- oder Kurzzeitpflege", type: "kasse", price: 0, benefits: ["gemeinsames Jahresbudget 3.539 € ab Pflegegrad 2"] },
      ],
    },
    {
      id: "beratung_pf", label: "Beratungsbesuch nach § 37.3", bereich: "Beratung",
      options: [
        { id: "pf_37_3", name: "Beratungseinsatz für Pflegegeldbezieher", type: "kasse", price: 0, benefits: ["Pflicht bei Pflegegeld, Kosten trägt die Pflegekasse"] },
      ],
    },
    {
      id: "behandlungspflege", label: "Behandlungspflege auf Verordnung", bereich: "Medizinisch",
      options: [
        { id: "pf_bp", name: "Medikamente, Injektionen, Verbände", type: "kasse", price: 0, benefits: ["Krankenkasse auf ärztliche Verordnung"] },
      ],
    },
  ],
  hebamme: [
    {
      id: "wochenbett", geschlecht: "W", label: "Wochenbett und Stillzeit", bereich: "Wochenbett",
      options: [
        { id: "he_wb", name: "Hausbesuche im Wochenbett", type: "kasse", price: 0, benefits: ["bis 12 Wochen nach der Geburt, danach auf ärztliche Anordnung"] },
        { id: "he_still", name: "Stillberatung", type: "kasse", price: 0, benefits: [] },
        { id: "he_rueck", name: "Rückbildungskurs", type: "kasse", price: 0, benefits: [] },
      ],
    },
    {
      id: "kurse_privat", geschlecht: "W", label: "Zusatzangebote", bereich: "Kurse",
      options: [
        { id: "he_massage", name: "Babymassage-Kurs", type: "igel", price: 80, benefits: ["Gruppe, mehrere Termine"] },
        { id: "he_rufb", name: "Rufbereitschaftspauschale (Beleggeburt)", type: "igel", price: 500, benefits: ["Ihre Hebamme ist rund um den Termin erreichbar"], kasseWenn: "Manche Kassen erstatten anteilig." },
      ],
    },
  ],
  klinik: [
    {
      id: "begleitperson", label: "Begleitperson", bereich: "Aufenthalt",
      options: [
        { id: "kl_begleit_kind", name: "Mitaufnahme bei Kindern, wenn medizinisch notwendig", type: "kasse", price: 0, benefits: [] },
        { id: "kl_begleit", name: "Begleitperson auf Wunsch (je Tag)", type: "igel", price: 60, benefits: ["Übernachtung und Verpflegung"] },
      ],
    },
  ],
};
