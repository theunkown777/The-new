import { Hochzahl, Rand, Randnotiz } from "@/components/website/Randnotiz";
import { Teil } from "@/components/website/Teil";

// "Was Praxen heute belastet – und was Sorrida abnimmt": aus der Recherche
// (Vault: Recherche Bedürfnisse von Praxen). Zahlen nur mit Quelle.
const QUELLEN = {
  buerokratie: "https://www.monitor-versorgungsforschung.de/news/umfrage-fuer-deutsche-ist-der-buerokratieaufwand-in-arztpraxen-unzumutbar/",
  personal: "https://biermann-medizin.de/zi-umfrage-buerokratie-und-it-chaos-bewegen-viele-aerzte-zum-praxis-ausstieg/",
  igel: "https://patientenbeauftragter.de/2025/08/19/umfassendere-aufklaerung-bei-igel-gefordert/",
  kbv: "https://www.kbv.de/infothek/zahlen-und-fakten/studien-und-berichte/praxisbarometer-digitalisierung",
};

type Karte = { titel: string; zahl?: string; fakt: string; quelle?: string; sorrida: string };

/**
 * Wer die Karten liest: zahn, arzt, therapie oder andere (Apotheke, Versorgung, Pflege, Hebamme, Heilpraktiker).
 * Ohne Angabe die Startseite für alle Fächer. Zahlen aus Umfragen unter Ärztinnen und Ärzten (Zi, KBV) stehen nur
 * dort, wo sie passen; IGeL nur bei Ärzten, VDDS-media nur bei Zahnärzten, GDT bei Ärzten.
 */
export type EntlastungGruppe = "zahn" | "arzt" | "therapie" | "andere";

export function entlastungKarten(gruppe?: EntlastungGruppe): Karte[] {
  const alle = !gruppe;
  const aerztlich = alle || gruppe === "arzt";
  return [
    aerztlich
      ? {
          titel: "Weniger Bürokratie",
          zahl: "76 %",
          fakt: "76 % der Ärztinnen und Ärzte sagen, dass Verwaltung ihre medizinische Arbeit einschränkt.",
          quelle: QUELLEN.buerokratie,
          sorrida: "Nach dem Gespräch in einem Ablauf: Kosteninformation, Hinweis zur Vereinbarung und To-dos.",
        }
      : {
          titel: "Weniger Bürokratie",
          fakt: "Nach jedem Termin fallen Notizen, Informationen und Aufgaben an.",
          sorrida: "Nach dem Gespräch in einem Ablauf: Information zum Mitnehmen, Hinweis zur Vereinbarung und To-dos.",
        },
    aerztlich
      ? {
          titel: "Entlastung für das Team",
          fakt: "Fehlendes Personal ist neben der Bürokratie das größte Problem der Praxen und ein häufiger Grund für den vorzeitigen Ausstieg.",
          quelle: QUELLEN.personal,
          sorrida: "Patienten lesen Optionen und Kosten zu Hause auf dem Handy. Rückrufwünsche kommen gesammelt an.",
        }
      : {
          titel: "Entlastung für das Team",
          fakt: "Fragen zu Kosten und Terminen kommen oft am Telefon und am Empfang an.",
          sorrida: "Optionen und Kosten stehen zum Nachlesen auf dem Handy. Rückrufwünsche kommen gesammelt an.",
        },
    gruppe === "zahn"
      ? {
          titel: "Mehrkosten verständlich vor dem Heil- und Kostenplan",
          fakt: "Festzuschuss, Eigenanteil und Mehrkosten werfen bei Patienten Fragen auf.",
          sorrida: "Kassenleistung (Regelversorgung) zuerst, jede Alternative mit Eigenanteil, 2026 und 2027 im Vergleich.",
        }
      : gruppe === "therapie"
        ? {
            titel: "Klare Preise statt Missverständnisse",
            fakt: "Zuzahlung, Selbstzahler-Einheiten und Kassenzuschüsse werfen bei Patienten Fragen auf.",
            sorrida: "Die gesetzliche Zuzahlung wird nach § 32 und § 61 SGB V berechnet, Selbstzahler-Einheiten stehen mit Preis und Hinweis auf Kassenzuschüsse daneben.",
          }
        : gruppe === "arzt"
          ? {
              titel: "Selbstzahlerleistungen mit Quelle und Bedenkzeit",
              fakt: "Über mögliche Schäden von IGeL werden Patienten kaum aufgeklärt. Gefordert sind Bedenkzeit und unabhängige Information.",
              quelle: QUELLEN.igel,
              sorrida: "Kassenleistung zuerst, Angaben zum Nutzen nur mit Quelle, Bedenkzeit und Kostenschätzung in Textform.",
            }
          : {
              titel: "Selbstzahler- und Privatleistungen mit Preis und Bedenkzeit",
              fakt: "Wo die Kasse nicht oder nur teilweise zahlt, entstehen Fragen zu Kosten und Nutzen.",
              sorrida: "Kassenleistung zuerst, Angaben zum Nutzen nur mit Quelle, Bedenkzeit und Kostenschätzung in Textform.",
            },
    {
      titel: "Kein weiteres Insel-System",
      ...(aerztlich
        ? {
            zahl: "über 50 %",
            fakt: "Mehr als die Hälfte der Praxen spricht mit Patienten schon überwiegend digital. Was bremst, sind Störungen und Programme, die nicht zusammenpassen (KBV PraxisBarometer 2025).",
            quelle: QUELLEN.kbv,
          }
        : { fakt: "Programme, die nicht zusammenpassen, kosten im Alltag Zeit." }),
      sorrida: alle
        ? "Öffnet sich aus Ihrer Praxissoftware (GDT oder VDDS-media) mit der aktuellen Akte. Ihre Abrechnung bleibt, wo sie ist."
        : gruppe === "zahn"
          ? "Öffnet sich aus Ihrer Praxissoftware (VDDS-media) mit dem aktuellen Patienten. Ihre Abrechnung bleibt, wo sie ist."
          : gruppe === "arzt"
            ? "Öffnet sich aus Ihrer Praxissoftware (GDT) mit dem aktuellen Patienten. Ihre Abrechnung bleibt, wo sie ist."
            : "Läuft im Browser, ohne Installation und ohne Umstellung Ihrer Abrechnung.",
    },
  ];
}

/** Kurzname einer Quelle für die Randnotiz: die Adresse ohne „www.“, so wie sie im Browser steht. Nichts dazuerfunden. */
const quellName = (url: string) => new URL(url).hostname.replace(/^www\./, "");

/**
 * „Was Praxen belastet“ auf der Fachseite (Teil 4): je Karte eine Tabellenzeile „Heute“ | „Mit Sorrida“. Zahlen stehen nur im
 * Satz, in Grundschrift; die Quelle steht als Randnotiz mit Link daneben. Der Anker #entlastung liegt hier im Baustein.
 * `nr`: Teilnummer auf der Fachseite (dort der vierte Teil).
 */
export function Entlastung({ gruppe, nr = 4 }: { gruppe?: EntlastungGruppe; nr?: number }) {
  const karten = entlastungKarten(gruppe);
  const quellen = karten.flatMap((k) => (k.quelle ? [k.quelle] : []));
  const quelleNr = (url?: string) => (url ? quellen.indexOf(url) + 1 : 0);
  return (
    <Teil id="entlastung" nr={nr} titel="Was Praxen belastet" testid="entlastung">
      <div className="d-text">
        <p className="d-g">Was Praxen heute Zeit und Nerven kostet, und was Sorrida dabei abnimmt.</p>
        <table className="d-tabelle mt-6">
          <caption className="sr-only">Was Praxen heute belastet, und was Sorrida abnimmt</caption>
          <thead>
            <tr>
              <th scope="col">Heute</th>
              <th scope="col">Mit Sorrida</th>
            </tr>
          </thead>
          <tbody>
            {karten.map((k) => (
              <tr key={k.titel}>
                <td className="w-1/2">
                  <span className="block font-semibold">{k.titel}</span>
                  <span className="mt-1 block text-tinte-2">
                    {k.fakt}
                    {k.quelle && <Hochzahl nr={quelleNr(k.quelle)} ziel={`quelle-${quelleNr(k.quelle)}`} />}
                  </span>
                </td>
                <td data-kopf="Mit Sorrida">{k.sorrida}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {quellen.length > 0 && (
        <Rand>
          {quellen.map((q, i) => (
            <Randnotiz key={q} nr={i + 1} id={`quelle-${i + 1}`} leitwort="Quelle.">
              <a href={q} className="j-link break-words" rel="noopener" target="_blank">
                {quellName(q)}
              </a>
            </Randnotiz>
          ))}
        </Rand>
      )}
    </Teil>
  );
}
