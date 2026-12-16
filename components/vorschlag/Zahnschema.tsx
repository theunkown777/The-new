"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { BEFUND_KUERZEL, FINDINGS, LOWER_TEETH, UPPER_TEETH, type FindingCode } from "@/lib/dentalFindings";

/** Ab dieser eigenen Breite passen 16 Zähne mit 44 px, 2 px Abstand und 12 px Mitte in eine Reihe. */
const EINE_REIHE_AB = 750;
/** Darunter steht das Etikett „rechts“/„links“ nicht mehr neben, sondern über der Reihe (8 × 44 px plus Etikett). */
const ETIKETT_LINKS_AB = 420;
/** 8 Zähne × 44 px: Ist auch die schmale Anordnung enger (z. B. 360 px breite Handys), scrollt nur das Schema waagrecht. */
const SCHMAL_MIN = 8 * 44;

type Anordnung = "eine" | "zwei" | "schmal";

/**
 * Zahnschema im Vorschlags-Editor (Schritt 2, Zahn). Jeder Zahn ist ein Knopf, mindestens 44 × 56 px Tippfläche.
 * Passen 16 Zähne nebeneinander, steht jeder Kiefer in einer Reihe „18 … 11 | 21 … 28“, sonst in zwei Reihen
 * „rechts 18 … 11“ über „links 21 … 28“. Gemessen wird die eigene Breite (ResizeObserver).
 * Tastatur: nur ein Zahn ist im Tab-Weg (der gewählte, ohne Wahl Zahn 18); Pfeiltasten wechseln, Pos1/Ende springen an den
 * Rand der Reihe, Enter wählt. Ohne Wahl ist kein Zahn gedrückt.
 */
export function Zahnschema({
  teeth,
  selected,
  onSelect,
  ausModell,
}: {
  teeth: Partial<Record<string, FindingCode>>;
  /** Gewählter Zahn; null: noch keiner (leerer Vorschlag). */
  selected: number | null;
  onSelect: (n: number) => void;
  /** Im Anatomie-Modell markierte Zähne: Punkt oben rechts, auch wenn der Zahn gewählt ist. */
  ausModell: number[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [anordnung, setAnordnung] = useState<Anordnung>("zwei");
  // Schmaler als 8 × 44 px (z. B. 360 px breite Handys): nur dann scrollt das Schema waagrecht, sonst bleibt der Fokusring frei.
  const [zuEng, setZuEng] = useState(false);
  const [fokus, setFokus] = useState(selected ?? UPPER_TEETH[0]);
  useEffect(() => { if (selected != null) setFokus(selected); }, [selected]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const messen = () => {
      const b = el.getBoundingClientRect().width;
      setAnordnung(b >= EINE_REIHE_AB ? "eine" : b >= ETIKETT_LINKS_AB ? "zwei" : "schmal");
      setZuEng(b < SCHMAL_MIN);
    };
    messen();
    const ro = new ResizeObserver(messen);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const oben = [UPPER_TEETH.slice(0, 8), UPPER_TEETH.slice(8)];
  const unten = [LOWER_TEETH.slice(0, 8), LOWER_TEETH.slice(8)];
  // Reihen für die Pfeiltasten, von oben nach unten; in jeder Reihe dieselbe Spalte untereinander.
  const reihen = anordnung === "eine" ? [UPPER_TEETH, LOWER_TEETH] : [...oben, ...unten];

  function gehe(n: number) {
    setFokus(n);
    // Der Zahn steht schon im Schema (nur tabIndex -1): sofort fokussieren.
    ref.current?.querySelector<HTMLElement>(`[data-zahn="${n}"]`)?.focus();
  }
  function taste(e: KeyboardEvent<HTMLButtonElement>, n: number) {
    const r = reihen.findIndex((x) => x.includes(n));
    const i = reihen[r].indexOf(n);
    const ziel =
      e.key === "ArrowLeft" ? reihen[r][i - 1]
      : e.key === "ArrowRight" ? reihen[r][i + 1]
      : e.key === "ArrowUp" ? reihen[r - 1]?.[i]
      : e.key === "ArrowDown" ? reihen[r + 1]?.[i]
      : e.key === "Home" ? reihen[r][0]
      : e.key === "End" ? reihen[r][reihen[r].length - 1]
      : undefined;
    if (e.key.startsWith("Arrow") || e.key === "Home" || e.key === "End") e.preventDefault();
    if (ziel != null) gehe(ziel);
  }

  const zahn = (n: number, unterkiefer: boolean) => {
    const f = teeth[String(n)];
    const gewaehlt = selected === n;
    const modell = ausModell.includes(n);
    const farbe =
      f === "fehlt"
        ? "border-dashed border-slate-500 bg-slate-100 text-slate-600"
        : f === "fissur"
          ? "border-brand-500 bg-brand-50 text-brand-800"
          : f
            ? "border-amber-500 bg-amber-50 text-amber-900"
            : "border-slate-300 bg-white text-slate-800 group-hover:border-slate-500";
    return (
      <button
        key={n}
        type="button"
        data-zahn={n}
        data-zahn-fokus={fokus === n || undefined}
        tabIndex={fokus === n ? 0 : -1}
        onClick={() => { setFokus(n); onSelect(n); }}
        onKeyDown={(e) => taste(e, n)}
        aria-pressed={gewaehlt}
        aria-label={`Zahn ${n}${f ? `, ${FINDINGS[f]}` : ""}${modell ? ", im Modell markiert" : ""}`}
        data-aus-modell={modell || undefined}
        // Die Tippfläche ist die ganze Zelle (Knöpfe stoßen aneinander); der sichtbare Zahn sitzt 1 px eingerückt.
        className={`group relative flex min-h-[56px] min-w-0 p-px disabled:cursor-default ${gewaehlt ? "z-10" : ""} focus-visible:z-20`}
      >
        <span
          className={`flex w-full flex-col items-center justify-center border transition-colors ${unterkiefer ? "rounded-b-xl rounded-t-md" : "rounded-t-xl rounded-b-md"} ${farbe} ${gewaehlt ? "shadow-[0_0_0_2px_#fff,0_0_0_4px_rgb(15_23_42)]" : ""}`}
        >
          <span className="text-sm font-semibold tabular-nums leading-tight">{n}</span>
          <span className="h-4 text-xs font-bold leading-4" aria-hidden="true">{f ? BEFUND_KUERZEL[f] : ""}</span>
        </span>
        {modell && (
          <span aria-hidden="true" className="pointer-events-none absolute right-0 top-0 h-2.5 w-2.5 rounded-full border border-white bg-brand-600" />
        )}
      </button>
    );
  };

  const etikett = "text-[12.5px] text-slate-600";
  const reihe = (zaehne: number[], unterkiefer: boolean, seite: "rechts" | "links") =>
    anordnung === "schmal" ? (
      <div key={seite}>
        <p className={`${etikett} px-1`} aria-hidden="true">{seite === "rechts" ? "rechte Seite" : "linke Seite"}</p>
        <div className="grid grid-cols-8">{zaehne.map((n) => zahn(n, unterkiefer))}</div>
      </div>
    ) : (
      <div key={seite} className="flex items-stretch gap-1">
        <span className={`${etikett} w-11 shrink-0 self-center`} aria-hidden="true">{seite}</span>
        <div className="grid min-w-0 flex-1 grid-cols-8">{zaehne.map((n) => zahn(n, unterkiefer))}</div>
      </div>
    );
  const kiefer = (halb: number[][], unterkiefer: boolean, testid: string) =>
    anordnung === "eine" ? (
      <div className="flex gap-3" data-testid={testid}>
        <div className="grid flex-1 grid-cols-8">{halb[0].map((n) => zahn(n, unterkiefer))}</div>
        <div className="grid flex-1 grid-cols-8">{halb[1].map((n) => zahn(n, unterkiefer))}</div>
      </div>
    ) : (
      <div className="space-y-1" data-testid={testid}>
        {reihe(halb[0], unterkiefer, "rechts")}
        {reihe(halb[1], unterkiefer, "links")}
      </div>
    );

  return (
    // Am Handy reicht die Karte nicht für 8 × 44 px: das Schema nutzt dort die Innenabstände der Karte mit. Reicht auch das
    // nicht (unter 352 px), scrollt nur das Schema waagrecht, die Zähne bleiben 44 px breit; der Innenabstand hält den
    // Fokusring sichtbar.
    <div
      ref={ref}
      role="group"
      aria-label="Zahnschema: Zahn wählen, mit Pfeiltasten wechseln"
      className={`-mx-4 sm:mx-0 ${zuEng ? "-my-1 overflow-x-auto p-1" : ""}`}
    >
    <div className="space-y-1.5" style={zuEng ? { minWidth: SCHMAL_MIN } : undefined}>
      <p className={`${etikett} flex justify-between px-1`}>
        {anordnung === "eine" ? <><span>rechts</span><span>Oberkiefer</span><span>links</span></> : <span>Oberkiefer</span>}
      </p>
      {kiefer(oben, false, "zahnschema-oben")}
      <hr className="border-slate-300" />
      {kiefer(unten, true, "zahnschema-unten")}
      <p className={`${etikett} flex justify-between px-1`}>
        {anordnung === "eine" ? <><span>rechts</span><span>Unterkiefer</span><span>links</span></> : <span>Unterkiefer</span>}
      </p>
    </div>
    </div>
  );
}
