"use client";

import { useState } from "react";

/** Abrechnungsweg der Praxis (nur Praxisleitung): „Wir rechnen über die Praxissoftware ab“. Standard: an. */
export function AbrechnungswegSchalter({ ueberPvs: start, darfAendern }: { ueberPvs: boolean; darfAendern: boolean }) {
  const [ueberPvs, setUeberPvs] = useState(start);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function speichern(naechster: boolean) {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/praxis/abrechnungsweg", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ueberPvs: naechster }),
    }).catch(() => null);
    const d = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) return setMsg(d?.error ?? "Speichern hat nicht geklappt.");
    setUeberPvs(naechster);
    setMsg("Gespeichert.");
  }

  return (
    <section id="abrechnung" className="card mt-6 scroll-mt-6 text-sm" data-testid="abrechnungsweg" aria-labelledby="abrechnungsweg-titel">
      <h2 id="abrechnungsweg-titel" className="font-semibold text-slate-900">Abrechnung</h2>
      <p className="mt-1 text-slate-600">
        Sorrida ist kein Abrechnungsprogramm. Legen Sie fest, wie Ihre Praxis Eigenanteile abrechnet. Danach richtet sich die Abrechnungsprüfung.
      </p>
      <label className="mt-3 flex items-start gap-2">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={ueberPvs}
          disabled={!darfAendern || busy}
          onChange={(e) => speichern(e.target.checked)}
          data-testid="abrechnungsweg-pvs"
        />
        <span className="font-medium text-slate-900">Wir rechnen über die Praxissoftware ab</span>
      </label>
      <p className="mt-2 text-slate-600" data-testid="abrechnungsweg-hinweis">
        {ueberPvs
          ? "Ein angenommener Vorschlag gilt als erledigt, sobald jemand im Vorschlag den Haken „In der Praxissoftware abgerechnet“ setzt."
          : "Ein angenommener Vorschlag gilt als erledigt, sobald es in Sorrida eine Rechnung oder den Haken gibt."}
      </p>
      {!darfAendern && <p className="mt-2 text-xs text-slate-500">Nur die Praxisleitung kann das ändern.</p>}
      {msg && (
        <p className="mt-2 text-slate-700" role="status">
          {msg}
        </p>
      )}
    </section>
  );
}
