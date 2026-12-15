import { PILOT_ZIEL, PRICE_SHORT, PRICE_TERMS } from "@/lib/pricing";
import Link from "next/link";

// Keine Namen einzelner Praxisprogramme, solange es je Programm kein Testprotokoll aus einer Praxis gibt (Prüfbericht A19).
// Mit einer echten Praxissoftware ist die Anbindung noch nicht getestet: Das sagt der Satz offen (gleicher Satz in
// lib/hilfeWissen/website.ts, web-praxissoftware; lib/vertrauen.ts, NOCH_NICHT).
export const SCHNITTSTELLE_SATZ =
  "Programme mit diesen Schnittstellen können Sorrida mit dem aktuellen Patienten öffnen. Mit einer echten Praxissoftware getestet ist das noch nicht. Den Test machen wir mit Pilotpraxen, auch dann nur mit Testpatienten.";

export const EINFUEHRUNG_SATZ =
  "Dazu gehören: Preise prüfen, eigene Leistungen ergänzen und Ihr Team kurz einweisen. Sie können ohne Anbindung beginnen und die Anbindung später mit Ihrem IT-Dienstleister einrichten. Im Pilot übernehmen wir die Einrichtung mit Ihnen. Wie lange das in Ihrer Praxis dauert, sehen wir im Pilot.";

// Was am Empfang neu ist und was weniger wird (nicht „fällt weg“: geprüft ist das in keiner Praxis); der Rest des Satzes verlinkt den Zeitrechner (web-empfang: EMPFANG_ANTWORT).
export const EMPFANG_SATZ =
  "Neu ist: den Patienten-Link mitgeben, per QR-Code oder per SMS von Ihrem Telefon, und die Unterschrift auf der Vereinbarung vermerken. Dafür werden Handgriffe weniger: Kosten am Tresen erklären, Anamnesebögen auf Papier verteilen und einsammeln, Rückrufe auf Zetteln nachhalten. Wie viel Zeit das bei Ihnen ausmacht, rechnen Sie im";
export const EMPFANG_ANTWORT = `${EMPFANG_SATZ} Zeitrechner mit Ihren eigenen Zahlen nach.`;

// Echte Daten erst mit dem Nachweis nach § 393 SGB V (C5-Testat); der Pilot mit Testdaten braucht ihn nicht.
// Gleicher Text in lib/hilfeWissen/website.ts (web-echte-daten); lib/einwaende.test.ts prüft, dass beide gleich bleiben.
export const ECHTE_DATEN_SATZ =
  "Noch nicht. Für Gesundheitsdaten in der Cloud braucht Sorrida zuerst den Nachweis nach § 393 SGB V, ein Sicherheitstestat (C5), und das hat Sorrida noch nicht. Bis dahin läuft der Pilot mit erfundenen Testdaten. Ab wann echte Daten möglich sind, sagen wir Ihnen im Gespräch.";

// Die Unterschrift unter dem AVV allein reicht für echte Daten nicht (gleicher Satz in web-avv).
export const AVV_ECHTE_DATEN_SATZ =
  "Echte Patientendaten verarbeitet Sorrida erst mit unterschriebenem AVV und dem Nachweis nach § 393 SGB V. Bis dahin läuft der Pilot mit erfundenen Testdaten.";

// Eine Person entwickelt und betreibt Sorrida (lib/vertrauen.ts, NOCH_NICHT „Betrieb durch eine Einzelperson“).
// Den Namen nennt das Impressum; in die Antwort kommt er erst mit Freigabe des Inhabers. Gleicher Satz in web-wer.
export const WER_SATZ =
  "Sorrida ist neu und wird von einer Person entwickelt und betrieben. Im Pilot sprechen Sie direkt mit ihr, nicht mit einem Vertrieb.";

// Laufzeit und Kündigung stehen noch nicht fest (wie bisher in web-laufzeit); der Pilot ist kostenlos (lib/pricing.ts, PILOT_SATZ).
export const BINDUNG_SATZ =
  "Mit der Anfrage gehen Sie keine Verpflichtung ein. Der Pilot kostet nichts und läuft mit erfundenen Testdaten. Laufzeit und Kündigung für die Zeit danach stehen noch nicht fest. Wir legen sie Ihnen vor dem Start schriftlich vor.";

type FaqGruppe = { therapie?: boolean; dental?: boolean; alle?: boolean };

/** Antwort auf „Ist das nicht Verkaufen am Patienten?“ je Fachgruppe; als Daten exportiert, damit Tests die Regel prüfen. */
export function faqVerkaufen({
  therapie = false,
  dental = false,
}: FaqGruppe): string {
  return therapie
    ? "Nein. Sorrida zeigt zuerst, was auf Verordnung möglich ist, und rechnet die gesetzliche Zuzahlung nach § 32 und § 61 SGB V. Selbstzahler-Einheiten stehen daneben, mit Preis und Hinweis auf Kassenzuschüsse. Empfohlen wird nichts von sich aus."
    : dental
      ? "Nein. Die Kassenleistung (Regelversorgung) steht zuerst und ist vorausgewählt. Gleich- und andersartige Versorgungen stehen mit Eigenanteil daneben. Was hervorgehoben wird, klickt die Praxis an; Sorrida empfiehlt nichts von sich aus."
      : "Nein. Gibt es eine Kassenleistung, steht sie zuerst und ist vorausgewählt. Bei den Angeboten im Katalog, zu denen eine Bewertung des IGeL-Monitors des Medizinischen Dienstes hinterlegt ist, steht sie wörtlich mit Quelle beim Angebot. Was hervorgehoben wird, klickt die Praxis an; Sorrida empfiehlt nichts von sich aus. Das entspricht dem, was Patientenvertreter fordern: Information, Bedenkzeit und Kosten vorab.";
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

// Häufige Fragen von Praxen vor dem Start (aus Recherche und Pilotgesprächen abgeleitet).
// `alle`: Fassung für die Startseite, die kein Fach voraussetzt.
export function PraxisFaq({ therapie = false, dental = false, journal = false, alle = false }: { therapie?: boolean; dental?: boolean; journal?: boolean; alle?: boolean }) {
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
        <Link href="/avv" className="underline">
          AVV-Muster
        </Link>
        . Patienten-Links enthalten keine Patientendaten und laufen ab. Alles Weitere, auch was es noch nicht gibt:{" "}
        <Link href="/vertrauen" className="underline">
          So geht Sorrida mit Daten um
        </Link>
        .
      </>,
    ],
    [
      // Pilot mit erfundenen Daten (F3). Gleicher Text in lib/hilfeWissen/website.ts (web-echte-daten).
      // Der Nachweis nach § 393 SGB V ist ein C5-Testat; Sorrida hat keins (lib/vertrauen.ts, NOCH_NICHT „Kein Zertifikat“).
      "Können wir schon mit echten Patientendaten arbeiten?",
      ECHTE_DATEN_SATZ,
    ],
    [
      // Beleg: app/avv/page.tsx § 4 Abs. 2 (data-testid="avv-203").
      "Bekommen wir einen Vertrag zur Auftragsverarbeitung (AVV)?",
      <>
        Ja. Er regelt auch die Verschwiegenheit nach § 203 StGB. Das Muster können Sie vorher lesen und an die Datenschutzbeauftragte oder den
        Datenschutzbeauftragten Ihrer Praxis geben:{" "}
        <Link href="/avv" className="underline">
          AVV-Muster
        </Link>
        . {AVV_ECHTE_DATEN_SATZ}
      </>,
    ],
    [
      // Beleg: app/avv/page.tsx § 10 (Löschung und Rückgabe); Fristen auf /vertrauen#loeschen.
      "Was passiert mit unseren Daten, wenn wir aufhören?",
      <>
        Nach Vertragsende bekommen Sie einen vollständigen Export in einem gängigen maschinenlesbaren Format. 30 Tage nach der Bereitstellung des
        Exports löscht Sorrida die Daten und bestätigt das in Textform. So steht es im{" "}
        <Link href="/avv" className="underline">
          AVV-Muster
        </Link>{" "}
        (§ 10). Maßgeblich für Ihre Aufbewahrungspflicht bleibt die Akte in Ihrer Praxissoftware. Löschfristen:{" "}
        <Link href="/vertrauen#loeschen" className="underline">
          So geht Sorrida mit Daten um
        </Link>
        .
      </>,
    ],
    [
      "Müssen wir unsere Praxissoftware wechseln?",
      therapie
        ? "Nein. Sorrida läuft im Browser neben Ihrer Software. Abrechnung und Terminplanung bleiben, wo sie sind."
        : alle
          ? `Nein. Sorrida nutzt die Standardschnittstellen GDT (Arztpraxen) und VDDS-media (Zahnarztpraxen). ${SCHNITTSTELLE_SATZ} Therapiepraxen und alle ohne Anbindung nutzen Sorrida im Browser neben ihrer Software.`
          : `Nein. Sorrida nutzt die Standardschnittstelle ${dental ? "VDDS-media" : "GDT"}. ${SCHNITTSTELLE_SATZ} Ohne Anbindung geht es im Browser.`,
    ],
    [
      // GDT (lib/connector.ts, GDT_FIELDS 3101/3102/3103) und VDDS-media (VDDS_PATIENT_FIELDS) übergeben Name und Geburtsdatum.
      // Der Import ((app)/patients/import) gehört zum Kern (lib/module.ts). Nichts geht automatisch in die Praxissoftware zurück.
      "Muss unser Team Daten doppelt eingeben?",
      therapie
        ? "Sorrida läuft neben Ihrer Software. Den Patienten legen Sie in Sorrida kurz an oder übernehmen eine Liste per Import. Leistungen tragen Sie weiter selbst in Ihre Software ein."
        : "Öffnet Ihre Praxissoftware Sorrida über die Schnittstelle, kommen Name und Geburtsdatum des Patienten mit. Mit einer echten Praxissoftware getestet ist das noch nicht; das machen wir im Pilot. Ohne Anbindung legen Sie den Patienten in Sorrida kurz an oder übernehmen eine Liste per Import. Leistungen tragen Sie weiter selbst in Ihre Praxissoftware ein.",
    ],
    // Keine Stundenzahl: Gemessen ist sie in keiner Praxis. Gleicher Text in lib/hilfeWissen/website.ts (web-einfuehrung).
    ["Wie viel Arbeit macht die Einführung?", EINFUEHRUNG_SATZ],
    [
      // Gleicher Text in lib/hilfeWissen/website.ts (web-empfang). Keine Zeitzahl: Gemessen ist sie in keiner Praxis.
      // „per SMS von Ihrem Telefon“: sms:-Link auf dem Gerät der Praxis (components/PatientLinkPanel.tsx), kein SMS-Dienst.
      "Macht das unserem Empfang mehr Arbeit?",
      <>
        {EMPFANG_SATZ}{" "}
        <Link href="/#zeitrechner" className="underline">
          Zeitrechner
        </Link>{" "}
        mit Ihren eigenen Zahlen nach.
      </>,
    ],
    [
      // Gleicher Text in lib/hilfeWissen/website.ts (web-laufzeit).
      "Wie lange binden wir uns?",
      BINDUNG_SATZ,
    ],
    [
      "Wer steht hinter Sorrida?",
      <>
        {WER_SATZ} Name und Anschrift stehen im{" "}
        <Link href="/impressum" className="underline">
          Impressum
        </Link>
        . Wie Sorrida mit Daten umgeht und was es noch nicht gibt, steht offen auf{" "}
        <Link href="/vertrauen" className="underline">
          So geht Sorrida mit Daten um
        </Link>
        .
      </>,
    ],
    ["Was kostet es?", `${PRICE_SHORT}. ${PRICE_TERMS}`],
  ];
  if (journal)
    return (
      <section className="grid gap-12 lg:grid-cols-12" aria-labelledby="faq">
        <div className="lg:col-span-4">
          <h2 id="faq" className="j-schau text-[clamp(2.4rem,4.6vw,3.8rem)]">
            Was Praxen <em>vor dem Start</em> fragen
          </h2>
          <p className="j-text mt-5">Ihre Frage fehlt? Im Pilotprogramm klären wir sie persönlich.</p>
          {/* Nächster Schritt statt eines Endes; mit Innenabstand, damit die Tippfläche am Handy 44 px hoch ist. */}
          <Link href={PILOT_ZIEL} className="j-link mt-2 inline-block py-3 text-[15px] font-semibold text-brand-700" data-testid="faq-frage-stellen">
            Frage stellen <span className="j-pfeil inline-block" aria-hidden="true">→</span>
          </Link>
        </div>
        {/* Die Liste blendet ein. Am PC kommen die ersten vier Fragen im Abstand von 40 ms, die übrigen mit der vierten. */}
        <div className="j-staffel border-t border-tinte lg:col-span-8" style={{ "--staffel": "40ms" } as React.CSSProperties}>
          {fragen.map(([q, a], i) => (
            <details key={q} className="faq-auf j-ein group border-b border-linie" style={i > 3 ? ({ "--stelle": 3 } as React.CSSProperties) : undefined}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700">
                <span className="j-titel text-[1.7rem] text-tinte transition-colors group-hover:text-brand-700">{q}</span>
                <span className="faq-plus grid h-9 w-9 shrink-0 place-items-center rounded-full border border-linie-stark text-tinte-2 group-open:border-brand-700 group-open:text-brand-700" aria-hidden="true">
                  +
                </span>
              </summary>
              <p className="j-text max-w-2xl pb-7 text-[17px] leading-relaxed">{a}</p>
            </details>
          ))}
        </div>
      </section>
    );
  return (
    <section className="mt-14 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]" aria-labelledby="faq">
      <div>
        <h2 id="faq" className="scroll-mt-6 font-display text-4xl text-slate-900">
          Was Praxen vor dem Start fragen
        </h2>
        <p className="mt-2 text-sm text-slate-500">Ihre Frage fehlt? Im Pilotprogramm klären wir sie persönlich.</p>
        {/* Auf der Fachseite steht die Pilot-Karte direkt darüber: Sprung dorthin statt auf eine andere Seite. */}
        <a href="#pilot" className="j-link mt-2 inline-block py-3 text-[15px] font-semibold text-brand-700" data-testid="faq-frage-stellen-fach">
          Frage stellen <span className="j-pfeil inline-block" aria-hidden="true">→</span>
        </a>
      </div>
      <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
        {fragen.map(([q, a]) => (
          <details key={q} className="faq-auf group px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-slate-900">
              {q}
              <span className="faq-plus text-slate-400" aria-hidden="true">
                +
              </span>
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
