"use client";

import Link from "next/link";
import { useId, useState } from "react";
import type { Anlass, Specialty } from "@/lib/specialties";
import type { CustomOffer } from "@/lib/proposals";
import { CUSTOM_PREFIX } from "@/lib/medicalProposals";
import { passtZuPerson } from "@/lib/fachprofile";
import { useAppText } from "@/components/FachKontext";

/** Ab so vielen Kacheln steht ein Filterfeld darüber. */
const FILTER_AB = 9;

type Kachel = { id: string; label: string; bereich: string | null; nurAufWunsch: boolean; passt: boolean };

/**
 * Schritt 2 „Worum geht es?“ für ärztliche Fächer und Therapie (Gegenstück zum Zahnschema).
 * Jede Leistung ist ein echtes Kästchen, sichtbar als große Kachel. Ab 2 Bereichen stehen Zwischenüberschriften.
 * Ein angekreuzter Anlass, der nach Patientenwahl oder Alter nicht mehr passt, verschwindet nicht still:
 * Er bleibt als Kachel stehen, mit Satz und [Entfernen].
 */
export function AnlassPicker({
  spec,
  custom,
  value,
  onChange,
  person,
  hinweis,
  erkannt = [],
}: {
  /** Kurzer Satz unter der Auswahl: danach erscheinen alle Möglichkeiten mit Preis (lib/proposals.ts auswahlHinweis). */
  hinweis?: string;
  /** Geschlecht und Alter (factors.age) des Patienten: Angebote, die nicht passen, werden nicht angeboten. */
  person?: { geschlecht?: string | null; alter?: number | null };
  spec: Specialty | null;
  custom: CustomOffer[];
  value: string[];
  onChange: (v: string[]) => void;
  /** Aus „Diktieren oder tippen“ erkannt, noch nicht angekreuzt: gestrichelter Rand und Etikett „erkannt“. */
  erkannt?: string[];
}) {
  const ft = useAppText();
  const filterId = useId();
  const [filter, setFilter] = useState("");
  const toggle = (id: string, on: boolean) => onChange(on ? [...value, id] : value.filter((x) => x !== id));

  const ausFach: Kachel[] = (spec?.anlaesse ?? []).flatMap((a: Anlass) => {
    const passt = !person || passtZuPerson(a, person);
    return passt || value.includes(a.id) ? [{ id: a.id, label: a.label, bereich: a.bereich ?? null, nurAufWunsch: !!a.nurAufWunsch, passt }] : [];
  });
  const eigene: Kachel[] = custom.map((c) => ({ id: `${CUSTOM_PREFIX}${c.id}`, label: c.name, bereich: null, nurAufWunsch: false, passt: true }));
  const alle = [...ausFach, ...eigene];

  if (alle.length === 0) {
    return (
      <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-800" data-testid="anlass-picker">
        <p>Für Ihr Fachgebiet sind noch keine Leistungen hinterlegt.</p>
        <Link href="/settings/fachgebiet" className="btn-secondary mt-3 inline-flex min-h-[44px] items-center">Leistungen anlegen</Link>
      </div>
    );
  }

  const mitFilter = alle.length >= FILTER_AB;
  const such = filter.trim().toLowerCase();
  const sichtbar = (k: Kachel) => !such || value.includes(k.id) || k.label.toLowerCase().includes(such) || (k.bereich ?? "").toLowerCase().includes(such);
  const bereiche = [...new Set(ausFach.map((k) => k.bereich).filter((b): b is string => !!b))];
  // Zwischenüberschriften nur, wenn sie wirklich gruppieren: ab 2 Bereichen und mindestens ein Bereich mit 2 Leistungen.
  // Hat jede Leistung ihren eigenen Bereich, stünde sonst über jeder Kachel eine Überschrift.
  const gruppiert = bereiche.length >= 2 && bereiche.some((b) => ausFach.filter((k) => k.bereich === b).length >= 2);
  const gruppen: { titel: string | null; kacheln: Kachel[] }[] =
    gruppiert
      ? [...bereiche.map((b) => ({ titel: b, kacheln: ausFach.filter((k) => k.bereich === b) })), { titel: null, kacheln: ausFach.filter((k) => !k.bereich) }]
      : [{ titel: null, kacheln: ausFach }];
  if (eigene.length) gruppen.push({ titel: "Eigene Leistungen", kacheln: eigene });
  const gezeigt = gruppen.map((g) => ({ ...g, kacheln: g.kacheln.filter(sichtbar) })).filter((g) => g.kacheln.length);

  const kachel = (k: Kachel) => {
    const an = value.includes(k.id);
    const istErkannt = !an && erkannt.includes(k.id);
    const rand = an
      ? "border border-brand-600 ring-1 ring-inset ring-brand-600"
      : istErkannt
        ? "border border-dashed border-slate-600"
        : "border border-slate-300 hover:border-slate-500";
    return (
      <div key={k.id} className={`rounded-xl ${k.passt ? "bg-white" : "bg-slate-50"} ${rand}`}>
        <label className="flex min-h-[56px] cursor-pointer items-start gap-3 p-3 text-sm text-slate-800 has-[:disabled]:cursor-default has-[:disabled]:text-slate-500">
          <input type="checkbox" className="mt-px !h-[22px] !w-[22px]" checked={an} onChange={(e) => toggle(k.id, e.target.checked)} />
          <span className="min-w-0 flex-1 leading-snug">
            <span className={an ? "font-semibold text-slate-900" : ""}>{k.label}</span>
            {(k.nurAufWunsch || istErkannt) && (
              <span className="mt-1 flex flex-wrap gap-1.5">
                {k.nurAufWunsch && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{ft("nur auf ausdrücklichen Wunsch des Patienten")}</span>}
                {istErkannt && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">erkannt</span>}
              </span>
            )}
            {!k.passt && <span className="mt-1 block text-[12.5px] text-slate-700">Passt nicht zu dieser Person (Geschlecht oder Alter). Trotzdem im Vorschlag.</span>}
          </span>
        </label>
        {!k.passt && (
          <div className="px-3 pb-3 pl-[46px]">
            <button type="button" className="btn-secondary min-h-[44px]" onClick={() => toggle(k.id, false)} aria-label={`${k.label} entfernen`}>Entfernen</button>
          </div>
        )}
      </div>
    );
  };

  return (
    <fieldset className="min-w-0 space-y-3" data-testid="anlass-picker">
      <legend className="sr-only">Worum geht es?</legend>
      {mitFilter && (
        <div className="max-w-sm">
          <label className="label" htmlFor={filterId}>Leistung suchen</label>
          <input id={filterId} type="search" className="input min-h-[44px] text-base sm:text-sm" placeholder="z. B. Check-up" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </div>
      )}
      {gezeigt.length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700" role="status">Keine Leistung passt zu „{filter.trim()}“.</p>}
      {gezeigt.map((g, i) => (
        <div key={g.titel ?? `ohne-${i}`} className="space-y-2">
          {g.titel && <h3 className="text-sm font-semibold text-slate-900">{g.titel}</h3>}
          <div className="grid gap-2 sm:grid-cols-2">{g.kacheln.map(kachel)}</div>
        </div>
      ))}
      {hinweis && <p className="text-[12.5px] text-slate-600" data-testid="auswahl-hinweis">{hinweis}</p>}
    </fieldset>
  );
}
