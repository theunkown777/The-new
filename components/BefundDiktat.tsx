"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { MicButton } from "@/components/MicButton";
import { describeDiktat, nichtErkannt, parseBefundDiktat, type DiktatResult } from "@/lib/befundDiktat";

/**
 * „Diktieren oder tippen“ beim Zahn: Befunde sprechen oder tippen statt Zahn für Zahn anzutippen.
 * Nach „Ins Zahnschema übernehmen“ steht die Meldung mit [Rückgängig] (bis zur nächsten Änderung, der Editor räumt sie weg).
 * Nicht Erkanntes bleibt im Textfeld stehen.
 */
export function BefundDiktat({
  onApply,
  meldung,
  onRueckgaengig,
}: {
  /** Übernimmt das Ergebnis; der Editor merkt sich den Stand davor für [Rückgängig]. */
  onApply: (r: DiktatResult) => void;
  /** Meldung nach dem Übernehmen, z. B. „2 Befunde übernommen.“; null, sobald sich danach etwas geändert hat. */
  meldung?: string | null;
  onRueckgaengig?: () => void;
}) {
  const feldId = useId();
  const [text, setText] = useState("");
  const [rest, setRest] = useState<string[]>([]);
  const result = useMemo(() => parseBefundDiktat(text), [text]);
  const preview = describeDiktat(result);
  const meldungRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (meldung) meldungRef.current?.focus();
  }, [meldung]);

  return (
    <div className="space-y-2 rounded-xl bg-slate-50 p-3 sm:p-4" data-testid="befund-diktat">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={feldId} className="text-sm font-semibold text-slate-900">Zähne und Befunde</label>
        <MicButton knapp onTranscript={(t) => setText((prev) => (prev ? `${prev}, ${t}` : t))} />
      </div>
      <textarea
        id={feldId}
        className="input min-h-[64px] text-base sm:text-sm"
        placeholder="z. B. 16 Karies MOD, 25 Karies klein, 36 fehlt"
        value={text}
        onChange={(e) => { setText(e.target.value); setRest([]); }}
      />
      {rest.length > 0 && (
        <p className="text-sm text-slate-800" data-testid="diktat-nicht-erkannt">
          Nicht erkannt: {rest.map((r) => `„${r}“`).join(", ")}. Bitte am Zahn wählen.
        </p>
      )}
      {text.trim() && !rest.length && (
        <div className="space-y-2 text-sm">
          {preview.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5" aria-label="Erkannt">
              {preview.map((p) => (
                <li key={p} className="rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-xs text-slate-800">{p}</li>
              ))}
            </ul>
          ) : (
            <p className="text-[12.5px] text-slate-600">Noch nichts erkannt. Sprechen Sie Zahn und Befund, z. B. „36 fehlt“.</p>
          )}
          {result.unassigned.length > 0 && (
            <p className="text-[12.5px] text-amber-800">Ohne Befund erkannt: {result.unassigned.join(", ")}</p>
          )}
        </div>
      )}
      {text.trim() && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-secondary min-h-[44px]"
            disabled={preview.length === 0}
            onClick={() => {
              const bleibt = nichtErkannt(text, result);
              onApply(result);
              setRest(bleibt);
              setText(bleibt.join(", "));
            }}
          >
            Ins Zahnschema übernehmen
          </button>
          <button type="button" className="btn-secondary min-h-[44px]" onClick={() => { setText(""); setRest([]); }}>
            Leeren
          </button>
        </div>
      )}
      {meldung && (
        <div ref={meldungRef} tabIndex={-1} role="status" className="flex flex-wrap items-center gap-3 rounded-lg bg-white px-3 py-2 text-sm text-slate-800" data-testid="diktat-meldung">
          <span>{meldung}</span>
          {onRueckgaengig && <button type="button" className="btn-secondary min-h-[44px]" onClick={onRueckgaengig}>Rückgängig</button>}
        </div>
      )}
      <p className="text-[12.5px] text-slate-600">Sorrida liest Zähne und Befunde ohne KI aus dem Text. Bitte keine Namen nennen.</p>
    </div>
  );
}
