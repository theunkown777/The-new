// Startseite: derselbe Weg zweimal, heute auf Papier und mit Sorrida. Ohne Minuten, ohne Prozente, ohne erfundene Fälle.
// Jede Zeile rechts beschreibt nur, was Sorrida heute kann: Kasse zuerst mit jeder Möglichkeit (Vorschlag), persönlicher
// Link nach Hause mit Sprachen und Rückmeldung (Patientenansicht), Vereinbarung zum Drucken, „Offen“ bis der Papier-Vermerk
// gesetzt ist, Verlauf für die Akte (Nachweis für die Karteikarte).
// Listen als <ul>: Der Rundgang (e2e/rundgang.js, Station „ablauf“) prüft „#ablauf ol > li“ als Kernelement der vier Schritte darüber.

// Wörter für die Person: „der Patient“ als Grundform, „die Patientin“ in der Frauenheilkunde (lib/fachWoerter.ts).
type Person = { der: string; Der: string; sein: string; er: string };
const PATIENT: Person = { der: "der Patient", Der: "Der Patient", sein: "seiner", er: "er" };
const WEIBLICH = new Set(["Patientin", "Frau"]);
export function personWoerter(sg?: string): Person {
  if (!sg || sg === "Patient") return PATIENT;
  return WEIBLICH.has(sg)
    ? { der: `die ${sg}`, Der: `Die ${sg}`, sein: "ihrer", er: "sie" }
    : { der: `der ${sg}`, Der: `Der ${sg}`, sein: "seiner", er: "er" };
}

export function papierTexte(sg?: string): { heute: string[]; mit: string[] } {
  const w = personWoerter(sg);
  return {
    heute: [
      `Am Empfang werden die Kosten mündlich erklärt. Zu Hause weiß ${w.der} nicht mehr genau, was ${w.er} gehört hat.`,
      "Die Vereinbarung wird von Hand ausgefüllt oder aus der Software abgetippt.",
      `${w.Der} ruft an und fragt noch einmal, was die Kasse zahlt.`,
      "Ob die Unterschrift vor der Behandlung da war, zeigt erst die Akte.",
    ],
    mit: [
      `Die Kassenleistung steht zuerst, daneben jede Möglichkeit mit Preis. ${w.Der} nimmt alles per Link mit nach Hause.`,
      "Die Vereinbarung steht fertig zum Drucken.",
      `${w.Der} liest in Ruhe, auch in ${w.sein} Sprache, und antwortet der Praxis über den Link.`,
      "Bis die Vereinbarung auf Papier vermerkt ist, steht der Vorschlag als offen da. Der Verlauf kommt aufs Blatt für die Akte.",
    ],
  };
}

export const PAPIER_HEUTE: string[] = papierTexte().heute;
export const MIT_SORRIDA: string[] = papierTexte().mit;

export function PapierVergleich({ person }: { person?: string } = {}) {
  const { heute, mit } = papierTexte(person);
  return (
    <div id="papier-heute" className="mt-24 scroll-mt-6" data-testid="papier-vergleich">
      <h3 className="j-titel text-[2.2rem] text-tinte">
        Papier heute, <em className="text-brand-700">mit Sorrida</em>
      </h3>
      <p className="j-text mt-3 max-w-2xl text-[17px]">Derselbe Weg, zweimal. Ohne Zahlen, nur die Schritte, die Ihr Empfang kennt.</p>
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <div className="rounded-[6px] border border-linie p-6" data-testid="papier-links">
          <p className="j-marke text-tinte-2">Heute auf Papier</p>
          <ul className="mt-4 space-y-4">
            {heute.map((t, i) => (
              <li key={t} className="flex gap-4">
                <span className="j-ziffer w-6 shrink-0 text-2xl text-tinte-2">{i + 1}</span>
                <p className="j-text text-[15px]">{t}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[6px] border border-linie bg-[#FFFDFB] p-6" data-testid="papier-rechts">
          <p className="j-marke text-brand-700">Mit Sorrida</p>
          <ul className="mt-4 space-y-4">
            {mit.map((t, i) => (
              <li key={t} className="flex gap-4">
                <span className="j-ziffer w-6 shrink-0 text-2xl text-brand-700">{i + 1}</span>
                <p className="j-text text-[15px] text-tinte">{t}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
