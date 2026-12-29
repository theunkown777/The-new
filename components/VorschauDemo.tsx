"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { chosenOption, formatEuro, money, nurZuzahlung, summeOhneZuzahlung, typeLabelOf, summarize } from "@/lib/proposals";
import { buildNextSteps } from "@/lib/nextSteps";
import { DENTAL_ID, specialty } from "@/lib/specialties";
import { SpecialtyIcon } from "@/components/SpecialtyIcon";
import { PILOT_ZIEL, pilotZiel } from "@/lib/pricing";
import { VORSCHAU_HEUTE, VORSCHAU_PATIENT, vorschauAufpreise, vorschauAuswahl, vorschauBlaetter, vorschauInput, vorschauItems, vorschauPraxis } from "@/lib/vorschauDemo";

// Interaktive Vorschau ohne Anmeldung: rechnet mit dem echten Regelwerk, speichert nichts (auch nicht im Browser).
// Fach umschalten, Option antippen, Ergebnis sehen. Am Ende stehen Kosteninformation und Vereinbarung als
// Muster-Blätter in HTML (lib/vorschauDemo.ts). Alle Namen und Daten sind erfunden.

const PATIENT = VORSCHAU_PATIENT;

// gastzugang: Ist die Demo-Praxis offen (lib/vorschau.ts gastzugangOffen)? Sonst führt das Ende nur zum Pilot und zur Fachwahl.
export function VorschauDemo({ startFach, gastzugang = false }: { startFach?: string | null; gastzugang?: boolean }) {
  const auswahl = useMemo(() => vorschauAuswahl(startFach ?? null), [startFach]);
  const [fach, setFach] = useState(startFach ?? "hausarzt");
  const [patientFragt, setPatientFragt] = useState(false);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const [recOpen, setRecOpen] = useState(false);
  const input = useMemo(() => vorschauInput(fach, patientFragt), [fach, patientFragt]);
  const items = useMemo(() => vorschauItems(input), [input]);
  // Aufpreis-Zeile je Option wie im Vorschlag (gegenüber der Kassenleistung bzw. „ganz selbst“).
  const aufpreise = useMemo(() => vorschauAufpreise(fach, items), [fach, items]);
  const sum = summarize(items, choices, PATIENT);
  const steps = buildNextSteps({ items, choices, patient: PATIENT, reportFinal: true, hasProposal: true, today: VORSCHAU_HEUTE, fach: fach === DENTAL_ID ? undefined : fach });
  const name = vorschauPraxis(fach);
  const blaetter = vorschauBlaetter({ fach, items, choices, gesendet: sent, patientFragt });

  const switchFach = (f: string) => {
    setFach(f);
    setChoices({});
    setSent(false);
  };
  const umschalten = (an: boolean) => {
    setPatientFragt(an);
    setChoices({});
    setSent(false);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Beispiel-Fach">
        {auswahl.map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={fach === f}
            onClick={() => switchFach(f)}
            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${fach === f ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-brand-600"}`}
          >
            <SpecialtyIcon id={f} className="h-4 w-4" />
            {f === DENTAL_ID ? "Zahnmedizin" : specialty(f)?.kurz}
          </button>
        ))}
      </div>

      {/* Ablauf „Patient fragt danach“: Die Patientin fragt selbst nach einer Leistung, die Praxis vermerkt das. */}
      <div className="flex flex-wrap items-start gap-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-tinte">
          <input
            type="checkbox"
            role="switch"
            checked={patientFragt}
            aria-checked={patientFragt}
            aria-describedby="vorschau-patient-fragt-hilfe"
            onChange={(e) => umschalten(e.target.checked)}
            className="h-4 w-4 accent-brand-700"
            data-testid="vorschau-patient-fragt"
          />
          Patient fragt danach
        </label>
        <p id="vorschau-patient-fragt-hilfe" className="text-sm text-slate-600">
          Aus: Die Praxis wählt den Anlass. An: Die Patientin fragt selbst nach einer Leistung.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* 1. Praxis */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="v1">
          {patientFragt ? (
            <>
              <p className="font-mono text-xs uppercase tracking-wider text-brand-700">1 · Patientin fragt danach</p>
              <h2 id="v1" className="mt-1 font-semibold text-slate-900">Die Praxis wählt die gefragte Leistung</h2>
              <p className="mt-1 text-sm text-slate-500">Die Praxis vermerkt ‚Patient fragt danach‘. Die Kassenleistung steht trotzdem zuerst.</p>
            </>
          ) : (
            <>
              <p className="font-mono text-xs uppercase tracking-wider text-brand-700">1 · Praxis wählt</p>
              <h2 id="v1" className="mt-1 font-semibold text-slate-900">Nach dem Gespräch: Befund oder Anlass wählen</h2>
              <p className="mt-1 text-sm text-slate-500">Sorrida zeigt die Kassenleistung zuerst und jede weitere Möglichkeit mit Eigenanteil und Aufpreis.</p>
            </>
          )}
          <ul className="mt-4 space-y-3 text-sm">
            {items.map((it) => (
              <li key={it.key} className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">{it.where}</p>
                <p className="font-medium text-slate-900">{it.title}</p>
                <ul className="mt-1 space-y-1 text-xs text-slate-600">
                  {it.options.map((o) => (
                    <li key={o.id}>
                      {o.name} ({typeLabelOf(o, "GKV")})
                      {aufpreise[it.key]?.[o.id] && (
                        <span className="block text-slate-800" data-testid="vorschau-aufpreis">
                          {aufpreise[it.key][o.id]}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>

        {/* 2. Patient */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="v2">
          <p className="font-mono text-xs uppercase tracking-wider text-brand-700">2 · Patient, zu Hause</p>
          <h2 id="v2" className="mt-1 font-semibold text-slate-900">Optionen auf dem Handy vergleichen</h2>
          <div className="mx-auto mt-4 max-w-[300px] overflow-hidden rounded-[2rem] border-[8px] border-slate-800 bg-white">
            <div className="max-h-[420px] space-y-3 overflow-y-auto p-3">
              <p className="text-[11px] font-semibold text-brand-700">{name} am Markt</p>
              <p className="text-sm font-semibold leading-tight text-slate-900">Hallo Martina, hier ist Ihr Vorschlag</p>
              {items.map((it) => {
                const cur = chosenOption(it, choices);
                return (
                  <div key={it.key} className="rounded-xl border border-slate-200 p-2">
                    <p className="text-xs font-semibold text-slate-800">{it.title}</p>
                    <div className="mt-1 space-y-1">
                      {it.options.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => setChoices({ ...choices, [it.key]: o.id })}
                          aria-pressed={cur?.id === o.id}
                          className={`flex w-full items-start justify-between gap-2 rounded-lg border px-2 py-1.5 text-left text-[11px] ${cur?.id === o.id ? "border-brand-600 bg-brand-50" : "border-slate-200"}`}
                        >
                          <span>
                            {o.name}
                            {aufpreise[it.key]?.[o.id] && (
                              <span className="mt-0.5 block text-[10px] leading-snug text-slate-600" data-testid="vorschau-handy-aufpreis">
                                {aufpreise[it.key][o.id]}
                              </span>
                            )}
                          </span>
                          {nurZuzahlung(o, PATIENT) ? (
                            <b className="max-w-[5.5rem] text-right">gesetzliche Zuzahlung</b>
                          ) : (
                            <b className="shrink-0 tabular-nums">{formatEuro(money(o, PATIENT).netto)}</b>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              {blaetter.kosteninfo.zuzahlung && (
                <p className="rounded-xl bg-amber-50 p-2 text-[11px] leading-snug text-slate-800" data-testid="vorschau-zuzahlung">{blaetter.kosteninfo.zuzahlung.regel}</p>
              )}
              <button
                type="button"
                onClick={() => setRecOpen(!recOpen)}
                aria-expanded={recOpen}
                className="rounded-full border border-linie bg-papier-2 px-3 py-2 text-xs text-tinte"
              >
                Was zahlt die Kasse ganz?
              </button>
              {recOpen && (
                <div className="rounded-xl border border-linie bg-papier-2 p-2 text-[11px] text-tinte" data-testid="vorschau-empfehlung">
                  {items.map((it) => {
                    // Vorauswahl ist immer die Kassen- bzw. Regelleistung.
                    const rec = it.options.find((o) => o.id === it.recommended);
                    const mine = chosenOption(it, choices);
                    return (
                      <p key={it.key}>
                        {it.title}: <b>{rec?.name ?? "–"}</b>
                        {mine?.id === rec?.id ? " ✓ wie gewählt" : ""}
                      </p>
                    );
                  })}
                </div>
              )}
              <button
                type="button"
                onClick={() => setSent(true)}
                className="w-full rounded-lg bg-brand-600 py-2 text-xs font-semibold text-white"
              >
                {sent ? "Gesendet ✓" : "Diese Auswahl besprechen"}
              </button>
            </div>
            <div className="border-t border-slate-200 px-3 py-2 text-[11px] text-slate-500">
              <p className="flex items-baseline justify-between">
                Ihr Eigenanteil <b className="text-base tabular-nums text-slate-900" data-testid="vorschau-summe">{formatEuro(sum.netto)}</b>
              </p>
              {summeOhneZuzahlung(items, choices, PATIENT) && <p className="text-right">+ gesetzliche Zuzahlung</p>}
              {blaetter.kosteninfo.zuzahlung?.spaeter && <p className="text-right text-slate-600" data-testid="vorschau-zuzahlung-summe">{blaetter.kosteninfo.zuzahlung.spaeter}</p>}
            </div>
          </div>
          <p className="mt-3 text-center text-xs text-slate-500">Tippen Sie eine Option an.</p>
        </section>

        {/* 3. Ergebnis */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="v3">
          <p className="font-mono text-xs uppercase tracking-wider text-brand-700">3 · Praxis</p>
          <h2 id="v3" className="mt-1 font-semibold text-slate-900">Rückmeldung und To-dos</h2>
          <div className={`mt-4 rounded-xl border p-3 text-sm ${sent ? "border-linie bg-papier-2 text-tinte" : "border-dashed border-slate-300 text-slate-500"}`} data-testid="vorschau-rueckmeldung">
            {sent ? (
              <>
                <b>Martina Weber möchte besprechen</b>
                <ul className="mt-1 list-disc pl-5 text-xs">
                  {items.map((it) => (
                    <li key={it.key}>
                      {it.title}: {chosenOption(it, choices)?.name}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              "Hier erscheint die Rückmeldung, sobald die Patientin im Handy auf „besprechen“ tippt."
            )}
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            {steps.map((st) => (
              <li key={st.id} className={`rounded-lg px-3 py-2 ${st.urgent ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-700"}`}>
                <span className="text-xs text-slate-500">{st.owner}</span>
                <p className="leading-snug">{st.text}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* 4. Auf Papier: Kosteninformation und Vereinbarung zum Unterschreiben als Muster-Blätter (A4), nur erfundene Daten. */}
      <section className="rounded-2xl border border-linie bg-papier p-5" aria-labelledby="v4" data-testid="vorschau-papier">
        <p className="font-mono text-xs uppercase tracking-wider text-brand-700">4 · Auf Papier</p>
        <h2 id="v4" className="mt-1 font-semibold text-tinte">Kosteninformation und Vereinbarung zum Unterschreiben</h2>
        <p className="mt-1 text-sm text-slate-600">So sehen die Blätter aus, die die Praxis druckt. Muster mit erfundenen Daten.</p>
        <div className="mt-5 grid gap-6 rounded-xl bg-papier-2 p-4 sm:p-6 xl:grid-cols-2">
          {/* Blatt A: Kosteninformation. Auf dem Handy ohne festes Seitenformat, sonst mindestens A4 und bei vielen Leistungen länger, damit jede Möglichkeit sichtbar bleibt. */}
          <article className="flex flex-col border sm:aspect-[210/297] border-linie bg-white p-5 text-[11px] leading-snug text-tinte shadow-sm sm:p-7 sm:text-xs" aria-label="Muster: Kosteninformation" data-testid="vorschau-blatt-kosteninfo">
            <p className="font-serif text-base text-brand-700 sm:text-lg">{blaetter.kosteninfo.praxis}</p>
            <h3 className="mt-2 font-serif text-lg text-tinte sm:text-xl">{blaetter.kosteninfo.titel}</h3>
            <p className="mt-1 text-slate-600">{blaetter.kosteninfo.kopf}</p>
            <div className="mt-3 flex-1 space-y-2 border-t border-linie pt-3">
              {blaetter.kosteninfo.befunde.map((b, n) => (
                <div key={n}>
                  <p className="font-semibold">
                    {b.titel}
                    {b.wo && b.wo !== b.titel ? <span className="font-normal text-slate-600"> · {b.wo}</span> : null}
                  </p>
                  <ul className="mt-0.5 space-y-0.5 pl-3">
                    {b.moeglichkeiten.map((m, k) => (
                      <li key={k}>
                        {m.text}
                        {m.gewaehlt && <b className="text-brand-700"> · von der Patientin gewählt</b>}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <p className="mt-3 border-t border-linie pt-2 font-semibold">{blaetter.kosteninfo.summe}</p>
            {blaetter.kosteninfo.zuzahlung && (
              <p className="mt-1 text-[10px]">
                {blaetter.kosteninfo.zuzahlung.regel} {blaetter.kosteninfo.zuzahlung.spaeter}
              </p>
            )}
            <p className="mt-2 text-[10px] text-slate-600">{blaetter.kosteninfo.fuss}</p>
          </article>

          {/* Blatt B: Vereinbarung zum Unterschreiben (auf dem Handy ebenfalls ohne festes Seitenformat) */}
          <article className="flex flex-col border sm:aspect-[210/297] sm:overflow-hidden border-linie bg-white p-5 text-[11px] leading-snug text-tinte shadow-sm sm:p-7 sm:text-xs" aria-label="Muster: Vereinbarung zum Unterschreiben" data-testid="vorschau-blatt-vereinbarung">
            <p className="font-serif text-base text-brand-700 sm:text-lg">{blaetter.vereinbarung.praxis}</p>
            <h3 className="mt-2 font-serif text-lg text-tinte sm:text-xl">{blaetter.vereinbarung.titel}</h3>
            <p className="mt-1 text-slate-600">{blaetter.vereinbarung.kopf}</p>
            <div className="mt-3 flex-1 space-y-2 border-t border-linie pt-3 sm:overflow-hidden">
              {blaetter.vereinbarung.ohneAuswahl ? (
                <p className="border border-dashed border-linie p-2 text-slate-600" data-testid="vorschau-ohne-auswahl">{blaetter.vereinbarung.ohneAuswahl}</p>
              ) : (
                <ul className="list-disc space-y-0.5 pl-4 font-semibold">
                  {blaetter.vereinbarung.leistungen.map((l, n) => (
                    <li key={n}>{l}</li>
                  ))}
                </ul>
              )}
              {blaetter.vereinbarung.saetze.map((t, n) => (
                <p key={n}>{t}</p>
              ))}
              {blaetter.vereinbarung.vermerk && <p className="text-slate-600" data-testid="vorschau-vermerk">{blaetter.vereinbarung.vermerk}</p>}
            </div>
            <div className="mt-4 space-y-6">
              {blaetter.vereinbarung.linien.map((zeile, n) => (
                <div key={n} className="flex gap-6">
                  {zeile.map((l) => (
                    <p key={l} className="flex-1 border-t border-tinte pt-1 text-[10px] text-slate-600">{l}</p>
                  ))}
                </div>
              ))}
            </div>
            <p className="mt-4 text-[10px] text-slate-600">{blaetter.vereinbarung.fuss}</p>
          </article>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-brand-700 p-6 text-white">
        <p className="mr-auto text-lg font-semibold">Gefällt Ihnen das? Mit Ihren eigenen Leistungen sieht es genauso aus.</p>
        <Link href={fach && fach !== "andere" ? pilotZiel({ fach }) : PILOT_ZIEL} className="rounded-full bg-white px-5 py-2.5 font-medium text-brand-700 hover:bg-brand-50" data-testid="vorschau-ende-pilot">
          Pilotplatz anfragen
        </Link>
        {gastzugang && (
          <Link href={`/demo?fach=${fach}`} className="rounded-full border border-white/60 px-5 py-2.5 font-medium text-white hover:bg-white/10">
            Eigene Demo-Praxis öffnen
          </Link>
        )}
        <Link href="/#fach" className="rounded-full border border-white/60 px-5 py-2.5 font-medium text-white hover:bg-white/10">
          Meine Praxis wählen
        </Link>
      </div>
    </div>
  );
}
