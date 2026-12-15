"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { MicButton } from "@/components/MicButton";
import { useKiHilfen } from "@/components/useKiHilfen";
import type { Specialty } from "@/lib/specialties";
import type { CustomOffer } from "@/lib/proposals";
import { CUSTOM_PREFIX } from "@/lib/medicalProposals";
import { passtZuPerson } from "@/lib/fachprofile";
import { anlassEintraege, erkenneAnlaesse } from "@/lib/anlassErkennung";

/**
 * „Diktieren oder tippen“ für ärztliche Fächer und Therapie: Stichworte aus dem Gespräch tippen oder diktieren.
 * Die Erkennung läuft ohne KI im Browser. Erkannte Anlässe werden in den Kacheln markiert (onErkannt),
 * angekreuzt werden sie erst mit [… erkannte ankreuzen].
 * „Mit KI zuordnen“ gibt es nur, wenn die Praxisleitung die KI-Hilfen eingeschaltet hat.
 */
export function AnlassStichworte({
  spec,
  custom,
  fach,
  value,
  onChange,
  person,
  patientId,
  onErkannt,
}: {
  spec: Specialty | null;
  custom: CustomOffer[];
  fach?: string | null;
  value: string[];
  onChange: (v: string[]) => void;
  person?: { geschlecht?: string | null; alter?: number | null };
  patientId?: string | null;
  /** Erkannte, noch nicht angekreuzte Anlässe: Die Kacheln zeigen sie gestrichelt mit „erkannt“. */
  onErkannt?: (ids: string[]) => void;
}) {
  const feldId = useId();
  const ki = useKiHilfen();
  const [text, setText] = useState("");
  const [kiIds, setKiIds] = useState<string[] | null>(null);
  const [kiGewaehlt, setKiGewaehlt] = useState<string[]>([]);
  const [kiLaeuft, setKiLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const meldungRef = useRef<HTMLParagraphElement>(null);

  const liste = useMemo(
    () => anlassEintraege((spec?.anlaesse ?? []).filter((a) => !person || passtZuPerson(a, person)), custom, CUSTOM_PREFIX),
    [spec, custom, person?.geschlecht, person?.alter], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const ergebnis = useMemo(() => erkenneAnlaesse(text, liste, { fach }), [text, liste, fach]);
  const erkannt = ergebnis.erkannt;
  const offenErkannt = erkannt.map((e) => e.id).filter((id) => !value.includes(id));
  const erkanntSchluessel = offenErkannt.join("|");
  useEffect(() => {
    onErkannt?.(erkanntSchluessel ? erkanntSchluessel.split("|") : []);
  }, [erkanntSchluessel]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onErkannt?.([]), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (meldung) meldungRef.current?.focus();
  }, [meldung]);
  if (liste.length === 0) return null;

  const labelVon = new Map(liste.map((a) => [a.id, a.label]));
  const erkanntIds = new Set(erkannt.map((e) => e.id));
  // Entwurf der KI: nur Anlässe aus der sichtbaren Liste, die die Erkennung ohne KI nicht schon zeigt.
  const nurKi = (kiIds ?? []).filter((id) => labelVon.has(id) && !erkanntIds.has(id));
  const gewaehlt = [...offenErkannt, ...nurKi.filter((id) => kiGewaehlt.includes(id) && !value.includes(id))];

  const leeren = () => { setText(""); setKiIds(null); setKiGewaehlt([]); setFehler(null); };
  const uebernehmen = () => {
    onChange([...new Set([...value, ...gewaehlt])]);
    setMeldung(gewaehlt.length === 1 ? "1 Anlass angekreuzt. Sie können ihn in der Liste wieder abwählen." : `${gewaehlt.length} Anlässe angekreuzt. Sie können sie in der Liste wieder abwählen.`);
    leeren();
  };
  const mitKi = async () => {
    setKiLaeuft(true);
    setFehler(null);
    const res = await fetch("/api/ki/anlass", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, patientId: patientId || null }) }).catch(() => null);
    const d = await res?.json().catch(() => null);
    setKiLaeuft(false);
    if (!res?.ok || !Array.isArray(d?.ids)) return setFehler(d?.error ?? "Die Zuordnung mit KI hat nicht geklappt. Die Erkennung ohne KI steht weiter bereit.");
    setKiIds(d.ids.filter((x: unknown): x is string => typeof x === "string"));
    setKiGewaehlt([]);
  };
  const beispiel = fach === "hausarzt" ? "z. B. Check-up und Reise nach Thailand" : `z. B. ${spec?.anlaesse[0]?.label ?? custom[0]?.name ?? "worum es im Gespräch ging"}`;

  return (
    <div className="space-y-2 rounded-xl bg-slate-50 p-3 sm:p-4" data-testid="anlass-stichworte">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={feldId} className="text-sm font-semibold text-slate-900">Worum ging es im Gespräch?</label>
        <MicButton knapp onTranscript={(t) => { setMeldung(null); setText((prev) => (prev ? `${prev}, ${t}` : t)); }} />
      </div>
      <textarea
        id={feldId}
        className="input min-h-[64px] text-base sm:text-sm"
        placeholder={beispiel}
        value={text}
        maxLength={2000}
        onChange={(e) => { setMeldung(null); setText(e.target.value); setKiIds(null); }}
        data-testid="anlass-stichworte-text"
      />
      {text.trim() && (
        <div className="space-y-2 text-sm" aria-live="polite">
          {erkannt.length > 0 ? (
            <p className="text-slate-800" data-testid="anlass-stichworte-erkannt">
              <span className="font-semibold">Erkannt:</span> {erkannt.map((e) => e.label).join(", ")}.{" "}
              <span className="text-[12.5px] text-slate-600">{offenErkannt.length ? "In der Liste gestrichelt markiert." : "Schon angekreuzt."}</span>
            </p>
          ) : (
            <p className="text-[12.5px] text-slate-600" data-testid="anlass-stichworte-leer">Noch nichts erkannt. Nennen Sie den Anlass mit einem Wort aus der Liste.</p>
          )}
          {ergebnis.verneint.length > 0 && (
            <p className="text-[12.5px] text-slate-600" data-testid="anlass-stichworte-verneint">Nicht vorgeschlagen, weil verneint: {ergebnis.verneint.map((v) => v.label).join(", ")}</p>
          )}
          {kiIds && (
            <fieldset className="rounded-lg border border-amber-200 bg-amber-50 p-2" data-testid="anlass-stichworte-ki-entwurf">
              <legend className="px-1 text-xs font-semibold text-amber-900">Entwurf der KI, bitte prüfen</legend>
              {nurKi.length === 0 ? (
                <p className="text-xs text-amber-900">Die KI hat keinen weiteren Anlass zugeordnet.</p>
              ) : (
                <ul className="space-y-1">
                  {nurKi.map((id) => {
                    const schon = value.includes(id);
                    return (
                      <li key={id}>
                        <label className="flex min-h-[44px] items-start gap-2 py-1 text-slate-800">
                          <input
                            type="checkbox"
                            className="mt-1"
                            disabled={schon}
                            checked={schon || kiGewaehlt.includes(id)}
                            onChange={(ev) => setKiGewaehlt((a) => (ev.target.checked ? [...a, id] : a.filter((x) => x !== id)))}
                            data-testid={`anlass-ki-vorschlag-${id}`}
                          />
                          <span>{labelVon.get(id)}{schon && <span className="block text-xs text-slate-600">ist schon angekreuzt</span>}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </fieldset>
          )}
          {fehler && <p className="text-xs text-red-700" role="alert">{fehler}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary min-h-[44px]" disabled={gewaehlt.length === 0} onClick={uebernehmen} data-testid="anlass-stichworte-uebernehmen">
              {gewaehlt.length === 1 ? "1 erkannten ankreuzen" : gewaehlt.length > 1 ? `${gewaehlt.length} erkannte ankreuzen` : "Erkannte ankreuzen"}
            </button>
            {ki.aktiv && (
              <button type="button" className="btn-secondary min-h-[44px]" disabled={kiLaeuft || text.trim().length < 3} onClick={mitKi} data-testid="anlass-stichworte-ki">
                {kiLaeuft ? "KI ordnet zu …" : "Mit KI zuordnen"}
              </button>
            )}
            <button type="button" className="btn-secondary min-h-[44px]" onClick={leeren} data-testid="anlass-stichworte-leeren">Leeren</button>
          </div>
        </div>
      )}
      {meldung && <p ref={meldungRef} tabIndex={-1} className="text-sm text-slate-800" role="status" data-testid="anlass-stichworte-meldung">{meldung}</p>}
      <p className="text-[12.5px] text-slate-600">
        Sorrida liest Anlässe ohne KI aus dem Text. Bitte keine Namen nennen.
        {ki.aktiv && " „Mit KI zuordnen“ schickt nur diesen Text und die Bezeichnungen Ihrer Anlässe an den KI-Dienst. Das Ergebnis ist ein Entwurf."}
      </p>
    </div>
  );
}
