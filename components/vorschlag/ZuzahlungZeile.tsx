import { useId } from "react";
import { AushangLink } from "@/components/vorschlag/AushangLink";
import { formatEuro, type ZuzahlungLage } from "@/lib/proposals";
import { isTherapie, specialty } from "@/lib/specialties";
import { NEUE_PREISE_SATZ } from "@/lib/vertragspreise";
import { ZUZAHLUNG_ANTWORT, ZUZAHLUNG_FRAGE, zuzahlungJahrAm, zuzahlungQuellen, zuzahlungRegelPraxis, type ZuzahlungJahr } from "@/lib/zuzahlung";

/**
 * Gesetzliche Zuzahlung am Jahreswechsel, oben in Schritt 3 (alle Fächer). Es zählt der Tag der ersten Behandlung (Hilfsmittel:
 * Abgabe, Arzneimittel: Einlösung), nicht der Tag, an dem der Vorschlag entsteht. Den Tag kennt nur die Praxis: Sie wählt
 * hier, für welchen Fall gerechnet wird; ohne Wahl gilt das heutige Datum. Hängt kein Betrag davon ab (kein Preis
 * hinterlegt), steht nur die Regel da.
 */
export function ZuzahlungZeile({
  lage,
  person,
  fach,
  ohneBetrag,
  gesperrt,
  onJahr,
}: {
  lage: ZuzahlungLage;
  /** „Patient“, „Klientin“ … (fachWoerter). */
  person: string;
  /** Fach der Praxis: bei Heilmitteln steht der Vertrag dieses Fachs als Quelle da. */
  fach?: string;
  /** Eine gewählte Leistung hat keinen hinterlegten Preis: Ihre Zuzahlung fehlt in der Summe (summeOhneZuzahlung). */
  ohneBetrag: boolean;
  gesperrt: boolean;
  onJahr: (jahr: ZuzahlungJahr) => void;
}) {
  const name = useId();
  const { art, jahr } = lage.fall;
  const betraege = Math.abs(lage.summe[2027] - lage.summe[2026]) >= 0.5;
  const quellen = lage.arten.flatMap((a) => zuzahlungQuellen(a, fach)).filter((q, i, alle) => alle.findIndex((x) => x.url === q.url) === i);
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-slate-900" data-testid="zuzahlung-zeile">
      <p>
        <b>Die gesetzliche Zuzahlung {zuzahlungJahrAm() === 2026 ? "steigt am 1.1.2027" : "ist am 1.1.2027 gestiegen"}.</b>
        {!lage.mitBetrag && <> {lage.arten.map(zuzahlungRegelPraxis).join(" ")}</>}
      </p>
      {lage.mitBetrag && (
        <fieldset className="mt-1.5" disabled={gesperrt}>
          <legend className="text-sm text-slate-900">{ZUZAHLUNG_FRAGE[art]}</legend>
          <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
            {([2026, 2027] as const).map((j) => (
              <label
                key={j}
                className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg bg-white px-3 py-2 has-[:disabled]:cursor-default has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600 ${j === jahr ? "ring-2 ring-brand-600" : "ring-1 ring-slate-300"}`}
              >
                <input type="radio" name={name} value={j} checked={j === jahr} onChange={() => onJahr(j)} className="!h-5 !w-5 shrink-0" />
                <span className="min-w-0 flex-1">{ZUZAHLUNG_ANTWORT[j]}</span>
                {betraege && (
                  <span className="shrink-0 whitespace-nowrap">
                    <span className="sr-only">{person} zahlt selbst </span>
                    <b className="tabular-nums">{formatEuro(lage.summe[j])}</b>
                  </span>
                )}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {ohneBetrag && <p className="mt-1.5">Für eine gewählte Leistung ist kein Preis hinterlegt. Die Zuzahlung dafür fehlt in der Summe.</p>}
      {/* Tippfläche 44 px hoch, ohne die Zeile höher zu machen (wie FristZeile). */}
      <details className="-mb-2 open:mb-0">
        <summary className="-mt-1 inline-flex min-h-[44px] cursor-pointer items-center font-medium text-brand-700 underline underline-offset-2">Mehr dazu</summary>
        <div className="mt-1 space-y-1.5 text-[12.5px] leading-relaxed text-slate-700">
          {lage.mitBetrag && lage.arten.map((a) => <p key={a}>{zuzahlungRegelPraxis(a)}</p>)}
          {lage.neuePreise && <p>{NEUE_PREISE_SATZ} Haben Sie in den Einstellungen einen eigenen Preis eingetragen, gilt er in beiden Fällen.</p>}
          {lage.mitBetrag && <p>Ohne Auswahl gilt das heutige Datum. Die Auswahl wird mit dem Vorschlag gespeichert und ändert sich danach nicht von selbst.</p>}
          <AushangLink fassung={isTherapie(specialty(fach)) ? "therapie" : "arzt"} />
          <p>
            Quellen:{" "}
            {quellen.map((q, i) => (
              <span key={q.url}>
                {i > 0 && "; "}
                <a href={q.url} target="_blank" rel="noopener noreferrer" className="text-brand-700 underline underline-offset-2">{q.name}</a>
              </span>
            ))}
            .
          </p>
        </div>
      </details>
    </div>
  );
}
