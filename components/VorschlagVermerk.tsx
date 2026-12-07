"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { vermerkZeit } from "@/lib/vereinbarung";

// Vermerke von Hand am Vorschlag (POST /api/proposals/<id>/vermerk):
// - "papier": Die schriftliche Vereinbarung liegt auf Papier unterschrieben vor. Sorrida prüft das Blatt nicht.
// - "pvs": Der Eigenanteil ist in der Praxissoftware abgerechnet (für die Abrechnungsprüfung).

type Art = "papier" | "pvs";

const TEXT: Record<Art, { setzen: string; gesetzt: string; hinweis: string }> = {
  papier: {
    setzen: "Papier unterschrieben vermerken",
    gesetzt: "Vereinbarung auf Papier vermerkt",
    hinweis: "Sorrida prüft das Blatt nicht.",
  },
  pvs: {
    setzen: "In der Praxissoftware abgerechnet",
    gesetzt: "In der Praxissoftware abgerechnet",
    hinweis: "Setzen Sie den Haken, sobald der Eigenanteil in Ihrer Praxissoftware abgerechnet ist. Die Abrechnungsprüfung zählt den Vorschlag dann nicht mehr.",
  },
};

export function VorschlagVermerk({ proposalId, vermerk, am, von, kompakt = false }: { proposalId: string; vermerk: Art; am: string | null; von: string | null; kompakt?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState(false);
  const t = TEXT[vermerk];

  async function senden(gesetzt: boolean) {
    if (gesetzt && vermerk === "papier" && !window.confirm("Liegt die Vereinbarung auf Papier unterschrieben vor?")) return;
    setBusy(true);
    setFehler(false);
    const res = await fetch(`/api/proposals/${proposalId}/vermerk`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vermerk, gesetzt }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setFehler(true);
      return;
    }
    router.refresh();
  }

  return (
    <div className={kompakt ? "inline-flex flex-wrap items-center gap-2" : "space-y-1.5"} data-testid={`vermerk-${vermerk}`}>
      {am ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-salbei-800" data-testid={`vermerk-${vermerk}-gesetzt`}>
            ✓ {t.gesetzt} am {vermerkZeit(am)}{von ? ` von ${von}` : ""}
          </span>
          <button type="button" className="btn-secondary !py-1 text-xs" disabled={busy} onClick={() => senden(false)} data-testid={`vermerk-${vermerk}-zuruecknehmen`}>
            {busy ? "Speichert …" : "Vermerk zurücknehmen"}
          </button>
        </div>
      ) : (
        <>
          <button type="button" className={kompakt ? "btn-secondary !py-1 text-xs" : "btn-secondary"} disabled={busy} onClick={() => senden(true)} data-testid={`vermerk-${vermerk}-setzen`}>
            {busy ? "Speichert …" : t.setzen}
          </button>
          {!kompakt && <p className="text-xs text-slate-600">{t.hinweis}</p>}
        </>
      )}
      {fehler && (
        <p role="alert" className="text-sm text-red-700">
          Speichern hat nicht geklappt. Bitte versuchen Sie es noch einmal.
        </p>
      )}
    </div>
  );
}
