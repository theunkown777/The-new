"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  BEFUND_KNOPF,
  BEFUND_KUERZEL,
  GLOBAL_BEFUNDE,
  GLOBAL_KNOPF,
  befundKurzname,
  mitTrennstellen,
  nachbarZahn,
  zahnReihenfolge,
  type FindingCode,
  type GlobalCode,
} from "@/lib/dentalFindings";

/** Muster „angetippt“ (überall gleich): weiß, Haarlinie; gewählt 2 px Bordeaux, keine Fläche. */
export const ANGETIPPT = "border border-slate-300 bg-white text-slate-800 hover:border-slate-500";
export const ANGETIPPT_AN = "border border-brand-600 bg-white text-slate-900 ring-1 ring-inset ring-brand-600";
const GESPERRT = "has-[:disabled]:cursor-default has-[:disabled]:bg-slate-50 has-[:disabled]:text-slate-500";

/**
 * Befund am gewählten Zahn, direkt unter dem Zahnschema: großer Kopf „Befund an Zahn 36“ mit ‹ ›,
 * darunter 10 echte Auswahlknöpfe (ein Tipp setzt den Befund, der Zahn bleibt gewählt).
 * Nach einem Tipp oder Klick auf einen Befund klappt der Kasten zu einer Zeile zusammen: [‹] „Zahn 46: Entzündeter Nerv“
 * [Ändern] [›]. So rücken die Möglichkeiten näher heran. Mit den Pfeiltasten bleibt er offen (jeder Pfeil wählt einen
 * anderen Befund). Wieder auf geht er mit „Ändern“, mit einem Tipp auf einen Zahn, mit ‹ ›, über „Eingetragen“ und über
 * „Im Modell markiert“ (der Editor setzt dafür zu=false).
 * Ohne gewählten Zahn stehen hier noch keine Befund-Knöpfe, nur ein Satz (sonst setzt ein schneller Tipp einen Befund an
 * einem Zahn, den niemand gewählt hat).
 */
export function BefundWahl({
  zahn,
  befund,
  onBefund,
  onZahn,
  zu = false,
  onZu,
}: {
  /** Gewählter Zahn; null: noch keiner. */
  zahn: number | null;
  befund: FindingCode | undefined;
  onBefund: (code: FindingCode | "") => void;
  /** Zahn davor bzw. danach (‹ ›). Der Editor öffnet dabei den Kasten. */
  onZahn: (n: number) => void;
  /** Zugeklappt: nur die Zeile mit dem Befund und „Ändern“. */
  zu?: boolean;
  onZu?: (zu: boolean) => void;
}) {
  // Merker: Der nächste Befund kam mit Zeiger (Tipp, Klick), nicht mit der Tastatur.
  const zeiger = useRef(false);
  // Nach dem Zuklappen bzw. Aufklappen wandert der Fokus mit (der Knopf, der ihn hatte, ist weg).
  const fokusNach = useRef<"aendern" | "befund" | null>(null);
  const kastenRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ziel = fokusNach.current;
    if (!ziel) return;
    fokusNach.current = null;
    const k = kastenRef.current;
    if (!k) return;
    const el = ziel === "aendern"
      ? k.querySelector<HTMLElement>("[data-befund-aendern]")
      : k.querySelector<HTMLElement>("input[name=befund]:checked") ?? k.querySelector<HTMLElement>("input[name=befund]");
    el?.focus({ preventScroll: true });
  }, [zu]);

  if (zahn == null) {
    return (
      <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700" data-testid="befund-wahl-leer">
        Die Befunde erscheinen hier, sobald Sie oben einen Zahn antippen.
      </p>
    );
  }
  const davor = nachbarZahn(zahn, -1);
  const danach = nachbarZahn(zahn, 1);
  const pfeil = (n: number | null, zeichen: string, text: string) => (
    <button
      type="button"
      className="inline-grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-300 bg-white text-xl leading-none text-slate-800 hover:border-slate-500 disabled:cursor-default disabled:text-slate-400"
      disabled={n == null}
      onClick={() => n != null && onZahn(n)}
      aria-label={n != null ? `${text}: ${n}` : `${text}: keiner`}
    >
      <span aria-hidden="true">{zeichen}</span>
    </button>
  );
  const titel = `Befund an Zahn ${zahn}`;
  if (zu) {
    const name = befund ? befundKurzname(befund) : "Kein Befund";
    return (
      <div ref={kastenRef} className="flex items-center gap-2 rounded-xl bg-slate-50 p-3" data-testid="befund-wahl" data-zu="ja">
        {/* Am Handy ohne ‹ ›: Die Zeile bleibt so einzeilig. Der nächste Zahn kommt dort mit einem Tipp ins Schema. */}
        <span className="hidden sm:contents">{pfeil(davor, "‹", "Zahn davor")}</span>
        <p className="min-w-0 flex-1 text-base font-semibold leading-snug text-slate-900 sm:text-center" aria-live="polite" data-testid="befund-zeile">
          Zahn {zahn}: {name}
        </p>
        <button
          type="button"
          className="btn-secondary min-h-[44px] shrink-0"
          onClick={() => { fokusNach.current = "befund"; onZu?.(false); }}
          aria-label={`Befund an Zahn ${zahn} ändern`}
          data-befund-aendern
          data-testid="befund-aendern"
        >
          Ändern
        </button>
        <span className="hidden sm:contents">{pfeil(danach, "›", "Zahn danach")}</span>
      </div>
    );
  }
  // Ein Tipp auf einen Befund (auch auf den schon gewählten) klappt den Kasten zu; Pfeiltasten und Leertaste nicht.
  const nachTipp = () => {
    if (!zeiger.current) return;
    zeiger.current = false;
    if (!onZu) return;
    fokusNach.current = "aendern";
    onZu(true);
  };
  return (
    <div ref={kastenRef} className="space-y-3 rounded-xl bg-slate-50 p-3" data-testid="befund-wahl" data-zu="nein">
      <div className="flex items-center gap-2">
        {pfeil(davor, "‹", "Zahn davor")}
        <h3 className="min-w-0 flex-1 text-center text-lg font-bold text-slate-900" aria-live="polite">{titel}</h3>
        {pfeil(danach, "›", "Zahn danach")}
      </div>
      <fieldset onPointerDown={() => { zeiger.current = true; }} onKeyDown={() => { zeiger.current = false; }}>
        <legend className="sr-only">{titel}</legend>
        {/* Ab 640 px so viele Spalten, wie die eigene Breite trägt (drei, in der schmalen linken Spalte ab 1280 px zwei).
            Am Handy zwei Spalten mit demselben Wortlaut wie am Tablet; ein zu langes Wort trennt der Browser. */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
          {BEFUND_KNOPF.map((b) => {
            const an = (befund ?? "") === b.code;
            return (
              <label
                key={b.code || "kein"}
                data-befund={b.code}
                className={`flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg px-2 py-2 text-left text-[13px] leading-snug sm:gap-2 sm:px-3 sm:text-sm ${an ? ANGETIPPT_AN : ANGETIPPT} ${GESPERRT}`}
              >
                <input
                  type="radio"
                  name="befund"
                  value={b.code}
                  checked={an}
                  onChange={() => onBefund(b.code)}
                  onClick={nachTipp}
                  aria-label={b.klein ? `${b.knopf}, ${b.klein}` : b.knopf}
                />
                {/* Lange Wörter trennt der Browser; „Wurzelbehandelt“ an der Wortfuge (mitTrennstellen). */}
                <span className="min-w-0 flex-1 break-words hyphens-auto">
                  <span className={an ? "font-semibold" : ""}>{mitTrennstellen(b.knopf)}</span>
                  {b.klein && <span className="block text-[12.5px] text-slate-600">{b.klein}</span>}
                </span>
                {/* Kürzel wie im Zahnschema; am Handy fehlt der Platz dafür, dort stehen sie nur im Schema. */}
                {b.code && BEFUND_KUERZEL[b.code] !== "•" && <span className="ml-auto hidden shrink-0 text-xs font-bold text-slate-600 sm:inline" aria-hidden="true">{BEFUND_KUERZEL[b.code]}</span>}
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

/** Zeile „Eingetragen:“ unter der Befund-Wahl: je Zahn ein Knopf, ein Tipp wählt den Zahn. Ohne Eintrag nichts. */
export function Eingetragen({ teeth, onZahn }: { teeth: Partial<Record<string, FindingCode>>; onZahn: (n: number) => void }) {
  const zaehne = zahnReihenfolge(Object.keys(teeth));
  if (!zaehne.length) return null;
  const mitPunkt = zaehne.some((n) => BEFUND_KUERZEL[teeth[String(n)]!] === "•");
  return (
    <div className="space-y-1.5" data-testid="eingetragen">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-slate-800">Eingetragen:</span>
        {zaehne.map((n) => (
          <button
            key={n}
            type="button"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 hover:border-slate-500"
            onClick={() => onZahn(n)}
            aria-label={`Zahn ${n}: ${befundKurzname(teeth[String(n)]!)}, Zahn wählen`}
          >
            <b className="tabular-nums">{n}</b> {befundKurzname(teeth[String(n)]!)}
          </button>
        ))}
      </div>
      {mitPunkt && <p className="text-[12.5px] text-slate-600">• = anderer Befund, Zahn antippen zeigt ihn</p>}
    </div>
  );
}

/**
 * „Für den ganzen Mund“: vier Schalt-Knöpfe, getrennt davon der Wunsch (Bleaching).
 * Aus der Anamnese übernommene Werte tragen das Etikett „aus Anamnese“.
 * Unter 1280 px (eine Spalte) ist der Teil zugeklappt, solange nichts davon gewählt ist: Die Möglichkeiten rücken so
 * näher an das Zahnschema. Der Hinweis aus auswahlHinweis() steht immer da.
 */
export function GanzerMund({
  globals,
  onChange,
  ausAnamnese,
  wunschTitel,
  hinweis,
}: {
  globals: Partial<Record<GlobalCode, boolean>>;
  onChange: (g: Partial<Record<GlobalCode, boolean>>) => void;
  ausAnamnese: GlobalCode[];
  /** „Wunsch des Patienten“ (Personenwort des Fachs). */
  wunschTitel: string;
  /** Satz aus auswahlHinweis(): danach erscheinen alle Möglichkeiten mit Preis. */
  hinweis: string;
}) {
  const ersterAnamnese = [...GLOBAL_BEFUNDE, "bleaching" as const].find((k) => ausAnamnese.includes(k));
  const [aufgeklappt, setAufgeklappt] = useState(false);
  const inhaltId = useId();
  const etwasGewaehlt = Object.values(globals).some(Boolean);
  const zu = !aufgeklappt && !etwasGewaehlt;
  const knopf = (k: GlobalCode) => {
    const an = !!globals[k];
    return (
      <button
        key={k}
        type="button"
        aria-pressed={an}
        onClick={() => onChange({ ...globals, [k]: !an })}
        className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 py-2 text-left text-sm disabled:cursor-default disabled:bg-slate-50 disabled:text-slate-500 ${an ? `${ANGETIPPT_AN} font-semibold` : ANGETIPPT}`}
      >
        {an && <span aria-hidden="true" className="text-brand-700">✓</span>}
        {GLOBAL_KNOPF[k]}
        {ausAnamnese.includes(k) && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[12.5px] font-normal text-slate-600" data-testid={k === ersterAnamnese ? "globals-from-anamnesis" : undefined}>
            aus Anamnese
          </span>
        )}
      </button>
    );
  };
  return (
    <div className="space-y-3 border-t border-slate-200 pt-3">
      {zu && (
        <button
          type="button"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50 xl:hidden"
          aria-expanded={false}
          aria-controls={inhaltId}
          onClick={() => {
            setAufgeklappt(true);
            // Der Knopf verschwindet: Fokus auf den ersten Befund für den ganzen Mund.
            requestAnimationFrame(() => document.getElementById(inhaltId)?.querySelector<HTMLElement>("button")?.focus());
          }}
          data-testid="ganzer-mund-auf"
        >
          <span>
            Für den ganzen Mund <span className="font-normal text-slate-600">(Zahnstein, Parodontitis, Knirschen, Raucher, Bleaching)</span>
          </span>
          <span aria-hidden="true" className="inline-block text-brand-700">›</span>
        </button>
      )}
      <div id={inhaltId} className={`space-y-3 ${zu ? "max-xl:hidden" : ""}`}>
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">Für den ganzen Mund</h3>
          <div className="flex flex-wrap gap-2">{GLOBAL_BEFUNDE.map(knopf)}</div>
        </div>
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">{wunschTitel}</h3>
          <div className="flex flex-wrap gap-2">{knopf("bleaching")}</div>
        </div>
      </div>
      <p className="text-[12.5px] text-slate-600" data-testid="auswahl-hinweis">{hinweis}</p>
    </div>
  );
}
