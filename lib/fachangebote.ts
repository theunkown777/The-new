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
const VERHUETUNG_UNTER_22 = "Bis zum 22. Geburtstag zahlt die Kasse das Verhütungsmittel. Ob für das Einsetzen etwas dazukommt, sagt Ihnen Ihre Praxis.";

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
      ],
    },
    {
      id: "ergo_privat", label: "Selbstzahlerangebote", bereich: "Privat",
      options: [
        { id: "er_lern", name: "Konzentrations- und Lerntraining (Kind)", type: "igel", price: 55, benefits: ["Einzelstunde"] },
        { id: "er_hand", name: "Handtherapie ohne Verordnung", type: "igel", price: 60, benefits: ["nach Verletzung oder Überlastung"] },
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
        { id: "lo_stimme_kasse", zusatz: true, name: "Stimmtherapie auf Verordnung bei Stimmstörung (10 Einheiten à 45 Minuten)", type: "kasse", price: 761, zuzahlung: true, benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "wenn Ärztin oder Arzt eine Stimmstörung feststellt, z. B. Heiserkeit oder Stimme hält nicht durch"], kasseWenn: "Ohne Stimmstörung bleibt Stimmtraining eine Selbstzahlerleistung.", einordnung: "Nur mit Verordnung nach ärztlicher Untersuchung, z. B. in der HNO-Praxis." },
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
      ],
    },
    {
      id: "hwi", label: "Wiederkehrende Harnwegsinfekte", bereich: "Blase",
      options: [
        { id: "uro_hwi_kultur", name: "Urinkultur und gezielte Behandlung", type: "kasse", price: 0, benefits: [] },
        { id: "uro_hwi_immun", zusatz: true, name: "Immunprophylaxe (orale Impfung gegen Harnwegsinfekte)", type: "igel", price: 60, benefits: ["Kapseln zum Einnehmen"], kasseWenn: "Manche Kassen erstatten auf Antrag." },
      ],
    },
    {
      id: "maennergesundheit", geschlecht: "M", label: "Männergesundheit und Erektionsstörung", bereich: "Männergesundheit",
      options: [
        { id: "uro_ed_diag", name: "Abklärung der Ursache (Labor, Gefäße, Hormone)", type: "kasse", price: 0, benefits: ["Kassenleistung bei Beschwerden"] },
        { id: "uro_ed_swt", zusatz: true, name: "Stoßwellentherapie bei Erektionsstörung (je Sitzung)", type: "igel", price: 150, benefits: ["ohne Medikamente"], nutzen: NUTZEN_FRAGEN },
        // Leistungskatalog: urologie-andrologie-testosteron-check (Kasse nur bei medizinischer Indikation, sonst Selbstzahler)
        { id: "uro_testosteron", zusatz: true, name: "Testosteron-Bestimmung ohne Beschwerden", type: "igel", price: 30, benefits: ["Blutwert"], kasseWenn: "Bei Beschwerden oder Verdacht Kassenleistung.", nutzen: NUTZEN_FRAGEN },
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
        {
          id: "gyn_spirale", name: "Hormon- oder Kupferspirale inklusive Einlage", type: "igel", price: 350, mittelKasseBisAlter: 21, benefits: ["Verhütung über mehrere Jahre"], kasseWenn: "Bis zum 22. Geburtstag zahlt die Kasse das Verhütungsmittel auf Kassenrezept.",
          aufpreisFest: VERHUETUNG_UNTER_22, aufpreisFestBisAlter: 21,
        },
        // Leistungskatalog: gynaekologie-geburtshilfe-verhuetungsstaebchen (Selbstzahler)
        {
          id: "gyn_staebchen", name: "Verhütungsstäbchen inklusive Einlage", type: "igel", price: 300, mittelKasseBisAlter: 21, benefits: ["Hormonstäbchen im Oberarm, Verhütung über mehrere Jahre"], kasseWenn: "Bis zum 22. Geburtstag zahlt die Kasse das Verhütungsmittel auf Kassenrezept.",
          aufpreisFest: VERHUETUNG_UNTER_22, aufpreisFestBisAlter: 21,
        },
      ],
    },
    {
      id: "wechseljahre", geschlecht: "W", abAlter: 40, label: "Wechseljahre", bereich: "Hormone",
      options: [
        { id: "gyn_wj_ber", name: "Beratung und Behandlung bei Beschwerden", type: "kasse", price: 0, benefits: [] },
        { id: "gyn_wj_horm", name: "Hormonstatus ohne Beschwerden", type: "igel", price: 60, benefits: ["Blutwerte"], nutzen: NUTZEN_FRAGEN },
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
      ],
    },
  ],
  haut: [
    {
      id: "haare", label: "Haarausfall", bereich: "Haare",
      options: [
        { id: "haut_haar_diag", name: "Abklärung der Ursache", type: "kasse", price: 0, benefits: ["Kassenleistung bei krankhaftem Haarausfall"] },
        { id: "haut_trichogramm", zusatz: true, name: "Trichogramm / Haaranalyse", type: "igel", price: 45, benefits: ["Zählung der Haarwachstumsphasen"] },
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
      ],
    },
  ],
  hno: [
    {
      id: "tinnitus", label: "Tinnitus", bereich: "Ohr",
      options: [
        { id: "hno_tin_diag", name: "Hördiagnostik und Abklärung", type: "kasse", price: 0, benefits: [] },
        { id: "hno_tin_app", name: "Digitale Gesundheitsanwendung (DiGA) auf Rezept, falls gelistet", type: "kasse", price: 0, benefits: ["Kassenleistung auf Verordnung"] },
      ],
    },
    {
      id: "allergie", label: "Heuschnupfen und Allergie", bereich: "Nase",
      options: [
        { id: "hno_allergietest", name: "Allergietest", type: "kasse", price: 0, benefits: ["Kassenleistung bei Beschwerden"] },
        { id: "hno_hypo", name: "Hyposensibilisierung", type: "kasse", price: 0, benefits: ["Kassenleistung, über 3 Jahre"] },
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
        // (data/amtlich/heilmittel.json, Stand 2026), gerundet 23 €; bei zwei Extremitäten zweimal. Auf derselben Verordnung wie
        // die MLD: Zuzahlung ohne zweite Pauschale ("heilmittelZusatz").
        { id: "ph_mld_kompr", zusatz: true, name: "Kompressionsverband nach der Lymphdrainage auf Verordnung (Kompressionsbandagierung, je Arm oder Bein)", type: "kasse", price: 23, zuzahlung: "heilmittelZusatz", benefits: ["Kassenleistung mit gesetzlicher Zuzahlung", "Verband direkt im Anschluss an die Lymphdrainage"], kasseWenn: "Die Binden verordnet die Ärztin oder der Arzt gesondert als Verbandmittel.", einordnung: "Nur zusammen mit der Lymphdrainage und nur, wenn der Verband mit verordnet ist." },
      ],
    },
    {
      id: "beckenboden", label: "Beckenboden", bereich: "Becken",
      options: [
        { id: "ph_bb", name: "Beckenbodentraining auf Verordnung", type: "kasse", price: 0, zuzahlung: "heilmittel", benefits: ["Heilmittel"] },
        { id: "ph_bb_kurs", zusatz: true, name: "Beckenbodenkurs (Gruppe)", type: "igel", price: 110, benefits: ["Kasse bezuschusst zertifizierte Präventionskurse"] },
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
