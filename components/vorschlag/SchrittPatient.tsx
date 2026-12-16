"use client";

import { useId, useState } from "react";
import { PatientSuche } from "@/components/PatientSuche";
import { SchrittKarte } from "@/components/vorschlag/SchrittKarte";
import { geburtsdatumText } from "@/lib/patientAuswahl";
import {
  FESTZUSCHUSS_SAETZE,
  defaultZuschussJahr,
  festzuschussSaetzeText,
  type PatientFactors,
  type ZuschussJahr,
} from "@/lib/proposals";

type PatientOption = { id: string; firstName: string; lastName: string; insuranceType: string | null; birthDate: string | null };

const ERSTATTUNG_STUFEN = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
// Am Handy steht der kurze Text im Knopf (eine Zeile), der volle Name bleibt der zugängliche Name.
const BONUS: { wert: 0 | 5 | 10; text: string; kurz: string }[] = [
  { wert: 0, text: "kein Bonus", kurz: "kein" },
  { wert: 5, text: "5 Jahre", kurz: "5 J." },
  { wert: 10, text: "10 Jahre", kurz: "10 J." },
];

/** [Ändern] steht am Handy als Textlink neben dem Namen, ab 640 px als Knopf rechts: Fokus auf den sichtbaren. */
const aendernFokus = () =>
  requestAnimationFrame(() => [...document.querySelectorAll<HTMLElement>('[data-testid="patient-aendern"]')].find((b) => b.offsetParent !== null)?.focus());

/**
 * Schritt 1 „Für wen?“ des Vorschlags-Editors (components/ProposalEditor.tsx), für alle Fächer.
 * Vor der Wahl: die Suche nach Name oder Geburtsdatum. Danach eine Zeile mit dem Patienten und [Ändern],
 * beim Zahnvorschlag (gesetzlich) das Bonusheft sichtbar, alles Seltene unter „Weitere Angaben“.
 * Im Schnellvorschlag steht statt der Suche das Kürzel. Im Abschluss (compact) nur Bonusheft und „Weitere Angaben“.
 * Zustand und Entwurf bleiben im Editor; hier wird nur angezeigt und gemeldet.
 */
export function SchrittPatient({
  nr,
  titel,
  unter,
  fertig,
  dental,
  ohneAkte,
  compact,
  person,
  patients,
  patient,
  aenderbar,
  factors,
  setFactors,
  kuerzel,
  setKuerzel,
  onWahl,
  onNeu,
  onOhneAkte,
  wechsel,
  erstattungAlt80,
}: {
  nr?: number;
  titel: string;
  unter: string | null;
  fertig: boolean;
  dental: boolean;
  ohneAkte: boolean;
  compact: boolean;
  /** Personenwort des Fachs („Patient“, „Klientin“ …). */
  person: string;
  patients: PatientOption[];
  patient: PatientOption | undefined;
  /** Darf die Person gewechselt werden (neuer Vorschlag mit Liste)? */
  aenderbar: boolean;
  factors: PatientFactors;
  setFactors: (f: PatientFactors) => void;
  kuerzel: string;
  setKuerzel: (k: string) => void;
  onWahl: (id: string) => void;
  onNeu: () => void;
  onOhneAkte: () => void;
  /** Meldung nach einem Wechsel der Versicherung, mit Rückgängig (bis zur nächsten Änderung). */
  wechsel: { text: string; rueckgaengig: () => void } | null;
  /** Älterer PKV-Vorschlag mit automatisch eingetragenen 80 %: Warnung zeigen und „Weitere Angaben“ offen. */
  erstattungAlt80: boolean;
}) {
  const basis = useId();
  const panelId = `${basis}-weitere`;
  const privat = factors.insurance === "PKV";
  const gkvZahn = dental && !privat;
  const jahr: ZuschussJahr = factors.zuschussJahr ?? defaultZuschussJahr();
  const geb = patient ? geburtsdatumText(patient.birthDate) : null;
  // Fächer: Ohne Geburtsdatum (oder ohne Akte) steht das Alter sichtbar da, weil es die Anlässe filtert.
  const alterSichtbar = !dental && !compact && !geb;
  const [offen, setOffen] = useState(erstattungAlt80 || (compact && !dental && !geb));
  const [suchen, setSuchen] = useState(false);
  const gewaehlt = !!patient && !suchen;
  const zeigeSuche = !ohneAkte && !compact && aenderbar && (!patient || suchen);

  function alterEintragen() {
    if (!alterSichtbar) setOffen(true);
    requestAnimationFrame(() => document.getElementById("proposal-age")?.focus());
  }

  // Was vom Üblichen abweicht, steht zugeklappt hinter „Weitere Angaben“.
  const akteVersicherung = patient ? (patient.insuranceType === "PKV" ? "PKV" : "GKV") : "GKV";
  const abweichend = [
    factors.insurance !== akteVersicherung ? (privat ? "privat" : "gesetzlich") : null,
    gkvZahn && factors.haertefall ? "Härtefall" : null,
    gkvZahn && jahr !== defaultZuschussJahr() ? (jahr === 2027 ? "ab 2027 bewilligt" : "bis 2026 bewilligt") : null,
    factors.erstattungProzent > 0 ? `erstattet ${factors.erstattungProzent} %` : null,
  ].filter(Boolean);

  // Zeile mit dem Patienten: Name, Geburtsdatum, Alter, Versicherung. Am Handy steht [Ändern] als Textlink gleich hinter
  // dem Namen und der Rest in einer zweiten Zeile; so bricht nichts in drei Zeilen um.
  const alterTeil = factors.age != null ? `${factors.age} Jahre` : null;
  const mitAendern = gewaehlt && aenderbar && !compact;
  const zeile = patient && !compact ? (
    <>
      <span className="text-sm font-semibold text-slate-900">{patient.firstName} {patient.lastName}</span>
      {mitAendern && (
        // Tippfläche 44 px hoch, ohne die Zeile höher zu machen.
        <button
          type="button"
          className="-my-3 ml-2 inline-block px-1 py-3 text-[13px] font-medium text-brand-700 underline underline-offset-2 sm:hidden"
          onClick={() => setSuchen(true)}
          data-testid="patient-aendern"
        >
          Ändern
        </button>
      )}
      <span className="block sm:inline">
        <span className="hidden sm:inline"> · </span>
        {geb && <>geb. {geb} · </>}
        {alterTeil ?? (
          <>
            Alter unbekannt{" "}
            {/* Tippfläche 44 px hoch, ohne die Zeile höher zu machen. */}
            <button type="button" className="-my-3 inline-block py-3 font-medium text-brand-700 underline underline-offset-2" onClick={alterEintragen}>eintragen</button>
          </>
        )}
        {" · "}
        {privat ? "privat" : "gesetzlich"}
      </span>
    </>
  ) : null;

  const alterFeld = (sichtbar: boolean) => (
    <div className={sichtbar ? "flex items-center gap-2" : ""}>
      <label className={sichtbar ? "text-sm font-medium text-slate-700" : "label"} htmlFor="proposal-age">Alter</label>
      <input
        id="proposal-age"
        type="number"
        inputMode="numeric"
        min={0}
        max={120}
        className={`input min-h-[44px] text-base sm:text-sm ${sichtbar ? "!w-24" : ""}`}
        value={factors.age ?? ""}
        onChange={(e) => setFactors({ ...factors, age: e.target.value === "" ? null : Number(e.target.value) })}
      />
      {sichtbar && <span className="text-sm text-slate-600">Jahre</span>}
    </div>
  );

  const bonusheft = gkvZahn && (
    <fieldset className="min-w-0">
      {/* „Bonusheft“ steht links neben den drei Knöpfen (am Handy mit kurzem Text, alles in einer Zeile). */}
      <legend className="float-left mr-2 mt-3 text-sm font-semibold text-slate-800 sm:mr-3">Bonusheft</legend>
      <div className="flex gap-1.5">
        {BONUS.map((b) => (
          <label
            key={b.wert}
            className={`inline-flex min-h-[44px] min-w-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-2 text-[13px] sm:flex-none sm:justify-start sm:gap-2 sm:px-3 sm:text-sm ${factors.bonusYears === b.wert ? "border-2 border-brand-600 font-semibold text-slate-900" : "border border-slate-300 text-slate-800 hover:border-slate-400"} has-[:disabled]:cursor-default has-[:disabled]:bg-slate-50 has-[:disabled]:text-slate-500`}
          >
            <input
              type="radio"
              name={`${basis}-bonus`}
              value={b.wert}
              checked={factors.bonusYears === b.wert}
              onChange={() => setFactors({ ...factors, bonusYears: b.wert })}
              aria-label={b.text}
            />
            <span className="sm:hidden" aria-hidden="true">{b.kurz}</span>
            <span className="hidden sm:inline" aria-hidden="true">{b.text}</span>
          </label>
        ))}
      </div>
      <p className="clear-left mt-0.5 text-[12.5px] leading-tight text-slate-600">
        {/* Die Sätze hängen am Jahr der Bewilligung (2026: 70/75 %, ab 2027: 60/65 %). */}
        Ändert den Zuschuss der Kasse (bei {factors.bonusYears === 5 ? `5 Jahren ${Math.round(FESTZUSCHUSS_SAETZE[jahr][5] * 100)}` : `10 Jahren ${Math.round(FESTZUSCHUSS_SAETZE[jahr][10] * 100)}`}{"\u00a0"}%). Bitte im Bonusheft nachsehen.
      </p>
    </fieldset>
  );

  const umschalter = (
    <button
      type="button"
      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
      aria-expanded={offen}
      aria-controls={panelId}
      onClick={() => setOffen((o) => !o)}
      data-testid="weitere-angaben"
    >
      <span>
        Weitere Angaben{abweichend.length > 0 && <span className="font-normal text-slate-600">: {abweichend.join(" · ")}</span>}
      </span>
      <span aria-hidden="true" className={`inline-block text-brand-700 transition-transform ${offen ? "rotate-90" : ""}`}>›</span>
    </button>
  );

  const panel = offen && (
    <div id={panelId} className="grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2 sm:p-4">
      {!alterSichtbar && alterFeld(false)}
      <div>
        <label className="label" htmlFor="proposal-insurance">Versicherung</label>
        <select
          id="proposal-insurance"
          className="input min-h-[44px] text-base sm:text-sm"
          value={factors.insurance}
          onChange={(e) => setFactors({ ...factors, insurance: e.target.value as "GKV" | "PKV", erstattungProzent: 0 })}
        >
          <option value="GKV">Gesetzlich</option>
          <option value="PKV">Privat</option>
        </select>
      </div>
      {gkvZahn && (
        <label className="flex min-h-[44px] items-center gap-3 text-sm text-slate-800 sm:col-span-2">
          <input type="checkbox" className="!h-6 !w-6" checked={factors.haertefall} onChange={(e) => setFactors({ ...factors, haertefall: e.target.checked })} />
          Härtefall (Kasse zahlt doppelten Zuschuss)
        </label>
      )}
      {gkvZahn && (
        <div className="sm:col-span-2">
          <label className="label" htmlFor="proposal-zuschussjahr">Wann bewilligt die Kasse den Heil- und Kostenplan?</label>
          <select
            id="proposal-zuschussjahr"
            className="input min-h-[44px] text-base sm:text-sm"
            value={jahr}
            onChange={(e) => setFactors({ ...factors, zuschussJahr: Number(e.target.value) as ZuschussJahr })}
          >
            <option value={2026}>bis 31.12.2026 ({festzuschussSaetzeText(2026, "/")})</option>
            <option value={2027}>ab 1.1.2027 ({festzuschussSaetzeText(2027, "/")})</option>
          </select>
        </div>
      )}
      <div className="sm:col-span-2">
        <label className="label" htmlFor="proposal-erstattung">{privat ? "PKV-Tarif erstattet" : "Zusatzversicherung erstattet"}</label>
        <select
          id="proposal-erstattung"
          className="input min-h-[44px] text-base sm:max-w-[16rem] sm:text-sm"
          value={ERSTATTUNG_STUFEN.includes(factors.erstattungProzent) ? factors.erstattungProzent : 0}
          onChange={(e) => setFactors({ ...factors, erstattungProzent: Number(e.target.value) })}
        >
          <option value={0}>unbekannt</option>
          {ERSTATTUNG_STUFEN.map((s) => <option key={s} value={s}>{s} %</option>)}
        </select>
        <p className="mt-1 text-[12.5px] text-slate-600" data-testid="erstattung-hinweis">
          Nur eintragen, wenn der Satz bekannt ist. Schreiben und Einverständnis nennen zuerst den Betrag, den die Praxis berechnet. Eine Erstattung steht nur als „falls“ dabei.
        </p>
        {erstattungAlt80 && (
          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="erstattung-alt-80">
            Bei älteren Vorschlägen stand hier automatisch 80 %. Wenn der Tarif nicht bekannt ist, bitte auf „unbekannt“ schieben und speichern.
          </p>
        )}
      </div>
    </div>
  );

  return (
    <SchrittKarte
      id="schritt-1"
      nr={nr}
      titel={titel}
      unter={gewaehlt ? zeile : unter}
      fertig={fertig}
      dicht={gewaehlt || compact}
      aktionen={mitAendern ? (
        <button type="button" className="btn-secondary hidden min-h-[44px] sm:inline-flex" onClick={() => setSuchen(true)} data-testid="patient-aendern">Ändern</button>
      ) : undefined}
    >
      {ohneAkte && (
        <div>
          <label className="label" htmlFor="proposal-kuerzel">Kürzel</label>
          <input id="proposal-kuerzel" className="input min-h-[44px] text-base sm:text-sm" maxLength={24} value={kuerzel} onChange={(e) => setKuerzel(e.target.value)} data-testid="schnell-kuerzel" />
          <p className="mt-1 text-[12.5px] text-slate-600">Bitte keinen Namen und kein Geburtsdatum eintragen. Das Kürzel hilft Ihnen, den Vorschlag wiederzufinden, z. B. Zimmer und Uhrzeit.</p>
        </div>
      )}
      {zeigeSuche && (
        <PatientSuche
          key={suchen ? "aendern" : "neu"}
          id="proposal-patient"
          label={`${person} suchen`}
          patients={patients}
          startText={suchen && patient ? `${patient.lastName}, ${patient.firstName}` : ""}
          markieren={suchen}
          onWahl={(id) => { setSuchen(false); onWahl(id); }}
          neuHref="/patients/new?weiter=vorschlag"
          onNeu={onNeu}
          ohneAkteHref="/proposals/schnell"
          onOhneAkte={onOhneAkte}
          onAbbrechen={suchen && patient ? () => { setSuchen(false); aendernFokus(); } : undefined}
        />
      )}
      {wechsel && (
        <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-slate-50 px-3 py-1.5 text-sm text-slate-800" data-testid="patient-wechsel">
          <span>{wechsel.text}</span>
          <button type="button" className="inline-flex min-h-[44px] items-center font-medium text-brand-700 underline underline-offset-2" onClick={wechsel.rueckgaengig}>Rückgängig</button>
        </p>
      )}
      {(gewaehlt || ohneAkte || compact || !aenderbar) && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-0 sm:gap-y-2">
            {bonusheft}
            {alterSichtbar && alterFeld(true)}
            <div className={gkvZahn || alterSichtbar ? "sm:ml-auto" : ""}>{umschalter}</div>
          </div>
          {panel}
        </div>
      )}
    </SchrittKarte>
  );
}
