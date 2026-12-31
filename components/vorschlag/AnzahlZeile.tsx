"use client";

import { useId, useState } from "react";
import { ANZAHL_MAX, ANZAHL_MIN, HEILMITTEL_RICHTLINIE, gueltigeAnzahl, hoechstmengeText, mengenText, type MengeAmPunkt } from "@/lib/verordnungsmenge";

/**
 * Zahl der Behandlungen auf der Verordnung (Therapie-Fächer), bei den Leistungen, deren Preis für diese Zahl gilt. Die Praxis
 * trägt ein, was auf der Verordnung steht; Name, Preis und Zuzahlung folgen (lib/verordnungsmenge.ts). Keine Prüfung gegen die
 * Höchstmenge: Bei langfristigem Bedarf ist sie nicht bindend, und die Verordnung kennt nur die Praxis.
 */
export function AnzahlZeile({
  menge,
  titel,
  fach,
  privat,
  mitZuzahlung,
  onAnzahl,
}: {
  menge: MengeAmPunkt;
  /** Punkt, zu dem die Zahl gehört („Behandlung: Ergotherapie“): Bei zwei Anlässen steht das Feld zweimal da. */
  titel: string;
  /** Fach des Vorschlags: für die Auskunft zur Höchstmenge. */
  fach?: string;
  /** Privat versichert: Die Heilmittel-Richtlinie gilt nur für die gesetzliche Krankenversicherung. */
  privat: boolean;
  /** Zahlt die Person die gesetzliche Zuzahlung (zahltZu)? */
  mitZuzahlung: boolean;
  onAnzahl: (anzahl: number) => void;
}) {
  const id = useId();
  const { anzahl, standard, wort } = menge;
  // Text nur, solange jemand tippt; sonst zeigt das Feld die Zahl, mit der gerechnet wird.
  const [text, setText] = useState<string | null>(null);
  // Nach − und + bleibt der Fokus auf dem Knopf: Die neue Zahl sagt Screenreadern eine eigene Meldung.
  const [meldung, setMeldung] = useState("");
  const ungueltig = !!text && !gueltigeAnzahl(Number(text));
  const hoechstmenge = privat ? null : hoechstmengeText(fach);
  const einzahl = mengenText(1, wort).slice(2);
  const knopf = (schritt: 1 | -1) => {
    const neu = anzahl + schritt;
    const geht = gueltigeAnzahl(neu);
    return (
      <button
        type="button"
        className="inline-grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-300 bg-white text-xl leading-none text-slate-800 hover:border-slate-500 aria-disabled:cursor-default aria-disabled:text-slate-400 aria-disabled:hover:border-slate-300"
        // Gesperrt, aber fokussierbar: Sonst verlöre die Tastatur an der Grenze den Fokus.
        aria-disabled={!geht}
        aria-label={`Eine ${einzahl} ${schritt > 0 ? "mehr" : "weniger"}`}
        onClick={() => {
          if (!geht) return;
          setText(null);
          setMeldung(`${mengenText(neu, wort)} auf der Verordnung`);
          onAnzahl(neu);
        }}
        data-testid={schritt > 0 ? "anzahl-mehr" : "anzahl-weniger"}
      >
        <span aria-hidden="true">{schritt > 0 ? "+" : "−"}</span>
      </button>
    );
  };
  return (
    <div role="group" aria-label={titel} className="rounded-xl border border-slate-200 bg-slate-50 px-4 pb-1.5 pt-3 text-sm text-slate-900" data-testid="anzahl-zeile">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label htmlFor={id} className="min-w-0 flex-[1_1_12rem]">
          <span className="block font-semibold">{wort} auf der Verordnung</span>
          <span className="block text-[12.5px] text-slate-600">voreingestellt: {standard}</span>
        </label>
        <div className="flex items-center gap-1.5">
          {knopf(-1)}
          <input
            id={id}
            type="text"
            inputMode="numeric"
            enterKeyHint="done"
            pattern="[0-9]*"
            maxLength={2}
            autoComplete="off"
            className="input min-h-[44px] !w-16 text-center text-base font-semibold tabular-nums"
            value={text ?? String(anzahl)}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              const neu = e.target.value.replace(/\D/g, "");
              setText(neu);
              setMeldung("");
              if (gueltigeAnzahl(Number(neu))) onAnzahl(Number(neu));
            }}
            onBlur={() => setText(null)}
            onKeyDown={(e) => {
              // Enter übernimmt nur die Zahl. Im Abschluss nach der Behandlung liegt das Feld in einem Formular, das sonst abgeschickt würde.
              if (e.key !== "Enter") return;
              e.preventDefault();
              setText(null);
              // Unter 1024 px fehlt die Leiste mit „Speichern“, solange ein Textfeld den Fokus hat (app/globals.css): Feld verlassen.
              if (window.matchMedia("(max-width: 1023px)").matches) e.currentTarget.blur();
            }}
            aria-invalid={ungueltig || undefined}
            aria-describedby={ungueltig ? `${id}-fehler` : undefined}
            data-testid="anzahl-feld"
          />
          {knopf(1)}
        </div>
      </div>
      <p className="sr-only" role="status">{meldung}</p>
      {ungueltig && <p id={`${id}-fehler`} className="mt-1.5 text-red-700" role="alert">Bitte eine Zahl von {ANZAHL_MIN} bis {ANZAHL_MAX} eintragen.</p>}
      <details>
        {/* Der ganze Satz ist die Tippfläche. */}
        <summary className="grid min-h-[44px] cursor-pointer list-none items-center py-2 text-slate-700 [&::-webkit-details-marker]:hidden">
          <span>
            {mitZuzahlung ? "Preis und Zuzahlung gelten" : "Der Preis gilt"} für diese Zahl.{" "}
            <span className="whitespace-nowrap font-medium text-brand-700 underline underline-offset-2">Mehr dazu</span>
          </span>
        </summary>
        <div className="space-y-1.5 pb-2 text-[12.5px] leading-relaxed text-slate-700">
          <p>Tragen Sie die Zahl ein, die auf der Verordnung steht. Sorrida prüft sie nicht.</p>
          {hoechstmenge && <p>{hoechstmenge}</p>}
          <p>Die Zahl gilt für jede Leistung, in deren Namen sie steht. Andere Beträge bleiben gleich, zum Beispiel der Betrag je Hausbesuch.</p>
          <p>Haben Sie in den Einstellungen einen eigenen Preis eingetragen, rechnet Sorrida ihn auf diese Zahl um.</p>
          {hoechstmenge && (
            <p>
              Quelle:{" "}
              <a href={HEILMITTEL_RICHTLINIE.url} target="_blank" rel="noopener noreferrer" className="text-brand-700 underline underline-offset-2">{HEILMITTEL_RICHTLINIE.name}</a>.
            </p>
          )}
        </div>
      </details>
    </div>
  );
}
