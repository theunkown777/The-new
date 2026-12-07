"use client";

import { useEffect, useRef, useState } from "react";
import { PRUEFUNG_NOETIG, pruefText, type PruefStatus } from "@/lib/portalPruefung";
import { GeburtsdatumBestaetigt, GeburtsdatumPruefung } from "@/components/PortalPruefung";
import { fachText } from "@/lib/fachText";
import { ZEICHENFLAECHE_AN } from "@/lib/agreement";

type Pruefung = {
  /** "noetig": erst Geburtsdatum bestätigen; "bestaetigt": schon geschehen; "ohne": Praxis hat keines hinterlegt */
  status: PruefStatus;
  /** /api/portal/<token>/pruefung */
  url: string;
  lang: string;
  demoDatum?: string | null;
};

// Wahl bestätigen im Patientenportal und am Empfangs-Tablet (digitale Bestätigung der Kosteninformation,
// keine Unterschrift). Vorher bestätigt der Patient im Portal sein Geburtsdatum (S5); der Server verlangt das
// unabhängig von dieser Ansicht.
export function SignAgreement({ pruefung, ...rest }: { postUrl: string; backHref: string; text: string; defaultName: string; pruefung?: Pruefung; /** Fach der Praxis: „Ihre Apotheke“, „vor der Beratung“ (lib/fachText.ts) */ fach?: string | null }) {
  const [status, setStatus] = useState<PruefStatus>(pruefung?.status ?? "ohne");
  // Das Formular bleibt stehen, wenn die Prüfung beim Ausfüllen abläuft: Name und Haken gehen nicht verloren.
  const [formGezeigt, setFormGezeigt] = useState(status !== "noetig");
  const [abgelaufen, setAbgelaufen] = useState(false);
  const noetig = !!pruefung && status === "noetig";
  return (
    <div className="space-y-4">
      {noetig && pruefung && (
        <GeburtsdatumPruefung
          className="rounded-3xl bg-white p-5"
          pruefUrl={pruefung.url}
          lang={pruefung.lang}
          grund="unterschrift"
          hinweis={abgelaufen ? pruefText(pruefung.lang).abgelaufen : null}
          demoDatum={pruefung.demoDatum}
          autoFocus={abgelaufen}
          onBestaetigt={() => {
            setStatus("bestaetigt");
            setFormGezeigt(true);
            setAbgelaufen(false);
          }}
        />
      )}
      {formGezeigt && (
        <SignForm
          {...rest}
          gesperrt={noetig}
          kopf={pruefung && status === "bestaetigt" ? <GeburtsdatumBestaetigt lang={pruefung.lang} /> : null}
          onPruefungNoetig={() => {
            setStatus("noetig");
            setAbgelaufen(true);
          }}
        />
      )}
    </div>
  );
}

// Erklärung lesen, Namen eintippen, Haken setzen, Wahl bestätigen. Die Zeichenfläche (Unterschrift mit Finger
// oder Maus, als kleines PNG) erscheint nur bei ZEICHENFLAECHE_AN; der Code bleibt dafür erhalten.
function SignForm({ postUrl, backHref, text, defaultName, gesperrt, kopf, onPruefungNoetig, fach }: { postUrl: string; backHref: string; text: string; defaultName: string; gesperrt: boolean; kopf: React.ReactNode; onPruefungNoetig: () => void; fach?: string | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);
  const [name, setName] = useState(defaultName);
  const [accept, setAccept] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    c.width = c.offsetWidth * ratio;
    c.height = c.offsetHeight * ratio;
    const ctx = c.getContext("2d")!;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#24201f";
  }, []);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const ctx = e.currentTarget.getContext("2d")!;
    const [x, y] = pos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = e.currentTarget.getContext("2d")!;
    const [x, y] = pos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasInk(true);
  };
  const up = () => (drawing.current = false);
  const clear = () => {
    const c = canvas.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setHasInk(false);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (ZEICHENFLAECHE_AN && !hasInk) return setError("Bitte unterschreiben Sie im Feld.");
    setState("busy");
    setError(null);
    let body: { name: string; accept: boolean; signature?: string } = { name, accept };
    if (ZEICHENFLAECHE_AN && canvas.current) {
      // Verkleinert speichern (max. 600 px breit), damit das Bild klein bleibt.
      const src = canvas.current;
      const out = document.createElement("canvas");
      const scale = Math.min(1, 600 / src.width);
      out.width = Math.round(src.width * scale);
      out.height = Math.round(src.height * scale);
      out.getContext("2d")!.drawImage(src, 0, 0, out.width, out.height);
      body = { ...body, signature: out.toDataURL("image/png") };
    }
    const res = await fetch(postUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setState("idle");
      // Bestätigung des Geburtsdatums fehlt oder ist abgelaufen: oben erneut abfragen, Eingaben bleiben stehen.
      if (data.code === PRUEFUNG_NOETIG) return onPruefungNoetig();
      return setError(data.error ?? "Das hat nicht geklappt. Bitte versuchen Sie es erneut.");
    }
    setState("done");
  }

  if (state === "done")
    return (
      <div className="rounded-3xl bg-white p-6 text-center" role="status" data-testid="vereinbarung-fertig">
        <p className="font-display text-3xl text-slate-900">Vielen Dank</p>
        <p className="mt-2 text-slate-600">{fachText("Ihre Bestätigung ist bei Ihrer Praxis angekommen. Die schriftliche Vereinbarung unterschreiben Sie vor der Behandlung in der Praxis.", fach)}</p>
        <a href={backHref} className="btn-primary mt-6 inline-block">{fachText("Zurück zu Ihrem Behandlungsweg", fach)}</a>
      </div>
    );

  return (
    <form onSubmit={submit} className="space-y-4 rounded-3xl bg-white p-5" data-testid="vereinbarung-form">
      {kopf}
      <p className="rounded-2xl bg-[#F5F2EE] p-4 text-sm leading-relaxed text-slate-800" data-testid="vereinbarung-text">{text}</p>
      <label className="block text-sm">
        <span className="text-slate-700">Ihr vollständiger Name</span>
        <input className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} required minLength={3} maxLength={120} autoComplete="name" />
      </label>
      {ZEICHENFLAECHE_AN && (
      <div>
        <div className="flex items-baseline justify-between text-sm">
          <span className="text-slate-700">Unterschrift</span>
          <button type="button" onClick={clear} className="text-xs text-slate-500 underline">Löschen</button>
        </div>
        <canvas
          ref={canvas}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerLeave={up}
          className="mt-1 h-36 w-full touch-none rounded-2xl border-2 border-dashed border-brand-200 bg-[#FFFDFB]"
          aria-label="Unterschriftsfeld: mit Finger oder Maus unterschreiben"
          data-testid="unterschrift"
        />
        <svg viewBox="0 0 40 8" className="-mt-6 ml-4 h-2 w-24 text-brand-300" aria-hidden="true">
          <path d="M2 2 Q20 10 38 2" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
        </svg>
      </div>
      )}
      <label className="flex min-h-[44px] cursor-pointer items-center gap-3 py-2 text-sm text-slate-700">
        <input type="checkbox" className="h-5 w-5 shrink-0" checked={accept} onChange={(e) => setAccept(e.target.checked)} required />
        Ich habe die Kosteninformation gelesen und bestätige meine Wahl.
      </label>
      <p id="hinweis-papier" role="note" className="rounded-2xl border border-brand-200 bg-white p-3 text-sm text-slate-800">
        {fachText("Das ist noch nicht die schriftliche Vereinbarung. Die schriftliche Vereinbarung unterschreiben Sie vor der Behandlung in der Praxis auf Papier.", fach)}
      </p>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
      <button className="btn-primary w-full py-3" disabled={state === "busy" || gesperrt} aria-describedby="hinweis-papier">
        {state === "busy" ? "Wird gesendet …" : "Wahl bestätigen"}
      </button>
    </form>
  );
}
