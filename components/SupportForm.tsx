"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Haken } from "@/components/Haken";
import { Sendefehler } from "@/components/website/Sendefehler";
import { supportPflichtPruefen, type SupportFeld } from "@/lib/leadFelder";

// Hilfe-Anfrage („Nachricht an uns“ auf /hilfe). Wie das Pilot-Formular (components/PilotProgram.tsx): Der Browser prüft
// vor dem Senden mit denselben Regeln wie der Server (supportPflichtPruefen, lib/leadFelder.ts), zeigt jeden Fehler am
// Feld (aria-invalid, aria-describedby) und setzt den Fokus auf das erste fehlerhafte Feld. Nach dem Senden geht der
// Fokus auf die Fehlermeldung oder die Bestätigung. Pflicht sind nur Name und Kontakt; die Fachrichtung ist freiwillig.
const FELD_ID: Record<SupportFeld, string> = { contactName: "s-name", practiceName: "s-praxis", fach: "s-fach", contact: "s-kontakt", message: "s-nachricht" };
const REIHENFOLGE: SupportFeld[] = ["contactName", "practiceName", "fach", "contact", "message"];

export function SupportForm({ defaultFach = "" }: { defaultFach?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  // Sendefehler: null = keiner, sonst der Grund vom Server ("" ohne Grund).
  const [error, setError] = useState<string | null>(null);
  const [fehler, setFehler] = useState<Partial<Record<SupportFeld, string>>>({});
  const meldung = useRef<HTMLParagraphElement>(null);
  const danke = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state === "done") danke.current?.focus();
  }, [state]);
  useEffect(() => {
    if (error !== null) meldung.current?.focus();
  }, [error]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const wert = (k: string) => String(f.get(k) ?? "");
    const neu = supportPflichtPruefen({ contactName: wert("contactName"), practiceName: wert("practiceName"), fach: wert("fach"), contact: wert("contact"), message: wert("message") });
    setFehler(neu);
    setError(null);
    const erstes = REIHENFOLGE.find((k) => neu[k]);
    if (erstes) {
      document.getElementById(FELD_ID[erstes])?.focus();
      return;
    }
    setState("busy");
    const body = Object.fromEntries([...f.entries()].map(([k, v]) => [k, String(v)]).filter(([, v]) => v.trim() !== ""));
    const res = await fetch("/api/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    if (res?.ok) return setState("done");
    const data = await res?.json().catch(() => null);
    setState("idle");
    setError(typeof data?.error === "string" ? data.error : "");
  }

  /** Fehler je Feld: Merkmale für das Feld und der Text darunter. */
  const feld = (k: SupportFeld) => ({
    id: FELD_ID[k],
    "aria-invalid": fehler[k] ? true : undefined,
    "aria-describedby": fehler[k] ? `${FELD_ID[k]}-fehler` : undefined,
    onChange: () => {
      if (fehler[k]) setFehler((alt) => ({ ...alt, [k]: undefined }));
    },
  });
  const fehlerText = (k: SupportFeld) =>
    fehler[k] ? (
      <p id={`${FELD_ID[k]}-fehler`} className="d-k mt-1 text-red-700" data-testid={`support-fehler-${k}`}>
        {fehler[k]}
      </p>
    ) : null;
  const optional = <span className="font-normal text-tinte-2">(optional)</span>;

  if (state === "done")
    return (
      <div ref={danke} tabIndex={-1} className="d-g focus:outline-none" role="status" data-testid="support-done">
        <p className="font-semibold">
          <Haken />
          Danke, Ihre Nachricht ist bei uns.
        </p>
        <p className="mt-2 text-tinte-2">Wir melden uns in der Regel innerhalb von zwei Werktagen.</p>
      </div>
    );

  // Felder wie im Pilot-Formular: weiß, 6 px, Abstand 24 px. Keine Karte, der Teil auf der Seite gibt den Rahmen.
  return (
    <form onSubmit={submit} className="space-y-6" data-testid="support-form" noValidate>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="s-name">Ihr Name</label>
          <input name="contactName" className="input" maxLength={120} autoComplete="name" {...feld("contactName")} />
          {fehlerText("contactName")}
        </div>
        <div>
          <label className="label" htmlFor="s-praxis">Praxis oder Einrichtung {optional}</label>
          <input name="practiceName" className="input" maxLength={120} autoComplete="organization" {...feld("practiceName")} />
          {fehlerText("practiceName")}
        </div>
        <div>
          <label className="label" htmlFor="s-fach">Ihre Fachrichtung {optional}</label>
          <input name="fach" className="input" maxLength={120} defaultValue={defaultFach} placeholder="z. B. Nephrologie, Osteopathie" {...feld("fach")} />
          {fehlerText("fach")}
        </div>
        <div>
          <label className="label" htmlFor="s-kontakt">Telefon oder E-Mail</label>
          <input name="contact" className="input" maxLength={120} {...feld("contact")} />
          {fehlerText("contact")}
        </div>
      </div>
      <div>
        <label className="label" htmlFor="s-nachricht">Ihre Frage oder was Sie anbieten {optional}</label>
        <textarea name="message" className="input min-h-[7rem]" maxLength={2000} {...feld("message")} />
        {fehlerText("message")}
      </div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {error !== null && (
        <p ref={meldung} tabIndex={-1} className="d-k text-red-700 focus:outline-none" role="alert" data-testid="support-fehler">
          <Sendefehler grund={error} />
        </p>
      )}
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
