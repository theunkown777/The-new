"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PATIENT_RESPONSE_LABELS, type PatientLinkState } from "@/lib/patientLink";
import { anrede } from "@/lib/ohneAkte";
import { fachText } from "@/lib/fachText";

import { useAppText } from "@/components/FachKontext";
import { VorschlagStandZeile } from "@/components/VorschlagStandZeile";
import type { StandSchritt } from "@/lib/vorschlagStand";
const fmt = (iso: string) =>
  new Date(iso).toLocaleString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/**
 * Stand-Zeile mit dem Zustand des Links: Gesperrt oder abgelaufen steht statt „Link erzeugt“ da (der Stand vom Server
 * weiß nur, dass einmal ein Link erzeugt wurde).
 */
function standAnzeige(stand: StandSchritt[], state: PatientLinkState): StandSchritt[] {
  if (state.active) return stand;
  return stand.map((s) =>
    s.id === "link" && s.erledigt ? { ...s, titel: state.expiresAt ? "Link abgelaufen" : "Link gesperrt", erledigt: false, aus: true } : s,
  );
}

// Patienten-Link erzeugen, als QR zeigen und Rückmeldung des Patienten anzeigen.
export function PatientLinkPanel({
  proposalId,
  state,
  firstName,
  sofort = false,
  stand,
  hauptweg = false,
  imErfolg = false,
}: {
  proposalId: string;
  state: PatientLinkState;
  firstName: string;
  /** Schnellvorschlag: Link und QR-Code gleich nach dem Speichern erzeugen */
  sofort?: boolean;
  /** Stand-Zeile „Gespeichert · Link erzeugt · …“ (lib/vorschlagStand.ts) */
  stand?: StandSchritt[];
  /** Der Link ist der nächste Schritt (nach dem Speichern, oder kein Speicher-Knopf auf der Seite): Hauptknopf. */
  hauptweg?: boolean;
  /** Im Erfolg-Kasten nach dem Speichern: Der Satz darüber erklärt den Link schon, hier steht nur der Hinweis zu den Daten. */
  imErfolg?: boolean;
}) {
  const ft = useAppText();
  const router = useRouter();
  const [link, setLink] = useState<{ url: string; qr: string; fach?: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const kastenRef = useRef<HTMLDivElement>(null);
  const linkRef = useRef<HTMLDivElement>(null);
  const kopierenRef = useRef<HTMLButtonElement>(null);
  const erzeugenRef = useRef<HTMLButtonElement>(null);
  // Nach „Link und QR-Code erzeugen“, „Neuen Link erzeugen“ oder „Link sperren“: Ergebnis ins Bild holen und den Fokus
  // dorthin setzen (der gedrückte Knopf ist währenddessen gesperrt, der Fokus läge sonst auf der Seite). Nach dem
  // Neuladen der Seitendaten (router.refresh) noch einmal, falls sich darüber etwas verschoben hat.
  const nachher = useRef<"link" | "gesperrt" | null>(null);
  useEffect(() => {
    const ziel = nachher.current;
    if (!ziel) return;
    requestAnimationFrame(() => {
      if (ziel === "link") {
        linkRef.current?.scrollIntoView({ block: "start" });
        kopierenRef.current?.focus({ preventScroll: true });
      } else {
        kastenRef.current?.scrollIntoView({ block: "nearest" });
        erzeugenRef.current?.focus({ preventScroll: true });
      }
    });
    // Erledigt, sobald der Stand vom Server dazu passt.
    if ((ziel === "link") === state.active) nachher.current = null;
  }, [link, busy, state.active]);

  async function create() {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/proposals/${proposalId}/share`, { method: "POST" }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const grund = res ? ((await res.json().catch(() => null)) as { error?: string } | null)?.error : undefined;
      setError(grund && res?.status === 400 ? grund : "Link konnte nicht erzeugt werden.");
      return;
    }
    const data = await res.json();
    nachher.current = "link";
    setLink({ url: data.url, qr: data.qr, fach: data.fach });
    router.refresh();
  }

  // Schnellvorschlag: einmal von selbst erzeugen, damit der QR-Code sofort am Stuhl gescannt werden kann.
  const erzeugt = useRef(false);
  useEffect(() => {
    if (!sofort || erzeugt.current) return;
    erzeugt.current = true;
    create();
  }, [sofort]); // eslint-disable-line react-hooks/exhaustive-deps

  async function revoke() {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/proposals/${proposalId}/share`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    // Nicht verschlucken: Ist das Sperren fehlgeschlagen, gilt der Link weiter.
    if (!res?.ok) {
      setError("Der Link konnte nicht gesperrt werden. Er gilt noch. Bitte noch einmal versuchen.");
      return;
    }
    nachher.current = "gesperrt";
    setLink(null);
    router.refresh();
  }

  async function copy() {
    if (!link) return;
    await navigator.clipboard.writeText(link.url).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const smsText = link
    ? `${anrede("Guten Tag", firstName)}, ${fachText(ft("hier ist Ihr Behandlungsvorschlag mit allen Optionen und Kosten"), link.fach)}: ${link.url}`
    : "";

  return (
    // overflow-anchor: none: Erscheint der QR-Code, wächst der Kasten nach unten, statt Link und QR-Code über das Fenster zu schieben.
    <div ref={kastenRef} id="patient-link" className="card scroll-mt-6 space-y-3 [overflow-anchor:none]" data-testid="patient-link-panel" data-hilfe="vorschlag-patientenlink">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-medium text-slate-900">{ft("Patienten-Link")}</h2>
        {state.active && state.expiresAt && (
          <span className="text-xs text-slate-500">aktiv bis {new Date(state.expiresAt).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })}</span>
        )}
      </div>
      <p className="text-sm text-slate-600">
        {imErfolg
          ? "Der Link enthält keine Patientendaten und läuft nach 30 Tagen ab."
          : ft("Der Patient sieht seine Optionen mit Eigenanteil auf dem Handy, kann selbst vergleichen und meldet sich mit einem Tipp zurück. Der Link enthält keine Patientendaten und läuft nach 30 Tagen ab.")}
      </p>
      {stand && <VorschlagStandZeile schritte={standAnzeige(stand, state)} />}

      {state.response && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900" data-testid="patient-response">
          <strong>
            {firstName} {PATIENT_RESPONSE_LABELS[state.response] ?? state.response}
          </strong>
          {state.respondedAt && <span className="text-emerald-800"> · {fmt(state.respondedAt)}</span>}
          {state.choiceLabels.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {state.choiceLabels.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          )}
          {state.wantsInstallments && <p className="mt-1 font-medium">Interesse an Ratenzahlung</p>}
          {state.note && <p className="mt-1 italic">„{state.note}“</p>}
        </div>
      )}
      {state.active && !state.response && (
        <p className="text-sm text-slate-600">
          {state.viewedAt ? ft(`Vom Patienten geöffnet am ${fmt(state.viewedAt)}, noch keine Rückmeldung.`) : "Noch nicht geöffnet."}
        </p>
      )}

      {link && (
        <div ref={linkRef} className="flex scroll-mt-4 flex-col gap-4 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={link.qr} alt={ft("QR-Code zum Patienten-Link")} width={220} height={220} className="h-[220px] w-[220px] shrink-0 self-center sm:self-auto" />
          <div className="min-w-0 space-y-2 text-sm">
            <p className="text-slate-600">Am Empfang zeigen oder abfotografieren lassen. Der Link wird nur jetzt angezeigt.</p>
            <code className="block break-all rounded bg-slate-100 p-2 text-xs" data-testid="patient-link-url">
              {link.url}
            </code>
            <div className="flex flex-wrap gap-2">
              <button ref={kopierenRef} type="button" className="btn btn-secondary min-h-[44px]" onClick={copy}>
                {copied ? "Kopiert" : "Link kopieren"}
              </button>
              <a className="btn btn-secondary inline-flex min-h-[44px] items-center" href={`mailto:?subject=${encodeURIComponent(fachText(ft("Ihr Behandlungsvorschlag"), link.fach))}&body=${encodeURIComponent(smsText)}`}>
                Per E-Mail
              </a>
              <a className="btn btn-secondary inline-flex min-h-[44px] items-center" href={`sms:?&body=${encodeURIComponent(smsText)}`}>
                Per SMS
              </a>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button
          ref={erzeugenRef}
          type="button"
          className={`btn ${hauptweg && !state.active ? "btn-primary" : "btn-secondary"} min-h-[44px]`}
          onClick={create}
          disabled={busy}
          aria-describedby={state.active ? "patient-link-neu-hinweis" : undefined}
        >
          {state.active ? "Neuen Link erzeugen" : "Link und QR-Code erzeugen"}
        </button>
        {/* app/api/proposals/[id]/share/route.ts: Ein neuer Link ersetzt den alten. */}
        {state.active && (
          <span id="patient-link-neu-hinweis" className="text-[12.5px] text-slate-600" data-testid="patient-link-neu-hinweis">
            Der bisherige Link gilt dann nicht mehr.
          </span>
        )}
        {state.active && (
          <button type="button" className="btn btn-secondary min-h-[44px]" onClick={revoke} disabled={busy}>
            Link sperren
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-red-700" data-testid="patient-link-fehler">{error}</p>}
    </div>
  );
}
