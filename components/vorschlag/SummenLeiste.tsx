"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { formatEuro, type ProposalSummary } from "@/lib/proposals";
import type { SpeicherFehler } from "@/lib/vorschlagLeiste";

/**
 * Leiste unten im Vorschlags-Editor: was der Patient selbst zahlt und der Speicher-Knopf, bei jeder Breite im Bild.
 * Keine Umsatz-Kennzahl (F9): nur der Betrag des Patienten, dazu am PC der Anteil der Kasse. Fehler beim Speichern stehen über der Zeile.
 */
export const SummenLeiste = forwardRef<HTMLElement, {
  summary: ProposalSummary;
  /** Noch nichts eingetragen: Betrag „–“. */
  leer: boolean;
  privat: boolean;
  /** „Patient“, „Klientin“ … (fachWoerter().person) */
  person: string;
  /** „4 Behandlungen · 1 noch nicht entschieden“ */
  stand: string;
  /**
   * Unter 1280 px stehen die Möglichkeiten weit unten: Sprung zu Schritt 3, „Möglichkeiten ansehen ↓“ (am Handy kurz
   * „Möglichkeiten ↓“). Er steht nur da, solange Schritt 3 nicht im Bild ist. Ab 1280 px stehen die Möglichkeiten rechts
   * daneben und der Stand steht als Text da. null: nichts eingetragen.
   */
  sprung?: { ziel: string } | null;
  /** Nur wenn der Entwurf wirklich im Speicher dieses Browser-Tabs liegt. */
  entwurfGesichert: boolean;
  /** Uhrzeit der letzten Sicherung, z. B. „14:32“ */
  gesichertUm?: string | null;
  /** Ohne Knopf: abgeschlossene Vorschläge (angenommen oder abgelehnt). */
  knopf?: { text: string; onClick: () => void } | null;
  speichert: boolean;
  fehler: SpeicherFehler | null;
  onNochmal?: () => void;
}>(function SummenLeiste({ summary, leer, privat, person, stand, sprung, entwurfGesichert, gesichertUm, knopf, speichert, fehler, onNochmal }, ref) {
  const leisteRef = useRef<HTMLElement>(null);
  useImperativeHandle(ref, () => leisteRef.current as HTMLElement);

  // Höhe der Leiste als --summen-leiste-hoehe am Dokument: Der schwebende Knopf „Frag Sorrida“ steht darüber, nicht auf
  // dem Speicher-Knopf (app/globals.css). Wächst die Leiste (Fehlermeldung), rückt er mit. Am Seitenende steht die Leiste
  // nicht mehr unten am Fenster, sondern etwas höher (Abstand unter dem Editor): Dieser Abstand zählt mit.
  useEffect(() => {
    const el = leisteRef.current;
    if (!el) return;
    const html = document.documentElement;
    const setzen = () => {
      const r = el.getBoundingClientRect();
      const ruhe = window.innerHeight - (parseFloat(getComputedStyle(el).bottom) || 0);
      const abstand = r.height > 0 ? Math.max(0, ruhe - r.bottom) : 0;
      html.style.setProperty("--summen-leiste-hoehe", `${Math.ceil(r.height + abstand)}px`);
    };
    let bild = 0;
    const spaeter = () => { cancelAnimationFrame(bild); bild = requestAnimationFrame(setzen); };
    setzen();
    const ro = new ResizeObserver(setzen);
    ro.observe(el);
    window.addEventListener("scroll", spaeter, { passive: true });
    window.addEventListener("resize", spaeter);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(bild);
      window.removeEventListener("scroll", spaeter);
      window.removeEventListener("resize", spaeter);
      html.style.removeProperty("--summen-leiste-hoehe");
    };
  }, []);

  // Sprung nur, solange Schritt 3 nicht im Bild über der Leiste steht.
  const [zielImBild, setZielImBild] = useState(false);
  const ziel = sprung?.ziel;
  useEffect(() => {
    if (!ziel) return;
    const z = document.getElementById(ziel);
    if (!z || typeof IntersectionObserver === "undefined") return;
    // „Im Bild“: Der Anfang von Schritt 3 steht in der oberen Hälfte des Fensters (darunter verdeckt ihn oft die Leiste).
    const io = new IntersectionObserver(([e]) => setZielImBild(e.isIntersecting), { rootMargin: `0px 0px -${Math.round(window.innerHeight / 2)}px 0px` });
    io.observe(z);
    return () => io.disconnect();
  }, [ziel]);
  const label = privat ? "Gesamtbetrag, den die Praxis berechnet" : `${person} zahlt selbst`;
  const betrag = leer ? "–" : formatEuro(summary.eigen);
  const kasse = !privat && !leer && summary.kasse > 0.5;

  // Für Screenreader: nach 800 ms Ruhe einmal den neuen Betrag ansagen, nicht beim ersten Anzeigen.
  const [ansage, setAnsage] = useState("");
  const erster = useRef(true);
  useEffect(() => {
    if (erster.current) { erster.current = false; return; }
    const t = setTimeout(() => setAnsage(`${label} jetzt ${formatEuro(leer ? 0 : summary.eigen).replace("€", "Euro")}.`), 800);
    return () => clearTimeout(t);
  }, [summary.eigen, leer, label]);

  return (
    <section
      ref={leisteRef}
      aria-label="Zusammenfassung"
      data-testid="editor-summen"
      className={`summen-leiste ${fehler ? "mit-fehler " : ""}sticky bottom-0 z-30 -mx-4 border-t border-slate-200 bg-white px-4 py-2 shadow-[0_-4px_18px_rgba(36,32,31,0.10)] sm:mx-0 sm:rounded-t-xl sm:border-x`}
    >
      <div role="alert">
        {fehler && (
          <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            <p className="min-w-0 flex-1">
              <b className="font-semibold">{fehler.fett}</b> {fehler.text}
            </p>
            {fehler.nochmal && onNochmal && (
              <button type="button" className="btn-secondary min-h-[44px]" onClick={onNochmal}>Nochmal versuchen</button>
            )}
          </div>
        )}
      </div>
      <div className="flex items-center gap-x-3 sm:gap-x-5">
        <p className="grid min-w-0 leading-tight">
          {privat ? (
            <span className="whitespace-nowrap text-[12.5px] text-slate-600">
              <span className="sm:hidden">Gesamtbetrag</span>
              <span className="hidden sm:inline">{label}</span>
            </span>
          ) : (
            <span className="whitespace-nowrap text-[12.5px] text-slate-600">{label}</span>
          )}
          <span className="text-xl font-semibold tabular-nums text-slate-900">{betrag}</span>
        </p>
        {kasse && (
          <p className="hidden leading-tight lg:grid">
            <span className="text-[12.5px] text-salbei-700">Kasse zahlt</span>
            <span className="text-base font-semibold tabular-nums text-salbei-700">ca. {formatEuro(summary.kasse)}</span>
          </p>
        )}
        {sprung && !zielImBild && (
          <a
            href={`#${sprung.ziel}`}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg px-1 text-sm font-medium text-brand-700 underline underline-offset-2 hover:bg-slate-50 sm:px-2 xl:hidden"
            onClick={(e) => {
              // Sprung mit Fokus auf den Titel von Schritt 3 (für Tastatur und Screenreader), die Seite scrollt mit.
              const z = document.getElementById(sprung.ziel);
              if (!z) return;
              e.preventDefault();
              z.scrollIntoView({ block: "start" });
              document.getElementById(`${sprung.ziel}-titel`)?.focus({ preventScroll: true });
            }}
            data-testid="leiste-sprung"
          >
            <span className="sm:hidden">Möglichkeiten</span>
            <span className="hidden sm:inline">Möglichkeiten ansehen</span> <span aria-hidden="true">↓</span>
          </a>
        )}
        <p className="hidden min-w-0 text-[12.5px] leading-snug text-slate-600 xl:block">
          {stand}
          {entwurfGesichert && gesichertUm && <span className="block">Entwurf gesichert {gesichertUm}</span>}
        </p>
        {knopf && (
          <button
            type="button"
            className="btn-primary ml-auto min-h-[44px] shrink-0"
            // Während des Speicherns nur aria-disabled: Der Fokus bleibt auf dem Knopf.
            onClick={() => { if (!speichert) knopf.onClick(); }}
            aria-disabled={speichert || undefined}
            aria-busy={speichert || undefined}
            data-testid="vorschlag-speichern"
          >
            {speichert ? "Speichert …" : knopf.text}
          </button>
        )}
      </div>
      <p className="sr-only" aria-live="polite">{ansage}</p>
    </section>
  );
});
