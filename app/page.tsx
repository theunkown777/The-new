import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { SPECIALTIES } from "@/lib/specialties";
import { FachWahl, type FachKachel } from "@/components/FachWahl";
import { FACH_SYNONYME } from "@/lib/fachSuche";
import { PricingPlans } from "@/components/PricingPlans";
import { Grundsaetze } from "@/components/Grundsaetze";
import { PILOT_ALS_PRAXIS, PILOT_KURZ, PILOT_ZIEL, PREIS_AB_START } from "@/lib/pricing";
import { Entlastung } from "@/components/Entlastung";
import { ZeitRechner } from "@/components/ZeitRechner";
import { PraxisFaq } from "@/components/PraxisFaq";
import { ZweiAnsichten } from "@/components/ZweiAnsichten";
import { JournalFuss, JournalKopf } from "@/components/start/JournalKopf";
import { WebsiteHilfe } from "@/components/WebsiteHilfe";
import { PatientenKarte } from "@/components/start/PatientenKarte";
import { NachweisBlatt } from "@/components/start/NachweisBlatt";
import { PapierVergleich } from "@/components/start/PapierVergleich";
import { LaechelnZitat } from "@/components/start/LaechelnZitat";
import { Laechelbogen } from "@/components/Behandlungsweg";
import { websiteBasis } from "@/lib/betreiber";
import { Rundgang } from "@/components/start/Rundgang";
import { gastzugangOffen } from "@/lib/vorschau";
import { DEMO_WEITER_EMPFANG } from "@/lib/demoWeiter";
import { KERNSATZ_TEXT, KERNSATZ_TITEL } from "@/lib/kernsatz";

export const metadata: Metadata = {
  title: "Sorrida – damit beide Seiten lächeln",
  alternates: { canonical: "/" },
  description: `${KERNSATZ_TITEL} ${KERNSATZ_TEXT} Für Arzt-, Zahnarzt- und Therapiepraxen.`,
  // Kein Vorschaubild: Das alte Bild unter public/og zeigt einen Satz, den Sorrida nicht mehr verwendet (F8). Die Datei bleibt liegen.
  openGraph: {
    title: "Sorrida – damit beide Seiten lächeln",
    description: KERNSATZ_TEXT,
  },
};

// suche: amtliche Bezeichnung (x.name, z. B. „Dermatologie“) und weitere Wörter, damit die Fachsuche auch sie findet.
const kachel = (x: (typeof SPECIALTIES)[number]): FachKachel => ({ id: x.id, name: x.kurz, href: `/fachgebiete/${x.id}`, teaser: x.teaser ?? x.name, art: x.beruf === "therapie" ? "therapie" : "arzt", suche: [x.name, ...(FACH_SYNONYME[x.id] ?? [])].join(" ") });

// Reihenfolge wie im Verzeichnis der Fächer; Zahnmedizin steht als ein Fach unter vielen dazwischen.
const AERZTLICH = SPECIALTIES.filter((x) => x.beruf !== "therapie").map(kachel);
const ZAHN: FachKachel = { id: "zahn", name: "Zahnmedizin", href: "/fachgebiete/zahn", teaser: "Zahnschema, Festzuschuss, Mehrkostenvereinbarung", art: "zahn", suche: FACH_SYNONYME.zahn.join(" ") };

const GRUPPEN: { titel: string; kacheln: FachKachel[] }[] = [
  {
    titel: "Ärztliche und zahnärztliche Praxen",
    kacheln: [...AERZTLICH.slice(0, 3), ZAHN, ...AERZTLICH.slice(3)],
  },
  {
    titel: "Therapie und Gesundheitsberufe",
    kacheln: SPECIALTIES.filter((x) => x.beruf === "therapie" && !x.gruppe).map(kachel),
  },
];

// Termine und Rechnungen/Zahlungen sind Zusatzmodule (lib/module.ts), im Pilot aus: Das steht dabei, wie auf der Fachseite.
const FUER_PATIENTEN: [string, string, string | null][] = [
  ["In der eigenen Sprache", "Den Vorschlag gibt es in sieben Sprachen, darunter Türkisch, Arabisch und Ukrainisch. Die Beträge bleiben dieselben.", null],
  ["Termine ohne Telefon", "Sie übertragen Ihren vorhandenen Kalender. Patienten sehen nur Zeiten, die wirklich frei sind, und buchen selbst (Zusatzmodul, im Pilot noch aus).", null],
  ["Alles in einem Eingang", "Gemeldete Zahlungen, abgeschickte Anamnesebögen und gebuchte Termine stehen für die Praxis gesammelt auf einer Seite. Zahlungen und Termine sind Zusatzmodule, im Pilot noch aus.", null],
];

// Drei Handgriffe am Empfang, nur Kern-Funktionen (lib/module.ts: (app)/empfang, api/empfang/patient/anamnese, …/kontakt,
// …/vereinbarung; Portal-Anamnese). Tablet übergeben oder QR-Code: components/Empfang.tsx; Kontakt und Einwilligung:
// components/EmpfangKontakt.tsx; Unterschrift vermerken: components/VorschlagVermerk.tsx. Keine Zeitangabe, kein „ohne Abtippen“:
// In die Praxissoftware geht nichts von selbst (lib/gdtExport.ts überträgt nur Berichte).
const FUER_EMPFANG: [string, string][] = [
  ["Anamnese ohne Klemmbrett", "Der Bogen kommt aufs Tablet am Empfang oder vorab aufs Handy des Patienten. Die Antworten stehen danach lesbar in Sorrida, nicht in Handschrift auf Papier."],
  ["Kontaktdaten vom Patienten selbst", "Am Tablet prüft der Patient seine Telefonnummer und E-Mail selbst, berichtigt sie und gibt seine Einwilligung in Nachrichten."],
  ["Vereinbarung fertig zum Drucken", "Die Vereinbarung steht mit Leistung und Betrag fertig zum Drucken. Ihr Team vermerkt die Unterschrift, statt ein Formular von Hand auszufüllen."],
];

// Kleine Strichsymbole für "Was Ihre Patienten davon haben" und "Was Ihr Empfang davon hat"
const sym = (d: string) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);
const SYMBOLE: Record<string, React.ReactNode> = {
  "In der eigenen Sprache": sym("M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.6-3.8-9S9.500 5.6 12 3Z"),
  "Termine ohne Telefon": sym("M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4"),
  "Alles in einem Eingang": sym("M3 13l3-8h12l3 8v6H3zM3 13h5l1 2h6l1-2h5"),
  // Klemmbrett, Person mit Haken, Blatt mit Unterschriftslinie
  "Anamnese ohne Klemmbrett": sym("M9 3h6v3H9zM9 4.5H6V21h12V4.5h-3M9 11h6M9 15h6M9 18h3"),
  "Kontaktdaten vom Patienten selbst": sym("M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2.5 21c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5M15.5 10.5l2 2 4-4"),
  "Vereinbarung fertig zum Drucken": sym("M6 3h8.5L19 7.5V21H6zM14 3v5h5M9 12h7M9 18h7"),
};

const SCHRITTE = [
  ["Neben Ihrer Praxissoftware", "Sorrida läuft im Browser neben Ihrer Software. Die Anbindung über GDT bzw. VDDS-media ist gebaut und wird im Pilot getestet."],
  ["Befund oder Anlass wählen", "Sorrida zeigt die Kassenleistung zuerst und danach jede weitere Möglichkeit mit Eigenanteil und Aufpreis."],
  ["Patient entscheidet zu Hause", "Per QR-Code oder SMS. Die Antwort geht direkt an die Praxis."],
  ["Das Team erledigt den Rest", "Vereinbarungen, Anträge, Fristen und Termine stehen fertig auf der To-do-Liste."],
];

export default async function Start() {
  const session = await getServerSession(authOptions);
  const rahmen = "mx-auto max-w-[78rem] px-5 sm:px-8";
  // Abschnitt mit Haarlinie: Die Linie steht innerhalb des Seitenrands und beginnt deshalb genau an der Textkante.
  const mitLinie = "border-t border-linie py-24 sm:py-36";
  // Gastzugang (/demo) für Besucher offen? Sonst führen die Demo-Links zur Vorschau bzw. zum Pilotprogramm.
  const gast = gastzugangOffen();

  return (
    <div className="journal website min-h-screen">
      {/* Angaben für Suchmaschinen: was Sorrida ist. Ohne Preise, Bewertungen oder Versprechen. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              { "@type": "WebSite", name: "Sorrida", url: websiteBasis(), inLanguage: "de-DE" },
              {
                "@type": "SoftwareApplication",
                name: "Sorrida",
                applicationCategory: "BusinessApplication",
                operatingSystem: "Web",
                inLanguage: "de-DE",
                description: `Kostenaufklärung für Arzt-, Zahnarzt- und Therapiepraxen. ${KERNSATZ_TITEL} ${KERNSATZ_TEXT}`,
                url: websiteBasis(),
              },
            ],
          }),
        }}
      />
      <a href="#inhalt" className="sprunglink">Zum Inhalt</a>
      <JournalKopf angemeldet={!!session} gastzugang={gast} />

      <main id="inhalt">
        {session && (
          <p className={`${rahmen} pt-6 text-[15px] text-tinte-2`}>
            Angemeldet: <b className="font-semibold text-tinte">{session.user.practiceName}</b> ·{" "}
            <Link href="/dashboard" className="j-link font-semibold text-brand-700">zurück zur Übersicht</Link>
          </p>
        )}

        {/* Auftakt: Aussage links, die echte Patientenansicht rechts */}
        <section id="auftakt" className={`${rahmen} grid scroll-mt-6 items-center gap-16 pb-24 pt-16 sm:pt-24 lg:grid-cols-12 lg:gap-8 lg:pb-32`} data-testid="auftakt">
          <div className="lg:col-span-7">
            {/* Anker „rundgang“: Ohne JavaScript führt „/#rundgang“ hierher, zum Anfang der Seite. */}
            <div id="rundgang" className="j-auftakt">
              <p className="flex items-center gap-3 text-[15px] text-tinte-2">
                <Laechelbogen className="h-2 w-10 text-brand-700" />
                Für Praxen jeder Fachrichtung
              </p>
              <h1 className="j-schau mt-7 text-[clamp(3.2rem,7.4vw,6.6rem)]">
                Was die Kasse zahlt. Was nicht. <em>Schriftlich vorab.</em>
              </h1>
              <p className="j-text mt-8 max-w-xl text-[19px] leading-relaxed">
                {KERNSATZ_TEXT}
              </p>
              <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
                <Link href={gast ? "/demo" : "/vorschau"} className="j-knopf j-knopf-voll">
                  {gast ? "Demo-Praxis öffnen" : "Vorschau ansehen"} <span className="j-pfeil" aria-hidden="true">→</span>
                </Link>
                <a href="#fach" className="ziel j-link inline-flex min-h-[44px] items-center text-[15px] font-semibold text-tinte">
                  Ihr Fach wählen
                </a>
                <Link href={PILOT_ZIEL} className="ziel j-link inline-flex min-h-[44px] items-center text-[15px] font-semibold text-tinte" data-testid="pilot-link-start">
                  Pilotplatz anfragen
                </Link>
              </div>
              <p className="mt-8 text-[15px] text-tinte-2">{PILOT_KURZ} · Einrichtung kostenlos</p>
            </div>
            {/* Rundgang in 8 Stationen (components/start/Rundgang.tsx): Die Einladung steht an Handy und Tablet hier als letzte
                Zeile des Auftakts, am PC schwebt sie unten rechts, solange der Auftakt im Bild ist. Start jederzeit über /#rundgang.
                Nach der Hauptüberschrift, damit Überschriften und Tab-Reihenfolge stimmen (h1 vor den h2 der Karte). Außerhalb
                von .j-auftakt, weil dessen Kinder beim Laden bewegt werden und die Karte fest am Fenster steht. */}
            <Rundgang gastzugang={gast} />
          </div>
          <div className="relative lg:col-span-4 lg:col-start-9" data-testid="seite-patient">
            <p className="font-hand absolute -top-12 left-2 z-10 -rotate-3 text-[1.7rem] leading-none text-brand-700 sm:-left-8" aria-hidden="true">
              So sieht es Ihr Patient ↓
            </p>
            <div className="j-blatt-ein">
              <PatientenKarte />
            </div>
          </div>
        </section>

        {/* Fachauswahl als Register */}
        <section id="fach" className="scroll-mt-6 border-t border-linie bg-[#F8F5F1]">
          <div className={`${rahmen} py-24 sm:py-32`}>
            <div className="grid gap-6 lg:grid-cols-12">
              <h2 className="j-schau text-[clamp(2.6rem,5.5vw,4.6rem)] lg:col-span-7">
                Welche Praxis <em>haben Sie?</em>
              </h2>
              <p className="j-text self-end lg:col-span-4 lg:col-start-9">
                Wählen Sie Ihr Fach: Sie sehen Sorrida dann mit den Leistungen, Regeln und dem Pilotprogramm Ihres Fachs.
              </p>
            </div>
            <div className="mt-14">
              <FachWahl gruppen={GRUPPEN} />
            </div>
            <div className="mt-16 grid gap-4 md:grid-cols-3" data-testid="zugaenge">
              <Link href={gast ? "/demo" : PILOT_ZIEL} className="j-kachel group block rounded-[6px] bg-[#F3E4DF] p-7" data-testid="zugang-praxis">
                <span className="j-marke text-brand-700">Für Praxen</span>
                <span className="j-titel mt-3 flex items-center gap-2 text-[1.7rem] text-tinte group-hover:text-brand-700">
                  {gast ? "Demo-Praxis ansehen" : "Pilotplatz anfragen"} <span className="j-pfeil" aria-hidden="true">→</span>
                </span>
                <span className="j-text mt-2 block text-[15px]">
                  {gast
                    ? "Das ganze System mit Beispieldaten einer typischen Praxis Ihres Fachs. Von dort öffnen Sie auch die Patientenansicht."
                    : "Die Demo-Praxis ist zurzeit nur für Pilotpraxen und Partner geöffnet. Fragen Sie hier einen Pilotplatz an."}
                </span>
              </Link>
              <div className="rounded-[6px] bg-[#E4EDE2] p-7" data-testid="hinweis-patienten">
                <span className="j-marke text-salbei-700">Für Patienten</span>
                <span className="j-titel mt-3 block text-[1.7rem] text-tinte">Kein eigener Zugang nötig</span>
                <span className="j-text mt-2 block text-[15px]">Patienten bekommen ihren persönlichen Link von ihrer Praxis, per SMS oder QR-Code. Ohne Konto, ohne Passwort.</span>
              </div>
              <Link href="/vorschau" className="j-kachel group block rounded-[6px] bg-papier-2 p-7" data-testid="vorschau-link">
                <span className="j-marke">Ohne Praxiswahl</span>
                <span className="j-titel mt-3 flex items-center gap-2 text-[1.7rem] text-tinte group-hover:text-brand-700">
                  Vorschau ansehen <span className="j-pfeil" aria-hidden="true">→</span>
                </span>
                <span className="j-text mt-2 block text-[15px]">Alle Bereiche von Sorrida auf einen Blick, ohne ein Fach festzulegen.</span>
              </Link>
            </div>
          </div>
        </section>

        <div className={`${rahmen} py-24 sm:py-36`}>
          <ZweiAnsichten />
          {/* Nächster Schritt nach dem Vergleich der beiden Seiten: selbst ausprobieren. Ohne Gastzugang die Vorschau. */}
          <p className="mt-10">
            <Link href={gast ? "/demo" : "/vorschau"} className="j-link inline-flex min-h-[44px] items-center text-[15px] font-semibold text-brand-700" data-testid="zwei-ansichten-weiter">
              {gast ? "Die Demo-Praxis selbst öffnen" : "In der Vorschau selbst durchklicken"}&nbsp;<span className="j-pfeil" aria-hidden="true">→</span>
            </Link>
          </p>
        </div>

        {/* Ablauf und Nutzen für Patienten und Empfang: direkt nach „Ein Weg, zwei Seiten“, in der Reihenfolge des Rundgangs (lib/rundgang.ts) */}
        <section id="ablauf" className={`${rahmen} scroll-mt-6`}>
          <div className={mitLinie}>
            <h2 className="j-schau max-w-3xl text-[clamp(2.4rem,4.6vw,3.8rem)]">
              So läuft es <em>in jeder Praxis.</em>
            </h2>
            <ol className="j-staffel mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
              {SCHRITTE.map(([t, d], i) => (
                <li key={t} className="j-ein border-t border-tinte pt-6">
                  {/* Handy: Ziffer neben dem Titel wie im Wegband. Ab sm steht sie darüber. */}
                  <div className="flex items-baseline gap-3 sm:block">
                    <span className="j-ziffer text-3xl sm:text-[2.8rem]">{i + 1}</span>
                    <h3 className="j-titel text-[1.7rem] text-tinte sm:mt-4">{t}</h3>
                  </div>
                  <p className="j-text mt-2 text-[15px]">{d}</p>
                </li>
              ))}
            </ol>

            {/* Derselbe Weg zweimal, heute auf Papier und mit Sorrida, ohne Zahlen (Idee I-010). */}
            <PapierVergleich />

            <div id="fuer-patienten" className="mt-24 scroll-mt-6" data-testid="fuer-patienten">
              <h3 className="j-titel text-[2.2rem] text-tinte">
                Was Ihre Patienten <em className="text-brand-700">davon haben</em>
              </h3>
              {/* Kästen auf Papier mit Haarlinie, Zeichen in Bordeaux wie bei den Fachkacheln. Salbei bleibt Kasse und Erledigtem vorbehalten.
                  Ab Tablet-Breite (drei in einer Reihe) haben die Titel Platz für zwei Zeilen, damit die Texte auf einer Höhe beginnen. */}
              <ul className="j-staffel mt-10 grid gap-4 md:grid-cols-3">
                {FUER_PATIENTEN.map(([t, d, href]) => (
                  <li key={t} className="j-ein rounded-[6px] border border-linie p-6">
                    <span aria-hidden="true" className="mb-4 grid h-10 w-10 place-items-center rounded-full bg-[#F3E4DF] text-brand-700">{SYMBOLE[t]}</span>
                    <h4 className="j-titel text-[1.7rem] text-tinte md:min-h-[2.1em]">{t}</h4>
                    <p className="j-text mt-2 text-[15px]">{d}</p>
                    {href && (
                      <Link href={href} className="j-link mt-3 inline-block text-[15px] font-semibold text-brand-700">
                        Mehr dazu
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Zwilling von „Was Ihre Patienten davon haben“: drei Handgriffe am Tresen, gleiche Kästen und Symbole. Danach der
                nächste Schritt für die, die am Empfang arbeiten: selbst ansehen oder einen Pilotplatz anfragen. */}
            <div id="fuer-empfang" className="mt-24 scroll-mt-6" data-testid="fuer-empfang">
              <h3 className="j-titel text-[2.2rem] text-tinte">
                Was Ihr Empfang <em className="text-brand-700">davon hat</em>
              </h3>
              <ul className="j-staffel mt-10 grid gap-4 md:grid-cols-3">
                {FUER_EMPFANG.map(([t, d]) => (
                  <li key={t} className="j-ein rounded-[6px] border border-linie p-6">
                    <span aria-hidden="true" className="mb-4 grid h-10 w-10 place-items-center rounded-full bg-[#F3E4DF] text-brand-700">{SYMBOLE[t]}</span>
                    <h4 className="j-titel text-[1.7rem] text-tinte md:min-h-[2.1em]">{t}</h4>
                    <p className="j-text mt-2 text-[15px]">{d}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-8 flex flex-wrap gap-x-8">
                <Link href={gast ? `/demo?weiter=${DEMO_WEITER_EMPFANG}` : "/vorschau"} className="j-link inline-flex min-h-[44px] items-center text-[15px] font-semibold text-brand-700" data-testid="empfang-ansehen">
                  {gast ? "Den Empfang in der Demo ansehen" : "Die Aufgaben fürs Team ansehen"}&nbsp;<span className="j-pfeil" aria-hidden="true">→</span>
                </Link>
                <Link href={PILOT_ZIEL} className="j-link inline-flex min-h-[44px] items-center text-[15px] font-semibold text-brand-700" data-testid="empfang-pilot">
                  Pilotplatz anfragen&nbsp;<span className="j-pfeil" aria-hidden="true">→</span>
                </Link>
              </p>
            </div>

            {/* Was die Praxis zu jedem Vorschlag in der Akte hat: der „Nachweis für die Karteikarte“ aus der App, als Blatt gezeigt. */}
            <NachweisBlatt />
          </div>
        </section>

        <div className={rahmen}>
          <div className={mitLinie}>
            <Grundsaetze />
          </div>
        </div>

        {/* Bedeutung des Namens: Praxis und Patient zeichnen gemeinsam das Lächeln aus dem Logo */}
        <LaechelnZitat rahmen={rahmen} />

        <div className={`${rahmen} py-24 sm:py-36`}>
          <Entlastung journal />
          {/* Nach dem Nutzen fürs Team der Pilot. Kein Rechner-Link: Das Lächeln-Zitat verlinkt ihn, der Rechner folgt direkt. */}
          <p className="mt-10">
            <Link href={PILOT_ZIEL} className="j-link inline-flex min-h-[44px] items-center text-[15px] font-semibold text-brand-700" data-testid="entlastung-pilot">
              Pilotplatz anfragen&nbsp;<span className="j-pfeil" aria-hidden="true">→</span>
            </Link>
          </p>
        </div>

        <div id="zeit" className={rahmen}>
          <div className={mitLinie}>
            <ZeitRechner />
          </div>
        </div>

        <div className={rahmen}>
          <div className={mitLinie}>
            <PricingPlans />
          </div>
        </div>

        <div className={rahmen}>
          <div className={mitLinie}>
            <PraxisFaq journal alle />
          </div>
        </div>

        {/* Schlussaufruf: Überschrift, Text und Knöpfe blenden nacheinander ein, am PC mit 80 ms Abstand. */}
        <section id="ausprobieren" className="auf-dunkel bg-tinte text-[#F5F2EE]">
          <div className={`${rahmen} grid items-end gap-10 py-24 sm:py-32 lg:grid-cols-12`}>
            <div className="lg:col-span-8">
              <h2 className="j-ein j-schau text-[clamp(2.8rem,6vw,5.4rem)] text-[#F5F2EE]">
                {PILOT_ALS_PRAXIS}. <em className="!text-brand-200">Alles enthalten.</em>
              </h2>
              <p className="j-ein mt-6 text-[19px] text-[#F5F2EE]/75 lg:[--verzug:80ms]">Im Pilotprogramm übernehmen wir die Einrichtung mit Ihnen. {PREIS_AB_START}</p>
            </div>
            <div className="j-ein flex flex-wrap gap-4 lg:col-span-4 lg:justify-end lg:[--verzug:160ms]">
              <Link href={PILOT_ZIEL} className="j-knopf j-knopf-hell">
                Pilotplatz anfragen
              </Link>
              <Link href={gast ? "/demo" : "/vorschau"} className="j-knopf border border-[#F5F2EE]/40 text-[#F5F2EE] hover:border-[#F5F2EE]">
                {gast ? "Demo öffnen" : "Vorschau ansehen"}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <JournalFuss gastzugang={gast} />
      <WebsiteHilfe />
    </div>
  );
}
