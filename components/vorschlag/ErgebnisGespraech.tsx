"use client";

import { useEffect, useRef, useState } from "react";
import type { SpeicherFehler } from "@/lib/vorschlagLeiste";
import { ENDGUELTIG_HINWEIS, abschlussFrage } from "@/lib/vorschlagStand";

type Endgueltig = "ANGENOMMEN" | "ABGELEHNT";
const LABEL: Record<string, string> = { ENTWURF: "Entwurf", BESPROCHEN: "Besprochen", ANGENOMMEN: "Angenommen", ABGELEHNT: "Abgelehnt" };

/**
 * Ergebnis des Gesprächs: eine eigene Karte unter dem Link. [Besprochen] wirkt sofort (Rückgängig bis zur nächsten Änderung),
 * [Angenommen …] und [Abgelehnt …] fragen vorher nach, weil sie den Vorschlag als Aufklärungsnachweis festhalten.
 * Der Kasten „Wahl des Patienten“ steht in derselben Karte.
 */
export function ErgebnisGespraech({
  status,
  locked,
  speichert,
  fehler,
  derPerson,
  desPerson,
  wahl,
  rueckgaengig,
  onStatus,
  onWahlUebernehmen,
  onNochmal,
}: {
  status: string;
  locked: boolean;
  speichert: boolean;
  /** Fehler beim letzten Statuswechsel (role="alert"). */
  fehler: SpeicherFehler | null;
  /** „der Patient“, „die Klientin“ (klein, im Satz) */
  derPerson: string;
  /** „des Patienten“, „der Klientin“ */
  desPerson: string;
  /** Wahl, die der Patient über seinen Link zurückgemeldet oder digital bestätigt hat. */
  wahl: { wer: string; bestaetigt: boolean; text: string; weichtAb: boolean } | null;
  /** Nach „Besprochen“: [Rückgängig] stellt den Status davor wieder her. Der Editor nimmt es bei der nächsten Änderung weg. */
  rueckgaengig: (() => void) | null;
  /** Status speichern; mitPatientWahl: vorher die Wahl des Patienten übernehmen. */
  onStatus: (s: string, mitPatientWahl?: boolean) => void;
  onWahlUebernehmen: () => void;
  onNochmal?: () => void;
}) {
  const [frage, setFrage] = useState<{ status: Endgueltig; mitPatientWahl: boolean } | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const abbrechenRef = useRef<HTMLButtonElement>(null);
  const ausloeser = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d || !frage) return;
    if (!d.open) d.showModal?.();
    abbrechenRef.current?.focus();
  }, [frage]);

  function fragen(s: Endgueltig, mitPatientWahl: boolean, e: React.MouseEvent<HTMLButtonElement>) {
    ausloeser.current = e.currentTarget;
    setFrage({ status: s, mitPatientWahl });
  }
  function schliessen() {
    dialogRef.current?.open && dialogRef.current.close();
    setFrage(null);
    requestAnimationFrame(() => ausloeser.current?.focus());
  }
  function abschliessen() {
    if (!frage) return;
    const f = frage;
    schliessen();
    onStatus(f.status, f.mitPatientWahl);
  }

  const knopf = "btn-secondary min-h-[44px]";
  const andere = (["BESPROCHEN", "ANGENOMMEN", "ABGELEHNT"] as const).filter((s) => s !== status);

  return (
    <section className="card space-y-4" aria-labelledby="ergebnis-titel" data-testid="ergebnis-gespraech">
      <div>
        <h2 id="ergebnis-titel" className="text-lg font-semibold leading-tight text-slate-900">Ergebnis des Gesprächs</h2>
        <p className="mt-0.5 text-[13px] text-slate-600">
          {locked
            ? `Festgehalten als „${LABEL[status] ?? status}“.`
            : `Erst eintragen, wenn feststeht, was ${derPerson} möchte.`}
        </p>
      </div>

      {wahl && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm text-slate-800 ${wahl.weichtAb && !locked ? "border-slate-300 bg-slate-50" : "border-salbei-300 bg-salbei-50"}`}
          data-testid="patient-wahl"
        >
          <p className="font-semibold text-slate-900">
            {wahl.wer} hat {wahl.bestaetigt ? "digital bestätigt" : "gewählt"}:
          </p>
          <p className="mt-0.5">{wahl.text}</p>
          {!locked && wahl.weichtAb && (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <span className="text-[13px] text-slate-700">Ihre Planung weicht davon ab.</span>
              <button type="button" className={knopf} onClick={onWahlUebernehmen} data-testid="wahl-uebernehmen">
                Wahl {desPerson} übernehmen
              </button>
            </div>
          )}
          {!locked && !wahl.weichtAb && <p className="mt-1 text-[13px] text-slate-700">Ihre Planung entspricht dieser Wahl.</p>}
          {locked && wahl.weichtAb && <p className="mt-1 text-[13px] text-slate-700">Festgehalten ist eine andere Wahl. Für die Wahl {desPerson} bitte einen neuen Vorschlag anlegen.</p>}
        </div>
      )}

      <div className="flex flex-wrap gap-2" data-testid="status-knoepfe">
        {andere.map((s) =>
          s === "BESPROCHEN" ? (
            <button key={s} type="button" className={knopf} aria-disabled={speichert || undefined} onClick={() => { if (!speichert) onStatus("BESPROCHEN"); }}>
              Besprochen
            </button>
          ) : s === "ANGENOMMEN" && !locked && wahl?.weichtAb ? (
            <span key={s} className="contents">
              <button type="button" className={knopf} aria-disabled={speichert || undefined} aria-haspopup="dialog" onClick={(e) => { if (!speichert) fragen(s, true, e); }} data-testid="annehmen-patientenwahl">
                Wahl {desPerson} annehmen …
              </button>
              <button type="button" className={knopf} aria-disabled={speichert || undefined} aria-haspopup="dialog" onClick={(e) => { if (!speichert) fragen(s, false, e); }}>
                Mit Ihrer Planung annehmen …
              </button>
            </span>
          ) : (
            <button key={s} type="button" className={knopf} aria-disabled={speichert || undefined} aria-haspopup="dialog" onClick={(e) => { if (!speichert) fragen(s, false, e); }}>
              {s === "ANGENOMMEN" ? "Angenommen …" : "Abgelehnt …"}
            </button>
          ),
        )}
      </div>

      <div role="status">
        {rueckgaengig && (
          <p className="flex flex-wrap items-center gap-3 text-sm text-slate-800" data-testid="besprochen-meldung">
            Als „Besprochen“ vermerkt.
            <button type="button" className={knopf} aria-disabled={speichert || undefined} onClick={() => { if (!speichert) rueckgaengig(); }}>Rückgängig</button>
          </p>
        )}
      </div>
      <div role="alert">
        {fehler && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            <p className="min-w-0 flex-1"><b className="font-semibold">{fehler.fett}</b> {fehler.text}</p>
            {fehler.nochmal && onNochmal && <button type="button" className={knopf} onClick={onNochmal}>Nochmal versuchen</button>}
          </div>
        )}
      </div>

      {/* Rückfrage: echtes modales Fenster (Escape und [Abbrechen] ändern nichts), Fokus auf [Abbrechen].
          !m-auto: Der Abstand von space-y-4 würde das Fenster sonst an den oberen Rand schieben. */}
      <dialog
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="abschluss-frage"
        aria-describedby="abschluss-hinweis"
        className="!m-auto w-[min(28rem,calc(100%-2rem))] rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-900/40"
        onClose={() => { if (frage) schliessen(); }}
        data-testid="abschluss-rueckfrage"
      >
        {frage && (
          <div className="space-y-3">
            <h3 id="abschluss-frage" className="text-base font-semibold text-slate-900">{abschlussFrage(frage.status)}</h3>
            <p id="abschluss-hinweis" className="text-sm text-slate-700">{ENDGUELTIG_HINWEIS}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" className="btn-primary min-h-[44px]" onClick={abschliessen}>Ja, abschließen</button>
              <button ref={abbrechenRef} type="button" className="btn-secondary min-h-[44px]" onClick={schliessen}>Abbrechen</button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
