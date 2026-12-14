"use client";

import { useState } from "react";
import Link from "next/link";
import { Haken } from "@/components/Haken";

export function SupportForm({ defaultFach = "" }: { defaultFach?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("busy");
    setError(null);
    const f = new FormData(e.currentTarget);
    const body = Object.fromEntries([...f.entries()].map(([k, v]) => [k, String(v)]).filter(([, v]) => v !== ""));
    const res = await fetch("/api/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setState("idle");
      return setError(data.error ?? "Senden fehlgeschlagen. Bitte versuchen Sie es erneut.");
    }
    setState("done");
  }

  if (state === "done")
    return (
      <div className="d-g" role="status" data-testid="support-done">
        <p className="font-semibold">
          <Haken />
          Danke, Ihre Nachricht ist bei uns.
        </p>
        <p className="mt-2 text-tinte-2">Wir melden uns in der Regel innerhalb von zwei Werktagen und besprechen mit Ihnen, wie Sorrida zu Ihrer Fachrichtung passt.</p>
      </div>
    );

  // Felder wie im Pilot-Formular: weiß, 6 px, Abstand 24 px. Keine Karte, der Teil auf der Seite gibt den Rahmen.
  return (
    <form onSubmit={submit} className="space-y-6" data-testid="support-form">
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="s-name">Ihr Name</label>
          <input id="s-name" name="contactName" className="input" required minLength={2} maxLength={120} autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="s-praxis">Praxis oder Einrichtung (optional)</label>
          <input id="s-praxis" name="practiceName" className="input" maxLength={120} autoComplete="organization" />
        </div>
        <div>
          <label className="label" htmlFor="s-fach">Ihre Fachrichtung</label>
          <input id="s-fach" name="fach" className="input" required minLength={2} maxLength={120} defaultValue={defaultFach} placeholder="z. B. Nephrologie, Osteopathie" />
        </div>
        <div>
          <label className="label" htmlFor="s-kontakt">Telefon oder E-Mail</label>
          <input id="s-kontakt" name="contact" className="input" required minLength={5} maxLength={120} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="s-nachricht">Ihre Frage oder was Sie anbieten (optional)</label>
        <textarea id="s-nachricht" name="message" className="input min-h-[7rem]" maxLength={2000} />
      </div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {error && <p className="d-k text-red-700" role="alert">{error}</p>}
      <div className="space-y-4">
        <button className="j-knopf j-knopf-voll w-full sm:w-auto" disabled={state === "busy"}>{state === "busy" ? "Wird gesendet …" : "Nachricht senden"}</button>
        <p className="d-f" data-testid="support-datenschutz">
          Wir nutzen Ihre Angaben nur, um Ihre Anfrage zu beantworten. Einzelheiten in der{" "}
          <Link href="/datenschutz" prefetch={false} className="j-link">Datenschutzerklärung</Link>.
        </p>
      </div>
    </form>
  );
}
