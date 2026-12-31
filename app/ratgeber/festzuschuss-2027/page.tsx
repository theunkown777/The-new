import type { Metadata } from "next";
import Link from "next/link";
import { ArticlePage } from "@/components/ArticlePage";
import { AushangDruck } from "@/components/ratgeber/AushangDruck";
import { aushang } from "@/lib/aushang";
import { ratgeber } from "@/lib/ratgeber";
import { FESTZUSCHUSS_BEFUNDE, befundEuro, festzuschuss2027Amtlich } from "@/lib/proposals";

const a = ratgeber("festzuschuss-2027");
export const metadata: Metadata = { title: `${a.title} – Sorrida`, description: a.description };

const ROWS = [
  { bonus: "ohne Bonus", s26: 60, s27: 50 },
  { bonus: "Bonusheft 5 Jahre", s26: 70, s27: 60 },
  { bonus: "Bonusheft 10 Jahre", s26: 75, s27: 65 },
];
// Festzuschuss bei 100 % für Befund 2.1 (Lücke mit einem fehlenden Zahn), Stand 1.1.2026.
const FZ = FESTZUSCHUSS_BEFUNDE["2.1"].euro;
// Für 2027 der eingelesene Betrag (data/festzuschuss-2027.json), solange es ihn nicht gibt der Betrag 2026.
const FZ27 = befundEuro("2.1", 2027);
const AMTLICH_2027 = festzuschuss2027Amtlich();
const euro = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;

export default function Page() {
  return (
    <ArticlePage slug="festzuschuss-2027">
      <h2>Das Wichtigste in drei Sätzen</h2>
      <ul>
        <li>Für Zahnersatz zahlen die gesetzlichen Kassen ab 1. Januar 2027 einen um zehn Prozentpunkte niedrigeren Festzuschuss.</li>
        <li>Es zählt das Datum, an dem die Kasse den Heil- und Kostenplan bewilligt. Der Termin der Behandlung spielt keine Rolle.</li>
        <li>Was die Kasse bis 31. Dezember 2026 bewilligt hat, behält die alten Sätze, auch wenn die Krone erst 2027 eingesetzt wird.</li>
      </ul>

      <h2>Die Sätze im Vergleich</h2>
      <p>
        Der Festzuschuss ist ein fester Eurobetrag je Befund, kein Anteil an der Rechnung Ihrer Praxis. Er beträgt einen Prozentsatz der
        durchschnittlichen Kosten der Regelversorgung; die Eurobeträge legt der Gemeinsame Bundesausschuss jedes Jahr fest. Grundlage der
        Kürzung ist das GKV-Beitragssatzstabilisierungsgesetz.
      </p>
      <table>
        <thead>
          <tr>
            <th>Bonus</th>
            <th>bewilligt bis 31.12.2026</th>
            <th>bewilligt ab 1.1.2027</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => (
            <tr key={r.bonus}>
              <td>{r.bonus}</td>
              <td>{r.s26} %</td>
              <td>{r.s27} %</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>Härtefälle erhalten weiterhin den doppelten Festzuschuss (100 %), höchstens die tatsächlichen Kosten.</p>

      <h2>Rechenbeispiel: Brücke als Regelversorgung</h2>
      <p>
        Angenommen, an Zahn 36 fehlt ein Zahn und der Patient wählt die Brücke als Regelversorgung. Die Regelversorgung rechnen Sie
        nach BEMA und BEL II ab; ihre Durchschnittskosten für diesen Befund (2.1) setzt die Festzuschuss-Richtlinie mit{" "}
        {FZ.toLocaleString("de-DE", { minimumFractionDigits: 2 })} € an
        {AMTLICH_2027 && <>, ab 1. Januar 2027 mit {FZ27.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €</>}. Der Festzuschuss ist
        der Prozentsatz davon. So ändert sich der Eigenanteil des Patienten, auf ganze Euro gerundet:
      </p>
      <table>
        <thead>
          <tr>
            <th>Bonus</th>
            <th>Eigenanteil 2026</th>
            <th>Eigenanteil 2027</th>
            <th>Mehr</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => {
            const e26 = FZ * (1 - r.s26 / 100);
            const e27 = FZ27 * (1 - r.s27 / 100);
            return (
              <tr key={r.bonus}>
                <td>{r.bonus}</td>
                <td>{euro(e26)}</td>
                <td>{euro(e27)}</td>
                <td>+{euro(e27 - e26)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        {AMTLICH_2027 && "In der Spalte „Mehr“ steckt beides: der niedrigere Satz und die gestiegenen Durchschnittskosten. "}
        Bei gleich- und andersartiger Versorgung, also etwa einer Vollkeramik-Brücke oder einem Implantat, bleibt der Festzuschuss an
        die Regelversorgung gebunden.{" "}
        {AMTLICH_2027 ? (
          <>
            Bleibt Ihr Preis gleich, zahlt der Patient genau so viel mehr, wie der Festzuschuss sinkt. Den Festzuschuss vor und nach dem
            Stichtag zeigt für häufige Befunde der <Link prefetch={false} href="/rechner/eigenanteil-zahnersatz">Rechner für den Eigenanteil</Link>.
          </>
        ) : (
          "Der Mehrbetrag ist deshalb in Euro derselbe, nur der Gesamtbetrag ist höher."
        )}{" "}
        Die tatsächlichen Kosten der Regelversorgung weichen je nach Punktwert Ihrer KZV und Labor etwas vom Durchschnitt ab. {AMTLICH_2027
          ? "Die Werte für 2027 sind mit den Eurobeträgen gerechnet, die der Gemeinsame Bundesausschuss am 17. Dezember 2026 beschlossen hat."
          : "Der Gemeinsame Bundesausschuss hat die Eurobeträge für 2027 am 17. Dezember 2026 beschlossen, sie liegen etwa 3,4 % über denen von 2026. Die Werte für 2027 sind hier noch mit den Beträgen von 2026 gerechnet und deshalb voraussichtlich."}
      </p>

      <h2>Checkliste für die Rezeption</h2>
      <ol>
        <li>Auf jedem bewilligten Heil- und Kostenplan nach dem Datum der Bewilligung sehen. Bis 31. Dezember 2026 gelten die alten Sätze, ab 1. Januar 2027 die neuen.</li>
        <li>Pläne heraussuchen, die noch nicht bewilligt sind, und den Eigenanteil mit den neuen Sätzen ausrechnen. Fragen Sie nach, ob Ihre Praxissoftware die Beträge für 2027 schon kennt.</li>
        <li>Patienten, deren Plan schon besprochen ist, beim nächsten Termin den neuen Betrag nennen, bevor die Behandlung beginnt. Anrufen oder schreiben nur, wenn die Einwilligung in Erinnerungen dokumentiert ist.</li>
        <li>Neue Pläne zügig einreichen. Die Kasse braucht für die Bewilligung oft ein bis drei Wochen, rund um Feiertage auch länger, bei einem Gutachten noch länger.</li>
        <li>Nach der Bewilligung gilt der Plan in der Regel sechs Monate. Den Behandlungstermin innerhalb dieser Frist legen.</li>
      </ol>

      <h2 id="aushang" className="scroll-mt-6">Aushang für Ihre Praxis</h2>
      <p>
        Ein Blatt DIN A4 für Empfang und Wartezimmer: oben auf Deutsch, darunter in bis zu sechs weiteren Sprachen. Kostenlos und ohne
        Anmeldung.
      </p>
      <AushangDruck blaetter={[aushang("zahn")]} stand={new Date(a.updated).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })} />

      <h2>So erklären Sie es Patienten</h2>
      <blockquote className="border-l-4 border-brand-300 pl-4 italic text-slate-600">
        „Für Pläne, die Ihre Krankenkasse ab dem 1. Januar 2027 bewilligt, zahlt sie bei Zahnersatz weniger dazu. Bei Ihrer Brücke sind
        das für Sie etwa [Betrag] mehr als vorher. Was sie bis Ende 2026 bewilligt hat, bleibt, wie es ist.“
      </blockquote>
      <p>
        Im Beispiel oben ist es der Betrag in der Spalte „Mehr“. Wichtig ist, keinen Druck aufzubauen. Die Information gehört zur wirtschaftlichen Aufklärung, die Entscheidung trifft der
        Patient.
      </p>

      <h2>Quellen</h2>
      <ul className="text-sm">
        <li>
          <a href="https://www.zm-online.de/news/detail/krankenkassenreform-verteuert-zahnersatz" rel="noopener">
            zm-online: Festzuschüsse sinken – Krankenkassenreform verteuert Zahnersatz
          </a>{" "}
          (Sätze 2026 und 2027, Härtefallregelung unverändert)
        </li>
        <li>
          <a href="https://improdent-gt.de/blog/zahnersatz-festzuschuss-2027/" rel="noopener">
            improdent: Zahnersatz 2027 – Festzuschuss sinkt
          </a>{" "}
          (vor dem 1.1.2027 bewilligte Festzuschüsse behalten die bisherigen Sätze)
        </li>
        <li>
          <a href="https://www.g-ba.de/beschluesse/8221/" rel="noopener">
            Gemeinsamer Bundesausschuss: Beschluss vom 17. Dezember 2026 zur Anpassung der Festzuschuss-Beträge
          </a>{" "}
          (Eurobeträge ab 1. Januar 2027; für alle vorher bewilligten Festzuschüsse gilt die bisherige Fassung der Richtlinie)
        </li>
        <li>Verbindlich: § 55 SGB V in der ab 1.1.2027 geltenden Fassung und die Festzuschuss-Beträge des G-BA bzw. Ihrer KZV.</li>
      </ul>
    </ArticlePage>
  );
}
