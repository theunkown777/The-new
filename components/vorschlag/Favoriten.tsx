"use client";

import { useState } from "react";
import type { Favorit } from "@/lib/favoriten";
import { zahnReihenfolge } from "@/lib/dentalFindings";

/**
 * Favoriten in Schritt 2: „Schnell wählen“ mit „★ Name“-Knöpfen. Beim Zahn stehen die Zähne am Knopf
 * („★ Krone Seitenzahn · 36“), weil ein Favorit feste Zahnnummern trägt. Gelöscht wird nur über [Favoriten bearbeiten].
 * Gespeichert wird ein neuer Favorit am Ende von Schritt 3 („Aktuelle Auswahl als Favorit speichern“).
 * Ohne Favoriten steht hier nichts (der Hinweis darauf steht am Knopf in Schritt 3), nur eine Meldung nach dem Löschen.
 */
export function Favoriten({
  favoriten,
  dental,
  onAnwenden,
  onLoeschen,
  meldung,
}: {
  favoriten: Favorit[];
  dental: boolean;
  onAnwenden: (f: Favorit) => void;
  onLoeschen: (f: Favorit) => void;
  /** Meldung nach Übernehmen oder Löschen, mit [Rückgängig] bis zur nächsten Änderung. */
  meldung: { text: string; rueckgaengig?: () => void } | null;
}) {
  const [bearbeiten, setBearbeiten] = useState(false);
  const zaehne = (f: Favorit) => zahnReihenfolge(Object.keys(f.teeth)).join(", ");
  if (favoriten.length === 0 && !meldung) return null;
  const knopf = "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 hover:border-slate-500";
  return (
    <div className="space-y-2" data-testid="favoriten">
      {favoriten.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-slate-800">Schnell wählen:</span>
          {favoriten.map((f) => (
            <button key={f.id} type="button" className={knopf} onClick={() => onAnwenden(f)} data-testid="favorit-anwenden">
              <span aria-hidden="true" className="text-brand-700">★</span>
              <span>{f.name}{dental && zaehne(f) ? <span className="text-slate-600"> · {zaehne(f)}</span> : null}</span>
            </button>
          ))}
          <button type="button" className="inline-flex min-h-[44px] items-center px-1 text-sm text-slate-700 underline hover:text-brand-700" aria-expanded={bearbeiten} onClick={() => setBearbeiten((b) => !b)}>
            {bearbeiten ? "Fertig" : "Favoriten bearbeiten"}
          </button>
        </div>
      )}
      {bearbeiten && favoriten.length > 0 && (
        <ul className="divide-y divide-slate-200 rounded-xl bg-slate-50 px-3" aria-label="Favoriten bearbeiten">
          {favoriten.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-3 py-1">
              <span className="min-w-0 text-sm text-slate-800">{f.name}{dental && zaehne(f) ? ` · ${zaehne(f)}` : ""}</span>
              <button type="button" className="btn-secondary min-h-[44px]" onClick={() => onLoeschen(f)} aria-label={`Favorit ${f.name} löschen`}>Löschen</button>
            </li>
          ))}
        </ul>
      )}
      {meldung && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-800" role="status">
          <span data-testid="favorit-meldung">{meldung.text}</span>
          {meldung.rueckgaengig && <button type="button" className="btn-secondary min-h-[44px]" onClick={meldung.rueckgaengig}>Rückgängig</button>}
        </div>
      )}
    </div>
  );
}
