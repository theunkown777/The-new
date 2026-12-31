import type { Metadata } from "next";
import Link from "next/link";
import { ArticlePage } from "@/components/ArticlePage";
import { ratgeber } from "@/lib/ratgeber";
import { ZUZAHLUNG_QUELLEN } from "@/lib/zuzahlung";

const a = ratgeber("heilmittel-zuzahlung");
export const metadata: Metadata = { title: `${a.title} – Sorrida`, description: a.description };

// Rechenbeispiel mit einem angenommenen Preis je Behandlung; die echten Preise stehen in der
// Preisliste Ihres Heilmittelbereichs. Pauschale je Verordnung nach § 61 Satz 3 SGB V.
const PREIS = 30;
const EINHEITEN = 6;
const KOSTEN = PREIS * EINHEITEN;
const euro = (n: number) => `${n.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €`;

/** Welcher Tag für den festen Betrag zählt: die vier Verträge und die Vergütungsvereinbarung, die die 15 € nennt. */
const VERTRAEGE = [
  { quelle: ZUZAHLUNG_QUELLEN.physio, wofuer: "erster Behandlungstag" },
  { quelle: ZUZAHLUNG_QUELLEN.physio2027, wofuer: "erster Behandlungstag, 15 € je Verordnung ab 1.1.2027, neue Preise für Behandlungen ab 1.1.2027" },
  { quelle: ZUZAHLUNG_QUELLEN.ergo, wofuer: "erster Behandlungstag; keine Zuzahlung für Schiene und Therapiebericht" },
  { quelle: ZUZAHLUNG_QUELLEN.logo, wofuer: "erster Behandlungstag" },
  { quelle: ZUZAHLUNG_QUELLEN.podo, wofuer: "erster Behandlungstag" },
];

export default function Page() {
  return (
    <ArticlePage slug="heilmittel-zuzahlung">
      <h2>Die Regel in einem Satz</h2>
      <p>
        Gesetzlich Versicherte ab 18 Jahren zahlen zu jedem Heilmittel 10 % der Kosten und zusätzlich einen festen Betrag je Verordnung
        (§ 32 Abs. 2 und § 61 Satz 3 SGB V). Das gilt für Physiotherapie, Ergotherapie, Logopädie und Podologie gleichermaßen. Für den
        festen Betrag zählt der Tag der ersten Behandlung.
      </p>
      <table>
        <thead>
          <tr>
            <th></th>
            <th>erste Behandlung bis 31.12.2026</th>
            <th>erste Behandlung ab 1.1.2027</th>
          </tr>
        </thead>
        <tbody>
          <tr><td>Anteil an den Kosten</td><td>10 %</td><td>10 %</td></tr>
          <tr><td>Fester Betrag je Verordnung</td><td>10 €</td><td>15 €</td></tr>
        </tbody>
      </table>
      <p>
        Die Erhöhung auf 15 € steht im GKV-Beitragssatzstabilisierungsgesetz vom 24. Juli 2026 (BGBl. 2026 I Nr. 228). Es fasst § 61
        SGB V neu, die neue Fassung tritt am 1. Januar 2027 in Kraft.
      </p>

      <h2>Rechenbeispiel</h2>
      <p>
        Angenommen, die Verordnung lautet über {EINHEITEN} Behandlungen und die Kasse vergütet {PREIS} € je Behandlung, zusammen{" "}
        {KOSTEN} €. Den echten Preis entnehmen Sie der Preisliste Ihres Heilmittelbereichs.
      </p>
      <table>
        <thead>
          <tr>
            <th></th>
            <th>erste Behandlung bis 31.12.2026</th>
            <th>erste Behandlung ab 1.1.2027</th>
          </tr>
        </thead>
        <tbody>
          <tr><td>10 % von {KOSTEN} €</td><td>{euro(KOSTEN * 0.1)}</td><td>{euro(KOSTEN * 0.1)}</td></tr>
          <tr><td>je Verordnung</td><td>{euro(10)}</td><td>{euro(15)}</td></tr>
          <tr><td><b>Zuzahlung</b></td><td><b>{euro(KOSTEN * 0.1 + 10)}</b></td><td><b>{euro(KOSTEN * 0.1 + 15)}</b></td></tr>
        </tbody>
      </table>

      <h2>Wer nichts zuzahlt</h2>
      <ul>
        <li>Kinder und Jugendliche bis zum 18. Geburtstag.</li>
        <li>
          Versicherte mit Befreiungsbescheinigung ihrer Kasse für das laufende Kalenderjahr. Die Bescheinigung gibt es, sobald die
          Belastungsgrenze erreicht ist: 2 % der jährlichen Bruttoeinnahmen, bei schwerwiegend chronisch Kranken 1 % (§ 62 SGB V).
          Mehr dazu im Ratgeber <Link prefetch={false} href="/ratgeber/zuzahlungsbefreiung-belastungsgrenze">Zuzahlungsbefreiung</Link>.
        </li>
        <li>Schwangere, wenn das Heilmittel wegen Schwangerschaftsbeschwerden oder im Zusammenhang mit der Entbindung verordnet ist (§ 24e SGB V).</li>
        <li>Privatversicherte und Selbstzahler: Für sie gibt es keine gesetzliche Zuzahlung, sie erhalten eine Rechnung über den vereinbarten Preis.</li>
      </ul>
      <p>
        In der Ergotherapie gibt es zwei Leistungen ohne Zuzahlung: die ergotherapeutische Schiene und den Therapiebericht (Vertrag
        Ergotherapie, § 8 Abs. 1).
      </p>

      <h2>Einzug, Quittung, Nichtzahler</h2>
      <ol>
        <li>Die Praxis zieht die Zuzahlung ein und verrechnet sie mit ihrer Vergütung von der Kasse (§ 43c Abs. 1 SGB V). Die Kasse überweist also entsprechend weniger.</li>
        <li>Jede Zuzahlung ist zu quittieren. Für die Quittung dürfen Sie nichts berechnen (§ 61 Satz 4 SGB V).</li>
        <li>
          Zahlt jemand nicht, fordern Sie ihn gesondert und schriftlich zur Zahlung auf. Bleibt auch das ohne Erfolg, muss die
          Krankenkasse die Zuzahlung einziehen (§ 43c Abs. 1 Satz 2 SGB V). Bewahren Sie die Aufforderung als Nachweis auf.
        </li>
        <li>Befreiungsbescheinigung bei jeder neuen Verordnung ansehen und das Gültigkeitsjahr notieren. Sie gilt nur für das Kalenderjahr.</li>
      </ol>

      <h2>Verordnungen über den Jahreswechsel 2026/2027</h2>
      <p>
        Für den festen Betrag zählt der erste Behandlungstag der Verordnung, nicht das Datum auf der Verordnung. So steht es in allen
        vier Verträgen nach § 125 Abs. 1 SGB V, jeweils in § 8. Dort heißt der feste Betrag „Verordnungsblattgebühr“.
      </p>
      <ul>
        <li>Erste Behandlung bis 31. Dezember 2026: 10 €, auch wenn die Behandlung im Januar weitergeht.</li>
        <li>Erste Behandlung ab 1. Januar 2027: 15 €, auch wenn die Verordnung aus dem Dezember stammt.</li>
        <li>
          Für die 10 % zählt der Tag jeder einzelnen Behandlung. Gilt ab Januar ein neuer Preis, wie in der Physiotherapie, sind es für
          die Behandlungen ab Januar 10 % des neuen Preises.
        </li>
      </ul>
      <p>
        Das Gesetz selbst nennt nur das Inkrafttreten am 1. Januar 2027. Für die Physiotherapie wiederholt die Vergütungsvereinbarung ab
        1. Januar 2027 die Regel und nennt dabei die 15 €.
      </p>

      <h2>In drei Sätzen erklärt</h2>
      <blockquote className="border-l-4 border-brand-300 pl-4 italic text-slate-600">
        „Ihre Kasse übernimmt die Behandlung. Sie selbst zahlen gesetzlich 10 Prozent der Kosten und einen festen Betrag für das Rezept,
        bei Ihrer Verordnung sind das zusammen [Betrag]. Wenn Sie eine Befreiung Ihrer Kasse haben, bringen Sie sie bitte mit.“
      </blockquote>
      <p>
        In Sorrida wählt die Praxis im Vorschlag, ob die erste Behandlung bis 31.12.2026 oder ab 1.1.2027 ist. Danach richtet sich die
        Zuzahlung für Erwachsene, und die Regel steht für den Patienten dabei. Bei Kindern und Jugendlichen lässt Sorrida die Zuzahlung
        weg. Für das Team entsteht die Aufgabe, die Zuzahlung zu kassieren oder die Befreiung zu prüfen.
      </p>

      <p>
        Zum Aufhängen gibt es den <Link prefetch={false} href="/ratgeber/zuzahlungen-2027#aushang">Aushang zur Zuzahlung ab 2027</Link>:
        ein Blatt zum Ausdrucken, auf Deutsch und in sechs weiteren Sprachen.
      </p>

      <h2>Quellen</h2>
      <ul className="text-sm">
        <li>
          <a href="https://www.gesetze-im-internet.de/sgb_5/__32.html" rel="noopener">
            § 32 SGB V
          </a>{" "}
          (Zuzahlung zu Heilmitteln ab 18 Jahren)
        </li>
        <li>
          <a href="https://www.gesetze-im-internet.de/sgb_5/__61.html" rel="noopener">
            § 61 SGB V
          </a>{" "}
          (Höhe der Zuzahlung und Quittung, dort noch die Fassung bis 31.12.2026)
        </li>
        <li>
          <a href="https://www.recht.bund.de/bgbl/1/2026/228/VO.html" rel="noopener">
            GKV-Beitragssatzstabilisierungsgesetz vom 24. Juli 2026, BGBl. 2026 I Nr. 228
          </a>{" "}
          (Artikel 1 Nr. 23: neuer § 61 SGB V ab 1.1.2027)
        </li>
        {VERTRAEGE.map(({ quelle, wofuer }) => (
          <li key={quelle.url}>
            <a href={quelle.url} rel="noopener">
              {quelle.name}
            </a>{" "}
            ({wofuer})
          </li>
        ))}
        <li>
          <a href="https://www.gesetze-im-internet.de/sgb_5/__43c.html" rel="noopener">
            § 43c SGB V
          </a>{" "}
          (Einzug der Zuzahlung, Vorgehen bei Nichtzahlung)
        </li>
        <li>
          <a href="https://www.gesetze-im-internet.de/sgb_5/__24e.html" rel="noopener">
            § 24e SGB V
          </a>{" "}
          (keine Zuzahlung bei Schwangerschaftsbeschwerden und Entbindung)
        </li>
      </ul>
    </ArticlePage>
  );
}
