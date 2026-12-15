"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Treffer = { id: string; firstName: string; lastName: string; birthDate: string | null };

const MIN = 2;
const WARTEN_MS = 200;
// Geburtsdaten liegen als UTC-Mitternacht in der Datenbank.
const geburt = (d: string | null) => (d ? new Date(d).toLocaleDateString("de-DE", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" }) : null);

/**
 * Namenssuche als Hauptweg zu einem neuen Vorschlag (Übersicht, neuer Vorschlag).
 * Ab zwei Zeichen fragt sie GET /api/patients?q= (Groß- und Kleinschreibung egal, höchstens 20 Treffer).
 * Treffer antippen oder mit Pfeiltasten und Enter wählen: Es geht zu `ziel` + Id.
 * Kein Treffer: „Neu anlegen“ (mit Rückweg) und, wo erlaubt, „Ohne Akte weiter“.
 *
 * `ziel` ist eine feste Vorsilbe wie "/proposals/new?patientId=" und keine Funktion,
 * weil Server-Seiten einer Client-Komponente keine Funktionen geben können.
 */
export function PatientSuche({
  ziel,
  label = "Für wen?",
  neuHref = "/patients/new?weiter=vorschlag",
  ohneAkte = true,
  autoFocus = false,
}: {
  ziel: string;
  label?: string;
  /** Weg zu „Neu anlegen“; null blendet ihn aus. */
  neuHref?: string | null;
  /** „Ohne Akte weiter“ zum Schnellvorschlag (/proposals/schnell) anbieten. */
  ohneAkte?: boolean;
  autoFocus?: boolean;
}) {
  const router = useRouter();
  const uid = useId();
  const [q, setQ] = useState("");
  const [treffer, setTreffer] = useState<Treffer[]>([]);
  const [fuer, setFuer] = useState<string | null>(null);
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState(false);
  const [aktiv, setAktiv] = useState(-1);
  const [offen, setOffen] = useState(true);
  const [oeffnet, setOeffnet] = useState<string | null>(null);
  const letzte = useRef("");

  const suche = q.trim();
  const genug = suche.length >= MIN;

  useEffect(() => {
    if (!genug) {
      letzte.current = "";
      setTreffer([]); setFuer(null); setLaedt(false); setFehler(false); setAktiv(-1);
      return;
    }
    setLaedt(true);
    const t = setTimeout(async () => {
      letzte.current = suche;
      const r = await fetch(`/api/patients?q=${encodeURIComponent(suche)}`, { cache: "no-store" }).catch(() => null);
      const d = (await r?.json().catch(() => null)) as { patients?: Treffer[] } | null;
      // Inzwischen weitergetippt: Diese Antwort gilt nicht mehr.
      if (letzte.current !== suche) return;
      setLaedt(false);
      if (!r?.ok || !Array.isArray(d?.patients)) { setFehler(true); setTreffer([]); setFuer(suche); return; }
      setFehler(false); setTreffer(d.patients); setFuer(suche); setAktiv(d.patients.length ? 0 : -1); setOffen(true);
    }, WARTEN_MS);
    return () => clearTimeout(t);
  }, [suche, genug]);

  function waehlen(t: Treffer) {
    setOeffnet(`${t.firstName} ${t.lastName}`);
    setOffen(false);
    router.push(`${ziel}${encodeURIComponent(t.id)}`);
  }

  function taste(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!treffer.length) return;
      e.preventDefault();
      setOffen(true);
      const n = treffer.length;
      setAktiv((a) => (a < 0 ? (e.key === "ArrowDown" ? 0 : n - 1) : (a + (e.key === "ArrowDown" ? 1 : -1) + n) % n));
    } else if (e.key === "Enter") {
      const t = treffer[aktiv];
      if (offen && t) { e.preventDefault(); waehlen(t); }
    } else if (e.key === "Escape" && offen && treffer.length) {
      e.preventDefault();
      setOffen(false);
    }
  }

  const feldId = `${uid}-feld`;
  const listeId = `${uid}-liste`;
  const zeigeListe = genug && offen && fuer === suche && treffer.length > 0;
  const keiner = genug && !laedt && !fehler && fuer === suche && treffer.length === 0;
  const status = oeffnet ? `${oeffnet} wird geöffnet …` : !genug ? "" : laedt ? "Suche läuft …" : fehler ? "Die Suche hat nicht geklappt." : keiner ? "Kein Treffer." : fuer === suche ? `${treffer.length} Treffer` : "";

  return (
    <div className="relative" data-testid="patient-suche">
      <label className="label" htmlFor={feldId}>{label}</label>
      <input
        id={feldId}
        type="text"
        inputMode="search"
        enterKeyHint="go"
        className="input"
        value={q}
        onChange={(e) => { setQ(e.target.value); setOeffnet(null); setOffen(true); }}
        onKeyDown={taste}
        placeholder="Name eingeben"
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
        role="combobox"
        aria-expanded={zeigeListe}
        aria-controls={listeId}
        aria-autocomplete="list"
        aria-activedescendant={zeigeListe && aktiv >= 0 && treffer[aktiv] ? `${uid}-${treffer[aktiv].id}` : undefined}
        aria-describedby={`${uid}-hinweis`}
        data-testid="patient-suche-feld"
      />
      <p id={`${uid}-hinweis`} className="mt-1 text-xs text-slate-500">Ab zwei Buchstaben, auch mit Geburtsdatum (z. B. „Meier 03.04.1980“).</p>
      <p className="sr-only" role="status" aria-live="polite" data-testid="patient-suche-status">{status}</p>

      <ul
        id={listeId}
        role="listbox"
        aria-label="Treffer"
        hidden={!zeigeListe}
        className="absolute left-0 right-0 z-20 mt-1 max-h-80 overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
      >
        {treffer.map((t, i) => (
          <li
            key={t.id}
            id={`${uid}-${t.id}`}
            role="option"
            aria-selected={i === aktiv}
            data-testid="patient-suche-treffer"
            onMouseMove={() => i !== aktiv && setAktiv(i)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => waehlen(t)}
            className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm ${i === aktiv ? "bg-brand-50 text-brand-900 ring-1 ring-brand-200" : "text-slate-800"}`}
          >
            <span className="min-w-0 truncate font-medium">{t.lastName}, {t.firstName}</span>
            <span className="shrink-0 text-xs text-slate-500">{geburt(t.birthDate) ? `geb. ${geburt(t.birthDate)}` : "ohne Geburtsdatum"}</span>
          </li>
        ))}
      </ul>

      {oeffnet && <p className="mt-2 text-sm text-slate-600" aria-hidden="true">{oeffnet} wird geöffnet …</p>}
      {fehler && fuer === suche && (
        <p className="mt-2 text-sm text-red-700" data-testid="patient-suche-fehler">Die Suche hat nicht geklappt. Bitte noch einmal tippen.</p>
      )}
      {keiner && (
        <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700" data-testid="patient-suche-keiner">
          <p>Kein Treffer für „{suche}“.</p>
          {(neuHref || ohneAkte) && (
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {neuHref && <Link href={neuHref} className="font-medium text-brand-700 underline" data-testid="patient-suche-neu">Neu anlegen</Link>}
              {ohneAkte && <Link href="/proposals/schnell" className="text-brand-700 underline" data-testid="patient-suche-ohne-akte">Ohne Akte weiter</Link>}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
