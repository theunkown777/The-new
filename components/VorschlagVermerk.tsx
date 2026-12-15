"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { vermerkZeit } from "@/lib/vereinbarung";
import { endgueltigFrage } from "@/lib/vorschlagStand";

// Vermerke von Hand am Vorschlag (POST /api/proposals/<id>/vermerk):
// - "papier": Die schriftliche Vereinbarung liegt auf Papier unterschrieben vor. Sorrida prüft das Blatt nicht.
// - "pvs": Der Eigenanteil ist in der Praxissoftware abgerechnet (für die Abrechnungsprüfung).
// Beide lassen sich zurücknehmen. Darum kein Bestätigungsfenster, sondern danach 10 Sekunden „Rückgängig“.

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

/** So lange steht „Rückgängig“ nach einem Vermerk. */
export const RUECKGAENGIG_MS = 10_000;

/** Vermerk setzen oder zurücknehmen; true, wenn der Server es gespeichert hat. Wirft nie. */
export async function vermerkSenden(proposalId: string, vermerk: Art, gesetzt: boolean): Promise<boolean> {
  const res = await fetch(`/api/proposals/${proposalId}/vermerk`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ vermerk, gesetzt }),
  }).catch(() => null);
  return !!res?.ok;
}

// Gerade gesetzte Vermerke in diesem Tab. Nach router.refresh() baut die Detailseite die Zeile neu auf
// (andere Karte für „vermerkt“); so bleibt „Rückgängig“ trotzdem die 10 Sekunden stehen.
const frisch = new Map<string, number>();
const restZeit = (key: string) => Math.max(0, (frisch.get(key) ?? 0) + RUECKGAENGIG_MS - Date.now());

export function VorschlagVermerk({ proposalId, vermerk, am, von, kompakt = false, nachSetzen, knopfTestid }: {
  proposalId: string;
  vermerk: Art;
  am: string | null;
  von: string | null;
  kompakt?: boolean;
  /** Statt router.refresh(): z. B. die Abrechnungsprüfung, die ihre Zeile selbst ausblendet und gebündelt neu lädt. */
  nachSetzen?: (gesetzt: boolean) => void;
  /** Eigene testid für den Knopf „setzen“ (Standard: vermerk-<art>-setzen). */
  knopfTestid?: string;
}) {
  const router = useRouter();
  const key = `${proposalId}:${vermerk}`;
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState(false);
  const [zurueck, setZurueck] = useState(() => !!am && restZeit(key) > 0);
  const t = TEXT[vermerk];

  useEffect(() => {
    if (!zurueck) return;
    const timer = setTimeout(() => setZurueck(false), restZeit(key) || RUECKGAENGIG_MS);
    return () => clearTimeout(timer);
  }, [zurueck, key]);

  async function senden(gesetzt: boolean) {
    setBusy(true);
    setFehler(false);
    const ok = await vermerkSenden(proposalId, vermerk, gesetzt);
    setBusy(false);
    if (!ok) {
      setFehler(true);
      return;
    }
    if (gesetzt) frisch.set(key, Date.now());
    else frisch.delete(key);
    setZurueck(gesetzt);
    if (nachSetzen) nachSetzen(gesetzt);
    else router.refresh();
  }

  return (
    <div className={kompakt ? "inline-flex flex-wrap items-center gap-2" : "space-y-1.5"} data-testid={`vermerk-${vermerk}`}>
      {am ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-salbei-800" data-testid={`vermerk-${vermerk}-gesetzt`}>
            ✓ {t.gesetzt} am {vermerkZeit(am)}{von ? ` von ${von}` : ""}
          </span>
          {zurueck ? (
            <span className="inline-flex items-center gap-3 rounded-full bg-slate-900 px-3 py-1 text-xs text-white" role="status" data-testid={`vermerk-${vermerk}-rueckgaengig`}>
              Vermerkt
              <button type="button" className="font-semibold underline" disabled={busy} onClick={() => senden(false)}>
                {busy ? "Speichert …" : "Rückgängig"}
              </button>
            </span>
          ) : (
            <button type="button" className="btn-secondary !py-1 text-xs" disabled={busy} onClick={() => senden(false)} data-testid={`vermerk-${vermerk}-zuruecknehmen`}>
              {busy ? "Speichert …" : "Vermerk zurücknehmen"}
            </button>
          )}
        </div>
      ) : (
        <>
          <button type="button" className={kompakt ? "btn-secondary !py-1 text-xs" : "btn-secondary"} disabled={busy} onClick={() => senden(true)} data-testid={knopfTestid ?? `vermerk-${vermerk}-setzen`}>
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

/**
 * „Vorschlag jetzt als angenommen markieren“: unter dem Papier-Vermerk, solange der Vorschlag offen ist.
 * Vorhandenes PATCH /api/proposals/<id> nur mit dem Status. Vorher eine Rückfrage, denn danach ist er festgehalten.
 */
export function VorschlagAnnehmen({ proposalId }: { proposalId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function annehmen() {
    if (!window.confirm(endgueltigFrage("Angenommen"))) return;
    setBusy(true);
    setFehler(null);
    const res = await fetch(`/api/proposals/${proposalId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "ANGENOMMEN" }),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { error?: string } | null;
    setBusy(false);
    if (!res?.ok) return setFehler(data?.error ?? "Speichern hat nicht geklappt. Bitte versuchen Sie es noch einmal.");
    router.refresh();
  }

  return (
    <div className="space-y-1.5" data-testid="vorschlag-annehmen">
      <button type="button" className="btn-secondary" disabled={busy} onClick={annehmen} data-testid="vorschlag-annehmen-knopf">
        {busy ? "Speichert …" : "Vorschlag jetzt als angenommen markieren"}
      </button>
      {fehler && <p role="alert" className="text-sm text-red-700">{fehler}</p>}
    </div>
  );
}
