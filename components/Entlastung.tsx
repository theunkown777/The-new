import Link from "next/link";
import { Handgriffe } from "@/components/website/Handgriffe";
import { Pfeil } from "@/components/website/Pfeil";
import { Rand, Randnotiz } from "@/components/website/Randnotiz";
import { Teil } from "@/components/website/Teil";
import type { HandgriffGruppe } from "@/lib/handgriffe";

// Teil 4 der Fachseite „Was Ihr Team abgibt“: dieselbe Tabelle wie auf der Startseite (lib/handgriffe.ts), in den
// Wörtern der Fachgruppe. Daneben „Warum das zählt.“: Fakten aus der Recherche (Vault: Recherche Bedürfnisse von
// Praxen). Zahlen nur mit Quelle.
const QUELLEN = {
  buerokratie: "https://www.monitor-versorgungsforschung.de/news/umfrage-fuer-deutsche-ist-der-buerokratieaufwand-in-arztpraxen-unzumutbar/",
  personal: "https://biermann-medizin.de/zi-umfrage-buerokratie-und-it-chaos-bewegen-viele-aerzte-zum-praxis-ausstieg/",
  igel: "https://patientenbeauftragter.de/2025/08/19/umfassendere-aufklaerung-bei-igel-gefordert/",
  kbv: "https://www.kbv.de/infothek/zahlen-und-fakten/studien-und-berichte/praxisbarometer-digitalisierung",
};

type Fakt = { fakt: string; quelle?: string };

/**
 * Wer die Seite liest: zahn, arzt, therapie oder andere (Apotheke, Versorgung, Pflege, Hebamme, Heilpraktiker).
 * Zahlen aus Umfragen unter Ärztinnen und Ärzten (Zi, KBV) und die IGeL-Aufklärung stehen nur bei Ärzten.
 */
export type EntlastungGruppe = HandgriffGruppe;

/** Fakten für die Randspalte „Warum das zählt.“, je Fachgruppe. Wortlaut wie in der Recherche. */
export function entlastungFakten(gruppe: EntlastungGruppe): Fakt[] {
  if (gruppe === "arzt") {
    return [
      { fakt: "76 % der Ärztinnen und Ärzte sagen, dass Verwaltung ihre medizinische Arbeit einschränkt.", quelle: QUELLEN.buerokratie },
      { fakt: "Fehlendes Personal ist neben der Bürokratie das größte Problem der Praxen und ein häufiger Grund für den vorzeitigen Ausstieg.", quelle: QUELLEN.personal },
      { fakt: "Über mögliche Schäden von IGeL werden Patienten kaum aufgeklärt. Gefordert sind Bedenkzeit und unabhängige Information.", quelle: QUELLEN.igel },
      {
        fakt: "Mehr als die Hälfte der Praxen spricht mit Patienten schon überwiegend digital. Was bremst, sind Störungen und Programme, die nicht zusammenpassen (KBV PraxisBarometer 2025).",
        quelle: QUELLEN.kbv,
      },
    ];
  }
  return [
    { fakt: "Nach jedem Termin fallen Notizen, Informationen und Aufgaben an." },
    { fakt: "Fragen zu Kosten und Terminen kommen oft am Telefon und am Empfang an." },
    {
      fakt:
        gruppe === "zahn"
          ? "Festzuschuss, Eigenanteil und Mehrkosten werfen bei Patienten Fragen auf."
          : gruppe === "therapie"
            ? "Zuzahlung, Selbstzahler-Einheiten und Kassenzuschüsse werfen bei Patienten Fragen auf."
            : "Wo die Kasse nicht oder nur teilweise zahlt, entstehen Fragen zu Kosten und Nutzen.",
    },
  ];
}

/** Kurzname einer Quelle: die Adresse ohne „www.“, so wie sie im Browser steht. Nichts dazuerfunden. */
const quellName = (url: string) => new URL(url).hostname.replace(/^www\./, "");

/**
 * „Was Ihr Team abgibt“ auf der Fachseite (Teil 4): Schritt, „Mit Sorrida“, „Ohne Sorrida“ in den Wörtern des Fachs.
 * Der Anker #entlastung liegt hier im Baustein. `nr`: Teilnummer auf der Fachseite (dort der vierte Teil).
 */
export function Entlastung({ gruppe, nr = 4 }: { gruppe: EntlastungGruppe; nr?: number }) {
  const fakten = entlastungFakten(gruppe);
  return (
    <Teil id="entlastung" nr={nr} titel="Was Ihr Team abgibt" testid="entlastung">
      <div className="d-text">
        <p className="d-g">Je Schritt steht daneben, was Ihr Team ohne Sorrida von Hand erledigt.</p>
      </div>
      <div className="d-breit mt-6">
        <Handgriffe gruppe={gruppe} />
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
        {fakten.map((f, i) => {
          const inhalt = (
            <>
              {f.fakt}
              {f.quelle && (
                <>
                  {" "}
                  Quelle:{" "}
                  <a href={f.quelle} className="j-link break-words" rel="noopener" target="_blank">
                    {quellName(f.quelle)}
                  </a>
                </>
              )}
            </>
          );
          return i === 0 ? (
            <Randnotiz key={f.fakt} leitwort="Warum das zählt.">
              {inhalt}
            </Randnotiz>
          ) : (
            <p key={f.fakt} className="d-notiz">
              {inhalt}
            </p>
          );
        })}
      </Rand>
    </Teil>
  );
}
