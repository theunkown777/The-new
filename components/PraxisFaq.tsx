import Link from "next/link";
import { OffeneFragen } from "@/components/website/OffeneFragen";
import { PRICE_SHORT, PRICE_TERMS } from "@/lib/pricing";

// Keine Namen einzelner Praxisprogramme, solange es je Programm kein Testprotokoll aus einer Praxis gibt (Prüfbericht A19).
const SCHNITTSTELLE_SATZ =
  "Programme, die diese Schnittstellen anbieten, können Sorrida mit dem aktuellen Patienten öffnen. Mit welchen Programmen die Anbindung schon erprobt ist, sagen wir Ihnen auf Anfrage.";

type FaqGruppe = { therapie?: boolean; dental?: boolean; alle?: boolean };

/** Antwort auf „Ist das nicht Verkaufen am Patienten?“ je Fachgruppe; als Daten exportiert, damit Tests die Regel prüfen. */
export function faqVerkaufen({
  therapie = false,
  dental = false,
}: FaqGruppe): string {
  return therapie
    ? "Nein. Sorrida zeigt zuerst, was auf Verordnung möglich ist, und rechnet die gesetzliche Zuzahlung nach § 32 und § 61 SGB V. Selbstzahler-Einheiten stehen daneben, mit Preis und Hinweis auf Kassenzuschüsse. Empfohlen wird nichts von sich aus."
    : dental
      ? "Nein. Die Kassenleistung (Regelversorgung) steht immer zuerst und ist vorausgewählt. Gleich- und andersartige Versorgungen stehen mit Eigenanteil daneben. Was hervorgehoben wird, klickt die Praxis an; Sorrida empfiehlt nichts von sich aus."
      : "Nein. Die Kassenleistung steht immer zuerst und ist immer vorausgewählt. Bei den Angeboten im Katalog, zu denen eine Bewertung des IGeL-Monitors des Medizinischen Dienstes hinterlegt ist, steht sie wörtlich mit Quelle beim Angebot. Was hervorgehoben wird, klickt die Praxis an; Sorrida empfiehlt nichts von sich aus. Das entspricht dem, was Patientenvertreter fordern: Information, Bedenkzeit und Kosten vorab.";
}

/** Antwort auf „Wobei hilft Sorrida rechtlich?“ je Fachgruppe. */
export function faqRechtlich({
  therapie = false,
  dental = false,
  alle = false,
}: FaqGruppe): string {
  return `Sorrida erstellt die Kosteninformation mit den voraussichtlichen Kosten je Option als Text zum Ausdrucken oder Mitgeben und ${
    therapie
      ? "erinnert an die schriftliche Vereinbarung vor Selbstzahlerleistungen; die Zuzahlung rechnet Sorrida nach § 32 und § 61 SGB V in der jeweils geltenden Fassung"
      : dental
        ? "erinnert an Mehrkostenvereinbarung und Heil- und Kostenplan, die Sie weiter in Ihrer Praxissoftware erstellen"
        : alle
          ? "erinnert an die schriftliche Vereinbarung vor einer Selbstzahlerleistung und an die Bedenkzeit"
          : "erinnert an die schriftliche Vereinbarung vor einer Selbstzahlerleistung (§ 18 Abs. 8 BMV-Ä) und an die Bedenkzeit"
  }. Das unterstützt Sie bei der Information nach § 630c Abs. 3 BGB. Die Verantwortung für Inhalt, Zeitpunkt und Form bleibt bei Ihrer Praxis; Sorrida ersetzt keine Rechtsberatung.`;
}

// Häufige Fragen von Praxen vor dem Start (aus Recherche und Pilotgesprächen abgeleitet), offen gesetzt: Frage und Antwort
// stehen untereinander, nichts klappt auf (components/website/OffeneFragen.tsx). Den Teil mit Überschrift und Anker setzt die Seite.
// `alle`: Fassung für /hilfe, die kein Fach voraussetzt. `max`: Fachseite, höchstens fünf Fragen, darunter der Link zu allen.
export function PraxisFaq({ therapie = false, dental = false, alle = false, max }: { therapie?: boolean; dental?: boolean; alle?: boolean; max?: number }) {
  const fragen: [string, React.ReactNode][] = [
    [
      "Ist das nicht Verkaufen am Patienten?",
      faqVerkaufen({ therapie, dental }),
    ],
    [
      // Keine Aussage „erfüllt § 630c“: Ob die Information im Einzelfall genügt, entscheidet die Praxis (Prüfbericht A16, T10).
      "Wobei hilft Sorrida rechtlich, und was bleibt bei uns?",
      faqRechtlich({ therapie, dental, alle }),
    ],
    [
      "Wo liegen die Daten?",
      <>
        Anwendung und Datenbank laufen in Rechenzentren in Frankfurt am Main. Die Betreiber sind US-Unternehmen. Für E-Mail-Versand und die
        Formulierung von Berichtsentwürfen nutzen wir Dienste mit Verarbeitung in den USA; den Namen des Patienten, Geburtsdatum, Versichertennummer und
        Kontaktdaten ersetzen wir vorher durch Platzhalter. Alle Dienstleister stehen im{" "}
        <Link href="/avv" prefetch={false} className="j-link">
          AVV-Muster
        </Link>
        . Patienten-Links enthalten keine Patientendaten und laufen ab.
      </>,
    ],
    [
      // Pilot mit erfundenen Daten (F3). Gleicher Text in lib/hilfeWissen/website.ts (web-echte-daten).
      "Können wir schon mit echten Patientendaten arbeiten?",
      "Noch nicht. Für Gesundheitsdaten in der Cloud braucht Sorrida zuerst den Nachweis nach § 393 SGB V. Bis dahin läuft der Pilot mit erfundenen Testdaten.",
    ],
    [
      "Müssen wir unsere Praxissoftware wechseln?",
      therapie
        ? "Nein. Sorrida läuft im Browser neben Ihrer Software. Abrechnung und Terminplanung bleiben, wo sie sind."
        : alle
          ? `Nein. Sorrida nutzt die Standardschnittstellen GDT (Arztpraxen) und VDDS-media (Zahnarztpraxen). ${SCHNITTSTELLE_SATZ} Therapiepraxen und alle ohne Anbindung nutzen Sorrida im Browser neben ihrer Software.`
          : `Nein. Sorrida nutzt die Standardschnittstelle ${dental ? "VDDS-media" : "GDT"}. ${SCHNITTSTELLE_SATZ} Ohne Anbindung geht es im Browser.`,
    ],
    ["Wie viel Arbeit macht die Einführung?", "Erfahrungswert aus der Entwicklung: etwa eine Stunde für Preise prüfen, eigene Leistungen ergänzen und eine kurze Einweisung fürs Team. Im Pilot messen wir es. Im Pilotprogramm übernehmen wir die Einrichtung mit Ihnen."],
    ["Was kostet es?", `${PRICE_SHORT}. ${PRICE_TERMS}`],
  ];
  const gezeigt = max ? fragen.slice(0, Math.min(max, 5)) : fragen;
  return (
    <>
      <OffeneFragen fragen={gezeigt} spalten={1} />
      {max && (
        <p className="d-k mt-6">
          <Link href="/hilfe#faq" className="j-link inline-flex min-h-[44px] items-center font-semibold text-brand-700">
            Weitere Fragen und Antworten
          </Link>
        </p>
      )}
    </>
  );
}
