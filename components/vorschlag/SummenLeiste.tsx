"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { formatEuro, type ProposalSummary } from "@/lib/proposals";
import type { SpeicherFehler } from "@/lib/vorschlagLeiste";
import { FRAG_OEFFNEN } from "@/lib/menueEreignisse";

/**
 * Leiste unten im Vorschlags-Editor: was der Patient selbst zahlt und der Speicher-Knopf, bei jeder Breite im Bild.
 * Keine Umsatz-Kennzahl (F9): nur der Betrag des Patienten, dazu am PC der Anteil der Kasse. Fehler beim Speichern stehen über der Zeile.
 * Rechts neben dem Speicher-Knopf steht „Frag Sorrida“: So schwebt im Editor nichts über dem Inhalt.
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
   * Unter 1280 px stehen die Möglichkeiten weit unten: Sprung zu Schritt 3, „Möglichkeiten ansehen ↓“ (am Handy in einer
   * zweiten Zeile). Er steht nur da, solange Schritt 3 nicht im Bild ist. Ab 1280 px stehen die Möglichkeiten rechts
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
      className={`summen-leiste group/leiste ${fehler ? "mit-fehler " : ""}sticky bottom-0 z-30 -mx-4 border-t border-slate-200 bg-white px-4 py-2 shadow-[0_-4px_18px_rgba(36,32,31,0.10)] sm:mx-0 sm:rounded-t-xl sm:border-x`}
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
      {/* Am Handy zweizeilig, solange der Sprung da ist: oben Betrag, Frag Sorrida und Speichern, darunter der Sprung. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 sm:flex-nowrap sm:gap-x-4">
        <p className="grid min-w-0 shrink-0 leading-tight">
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
          <p className="hidden shrink-0 leading-tight lg:grid">
            <span className="text-[12.5px] text-salbei-700">Kasse zahlt</span>
            <span className="text-base font-semibold tabular-nums text-salbei-700">ca. {formatEuro(summary.kasse)}</span>
          </p>
        )}
        {sprung && !zielImBild && (
          <a
            href={`#${sprung.ziel}`}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg px-1 text-sm font-medium text-brand-700 underline underline-offset-2 hover:bg-slate-50 max-sm:order-last max-sm:-ml-1 max-sm:min-h-[36px] sm:px-2 xl:hidden"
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
            Möglichkeiten ansehen <span aria-hidden="true">↓</span>
          </a>
        )}
        <p className="hidden min-w-0 text-[12.5px] leading-snug text-slate-600 xl:block">
          {stand}
          {entwurfGesichert && gesichertUm && <span className="block">Entwurf gesichert {gesichertUm}</span>}
        </p>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {/* Frag Sorrida steht im Editor hier in der Leiste statt schwebend über dem Inhalt (app/globals.css blendet den
              schwebenden Knopf aus, solange es diesen gibt, und diesen aus, wo kein Chat da ist). */}
          <button
            type="button"
            className="frag-leiste nicht-im-gespraech inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-semibold text-brand-700 hover:border-brand-600 sm:px-3 lg:max-xl:group-has-[[data-testid=leiste-sprung]]/leiste:px-2.5"
            aria-haspopup="dialog"
            aria-label="Frag Sorrida"
            title="Frag Sorrida"
            onClick={(e) => window.dispatchEvent(new CustomEvent(FRAG_OEFFNEN, { detail: e.currentTarget }))}
            data-testid="frag-sorrida-leiste"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 5h16v11H9l-5 4z" />
              <path d="M9.5 9.2a2.5 2.5 0 0 1 4.8.8c0 1.5-2.3 1.7-2.3 3M12 14.6h.01" />
            </svg>
            {/* Wort ab 640 px; bei 1024 bis 1279 px nur, solange der Sprung nicht daneben steht (sonst reicht die Breite nicht). */}
            <span className="hidden sm:inline lg:max-xl:group-has-[[data-testid=leiste-sprung]]/leiste:hidden">Frag Sorrida</span>
          </button>
          {knopf && (
            <button
              type="button"
              className="btn-primary min-h-[44px] shrink-0"
              // Während des Speicherns nur aria-disabled: Der Fokus bleibt auf dem Knopf.
              onClick={() => { if (!speichert) knopf.onClick(); }}
              aria-disabled={speichert || undefined}
              aria-busy={speichert || undefined}
              data-testid="vorschlag-speichern"
            >
              {speichert ? "Speichert …" : (
                <>
                  {/* Unter 380 px kurz „Speichern“; der zugängliche Name bleibt der ganze Text. */}
                  <span className="min-[380px]:hidden" aria-hidden="true">Speichern</span>
                  <span className="max-[379px]:sr-only">{knopf.text}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{ansage}</p>
    </section>
  );
});
