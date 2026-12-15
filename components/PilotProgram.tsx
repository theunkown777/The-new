"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LEAD_PVS_DENTAL, LEAD_PVS_MEDICAL, LEAD_PVS_THERAPIE } from "@/lib/leads";
import { LEAD_FELDER, leadFehler, type LeadFeld } from "@/lib/leadPruefung";

/** Ein Fach zur Auswahl im Feld „Ihr Fach“. Die Liste baut der Server (lib/specialties.ts gehört nicht ins Browser-Bündel). */
export type PilotFach = { id: string; name: string; art: "zahn" | "arzt" | "therapie" | "andere" };

const GRUPPEN: [PilotFach["art"], string][] = [
  ["zahn", "Zahnmedizin"],
  ["arzt", "Ärztliche Praxen"],
  ["therapie", "Therapie und Gesundheitsberufe"],
];
const BEHANDLER = ["1", "2–3", "4–5", "mehr als 5"];
const PVS_DAZU = ["andere", "weiß nicht"];
const pvsFuer = (art: PilotFach["art"] | undefined): readonly string[] =>
  art === "zahn" ? LEAD_PVS_DENTAL : art === "therapie" ? LEAD_PVS_THERAPIE : LEAD_PVS_MEDICAL;

/** Betreff der E-Mail „Seite an die Praxisleitung schicken“. */
export const TEILEN_BETREFF = "Sorrida: Pilotprogramm für unsere Praxis";

/** id des Eingabefelds je geprüftem Feld; die Fehlerzeile darunter heißt `<id>-fehler`. */
const FELD_ID: Record<LeadFeld, string> = { fach: "p-fach", practiceName: "p-praxis", contactName: "p-name", contact: "p-kontakt", consent: "p-zustimmung" };

function Fehler({ feld, text }: { feld: LeadFeld; text?: string }) {
  if (!text) return null;
  return <p id={`${FELD_ID[feld]}-fehler`} className="mt-1 text-sm text-red-700">{text}</p>;
}

// Neukundengewinnung je Fach: Pilotprogramm mit Anfrageformular. Schickt an
// /api/leads (Honeypot, Rate-Limit, Benachrichtigung an LEAD_NOTIFY_EMAIL).
// Mit `faecher` (nur /hilfe) fragt das Formular zuerst nach dem Fach; Software-Liste und Behandler-Label folgen der Wahl.
export function PilotProgram({
  fach,
  kurz,
  dental = false,
  therapie = false,
  als = "h2",
  faecher,
  fachVorwahl,
  gross = false,
  kontaktEmail,
  gastzugang,
  teilenAdresse,
}: {
  fach: string;
  kurz: string;
  dental?: boolean;
  therapie?: boolean;
  /** h1, wenn die Karte die Seite eröffnet (/hilfe?anliegen=pilot). */
  als?: "h1" | "h2";
  faecher?: PilotFach[];
  /** Vorausgewähltes Fach (nur mit `faecher`), schon vom Server geprüft. */
  fachVorwahl?: string;
  /** „mehr als 5“ Behandelnde vorauswählen (MVZ-Karte der Preise). */
  gross?: boolean;
  /** Adresse für den zweiten Weg, wenn das Senden nicht klappt. */
  kontaktEmail?: string;
  /** Gastzugang /demo für Besucher offen (lib/vorschau.ts gastzugangOffen, vom Server berechnet)? Sonst führt der Link zur Vorschau. */
  gastzugang: boolean;
  /** Adresse, die das Team per E-Mail an die Praxisleitung gibt: Fachseite oder Startseite (lib/betreiber.ts websiteBasis). */
  teilenAdresse: string;
}) {
  const mitFach = !!faecher?.length;
  const [form, setForm] = useState({
    fach: mitFach && fachVorwahl && faecher!.some((f) => f.id === fachVorwahl) ? fachVorwahl : "",
    practiceName: "",
    contactName: "",
    dentists: gross ? "mehr als 5" : "1",
    contact: "",
    pvs: "",
    callbackTime: "egal",
    website: "",
  });
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [sendefehler, setSendefehler] = useState(false);
  const [fehler, setFehler] = useState<Partial<Record<LeadFeld, string>>>({});
  const formRef = useRef<HTMLFormElement>(null);
  const dankeRef = useRef<HTMLDivElement>(null);
  // Der Knopf, auf dem der Fokus lag, verschwindet mit dem Wechsel: Fokus auf den Danke-Kasten bzw. zurück ins Feld „Telefon oder E-Mail“.
  const berichtigt = useRef(false);
  useEffect(() => {
    if (state === "done") dankeRef.current?.focus();
    else if (state === "idle" && berichtigt.current) {
      berichtigt.current = false;
      formRef.current?.querySelector<HTMLElement>("#p-kontakt")?.focus();
    }
  }, [state]);

  const gewaehlt = mitFach ? faecher!.find((f) => f.id === form.fach) : undefined;
  const art: PilotFach["art"] | undefined = mitFach ? gewaehlt?.art : dental ? "zahn" : therapie ? "therapie" : "arzt";
  const pvsList = pvsFuer(art);
  const behandlerLabel = art === "zahn" ? "Behandler" : art === "therapie" ? "Therapeutinnen und Therapeuten" : "Ärztinnen und Ärzte";
  const fachFuerLinks = mitFach ? form.fach : fach;

  const ohneFehler = (k: LeadFeld) => setFehler((f) => (f[k] ? { ...f, [k]: undefined } : f));
  const set = (k: Exclude<keyof typeof form, "fach">) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm({ ...form, [k]: e.target.value });
    if (k === "practiceName" || k === "contactName" || k === "contact") ohneFehler(k);
  };
  function fachWaehlen(e: React.ChangeEvent<HTMLSelectElement>) {
    const neu = faecher!.find((f) => f.id === e.target.value);
    const liste = [...pvsFuer(neu?.art), ...PVS_DAZU];
    setForm({ ...form, fach: e.target.value, pvs: liste.includes(form.pvs) ? form.pvs : "" });
    ohneFehler("fach");
  }
  /** Eigenschaften für ein geprüftes Feld: rote Zeile verknüpft, nur solange es einen Fehler hat. */
  const pruef = (k: LeadFeld) => (fehler[k] ? { "aria-invalid": true as const, "aria-describedby": `${FELD_ID[k]}-fehler` } : {});

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const f = leadFehler({ ...form, consent }, { fachPflicht: mitFach });
    setFehler(f);
    setError("");
    setSendefehler(false);
    const erstes = LEAD_FELDER.find((k) => f[k]);
    if (erstes) {
      formRef.current?.querySelector<HTMLElement>(`#${FELD_ID[erstes]}`)?.focus();
      return;
    }
    setState("sending");
    const { fach: gewaehltesFach, ...rest } = form;
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...rest, pvs: form.pvs || undefined, specialty: mitFach ? gewaehltesFach : fach }),
    }).catch(() => null);
    if (res?.ok) return setState("done");
    const data = res && res.status < 500 ? await res.json().catch(() => null) : null;
    if (data?.error) setError(data.error);
    else setSendefehler(true);
    setState("idle");
  }

  const Titel = als;
  const vorschau = fachFuerLinks && fachFuerLinks !== "andere" ? `/vorschau?fach=${encodeURIComponent(fachFuerLinks)}` : "/vorschau";
  // Sorrida verschickt nichts: Der Link öffnet das eigene E-Mail-Programm, ohne Empfänger.
  const teilen = `mailto:?subject=${encodeURIComponent(TEILEN_BETREFF)}&body=${encodeURIComponent(`Zum Ansehen: ${teilenAdresse}`)}`;

  return (
    <section id="pilot" className={`${als === "h1" ? "" : "mt-14 "}grid scroll-mt-6 gap-8 rounded-3xl bg-white p-6 sm:p-10 lg:grid-cols-2`} data-testid="pilot-program">
      <div className="space-y-4">
        <p className="text-sm font-semibold text-brand-700">{mitFach ? "Pilotprogramm" : `Pilotprogramm ${kurz}`}</p>
        <Titel className="font-display text-4xl text-slate-900">{mitFach ? "Pilotplatz für Ihre Praxis anfragen" : "Wir suchen Pilotpraxen in Ihrem Fach"}</Titel>
        <p className="text-slate-600">
          Sorrida ist neu. Bevor wir es breit anbieten, prüfen wir es mit wenigen Pilotpraxen und schärfen das Regelwerk gemeinsam mit
          Ihnen. Sorrida wird von einer Person entwickelt und betrieben. Im Pilot sprechen Sie direkt mit ihr.
        </p>
        {/* Am Handy steht das Formular unter der ganzen Liste: Sprung direkt zu den Feldern. Ab lg steht es daneben. */}
        {state !== "done" && (
          <a href="#pilot-formular" className="inline-block py-3 text-brand-700 underline lg:hidden" data-testid="pilot-zum-formular">
            Direkt zum Formular <span aria-hidden="true">↓</span>
          </a>
        )}
        <ul className="space-y-2 text-slate-700" data-testid="pilot-punkte">
          <li><b>Erfundene Testdaten:</b> Echte Patientendaten erst ab dem Tag, den Sorrida Ihnen schriftlich bestätigt. Bis dahin arbeiten Pilotpraxen mit erfundenen Testdaten.</li>
          <li><b>Ihr Team:</b> legt erfundene Testpatienten an, erstellt Kosteninformationen und druckt Vereinbarungen, so wie später im Alltag.</li>
          <li><b>Drei Monate kostenlos</b>, Einrichtung kostenlos. Was danach gilt, legen wir Ihnen vor dem Start schriftlich vor.</li>
          <li><b>Persönliche Einrichtung</b> mit Ihren Leistungen und Preisen</li>
          {art !== "therapie" && (
            <li><b>Ihre Praxissoftware:</b> Die Anbindung ist gebaut. Mit einer echten Praxissoftware getestet ist sie noch nicht. Diesen Test machen wir im Pilot mit Ihnen, auch dann mit Testpatienten.</li>
          )}
          <li><b>Im Pilot nutzen Sie:</b> Kosteninformation, Patienten-Link, Vereinbarung, Anamnese und Empfang. Termine und Rechnungen sind im Pilot noch aus.</li>
          <li><b>Ihr Fach-Regelwerk</b> mitgestalten: was Patienten am häufigsten fragen, steht danach im Vorschlag</li>
          <li><b>Ihr Teil:</b> ein 30-Minuten-Gespräch im Monat, in dem Sie sagen, was stört</li>
        </ul>
        <p className="text-slate-600">
          Im ersten Gespräch fragen wir Sie: Was müsste nach drei Monaten passiert sein, damit es sich für Sie lohnt? Daran messen wir den
          Pilot gemeinsam.
        </p>
        <p className="text-sm text-slate-500" data-testid="pilot-team">
          Sie arbeiten im Team einer Praxis und möchten Sorrida vorschlagen? Fragen Sie gern an. Auf Wunsch sprechen wir gemeinsam mit Ihrer
          Praxisleitung.{" "}
          <a href={teilen} className="text-brand-700 underline" data-testid="pilot-teilen">
            Seite an die Praxisleitung schicken
          </a>
        </p>
        <p className="text-sm text-slate-500" data-testid="pilot-demo">
          Lieber erst selbst ansehen?{" "}
          {gastzugang ? (
            <Link href={`/demo?fach=${fach}`} className="text-brand-700 underline">
              Demo-Praxis öffnen
            </Link>
          ) : (
            <Link href={vorschau} className="text-brand-700 underline">
              Vorschau ansehen
            </Link>
          )}
          , ohne Anmeldung. Fragen zum Datenschutz?{" "}
          <Link href="/vertrauen" className="text-brand-700 underline">
            So geht Sorrida mit Daten um
          </Link>
          .
        </p>
      </div>

      {state === "done" ? (
        <div ref={dankeRef} tabIndex={-1} className="self-center rounded-2xl bg-emerald-50 p-6 text-emerald-900 focus:outline-none" role="status" data-testid="pilot-danke">
          <b>Danke, Ihre Anfrage ist angekommen.</b>
          <p className="mt-1 text-sm">
            Wir melden uns in der Regel innerhalb von zwei Werktagen unter <b>{form.contact.trim()}</b>
            {form.callbackTime !== "egal" ? `, wenn möglich ${form.callbackTime}` : ""}.
          </p>
          <p className="mt-1 text-sm">
            Stimmt die Angabe nicht?{" "}
            <button type="button" className="underline" onClick={() => {
                berichtigt.current = true;
                setState("idle");
              }} data-testid="pilot-berichtigen">
              Angaben berichtigen und neu senden
            </button>
          </p>
          <p className="mt-5 font-semibold">So geht es weiter</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            <li>Ein erstes Gespräch: Ihre Praxis, Ihr Ablauf, Ihre Praxissoftware.</li>
            <li>Sie bekommen die Bedingungen für den Pilot schriftlich und das AVV-Muster zum Lesen.</li>
            <li>Wir richten Sorrida mit Ihren Leistungen und Preisen ein, mit erfundenen Testdaten.</li>
          </ol>
          <p className="mt-5 text-sm">
            <b>Bis dahin:</b>{" "}
            <Link href={vorschau} className="font-medium underline">{vorschau === "/vorschau" ? "Vorschau ansehen" : "Vorschau Ihres Fachs ansehen"}</Link>
            {" · "}
            <Link href="/vertrauen" className="font-medium underline">So geht Sorrida mit Daten um</Link>
            {" · "}
            <Link href="/avv" className="font-medium underline">AVV-Muster zum Weitergeben</Link>
          </p>
        </div>
      ) : (
        <form ref={formRef} id="pilot-formular" onSubmit={submit} className="scroll-mt-6 space-y-3" noValidate>
          {mitFach && (
            <div>
              <label className="label" htmlFor="p-fach">Ihr Fach</label>
              <select id="p-fach" className="input" required value={form.fach} onChange={fachWaehlen} {...pruef("fach")}>
                <option value="">bitte wählen</option>
                {GRUPPEN.map(([g, titel]) => {
                  const liste = faecher!.filter((f) => f.art === g);
                  return liste.length ? (
                    <optgroup key={g} label={titel}>
                      {liste.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </optgroup>
                  ) : null;
                })}
                {faecher!.some((f) => f.art === "andere") && <option value="andere">Andere Fachrichtung oder mehrere Fächer</option>}
              </select>
              <Fehler feld="fach" text={fehler.fach} />
            </div>
          )}
          <div>
            <label className="label" htmlFor="p-praxis">Praxis</label>
            <input id="p-praxis" className="input" required value={form.practiceName} onChange={set("practiceName")} placeholder={mitFach ? "z. B. Praxis am Markt" : `z. B. ${kurz} am Markt`} {...pruef("practiceName")} />
            <Fehler feld="practiceName" text={fehler.practiceName} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="p-name">Ihr Name</label>
              <input id="p-name" className="input" required value={form.contactName} onChange={set("contactName")} {...pruef("contactName")} />
              <Fehler feld="contactName" text={fehler.contactName} />
            </div>
            <div>
              <label className="label" htmlFor="p-beh">{behandlerLabel}</label>
              <select id="p-beh" className="input" value={form.dentists} onChange={set("dentists")}>
                {BEHANDLER.map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="p-kontakt">Telefon oder E-Mail</label>
            <input id="p-kontakt" className="input" required value={form.contact} onChange={set("contact")} {...pruef("contact")} />
            <Fehler feld="contact" text={fehler.contact} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="p-pvs">Praxissoftware</label>
              <select id="p-pvs" className="input" value={form.pvs} onChange={set("pvs")}>
                <option value="">bitte wählen</option>
                {[...pvsList, ...PVS_DAZU].map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="p-zeit">Rückruf am besten</label>
              <select id="p-zeit" className="input" value={form.callbackTime} onChange={set("callbackTime")}>
                {["egal", "vormittags", "mittags", "nachmittags"].map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
          </div>
          <div aria-hidden="true" className="absolute -left-[9999px]">
            <label htmlFor="p-web">Website</label>
            <input id="p-web" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
          </div>
          <div>
            <label className="flex items-start gap-2 text-sm text-slate-600">
              <input
                id="p-zustimmung"
                type="checkbox"
                className="mt-1"
                checked={consent}
                onChange={(e) => {
                  setConsent(e.target.checked);
                  ohneFehler("consent");
                }}
                {...pruef("consent")}
              />
              <span>
                Ich bin einverstanden, dass Sorrida meine Angaben speichert, um mich wegen des Pilotprogramms zu kontaktieren (
                <Link href="/datenschutz" className="underline">Datenschutz</Link>).
              </span>
            </label>
            <Fehler feld="consent" text={fehler.consent} />
          </div>
          {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
          {sendefehler && (
            <p className="text-sm text-red-700" role="alert" data-testid="pilot-sendefehler">
              Senden hat nicht geklappt. Bitte versuchen Sie es später noch einmal
              {kontaktEmail ? (
                <>
                  {" "}oder schreiben Sie an <a href={`mailto:${kontaktEmail}`} className="underline">{kontaktEmail}</a>.
                </>
              ) : (
                "."
              )}
            </p>
          )}
          <button className="btn-primary w-full py-3" disabled={state === "sending"}>
            {state === "sending" ? "Wird gesendet …" : "Pilotplatz anfragen"}
          </button>
        </form>
      )}
    </section>
  );
}
