"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { vermerkZeit } from "@/lib/vereinbarung";

/** Hinweis abhaken oder wieder öffnen; true, wenn der Server es gespeichert hat. Wirft nie. */
export async function pruefungSenden(schluessel: string, erledigt: boolean): Promise<boolean> {
  const res = await fetch("/api/abrechnungspruefung", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ schluessel, erledigt }),
  }).catch(() => null);
  return !!res?.ok;
}

// Hinweis der Abrechnungsprüfung abhaken oder wieder öffnen (POST /api/abrechnungspruefung).
// Mit nachSetzen blendet die offene Liste die Zeile selbst aus (components/PruefungZeile.tsx), sonst lädt die Seite neu.
export function PruefungAbhaken({ schluessel, am, von, nachSetzen }: { schluessel: string; am: string | null; von: string | null; nachSetzen?: (erledigt: boolean) => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState(false);

  async function senden(erledigt: boolean) {
    setBusy(true);
    setFehler(false);
    const ok = await pruefungSenden(schluessel, erledigt);
    setBusy(false);
    if (!ok) {
      setFehler(true);
      return;
    }
    if (nachSetzen) nachSetzen(erledigt);
    else router.refresh();
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-2" data-testid="pruefung-abhaken">
      {am ? (
        <>
          <span className="text-sm text-salbei-800" data-testid="pruefung-abgehakt">
            Abgehakt am {vermerkZeit(am)}{von ? ` von ${von}` : ""}
          </span>
          <button type="button" className="btn-secondary !py-1 text-xs" disabled={busy} onClick={() => senden(false)} data-testid="pruefung-wieder-oeffnen">
            {busy ? "Speichert …" : "Wieder öffnen"}
          </button>
        </>
      ) : (
        <button type="button" className="btn-secondary !py-1 text-xs" disabled={busy} onClick={() => senden(true)} data-testid="pruefung-abhaken-knopf">
          {busy ? "Speichert …" : "Abhaken"}
        </button>
      )}
      {fehler && (
        <p role="alert" className="basis-full text-sm text-red-700">
          Speichern hat nicht geklappt. Bitte versuchen Sie es noch einmal.
        </p>
      )}
    </div>
  );
}
