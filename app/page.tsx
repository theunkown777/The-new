import type { Metadata } from "next";
import Link from "next/link";
import { SPECIALTIES } from "@/lib/specialties";
import { FachWahl, type FachKachel } from "@/components/FachWahl";
import { PricingPlans } from "@/components/PricingPlans";
import { PILOT_KURZ, PILOT_ZIEL } from "@/lib/pricing";
import { JournalFuss, JournalKopf } from "@/components/start/JournalKopf";
import { WebsiteHilfe } from "@/components/WebsiteHilfe";
import { websiteBasis } from "@/lib/betreiber";
import { Rundgang } from "@/components/start/Rundgang";
import { gastzugangOffen } from "@/lib/vorschau";
import { KERNSATZ_TEXT, KERNSATZ_TITEL } from "@/lib/kernsatz";
import { Teil } from "@/components/website/Teil";
import { Beispielblatt } from "@/components/website/Beispielblatt";
import { Begriffnotiz, Rand } from "@/components/website/Randnotiz";
import { SoBeginnenSie } from "@/components/website/SoBeginnenSie";
import { BEISPIEL_FACH } from "@/lib/beispielblatt";
import { Pfeil } from "@/components/website/Pfeil";
import { kursiv } from "@/lib/schriftKursiv";
import { Handgriffe } from "@/components/website/Handgriffe";
import { OffeneFragen } from "@/components/website/OffeneFragen";
import { KURZ_GESAGT } from "@/lib/vertrauen";

export const metadata: Metadata = {
  title: "Sorrida – damit beide Seiten lächeln",
  alternates: { canonical: "/" },
  description: `${KERNSATZ_TITEL} ${KERNSATZ_TEXT} Für Arzt-, Zahnarzt-, Psychotherapie- und Therapiepraxen.`,
  // Kein Vorschaubild: Das alte Bild unter public/og zeigt einen Satz, den Sorrida nicht mehr verwendet (F8). Die Datei bleibt liegen.
  openGraph: {
    title: "Sorrida – damit beide Seiten lächeln",
    description: KERNSATZ_TEXT,
  },
};

const kachel = (x: (typeof SPECIALTIES)[number]): FachKachel => ({ id: x.id, name: x.kurz, href: `/fachgebiete/${x.id}`, teaser: x.teaser ?? x.name, art: x.beruf === "therapie" ? "therapie" : "arzt" });

// Reihenfolge wie im Verzeichnis der Fächer; Zahnmedizin steht als ein Fach unter vielen dazwischen.
const AERZTLICH = SPECIALTIES.filter((x) => x.beruf !== "therapie").map(kachel);
const ZAHN: FachKachel = { id: "zahn", name: "Zahnmedizin", href: "/fachgebiete/zahn", teaser: "Zahnschema, Festzuschuss, Mehrkostenvereinbarung", art: "zahn" };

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

/** „Auf dieser Seite“ in der Randspalte des Auftakts, nummeriert wie die Teile. */
const INHALT: [string, string][] = [
  ["#blatt", "So sieht es Ihr Patient"],
  ["#ablauf", "So läuft es, und was Ihr Team abgibt"],
  ["#fach", "Ihr Fach"],
  ["#daten", "Daten, Recht, Praxissoftware"],
  ["#preise", "Preis"],
  ["#start", "So beginnen Sie"],
];

// Startseite „Das Blatt“ (Spezifikation 4): Auftakt und sechs Teile. Was ist es? Wie sieht es aus? Wie läuft es, und was
// gibt mein Team ab? Gibt es das für mein Fach? Was gilt für Daten und Recht? Was kostet es? Wie fange ich an? Alles linksbündig in Textspalte und Randspalte, Bordeaux als einziger Akzent.
// Statisch (ohne Sitzung): Die Seite kommt aus dem Zwischenspeicher. Wer angemeldet ist und „Anmelden“ wählt, landet
// über /login direkt in der Übersicht.
export default function Start() {
  // Gastzugang (/demo) für Besucher offen? Sonst führen die Demo-Links zur Vorschau bzw. zur Pilot-Anfrage.
  const gast = gastzugangOffen();

  return (
    <div className={`journal website min-h-screen ${kursiv.variable}`}>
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
                description: `Kostenaufklärung für Arzt-, Zahnarzt-, Psychotherapie- und Therapiepraxen. ${KERNSATZ_TITEL} ${KERNSATZ_TEXT}`,
                url: websiteBasis(),
              },
            ],
          }),
        }}
      />
      <a href="#inhalt" className="sprunglink">Zum Inhalt</a>
      <JournalKopf angemeldet={false} gastzugang={gast} />

      <main id="inhalt">
        <div className="d-rahmen">
          {/* Teil 0: Auftakt. Anker „rundgang“: Ohne JavaScript führt „/#rundgang“ hierher, zum Anfang der Seite. */}
          <section id="auftakt" className="d-satz scroll-mt-6 pb-16 pt-16 lg:pt-24" data-testid="auftakt">
            <div id="rundgang" className="d-text d-auftakt">
              <h1 className="d-t1">
                Was die Kasse zahlt. Was nicht. <em>Schriftlich vorab.</em>
              </h1>
              <p className="d-t3 mt-6">{KERNSATZ_TEXT}</p>
              <p className="d-g mt-4 text-tinte">
                Ihr Team schreibt die Kosteninformation nicht mehr selbst. Es prüft sie und gibt sie mit. Sorrida läuft im Browser, für Arzt-, Zahnarzt-, Psychotherapie- und Therapiepraxen.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
                <Link href="/vorschau" className="j-knopf j-knopf-voll">
                  Vorschau ansehen
                </Link>
                <Link href={PILOT_ZIEL} className="j-link d-k inline-flex min-h-[44px] items-center font-semibold text-brand-700" data-testid="pilot-link-start">
                  Pilotplatz anfragen
                </Link>
              </div>
              <p className="d-f mt-4">Die Vorschau braucht keine Anmeldung. {PILOT_KURZ}.</p>
            </div>
            {/* Rundgang in sechs Stationen (components/start/Rundgang.tsx): nur die Karte, gestartet über „Rundgang“ in Kopf,
                Menü oder Fuß. Nach der Hauptüberschrift, damit Überschriften und Tab-Reihenfolge stimmen. Außerhalb von
                .d-auftakt: Dessen Einblenden bildet eine eigene Ebene, die feste Karte läge sonst unter späteren Teilen. */}
            <Rundgang gastzugang={gast} />
            <nav className="d-rand mt-12 lg:mt-0" aria-label="Auf dieser Seite">
              <p className="d-k font-semibold">Auf dieser Seite</p>
              <ol className="mt-2 border-t border-linie">
                {INHALT.map(([href, text], i) => (
                  <li key={href} className="border-b border-linie">
                    <a href={href} className="d-k flex min-h-[44px] items-baseline py-2">
                      <span className="d-nr">{i + 1}</span>
                      <span className="j-link">{text}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </section>

          {/* Teil 1: das Blatt. Was der Patient bekommt, mit Randnotizen. */}
          <Teil id="blatt" nr={1} titel="So sieht es Ihr Patient">
            <p className="d-g d-text">Nach dem Gespräch bekommt Ihr Patient eine Kosteninformation wie diese. Was die Kasse zahlt, steht oben.</p>
            <Beispielblatt fach={BEISPIEL_FACH} max={2} />
            <p className="d-k d-text mt-6">
              So sieht jede Kosteninformation aus, die Ihre Praxis mit Sorrida erstellt.{" "}
              <a href="#fach" className="j-link font-semibold text-brand-700">
                Dasselbe für Ihr Fach ansehen
              </a>
            </p>
          </Teil>

          {/* Teil 2: der Ablauf als Tabelle. Je Schritt, was Sorrida übernimmt, und was das Team ohne Sorrida von Hand tut. */}
          <Teil id="ablauf" nr={2} titel="So läuft es, und was Ihr Team abgibt">
            <div className="d-text">
              <p className="d-g">Je Schritt steht daneben, was Ihr Team ohne Sorrida von Hand erledigt.</p>
            </div>
            <div className="d-breit mt-6">
              <Handgriffe />
            </div>
            <div className="d-text">
              <p className="d-k mt-6">
                Bei Ihnen bleiben das Gespräch, die Unterschrift auf Papier und die Abrechnung in Ihrer Praxissoftware. Von selbst schickt Sorrida nichts an Patienten.
              </p>
              <p className="d-k mt-4">
                Wie viel Zeit Rückfragen am Tresen und das Schreiben von Hand bei Ihnen kosten, schätzen Sie mit Ihren eigenen Zahlen:{" "}
                <Link href="/rechner#zeit" prefetch={false} className="j-link font-semibold text-brand-700">
                  Zeit-Rechner
                  <Pfeil />
                </Link>
              </p>
            </div>
            <Rand className="lg:mt-6">
              <Begriffnotiz wort="eingang" />
            </Rand>
          </Teil>

          {/* Teil 3: das Fach. Register aller Fächer. Die Vorschau ohne Fachwahl steht im Kopf, im Auftakt und in „So beginnen Sie“. */}
          <Teil id="fach" nr={3} titel="Ihr Fach">
            <p className="d-g d-text">Jedes Fach hat eigene Anlässe und Regeln. Wählen Sie Ihres. Sie sehen dann Beispiele aus Ihrem Fach.</p>
            <div className="d-breit mt-6">
              <FachWahl gruppen={GRUPPEN} />
            </div>
          </Teil>

          {/* Teil 4: Daten, Recht, Praxissoftware. Fünf Punkte aus lib/vertrauen.ts (KURZ_GESAGT), dieselben oben auf
              /vertrauen. Die Anbindung an die Praxissoftware steht auf der Startseite nur hier. */}
          <Teil id="daten" nr={4} titel="Daten, Recht, Praxissoftware">
            <div className="d-text">
              <p className="d-g">Was Sie vor der Entscheidung wissen sollten, in fünf Punkten.</p>
            </div>
            <div className="d-breit mt-6">
              {/* Die Begriffe gehören zu Punkt 5 und füllen ab 1024 px die freie Zelle daneben. */}
              <OffeneFragen
                fragen={KURZ_GESAGT.map((p) => [p.titel, p.text])}
                spalten={2}
                zusatz={{
                  titel: "Begriffe zu Punkt 5",
                  inhalt: (
                    <>
                      <Begriffnotiz wort="gdt" />
                      <Begriffnotiz wort="vdds" />
                    </>
                  ),
                }}
              />
            </div>
            {/* Ohne inline-flex: Bricht der Link am Handy um, steht der Pfeil am Ende der zweiten Zeile. */}
            <p className="d-k d-text mt-6 py-2">
              <Link href="/vertrauen" prefetch={false} className="j-link font-semibold text-brand-700">
                Alles zu Daten, Dienstleistern und was es noch nicht gibt
                <Pfeil />
              </Link>
            </p>
          </Teil>

          {/* Teil 5: der Preis, gesetzt wie eine Gebührenordnung. */}
          <Teil id="preise" nr={5} titel="Preis" testid="preise">
            <PricingPlans />
          </Teil>

          {/* Teil 6: So beginnen Sie. Anker „ausprobieren“ für alte Links auf den früheren Schlussaufruf. */}
          <Teil id="start" nr={6} titel="So beginnen Sie">
            <div id="ausprobieren" className="d-breit scroll-mt-24" aria-hidden="true" />
            <SoBeginnenSie />
          </Teil>
        </div>
      </main>

      <JournalFuss gastzugang={gast} />
      <WebsiteHilfe />
    </div>
  );
}
