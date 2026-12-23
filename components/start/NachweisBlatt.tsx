// Startseite: Was die Praxis zu jedem Vorschlag in der Akte hat. Zeigt den „Nachweis für die Karteikarte“, den es in der
// App zu jedem Vorschlag schon gibt (Vorschlag öffnen → „Kosteninformation als PDF“), als Blatt auf dem Tisch.
// Die Zeilen im Verlauf heißen wie im echten Blatt. Beispieldaten, ohne Beträge. Kein Versprechen zu Recht oder Honorar:
// Das Blatt dokumentiert die Kosteninformation, es ersetzt weder Gespräch noch schriftliche Vereinbarung.

export const NACHWEIS_VERLAUF: [string, string][] = [
  ["Mo 09:12", "Persönlicher Link für den Patienten erzeugt"],
  ["Mo 19:40", "Vom Patienten geöffnet"],
  ["Mo 19:47", "Rückmeldung des Patienten mit Auswahl"],
  ["Mi 08:05", "Schriftliche Vereinbarung auf Papier vermerkt"],
];

export const NACHWEIS_TEXT =
  "Zu jedem Vorschlag erstellt Sorrida ein Blatt für die Karteikarte: alle gezeigten Möglichkeiten, die Kassenleistung zuerst, dazu wann der Patient den Vorschlag geöffnet hat, was er gewählt hat und wann die Vereinbarung auf Papier vermerkt wurde. Als PDF, auch ohne Anbindung an Ihre Praxissoftware.";

export const NACHWEIS_GRENZE = "Das Blatt hält die Kosteninformation fest. Es ersetzt nicht das Gespräch und nicht die schriftliche Vereinbarung.";

export function NachweisBlatt() {
  return (
    <div id="fuer-akte" className="mt-24 scroll-mt-6" data-testid="fuer-akte">
      <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-6">
          <h3 className="j-titel text-[2.2rem] text-tinte">
            Was in Ihrer Akte <em className="text-brand-700">steht</em>
          </h3>
          <p className="j-text mt-4 max-w-xl text-[17px]">{NACHWEIS_TEXT}</p>
          <p className="j-text mt-4 max-w-xl text-[15px]" data-testid="nachweis-grenze">{NACHWEIS_GRENZE}</p>
        </div>

        {/* Das Blatt: Papier auf Papier, mit Haarlinie, leicht gedreht wie ein Ausdruck auf dem Tresen. Nur Schmuck für
            Screenreader, der Text links sagt dasselbe. */}
        <div className="lg:col-span-6" aria-hidden="true">
          <div className="relative mx-auto w-full max-w-[460px]">
            <div className="absolute inset-0 translate-x-3 translate-y-3 rotate-[1.5deg] rounded-[6px] bg-papier-2" />
            <div className="j-blatt relative rounded-[6px] border border-linie bg-[#FFFDFB] p-6 text-[13px] leading-snug text-tinte" data-testid="nachweis-blatt">
              <p className="j-marke text-brand-700">Nachweis für die Karteikarte</p>
              <p className="mt-2 font-semibold">Kosteninformation zum Behandlungsvorschlag</p>
              <p className="mt-0.5 text-tinte-2">Hautarztpraxis am Markt · Beispiel</p>

              <p className="mt-5 border-t border-linie pt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-tinte-2">Gezeigte Möglichkeiten</p>
              <ul className="mt-2 space-y-1.5">
                <li className="flex items-center gap-2">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-salbei-500" />
                  <span>Hautkrebs-Screening</span>
                  <span className="text-tinte-2">· Kassenleistung</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2 w-2 shrink-0 rounded-full border border-linie-stark" />
                  <span>Auflichtmikroskopie</span>
                  <span className="text-tinte-2">· Selbstzahlerleistung</span>
                </li>
              </ul>

              <p className="mt-5 border-t border-linie pt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-tinte-2">Verlauf</p>
              <ol className="mt-2 space-y-1.5" data-testid="nachweis-verlauf">
                {NACHWEIS_VERLAUF.map(([wann, was]) => (
                  <li key={was} className="flex gap-3">
                    <span className="j-ziffer w-[4.6rem] shrink-0 text-tinte-2">{wann}</span>
                    <span>{was}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
