import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { SPECIALTIES } from "@/lib/specialties";
import { FachWahl, type FachKachel } from "@/components/FachWahl";
import { PricingPlans } from "@/components/PricingPlans";
import { PILOT_KURZ, PILOT_ZIEL, PLANS } from "@/lib/pricing";
import { JournalFuss, JournalKopf } from "@/components/start/JournalKopf";
import { WebsiteHilfe } from "@/components/WebsiteHilfe";
import { websiteBasis } from "@/lib/betreiber";
import { Rundgang } from "@/components/start/Rundgang";
import { gastzugangOffen } from "@/lib/vorschau";
import { KERNSATZ_TEXT, KERNSATZ_TITEL } from "@/lib/kernsatz";
import { Teil } from "@/components/website/Teil";
import { Beispielblatt } from "@/components/website/Beispielblatt";
import { Begriffnotiz, Rand, Randnotiz } from "@/components/website/Randnotiz";
import { SoBeginnenSie } from "@/components/website/SoBeginnenSie";
import { BEISPIEL_FACH } from "@/lib/beispielblatt";
import { Pfeil } from "@/components/website/Pfeil";
import { kursiv } from "@/lib/schriftKursiv";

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

/** Teil 2: der Ablauf in vier Schritten, je Schritt die Praxis und der Patient. */
const ABLAUF: [string, string, string][] = [
  ["Gespräch", "Sie wählen Befund oder Anlass. Sorrida stellt die Leistungen zusammen, die Kassenleistung zuerst.", "Er bespricht mit Ihnen, was nötig ist."],
  ["Kosteninformation", "Sie prüfen die Beträge und geben das Blatt mit, gedruckt oder als Link.", "Er liest zu Hause in Ruhe."],
  ["Entscheidung", "Sie sehen seine Antwort in Sorrida.", "Er wählt und bestätigt mit seinem Namen."],
  ["Vereinbarung", "Sie drucken die Vereinbarung aus Sorrida.", "Er unterschreibt vor der Behandlung in der Praxis."],
];

/** „Auf dieser Seite“ in der Randspalte des Auftakts, nummeriert wie die Teile. */
const INHALT: [string, string][] = [
  ["#blatt", "So sieht es Ihr Patient"],
  ["#ablauf", "So läuft es"],
  ["#fach", "Ihr Fach"],
  ["#preise", "Preis"],
  ["#start", "So beginnen Sie"],
];

// Startseite „Das Blatt“ (Spezifikation 4): sechs Teile. Was ist es? Wie sieht es aus? Wie läuft es? Gibt es das für
// mein Fach? Was kostet es? Wie fange ich an? Alles linksbündig in Textspalte und Randspalte, Bordeaux als einziger Akzent.
export default async function Start() {
  const session = await getServerSession(authOptions);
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
        <div className="d-rahmen">
          {session && (
            <p className="d-k pt-6 text-tinte-2">
              Angemeldet: <b className="font-semibold text-tinte">{session.user.practiceName}</b> ·{" "}
              <Link href="/dashboard" className="j-link font-semibold text-brand-700">zurück zur Übersicht</Link>
            </p>
          )}

          {/* Teil 0: Auftakt. Anker „rundgang“: Ohne JavaScript führt „/#rundgang“ hierher, zum Anfang der Seite. */}
          <section id="auftakt" className="d-satz scroll-mt-6 pb-16 pt-16 lg:pt-24" data-testid="auftakt">
            <div id="rundgang" className="d-text d-auftakt">
              <h1 className="d-t1">
                Was die Kasse zahlt. Was nicht. <em>Schriftlich vorab.</em>
              </h1>
              <p className="d-t3 mt-6">{KERNSATZ_TEXT}</p>
              <p className="d-g mt-4 text-tinte">Sorrida ist ein Programm im Browser für Arzt-, Zahnarzt- und Therapiepraxen.</p>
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
            {/* Rundgang in fünf Stationen (components/start/Rundgang.tsx): nur die Karte, gestartet über „Rundgang“ in Kopf,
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

          {/* Teil 2: der Ablauf als Tabelle, Praxis und Patient nebeneinander. */}
          <Teil id="ablauf" nr={2} titel="So läuft es">
            <div className="d-text">
              <p className="d-g">Sorrida läuft im Browser neben Ihrer Praxissoftware. Sie stellen nichts um.</p>
              <table className="d-tabelle mt-6">
                <caption className="sr-only">Ablauf in vier Schritten</caption>
                <thead>
                  <tr>
                    <th scope="col">Schritt</th>
                    <th scope="col">In der Praxis</th>
                    <th scope="col">Beim Patienten</th>
                  </tr>
                </thead>
                <tbody>
                  {ABLAUF.map(([schritt, praxis, patient], i) => (
                    <tr key={schritt}>
                      <td className="whitespace-nowrap">
                        <span className="d-nr">{i + 1}</span>
                        <span className="font-semibold">{schritt}</span>
                      </td>
                      <td data-kopf="In der Praxis">{praxis}</td>
                      <td data-kopf="Beim Patienten">{patient}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="d-f mt-6">Termine und Rechnungen sind Zusatzmodule. Im Pilot sind sie aus.</p>
              <p className="d-k mt-4">
                <Link href="/vertrauen#grundsaetze" prefetch={false} className="j-link inline-flex min-h-[44px] items-center font-semibold text-brand-700">
                  Fünf Grundsätze, nach denen Sorrida arbeitet
                  <Pfeil />
                </Link>
              </p>
            </div>
            <Rand>
              <Randnotiz leitwort="Praxissoftware.">
                Ab dem Paket „{PLANS[1].name}“ kann Ihre Praxissoftware Sorrida direkt öffnen: Arztpraxen über GDT, Zahnarztpraxen über VDDS-media.
              </Randnotiz>
              <Begriffnotiz wort="gdt" />
              <Begriffnotiz wort="vdds" />
            </Rand>
          </Teil>

          {/* Teil 3: das Fach. Register aller Fächer, darunter drei Wege ohne Fachwahl. */}
          <Teil id="fach" nr={3} titel="Ihr Fach">
            <p className="d-g d-text">Jedes Fach hat eigene Anlässe und Regeln. Wählen Sie Ihres. Sie sehen dann Beispiele aus Ihrem Fach.</p>
            <div className="d-breit mt-6">
              <FachWahl gruppen={GRUPPEN} />
            </div>
            <div className="d-text d-k mt-12 space-y-4" data-testid="zugaenge">
              <p data-testid="vorschau-link">
                Ohne Fachwahl:{" "}
                <Link href="/vorschau" className="j-link font-semibold text-brand-700">
                  Vorschau ansehen
                </Link>
                . Sie zeigt Praxis und Patient nebeneinander.
              </p>
              <p data-testid="zugang-praxis">
                {gast ? "Mit Beispieldaten selbst ausprobieren: " : "Die Demo-Praxis ist zurzeit für Pilotpraxen geöffnet. "}
                <Link href={gast ? "/demo" : PILOT_ZIEL} prefetch={gast ? false : undefined} className="j-link font-semibold text-brand-700">
                  {gast ? "Demo-Praxis öffnen" : "Pilotplatz anfragen"}
                </Link>
              </p>
              <p data-testid="hinweis-patienten">Patienten brauchen kein Konto und keine App. Sie bekommen einen Link von Ihrer Praxis.</p>
            </div>
          </Teil>

          {/* Teil 4: der Preis, gesetzt wie eine Gebührenordnung. */}
          <Teil id="preise" nr={4} titel="Preis" testid="preise">
            <PricingPlans />
          </Teil>

          {/* Teil 5: So beginnen Sie. Anker „ausprobieren“ für alte Links auf den früheren Schlussaufruf. */}
          <Teil id="start" nr={5} titel="So beginnen Sie">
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
