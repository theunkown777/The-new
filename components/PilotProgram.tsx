"use client";

import { useState } from "react";
import Link from "next/link";
import { Haken } from "@/components/Haken";
import { PILOT_DANKE } from "@/lib/einstieg";
import { LEAD_PVS_DENTAL, LEAD_PVS_MEDICAL, LEAD_PVS_THERAPIE } from "@/lib/leads";

// Anfrage für einen Pilotplatz: nur das Formular. Die Erklärung (So geht es weiter, Bedingungen, drei Kernfragen) steht
// auf der Pilot-Ansicht der Hilfe-Seite (app/hilfe/page.tsx, /hilfe?anliegen=pilot), dem einen Ort für die Anfrage.
// Schickt an /api/leads (Honeypot, Rate-Limit, Benachrichtigung an LEAD_NOTIFY_EMAIL).
export function PilotProgram({
  fach,
  kurz,
  name,
  dental = false,
  therapie = false,
}: {
  fach: string;
  kurz: string;
  /** Name des vorausgewählten Fachs, sichtbar über dem Formular. Ohne Namen keine Zeile. */
  name?: string;
  dental?: boolean;
  therapie?: boolean;
}) {
  const [form, setForm] = useState({ practiceName: "", contactName: "", dentists: "1", contact: "", pvs: "", callbackTime: "egal", website: "" });
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  const pvsList: readonly string[] = dental ? LEAD_PVS_DENTAL : therapie ? LEAD_PVS_THERAPIE : LEAD_PVS_MEDICAL;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!consent) return setError("Bitte der Speicherung Ihrer Angaben zustimmen.");
    setState("sending");
    setError("");
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, pvs: form.pvs || undefined, specialty: fach }),
    }).catch(() => null);
    if (res?.ok) return setState("done");
    const data = await res?.json().catch(() => null);
    setError(data?.error ?? "Senden hat nicht geklappt. Bitte später erneut versuchen.");
    setState("idle");
  }

  return (
    <section id="pilot" className="scroll-mt-6" data-testid="pilot-program" aria-label="Anfrage für einen Pilotplatz">
      {state === "done" ? (
        <p className="d-g" role="status">
          <Haken />
          {PILOT_DANKE}
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-6" noValidate>
          {name && (
            <p className="d-k text-tinte-2" data-testid="pilot-fach">
              Anfrage für: <span className="font-semibold text-tinte">{name}</span>
            </p>
          )}
          <div>
            <label className="label" htmlFor="p-praxis">Praxis</label>
            <input id="p-praxis" className="input" required autoComplete="organization" value={form.practiceName} onChange={set("practiceName")} placeholder={`z. B. ${kurz} am Markt`} />
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="p-name">Ihr Name</label>
              <input id="p-name" className="input" required autoComplete="name" value={form.contactName} onChange={set("contactName")} />
            </div>
            <div>
              <label className="label" htmlFor="p-beh">{dental ? "Behandler" : therapie ? "Therapeutinnen und Therapeuten" : "Ärztinnen und Ärzte"}</label>
              <select id="p-beh" className="input" value={form.dentists} onChange={set("dentists")}>
                {["1", "2–3", "4–5", "mehr als 5"].map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="p-kontakt">Telefon oder E-Mail</label>
            <input id="p-kontakt" className="input" required value={form.contact} onChange={set("contact")} />
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="p-pvs">Praxissoftware</label>
              <select id="p-pvs" className="input" value={form.pvs} onChange={set("pvs")}>
                <option value="">bitte wählen</option>
                {[...pvsList, "andere", "weiß nicht"].map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="p-zeit">Rückruf am besten</label>
              <select id="p-zeit" className="input" value={form.callbackTime} onChange={set("callbackTime")}>
                {["egal", "vormittags", "mittags", "nachmittags"].map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
          </div>
          <div aria-hidden="true" className="absolute -left-[9999px]">
            <label htmlFor="p-web">Website</label>
            <input id="p-web" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
          </div>
          <label className="d-k flex items-start gap-4 text-tinte-2">
            <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-brand-700" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>
              Ich bin einverstanden, dass Sorrida meine Angaben speichert, um mich wegen des Pilotprogramms zu kontaktieren (
              <Link href="/datenschutz" className="j-link">Datenschutz</Link>).
            </span>
          </label>
          {error && <p className="d-k text-red-700" role="alert">{error}</p>}
          <button className="j-knopf j-knopf-voll w-full sm:w-auto" disabled={state === "sending"}>
            {state === "sending" ? "Wird gesendet …" : "Pilotplatz anfragen"}
          </button>
        </form>
      )}
    </section>
  );
}
