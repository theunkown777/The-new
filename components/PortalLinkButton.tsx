"use client";

import { useState } from "react";
import { anrede } from "@/lib/ohneAkte";
import { fachText } from "@/lib/fachText";

import { useAppText } from "@/components/FachKontext";
// Portal-Link für einen Patienten erzeugen: Link, QR-Code und SMS-Text zum Kopieren.
export function PortalLinkButton({ patientId, firstName, practiceName, label = "Behandlungsweg senden", className = "btn-secondary", onCreated, message, copyLabel = "SMS-Text kopieren", mitRechnungen = true }: {
  patientId: string;
  firstName: string;
  practiceName: string;
  label?: string;
  className?: string;
  onCreated?: () => void;
  /** Eigener Nachrichtentext, z. B. für eine Mahnstufe. */
  message?: (url: string) => string;
  copyLabel?: string;
  /** Rechnungen im Portal gibt es nur mit dem Zusatzmodul „rechnungen“; ohne steht das Wort nicht im Text. */
  mitRechnungen?: boolean;
}) {
  const ft = useAppText();
  const [state, setState] = useState<{ url: string; qr: string; fach?: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const text = state ? (message ? message(state.url) : `${anrede("Hallo", firstName)}, ${fachText("unter diesem Link sehen Sie Ihren Behandlungsweg bei", state.fach)} ${practiceName}: den nächsten Schritt${mitRechnungen ? ", Unterlagen und Rechnungen" : " und Unterlagen"}. ${state.url}`) : "";

  async function create() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/patients/${patientId}/portal`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Link konnte nicht erstellt werden.");
    setState({ url: data.url, qr: data.qr, fach: data.fach });
    onCreated?.();
  }

  if (!state)
    return (
      <span>
        <button type="button" className={className} onClick={create} disabled={busy} data-testid="portal-link-button">
          {busy ? "Wird erstellt …" : ft(label)}
        </button>
        {error && <span className="ml-2 text-sm text-red-700">{error}</span>}
      </span>
    );

  return (
    <div className="w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm" data-testid="portal-link">
      <div className="flex flex-wrap gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={state.qr} alt={ft("QR-Code zum Behandlungsweg")} className="h-32 w-32 shrink-0 rounded-lg bg-white p-1" />
        <div className="min-w-[15rem] flex-1 space-y-2">
          <p className="font-medium text-slate-900">{ft("Link zum Behandlungsweg für ")}{firstName} (60 Tage gültig)</p>
          <p className="text-xs text-slate-600 [overflow-wrap:anywhere]">{state.url}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(text);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                } catch {
                  /* markieren */
                }
              }}
            >
              {copied ? "Kopiert" : copyLabel}
            </button>
            <a className="btn-secondary" href={state.url} target="_blank" rel="noreferrer">Ansehen</a>
          </div>
          <p className="whitespace-pre-wrap rounded-lg bg-white p-2 text-xs text-slate-600 [overflow-wrap:anywhere]" data-testid="nachricht-text">{text}</p>
          <p className="text-xs text-slate-500">{ft("Der Link ersetzt einen früheren Link dieses Patienten.")}</p>
        </div>
      </div>
    </div>
  );
}
