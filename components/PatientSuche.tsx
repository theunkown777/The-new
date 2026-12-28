"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { geburtsdatumText, leereAuswahl, patientenFiltern } from "@/lib/patientAuswahl";

type Person = { id: string; firstName: string; lastName: string; birthDate?: string | null; insuranceType?: string | null };

/** Höchstens so viele Treffer stehen in der Liste; mehr findet man durch genaueres Tippen. */
const TREFFER_MAX = 20;

const versicherung = (p: Person) => (p.insuranceType === "PKV" ? "privat" : "gesetzlich");

/**
 * Suche nach einem Patienten im neuen Vorschlag (Schritt 1 „Für wen?“): ein Feld für Name oder Geburtsdatum,
 * darunter eine Trefferliste (combobox mit listbox, Pfeiltasten, Enter, Escape). Gefiltert wird in der Liste,
 * die die Seite schon geladen hat (lib/patientAuswahl.ts), ohne Abfrage am Server.
 * Unter dem Feld stehen immer die zwei Wege für Personen, die nicht in der Akte sind: „Neu anlegen“ und „Ohne Akte weiter“.
 */
export function PatientSuche<T extends Person>({
  id,
  label,
  patients,
  onWahl,
  startText = "",
  markieren = false,
  neuHref,
  onNeu,
  ohneAkteHref,
  onOhneAkte,
  onAbbrechen,
}: {
  id: string;
  label: string;
  patients: readonly T[];
  onWahl: (id: string) => void;
  /** Text im Feld beim Öffnen (nach „Ändern“: der bisherige Name, markiert). */
  startText?: string;
  markieren?: boolean;
  neuHref: string;
  /** Vor dem Weggehen: den Stand sichern. */
  onNeu?: () => void;
  ohneAkteHref: string;
  onOhneAkte?: () => void;
  /** Nach „Ändern“: zurück zur gewählten Person, ohne Wechsel. */
  onAbbrechen?: () => void;
}) {
  const [text, setText] = useState(startText);
  const [offen, setOffen] = useState(false);
  const [aktiv, setAktiv] = useState(0);
  const feld = useRef<HTMLInputElement>(null);
  const basis = useId();
  const listeId = `${basis}-liste`;
  const hinweisId = `${basis}-hinweis`;

  useEffect(() => {
    if (!markieren) return;
    feld.current?.focus();
    feld.current?.select();
  }, [markieren]);

  const suche = text.trim();
  // Leeres Feld: bei kurzer Akte alle, sonst die ersten Einträge und die Zahl der übrigen (lib/patientAuswahl.ts).
  const { liste, weitere } = suche ? patientenFiltern(patients, suche, "", TREFFER_MAX) : leereAuswahl(patients);
  const zeigeListe = offen && liste.length > 0;
  const keinTreffer = !!suche && liste.length === 0;
  const anzahl = liste.length + weitere;
  const aktivId = zeigeListe ? `${basis}-t-${liste[Math.min(aktiv, liste.length - 1)]?.id}` : undefined;

  // Die markierte Zeile bleibt im sichtbaren Teil der Liste.
  useEffect(() => {
    if (!zeigeListe || !aktivId) return;
    document.getElementById(aktivId)?.scrollIntoView({ block: "nearest" });
  }, [zeigeListe, aktivId]);

  function waehlen(p: T | undefined) {
    if (!p) return;
    setOffen(false);
    onWahl(p.id);
  }

  function taste(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!offen) { setOffen(true); setAktiv(0); return; }
      setAktiv((a) => Math.min(a + 1, Math.max(0, liste.length - 1)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAktiv((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      if (zeigeListe) {
        e.preventDefault();
        waehlen(liste[Math.min(aktiv, liste.length - 1)]);
      }
    } else if (e.key === "Escape") {
      if (offen && (liste.length > 0 || keinTreffer)) { e.preventDefault(); setOffen(false); }
      else if (onAbbrechen) { e.preventDefault(); onAbbrechen(); }
    }
  }

  const ansage = !suche ? "" : keinTreffer ? "Kein Treffer" : anzahl === 1 ? "1 Treffer" : `${anzahl} Treffer`;
  const weg = "inline-flex min-h-[44px] items-center px-1 font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800";

  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="flex items-start gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            ref={feld}
            id={id}
            type="text"
            role="combobox"
            aria-expanded={zeigeListe}
            aria-controls={listeId}
            aria-autocomplete="list"
            aria-activedescendant={aktivId}
            aria-describedby={hinweisId}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            className="input min-h-[44px] text-base sm:text-sm"
            placeholder="Name oder Geburtsdatum"
            value={text}
            onChange={(e) => { setText(e.target.value); setAktiv(0); setOffen(true); }}
            onFocus={() => setOffen(true)}
            onClick={() => setOffen(true)}
            onBlur={() => setOffen(false)}
            onKeyDown={taste}
            data-testid="proposal-patient-suche"
          />
          {zeigeListe && (
            <ul
              id={listeId}
              role="listbox"
              aria-label={`Treffer für ${label}`}
              className="absolute left-0 right-0 top-full z-30 mt-1 max-h-[min(22rem,50vh)] overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
            >
              {liste.map((p, i) => {
                const geb = geburtsdatumText(p.birthDate);
                return (
                  <li
                    key={p.id}
                    id={`${basis}-t-${p.id}`}
                    role="option"
                    aria-selected={i === aktiv}
                    // Kein Fokuswechsel beim Antippen: Das Feld behält den Fokus, die Liste schließt sich erst nach der Wahl.
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => waehlen(p)}
                    onMouseEnter={() => setAktiv(i)}
                    className={`flex min-h-[52px] cursor-pointer flex-col justify-center px-3 py-1.5 ${i === aktiv ? "bg-slate-100" : ""}`}
                  >
                    <span className="font-semibold text-slate-900">{p.lastName}, {p.firstName}</span>
                    <span className="text-[13px] text-slate-600">{geb ? `geb. ${geb}` : "ohne Geburtsdatum"} · {versicherung(p)}</span>
                  </li>
                );
              })}
              {weitere > 0 && (
                <li role="presentation" className="px-3 py-2 text-[13px] text-slate-600" data-testid="patient-suche-weitere">
                  {suche ? `Weitere ${weitere} Treffer: bitte genauer tippen.` : `Weitere ${weitere} in der Akte: Name oder Geburtsdatum tippen.`}
                </li>
              )}
            </ul>
          )}
        </div>
        {onAbbrechen && (
          <button type="button" className="btn-secondary min-h-[44px] shrink-0" onClick={onAbbrechen}>Abbrechen</button>
        )}
      </div>
      <p className="sr-only" aria-live="polite">{ansage}</p>
      {keinTreffer && <p className="mt-2 text-sm text-slate-700" data-testid="patient-suche-leer">Kein Treffer für „{suche}“.</p>}
      {/* Am Handy ohne Trennpunkt: Bricht „Ohne Akte weiter“ in die nächste Zeile, bleibt kein einzelner Punkt am Zeilenende. */}
      <p id={hinweisId} className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-slate-600 sm:gap-x-1">
        <span>Nicht in der Akte?</span>
        <Link href={neuHref} className={weg} onClick={onNeu} data-testid="patient-neu-anlegen">Neu anlegen</Link>
        <span aria-hidden="true" className="hidden sm:inline">·</span>
        <Link href={ohneAkteHref} className={weg} onClick={onOhneAkte} data-testid="link-schnell">Ohne Akte weiter</Link>
      </p>
    </div>
  );
}
