import { AushangLink } from "@/components/vorschlag/AushangLink";
import { FESTZUSCHUSS_SAETZE, festzuschuss2027Amtlich, formatEuro, showsJahresvergleich, wort2027, type JahresVergleich, type ZuschussJahr } from "@/lib/proposals";

/**
 * Zahn, nur wenn die Kürzung greift: eine Zeile oben in Schritt 3 mit der Frist. [Mehr dazu] zeigt die drei Beträge und den
 * Rechtstext wörtlich. Die Grundlage der Kürzung steht immer sichtbar darunter. Ab dem 1.1.2027 spricht die Zeile in der
 * Vergangenheit: Die Karten rechnen dann mit den neuen Sätzen, der Unterschied gilt für schon bewilligte Pläne.
 */
export function FristZeile({
  jv,
  jahr,
  bonusYears,
  tage,
  derPerson,
  fuerPerson,
  betrifft = [],
}: {
  jv: JahresVergleich;
  jahr: ZuschussJahr;
  bonusYears: 0 | 5 | 10;
  /** Tage bis zum Stichtag (0 am letzten Tag). */
  tage: number;
  /** „Der Patient“ (fachWoerter). */
  derPerson: string;
  /** „für den Patienten“ (fachWoerter). */
  fuerPerson: string;
  /** Wofür die Kürzung gilt, z. B. „Zahn 36 (Vollkeramik-Krone)“: Der Kasten steht über allen Zähnen, gilt aber nur für Zahnersatz. */
  betrifft?: string[];
}) {
  const pct = (y: ZuschussJahr) => `${Math.round(FESTZUSCHUSS_SAETZE[y][bonusYears] * 100)} %`;
  const wer = `${derPerson.charAt(0).toLowerCase()}${derPerson.slice(1)}`;
  const vorStichtag = showsJahresvergleich();
  const frist = vorStichtag
    ? tage === 0
      ? " Heute ist der letzte Tag für die Bewilligung zu den alten Sätzen."
      : ` Noch ${tage} ${tage === 1 ? "Tag" : "Tage"} für die Bewilligung zu den alten Sätzen.`
    : "";
  const betrag = (titel: string, wert: string, unter: string, an: boolean) => (
    <div className={`rounded-lg bg-white p-3 ${an ? "ring-2 ring-brand-600" : "ring-1 ring-slate-200"}`}>
      <p className="text-[12.5px] font-medium text-slate-600">{titel}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">{wert}</p>
      <p className="text-[12.5px] text-slate-600">{unter}</p>
    </div>
  );
  return (
    <div className="space-y-1.5" data-testid="frist-zeile">
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-slate-900">
        {betrifft.length > 0 && (
          <p className="mb-1 text-[12.5px] font-semibold text-amber-900" data-testid="frist-betrifft">Gilt für {betrifft.join(", ")}</p>
        )}
        {vorStichtag ? (
          <p>
            <b>Festzuschuss sinkt am 1.1.2027.</b> Bei dieser Wahl zahlt {wer} dann {wort2027("dahinter")}ca. {formatEuro(jv.mehrkosten)} mehr.{frist}
          </p>
        ) : (
          <p>
            <b>Der Festzuschuss ist am 1.1.2027 gesunken.</b> Hat die Krankenkasse schon bis 31.12.2026 bewilligt, zahlt {wer} bei dieser Wahl{" "}
            {wort2027("dahinter")}ca. {formatEuro(jv.mehrkosten)} weniger.
          </p>
        )}
        {/* Tippfläche 44 px hoch, ohne die Zeile höher zu machen. */}
        <details className="-mb-2 open:mb-0">
          <summary className="-mt-1 inline-flex min-h-[44px] cursor-pointer items-center font-medium text-brand-700 underline underline-offset-2">Mehr dazu</summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            {betrag("Bewilligt bis 31.12.2026", formatEuro(jv.netto2026), `Festzuschuss nach Befund, ${pct(2026)}`, jahr === 2026)}
            {betrag("Bewilligt ab 1.1.2027", formatEuro(jv.netto2027), `Festzuschuss nach Befund, ${pct(2027)}${festzuschuss2027Amtlich() ? "" : "; Beträge 2027 voraussichtlich"}`, jahr === 2027)}
            {betrag(`Mehrkosten ${fuerPerson}`, `${wort2027("dahinter")}ca. ${formatEuro(jv.mehrkosten)}`, "bei der gewählten Versorgung", false)}
          </div>
          <p className="mt-3 text-[12.5px] text-slate-700">
            Maßgeblich ist das Bewilligungsdatum der Krankenkasse, nicht der Behandlungstermin. Härtefälle
            erhalten weiter den doppelten Festzuschuss.{" "}
            {festzuschuss2027Amtlich()
              ? "Gerechnet wird mit den Festzuschüssen je Befund ab 1.1.2026 und ab 1.1.2027 (Gemeinsamer Bundesausschuss)."
              : "Gerechnet wird mit den Festzuschüssen je Befund ab 1.1.2026 (GKV-Spitzenverband). Die Beträge für 2027 sind in Sorrida noch nicht eingetragen, die Werte für 2027 deshalb voraussichtlich."}
          </p>
          <div className="mt-2 text-[12.5px] text-slate-700">
            <AushangLink fassung="zahn" />
          </div>
        </details>
      </div>
      <p className="px-1 text-[12.5px] text-slate-600">Grundlage der Kürzung: GKV-Beitragssatzstabilisierungsgesetz.</p>
    </div>
  );
}
