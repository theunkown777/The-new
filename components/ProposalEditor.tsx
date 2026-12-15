"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BefundDiktat } from "@/components/BefundDiktat";
import { favoritenFuerFach, type Favorit } from "@/lib/favoriten";
import { AnlassPicker } from "@/components/AnlassPicker";
import { AnlassStichworte } from "@/components/AnlassStichworte";
import { DENTAL_ID, bietetKasse, isDental, isTherapie, istZahnVorschlag, specialty } from "@/lib/specialties";
import { fachWoerter } from "@/lib/fachprofile";
import type { DiktatResult } from "@/lib/befundDiktat";
import {
  ABGEWAEHLT,
  FINDINGS,
  GLOBAL_FINDINGS,
  LOWER_TEETH,
  PROPOSAL_STATUS_LABELS,
  UPPER_TEETH,
  ageFromBirthDate,
  aufpreisGegenBasis,
  aufpreisText,
  auswahlHinweis,
  buildLetter,
  buildProposal,
  chosenOption,
  defaultZuschussJahr,
  FESTZUSCHUSS_SAETZE,
  isZahnersatz,
  istFreiwillig,
  showsJahresvergleich,
  tageBisStichtag,
  vergleicheJahre,
  formatEuro,
  LEER_MEDIZIN,
  LEER_ZAHN,
  money,
  typeLabelOf,
  summarize,
  erstattungSatz,
  type FindingCode,
  type GlobalCode,
  type PatientFactors,
  type Prices,
  type ProposalInput,
  type MedInput,
  type ZuschussJahr,
  festzuschuss2027Amtlich,
  festzuschussSaetzeText,
} from "@/lib/proposals";
import { PatientAuswahl } from "@/components/PatientAuswahl";
import { NutzenQuelleLink } from "@/components/NutzenQuelleLink";
import { SchrittKarte } from "@/components/vorschlag/SchrittKarte";
import { SummenLeiste } from "@/components/vorschlag/SummenLeiste";
import {
  entwurfInhalt,
  fokusVersatz,
  leerMoeglichkeiten,
  leisteStand,
  netzFehler,
  schritteFertig,
  schrittUnter,
  serverFehler,
  speicherHindernis,
  type SpeicherFehler,
} from "@/lib/vorschlagLeiste";

import { useAppText } from "@/components/FachKontext";
type EntwurfDaten = { patientId: string; kuerzel: string; factors: PatientFactors; teeth: Partial<Record<string, FindingCode>>; globals: Partial<Record<GlobalCode, boolean>>; anlaesse: string[]; choices: Record<string, string> };

type PatientOption = {
  id: string;
  firstName: string;
  lastName: string;
  insuranceType: string | null;
  birthDate: string | null;
  geschlecht?: string | null;
};

export type ExistingProposal = {
  id: string;
  patientId: string;
  status: string;
  input: ProposalInput;
  choices: Record<string, string>;
  /** Wahl, die der Patient über seinen Link zurückgemeldet hat. */
  patientChoices?: Record<string, string>;
  /** Wahl, die der Patient im Portal unterschrieben hat (geht vor). */
  agreedChoices?: Record<string, string>;
  patientFirstName?: string;
};

function defaultFactors(p: PatientOption | undefined): PatientFactors {
  return {
    age: p ? ageFromBirthDate(p.birthDate) : null,
    insurance: p?.insuranceType === "PKV" ? "PKV" : "GKV",
    bonusYears: 0,
    haertefall: false,
    // 0 = „unbekannt“: Eine Erstattung steht nur dabei, wenn der Satz bekannt ist (F2).
    erstattungProzent: 0,
    zuschussJahr: defaultZuschussJahr(),
  };
}

export function ProposalEditor({
  patients,
  initialPatientId,
  initialGlobals,
  ausModell = [],
  prices,
  practiceName,
  existing,
  savedHrefPrefix = "/proposals/",
  compact = false,
  onChange,
  fach: practiceFach,
  med: practiceMed,
  schnell,
  favoriten: favoritenStart = [],
}: {
  /** Schnellvorschlag ohne Akte: statt eines Patienten nur ein Kürzel (kein Name, kein Geburtsdatum). */
  schnell?: { vorschlag: string };
  /** Gespeicherte Kombinationen der Praxis für neue Vorschläge. */
  favoriten?: Favorit[];
  patients: PatientOption[];
  initialPatientId?: string;
  /** Allgemeine Befunde aus der Anamnese (z. B. Raucher), nur für neue Vorschläge. */
  initialGlobals?: GlobalCode[];
  /** Im Anatomie-Modell markierte Stellen des Patienten (nur neue Vorschläge): Zähne mit Befund füllen das Zahnschema vor. */
  ausModell?: { name: string; notiz: string; zahn: number | null; befund: string | null }[];
  prices: Prices;
  practiceName: string;
  existing?: ExistingProposal;
  /** Ziel nach dem ersten Speichern; im Praxissoftware-Fenster bleibt der Nutzer unter /embed. */
  savedHrefPrefix?: string;
  /** Im Abschluss-Schritt: ohne eigene Speichern-Knöpfe und Schreiben-Reiter, gespeichert wird gemeinsam. */
  compact?: boolean;
  onChange?: (input: ProposalInput, choices: Record<string, string>) => void;
  /** Fachgebiet der Praxis für neue Vorschläge; ohne Angabe neutral ("andere"), nie Zahnmedizin. */
  fach?: string;
  /** Preise und eigene Leistungen einer Arztpraxis. */
  med?: MedInput;
}) {
  const ft = useAppText();
  const router = useRouter();
  const [patientId, setPatientId] = useState(existing?.patientId ?? initialPatientId ?? "");
  const patient = patients.find((p) => p.id === patientId);
  const [factors, setFactors] = useState<PatientFactors>(existing?.input.patient ?? defaultFactors(patient));
  const modellZaehne = existing ? [] : ausModell.filter((m) => m.zahn != null);
  const [teeth, setTeeth] = useState<Partial<Record<string, FindingCode>>>(
    existing?.input.teeth ?? Object.fromEntries(modellZaehne.filter((m) => m.befund && m.befund in FINDINGS).map((m) => [String(m.zahn), m.befund as FindingCode])),
  );
  const [globals, setGlobals] = useState<Partial<Record<GlobalCode, boolean>>>(
    existing?.input.globals ?? Object.fromEntries((initialGlobals ?? []).map((k) => [k, true])),
  );
  const [choices, setChoices] = useState<Record<string, string>>(existing?.choices ?? {});
  // Gespeicherte Vorschläge: ohne fach ein Zahnvorschlag (istZahnVorschlag). Neue Vorschläge: das Fach der Praxis.
  const fach = existing ? existing.input.fach : practiceFach || "andere";
  const dental = existing ? istZahnVorschlag(fach) : isDental(fach);
  const spec = specialty(fach);
  const w = fachWoerter(fach);
  const medData = existing?.input.med ?? practiceMed ?? {};
  const [anlaesse, setAnlaesse] = useState<string[]>(existing?.input.anlaesse ?? []);
  const [selected, setSelected] = useState<number>(modellZaehne[0]?.zahn ?? 16);
  const [tab, setTab] = useState<"praxis" | "patient">("praxis");
  const [saving, setSaving] = useState(false);
  // Meldungen zum Speichern stehen in der Leiste unten (role="alert"), nie still.
  const [fehler, setFehler] = useState<SpeicherFehler | null>(null);
  const [copied, setCopied] = useState(false);
  const [kopierFehler, setKopierFehler] = useState(false);
  // Zeitpunkt, zu dem der Entwurf zuletzt wirklich im Speicher dieses Tabs gelandet ist.
  const [gesichertUm, setGesichertUm] = useState<number | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const leisteRef = useRef<HTMLElement>(null);
  // „Nochmal versuchen“ nach einem Netzfehler wiederholt genau den letzten Versuch.
  const nochmalRef = useRef<(() => void) | null>(null);
  const [kuerzel, setKuerzel] = useState(schnell?.vorschlag ?? "");
  // „Patient schaut mit“: ruhige Ansicht für das Gespräch, ohne Praxiszahlen und ohne Eingabefelder.
  const [gespraech, setGespraech] = useState(false);
  const [favoriten, setFavoriten] = useState<Favorit[]>(favoritenStart);
  const [favName, setFavName] = useState<string | null>(null);
  const [favMeldung, setFavMeldung] = useState<string | null>(null);
  const [entwurf, setEntwurf] = useState<{ zeit: number; daten: EntwurfDaten } | null>(null);

  const status = existing?.status ?? "ENTWURF";
  const locked = status === "ANGENOMMEN" || status === "ABGELEHNT";

  const input: ProposalInput = dental
    ? { teeth, globals, patient: factors }
    : { teeth: {}, globals: {}, patient: factors, fach, anlaesse, med: medData };
  const items = useMemo(() => buildProposal(input, prices), [teeth, globals, factors, prices, anlaesse]); // eslint-disable-line react-hooks/exhaustive-deps
  const summary = summarize(items, choices, factors);
  const privat = factors.insurance === "PKV";
  // Hinweis unter der Befund- bzw. Anlass-Auswahl: danach erscheinen alle Möglichkeiten mit Preis, die Kassen- bzw. Basisleistung zuerst.
  const hinweisAuswahl = auswahlHinweis({ pkv: privat, kasse: dental || bietetKasse(fach) });
  // Aufpreis gegenüber der Kassen- bzw. Basisleistung: dieselbe Regel wie im Schreiben und in der Patientenansicht.
  const aufpreisCtx = { zahn: dental, alle: items };
  const satz = erstattungSatz(factors);
  const erstattungLabel = `${privat ? "PKV-Tarif erstattet" : "Zusatzversicherung erstattet"}: ${satz ? `${satz} %` : "unbekannt"}`;
  const patientName = patient ? `${patient.firstName} ${patient.lastName}` : "";
  const letter = buildLetter({ items, choices, patient: factors, patientName, practiceName, date: new Date(), fach });
  const jv = vergleicheJahre(items, choices, factors);
  const jahr: ZuschussJahr = factors.zuschussJahr ?? defaultZuschussJahr();
  const zeigeVergleich = factors.insurance === "GKV" && !factors.haertefall;
  const tage = tageBisStichtag();
  const pct = (y: ZuschussJahr) => `${Math.round(FESTZUSCHUSS_SAETZE[y][factors.bonusYears] * 100)} %`;

  useEffect(() => {
    onChange?.(input, choices);
  }, [teeth, globals, factors, choices, anlaesse]); // eslint-disable-line react-hooks/exhaustive-deps

  // Entwurf speichert sich selbst (nur neue Vorschläge, nur in diesem Tab): Klingelt das Telefon, geht nichts verloren.
  const entwurfKey = !existing && !compact ? `sorrida:entwurf:${schnell ? "schnell" : "neu"}:${fach}` : null;
  const hatInhalt = Object.keys(teeth).length > 0 || anlaesse.length > 0;
  useEffect(() => {
    if (!entwurfKey) return;
    try {
      const roh = JSON.parse(window.sessionStorage.getItem(entwurfKey) ?? "null");
      if (roh && typeof roh.zeit === "number" && Date.now() - roh.zeit < 12 * 3600e3 && roh.daten) setEntwurf(roh);
    } catch { /* kein Entwurf */ }
  }, [entwurfKey]);
  useEffect(() => {
    if (!entwurfKey || entwurf) return;
    const t = setTimeout(() => {
      try {
        if (hatInhalt) {
          const zeit = Date.now();
          window.sessionStorage.setItem(entwurfKey, JSON.stringify({ zeit, daten: { patientId, kuerzel, factors, teeth, globals, anlaesse, choices } satisfies EntwurfDaten }));
          setGesichertUm(zeit);
        } else {
          window.sessionStorage.removeItem(entwurfKey);
          setGesichertUm(null);
        }
      } catch { setGesichertUm(null); /* Speicher voll oder gesperrt */ }
    }, 500);
    return () => clearTimeout(t);
  }, [entwurfKey, entwurf, hatInhalt, patientId, kuerzel, factors, teeth, globals, anlaesse, choices]);
  function entwurfUebernehmen() {
    if (!entwurf) return;
    const d = entwurf.daten;
    if (d.patientId && patients.some((p) => p.id === d.patientId)) setPatientId(d.patientId);
    if (schnell && d.kuerzel) setKuerzel(d.kuerzel);
    setFactors(d.factors); setTeeth(d.teeth ?? {}); setGlobals(d.globals ?? {}); setAnlaesse(d.anlaesse ?? []); setChoices(d.choices ?? {});
    setEntwurf(null);
  }
  function entwurfVerwerfen() {
    if (entwurfKey) try { window.sessionStorage.removeItem(entwurfKey); } catch { /* egal */ }
    setEntwurf(null);
  }

  // Favoriten: häufige Kombinationen mit einem Klick übernehmen bzw. die aktuelle Auswahl speichern.
  const favoritFach = dental ? DENTAL_ID : fach || "andere";
  const meineFavoriten = favoritenFuerFach(favoriten, favoritFach);
  function favoritAnwenden(f: Favorit) {
    if (dental) {
      setTeeth(f.teeth as Partial<Record<string, FindingCode>>);
      setGlobals(Object.fromEntries(f.globals.map((k) => [k, true])));
    } else setAnlaesse(f.anlaesse);
    setChoices(f.choices);
    setFavMeldung(`„${f.name}“ übernommen. Bitte prüfen und anpassen.`);
  }
  async function favoritSpeichern() {
    const name = (favName ?? "").trim();
    if (name.length < 2) return setFavMeldung("Bitte einen Namen mit mindestens 2 Zeichen eingeben.");
    const res = await fetch("/api/praxis/vorschlag-favoriten", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, fach: favoritFach, teeth: dental ? teeth : {}, globals: dental ? Object.entries(globals).filter(([, v]) => v).map(([k]) => k) : [], anlaesse: dental ? [] : anlaesse, choices }),
    }).catch(() => null);
    const d = await res?.json().catch(() => null);
    if (!res?.ok) return setFavMeldung(d?.error ?? "Der Favorit konnte nicht gespeichert werden.");
    setFavoriten(d.favoriten); setFavName(null); setFavMeldung(`„${name}“ gespeichert.`);
  }
  async function favoritLoeschen(id: string) {
    const res = await fetch("/api/praxis/vorschlag-favoriten", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }).catch(() => null);
    const d = await res?.json().catch(() => null);
    if (res?.ok) { setFavoriten(d.favoriten); setFavMeldung(null); }
  }

  function changePatient(id: string) {
    setPatientId(id);
    setFactors(defaultFactors(patients.find((p) => p.id === id)));
  }
  function setFinding(n: number, f: string) {
    setTeeth((t) => {
      const next = { ...t };
      if (f) next[String(n)] = f as FindingCode;
      else delete next[String(n)];
      return next;
    });
  }

  function applyDiktat(r: DiktatResult) {
    setTeeth((t) => {
      const next = { ...t };
      for (const [n, c] of Object.entries(r.teeth)) {
        if (c === "ok") delete next[n];
        else if (c) next[n] = c;
      }
      return next;
    });
    if (r.globals.length) setGlobals((g) => ({ ...g, ...Object.fromEntries(r.globals.map((k) => [k, true])) }));
    const first = Object.keys(r.teeth).map(Number)[0];
    if (first) setSelected(first);
  }

  // Wahl des Patienten (unterschrieben geht vor Rückmeldung), nur für Positionen, die es im Vorschlag gibt.
  const patientWahl = (() => {
    const w = existing?.agreedChoices ?? existing?.patientChoices;
    if (!w) return null;
    const gueltig = Object.fromEntries(
      Object.entries(w).filter(([k, v]) => items.some((it) => it.key === k && (v === ABGEWAEHLT || it.options.some((o) => o.id === v)))),
    );
    return Object.keys(gueltig).length ? gueltig : null;
  })();
  const wahlUnterschrieben = !!existing?.agreedChoices;
  const wahlWeichtAb = !!patientWahl && Object.entries(patientWahl).some(([k, v]) => (chosenOption(items.find((it) => it.key === k)!, choices)?.id ?? ABGEWAEHLT) !== v);
  const wahlText = patientWahl
    ? Object.entries(patientWahl)
        .map(([k, v]) => {
          const it = items.find((x) => x.key === k)!;
          return v === ABGEWAEHLT ? `${it.where}: ${it.title} nicht gewünscht` : `${it.where}: ${it.options.find((o) => o.id === v)?.name ?? v}`;
        })
        .join(" · ")
    : "";

  const leerHinweis = dental ? LEER_ZAHN : LEER_MEDIZIN;
  const ohneAkte = !!schnell && !existing;
  const kasseDa = dental || bietetKasse(fach);
  const fertig = schritteFertig({ schnell: ohneAkte, kuerzel, patientId, eintraege: dental ? Object.keys(teeth).length + Object.values(globals).filter(Boolean).length : anlaesse.length });
  const unterArgs = { dental, schnell: ohneAkte, gewaehlt: !!existing || fertig[1], privat, kasse: kasseDa, mitPerson: w.mitPerson, person: w.person };
  const stand = leisteStand(items, choices, dental);
  const zeitText = (t: number) => new Date(t).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });

  // Eine Meldung, die auf ein fehlendes Feld zeigt, verschwindet, sobald sich dort etwas ändert.
  useEffect(() => {
    setFehler((f) => (f?.ziel ? null : f));
  }, [patientId, kuerzel, teeth, globals, anlaesse]);

  // Fokus nie unter der Leiste: Liegt das fokussierte Element unter ihrer Oberkante, rückt die Seite nach.
  useEffect(() => {
    const root = editorRef.current;
    if (!root) return;
    const nachfuehren = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      requestAnimationFrame(() => {
        const leiste = leisteRef.current;
        if (!el || !leiste || !leiste.offsetHeight || leiste.contains(el)) return;
        const d = fokusVersatz(el.getBoundingClientRect().bottom, leiste.getBoundingClientRect().top);
        if (d > 0) window.scrollBy({ top: d });
      });
    };
    root.addEventListener("focusin", nachfuehren);
    return () => root.removeEventListener("focusin", nachfuehren);
  }, []);

  /** Zum fehlenden Schritt springen: Suchfeld bzw. Kürzel, erster Zahn bzw. erste Kachel. */
  function hinfuehren(ziel: "schritt-1" | "schritt-2") {
    requestAnimationFrame(() => {
      const karte = document.getElementById(ziel);
      if (!karte) return;
      const el = karte.querySelector<HTMLElement>(
        ziel === "schritt-1"
          ? '#proposal-kuerzel, [data-testid="proposal-patient-suche"], #proposal-patient'
          : '[data-testid="zahnschema-oben"] button, [data-testid="anlass-picker"] input[type="checkbox"], input:not([disabled]), button:not([disabled])',
      );
      karte.scrollIntoView({ block: "start" });
      el?.focus({ preventScroll: true });
    });
  }

  async function save(nextStatus?: string, choicesOverride?: Record<string, string>) {
    if (saving) return;
    const hindernis = speicherHindernis({ schnell: ohneAkte, kuerzel, patientId, locked, eintraege: items.length, leerText: leerHinweis });
    if (hindernis) {
      setFehler(hindernis);
      if (hindernis.ziel) hinfuehren(hindernis.ziel);
      return;
    }
    setSaving(true);
    setFehler(null);
    const wer = ohneAkte ? { schnell: { kuerzel: kuerzel.trim() } } : { patientId };
    const body = locked ? { status: nextStatus } : { ...wer, input, choices: choicesOverride ?? choices, status: nextStatus ?? status };
    let res: Response;
    try {
      res = await fetch(existing ? `/api/proposals/${existing.id}` : "/api/proposals", {
        method: existing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch {
      // Keine Verbindung: Der Knopf ist sofort wieder frei, „Nochmal versuchen“ wiederholt genau diesen Schritt.
      setSaving(false);
      nochmalRef.current = () => void save(nextStatus, choicesOverride);
      setFehler(netzFehler(gesichertUm != null));
      return;
    }
    let data: { error?: string; proposal?: { id: string } } | null = null;
    try { data = await res.json(); } catch { data = null; }
    setSaving(false);
    if (!res.ok || (!existing && !data?.proposal?.id)) {
      setFehler(serverFehler(data?.error));
      return;
    }
    // Übernommene Wahl auch in der Ansicht zeigen, nicht erst nach dem Neuladen.
    if (choicesOverride) setChoices(choicesOverride);
    if (entwurfKey) try { window.sessionStorage.removeItem(entwurfKey); setGesichertUm(null); } catch { /* egal */ }
    if (existing) router.refresh();
    // Schnellvorschlag: gleich den QR-Code zeigen, damit der Patient ihn am Stuhl scannen kann.
    else router.push(`${savedHrefPrefix}${data!.proposal!.id}${schnell ? "?qr=1" : ""}`);
  }

  async function copyLetter() {
    try {
      await navigator.clipboard.writeText(letter);
      setKopierFehler(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setKopierFehler(true);
    }
  }

  const tooth = (n: number, lower: boolean) => {
    const f = teeth[String(n)];
    const base = "aspect-[4/5] w-full border text-xs font-medium tabular-nums transition-colors disabled:cursor-default sm:aspect-[3/4] sm:text-[11px]";
    const shape = lower ? "rounded-b-lg rounded-t" : "rounded-t-lg rounded-b";
    const color =
      f === "fehlt"
        ? "border-dashed border-slate-400 bg-slate-100 text-slate-500"
        : f === "fissur"
          ? "border-brand-500 bg-brand-50 text-brand-700"
          : f
            ? "border-amber-500 bg-amber-50 text-amber-800"
            : "border-slate-200 bg-white text-slate-500 hover:border-slate-400";
    return (
      <button
        key={n}
        type="button"
        onClick={() => setSelected(n)}
        aria-pressed={selected === n}
        aria-label={`Zahn ${n}${f ? `, ${FINDINGS[f]}` : ""}`}
        data-aus-modell={modellZaehne.some((m) => m.zahn === n) || undefined}
        className={`${base} ${shape} ${color} ${selected === n ? "ring-2 ring-slate-900 ring-offset-1" : !f && modellZaehne.some((m) => m.zahn === n) ? "ring-2 ring-brand-500" : ""} ${n === 21 || n === 31 ? "ml-1" : ""}`}
      >
        {n}
      </button>
    );
  };

  // Karten im Schritt, die heute noch eigene Karten sind (Diktat, Stichworte, Anlässe): ohne zweiten Rahmen.
  const ruhigerKasten = "[&>.card]:rounded-xl [&>.card]:border-0 [&>.card]:bg-slate-50 [&>.card]:p-4";
  const ohneRahmen = "[&>.card]:border-0 [&>.card]:p-0";

  const entwurfName = (() => {
    if (!entwurf) return null;
    const p = patients.find((x) => x.id === entwurf.daten.patientId);
    return p ? `${p.firstName} ${p.lastName}` : null;
  })();

  // Schritt 1: für wen (Patient aus der Akte oder Kürzel), dazu Versicherung und Zuschüsse.
  const schritt1 = (
    <>
      {ohneAkte ? (
        <div>
          <label className="label" htmlFor="proposal-kuerzel">Kürzel</label>
          <input id="proposal-kuerzel" className="input" maxLength={24} value={kuerzel} onChange={(e) => setKuerzel(e.target.value)} data-testid="schnell-kuerzel" />
          <p className="mt-1 text-xs text-slate-600">Bitte keinen Namen und kein Geburtsdatum eintragen. Das Kürzel hilft Ihnen, den Vorschlag wiederzufinden, z. B. Zimmer und Uhrzeit.</p>
        </div>
      ) : (
        !compact && (
          <div>
            <label className="label" htmlFor="proposal-patient">{w.person}</label>
            <PatientAuswahl id="proposal-patient" patients={patients} value={patientId} disabled={!!existing} onChange={changePatient} leer="Bitte wählen…" />
          </div>
        )
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="proposal-age">Alter</label>
          <input
            id="proposal-age"
            type="number"
            min={0}
            max={120}
            className="input"
            value={factors.age ?? ""}
            onChange={(e) => setFactors({ ...factors, age: e.target.value === "" ? null : Number(e.target.value) })}
          />
        </div>
        <div>
          <label className="label" htmlFor="proposal-insurance">Versicherung</label>
          <select
            id="proposal-insurance"
            className="input"
            value={factors.insurance}
            onChange={(e) => {
              const ins = e.target.value as "GKV" | "PKV";
              setFactors({ ...factors, insurance: ins, erstattungProzent: 0 });
            }}
          >
            <option value="GKV">Gesetzlich</option>
            <option value="PKV">Privat</option>
          </select>
        </div>
      </div>
      {dental && factors.insurance === "GKV" && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="proposal-bonus">Bonusheft</label>
            <select
              id="proposal-bonus"
              className="input"
              value={factors.bonusYears}
              onChange={(e) => setFactors({ ...factors, bonusYears: Number(e.target.value) as 0 | 5 | 10 })}
            >
              <option value={0}>kein Bonus</option>
              {/* Die Sätze hängen am Jahr der Bewilligung (2026: 70/75 %, ab 2027: 60/65 %). */}
              <option value={5}>5 Jahre ({Math.round(FESTZUSCHUSS_SAETZE[jahr][5] * 100)} %)</option>
              <option value={10}>10 Jahre ({Math.round(FESTZUSCHUSS_SAETZE[jahr][10] * 100)} %)</option>
            </select>
          </div>
          <label className="mt-6 flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={factors.haertefall}
              onChange={(e) => setFactors({ ...factors, haertefall: e.target.checked })}
            />
            Härtefall
          </label>
        </div>
      )}
      {dental && factors.insurance === "GKV" && (
        <div>
          <label className="label" htmlFor="proposal-zuschussjahr">Bewilligung des HKP durch die Kasse</label>
          <select
            id="proposal-zuschussjahr"
            className="input"
            value={jahr}
            onChange={(e) => setFactors({ ...factors, zuschussJahr: Number(e.target.value) as ZuschussJahr })}
          >
            <option value={2026}>bis 31.12.2026 ({festzuschussSaetzeText(2026, "/")})</option>
            <option value={2027}>ab 1.1.2027 ({festzuschussSaetzeText(2027, "/")})</option>
          </select>
        </div>
      )}
      <div>
        <label className="label" htmlFor="proposal-erstattung">
          {erstattungLabel}
        </label>
        <input
          id="proposal-erstattung"
          type="range"
          min={0}
          max={100}
          step={10}
          className="w-full accent-brand-600"
          value={factors.erstattungProzent}
          aria-valuetext={erstattungLabel}
          onChange={(e) => setFactors({ ...factors, erstattungProzent: Number(e.target.value) })}
        />
        <p className="mt-1 text-xs text-slate-600" data-testid="erstattung-hinweis">
          Nur eintragen, wenn der Satz bekannt ist. Schreiben und Einverständnis nennen zuerst den Betrag, den die Praxis berechnet. Eine Erstattung steht nur als „falls“ dabei.
        </p>
        {existing && !locked && factors.insurance === "PKV" && existing.input.patient.erstattungProzent === 80 && factors.erstattungProzent === 80 && (
          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="erstattung-alt-80">
            Bei älteren Vorschlägen stand hier automatisch 80 %. Wenn der Tarif nicht bekannt ist, bitte auf „unbekannt“ schieben und speichern.
          </p>
        )}
      </div>
    </>
  );

  const ausModellKasten = !existing && ausModell.length > 0 && (
    <div className="rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800" data-testid="aus-modell">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Im Modell markiert</p>
      <ul className="mt-2 space-y-1.5">
        {ausModell.map((m) => (
          <li key={m.name} className="flex flex-wrap items-baseline gap-x-2">
            {dental && m.zahn != null ? (
              <button type="button" className="text-left font-medium underline" onClick={() => setSelected(m.zahn!)} data-testid="aus-modell-zahn">{m.name}</button>
            ) : (
              <span className="font-medium">{m.name}</span>
            )}
            {dental && m.zahn != null && (
              <span className="text-xs">{teeth[String(m.zahn)] ? `Befund: ${FINDINGS[teeth[String(m.zahn)]!]}` : "noch kein Befund gewählt"}</span>
            )}
            {m.notiz && <span className="text-brand-800/80">„{m.notiz}“</span>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-brand-800/80">
        {dental
          ? "Zähne mit Befund sind schon im Zahnschema eingetragen. Zähne ohne Befund sind dunkelrot umrandet: antippen und den Befund wählen."
          : ft(`Diese Stellen hat die Praxis im Modell ${w.fuerPerson} markiert. Wählen Sie unten den passenden Anlass.`)}
      </p>
    </div>
  );

  const favoritenKasten = !existing && !compact && (
    <div className="space-y-3 border-t border-slate-200 pt-4" data-testid="favoriten">
      <h3 className="font-medium text-slate-900">Favoriten</h3>
      {meineFavoriten.length === 0 ? (
        <p className="text-xs text-slate-600">Speichern Sie häufige Kombinationen. Beim nächsten Mal genügt ein Klick.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {meineFavoriten.map((f) => (
            <li key={f.id} className="flex items-center overflow-hidden rounded-full border border-slate-200 bg-white text-sm">
              <button type="button" className="px-3 py-1 hover:bg-slate-50" onClick={() => favoritAnwenden(f)} data-testid="favorit-anwenden">{f.name}</button>
              <button type="button" className="border-l border-slate-200 px-2 py-1 text-slate-500 hover:bg-slate-50 hover:text-red-700" aria-label={`Favorit ${f.name} löschen`} onClick={() => favoritLoeschen(f.id)}>×</button>
            </li>
          ))}
        </ul>
      )}
      {favName === null ? (
        <button type="button" className="btn-secondary !py-1 text-xs" disabled={!hatInhalt} onClick={() => { setFavName(""); setFavMeldung(null); }} data-testid="favorit-neu">Aktuelle Auswahl als Favorit speichern</button>
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[10rem] flex-1">
            <label className="label" htmlFor="favorit-name">Name des Favoriten</label>
            <input id="favorit-name" className="input" maxLength={60} value={favName} onChange={(e) => setFavName(e.target.value)} placeholder="z. B. Check-up mit Labor" data-testid="favorit-name" />
          </div>
          {/* Auf der Seite gibt es genau einen Hauptknopf: das Speichern des Vorschlags in der Leiste. */}
          <button type="button" className="btn-secondary" onClick={favoritSpeichern} data-testid="favorit-speichern">Speichern</button>
          <button type="button" className="btn-secondary" onClick={() => setFavName(null)}>Abbrechen</button>
        </div>
      )}
      {favMeldung && <p className="text-xs text-slate-600" role="status" data-testid="favorit-meldung">{favMeldung}</p>}
    </div>
  );

  // Schritt 2: Zähne und Befunde bzw. Anlässe.
  const schritt2 = dental ? (
    <>
      {ausModellKasten}
      <div className={ruhigerKasten}><BefundDiktat onApply={applyDiktat} /></div>
      {Object.keys(teeth).length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">Zahn antippen, dann darunter den Befund wählen.</p>}
      <div className="space-y-3">
        <h3 className="font-medium text-slate-900">Zahnschema (FDI)</h3>
        {/* Handy: je Kiefer zwei Reihen (erst die rechte, dann die linke Seite), damit jeder Zahn groß genug zum Antippen ist */}
        <div className="hidden justify-between text-[11px] text-slate-500 sm:flex"><span>rechts</span><span>Oberkiefer</span><span>links</span></div>
        <p className="text-xs text-slate-500 sm:hidden">Oberkiefer: erste Reihe rechte Seite (18–11), zweite Reihe linke Seite (21–28)</p>
        <div className="grid grid-cols-8 gap-1 sm:grid-cols-[repeat(16,minmax(0,1fr))] sm:gap-0.5" data-testid="zahnschema-oben">{UPPER_TEETH.map((n) => tooth(n, false))}</div>
        <p className="pt-1 text-xs text-slate-500 sm:hidden">Unterkiefer: erste Reihe rechte Seite (48–41), zweite Reihe linke Seite (31–38)</p>
        <div className="grid grid-cols-8 gap-1 sm:grid-cols-[repeat(16,minmax(0,1fr))] sm:gap-0.5" data-testid="zahnschema-unten">{LOWER_TEETH.map((n) => tooth(n, true))}</div>
        <div className="hidden justify-between text-[11px] text-slate-500 sm:flex"><span>rechts</span><span>Unterkiefer</span><span>links</span></div>
        <div className="rounded-lg bg-slate-50 p-3">
          <label className="label" htmlFor="proposal-finding">Befund an Zahn {selected}</label>
          <select
            id="proposal-finding"
            className="input"
            value={teeth[String(selected)] ?? ""}
            onChange={(e) => setFinding(selected, e.target.value)}
          >
            <option value="">Kein Befund</option>
            {Object.entries(FINDINGS).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-500" data-testid="auswahl-hinweis">{hinweisAuswahl}</p>
        </div>
      </div>

      <div className="space-y-2 border-t border-slate-200 pt-4">
        <h3 className="mb-1 font-medium text-slate-900">Allgemeiner Befund</h3>
        <p className="text-xs text-slate-500" data-testid="auswahl-hinweis">{hinweisAuswahl}</p>
        {!existing && initialGlobals && initialGlobals.length > 0 && (
          <p className="text-xs text-slate-500" data-testid="globals-from-anamnesis">Aus der Anamnese übernommen, bitte prüfen.</p>
        )}
        {(Object.entries(GLOBAL_FINDINGS) as [GlobalCode, string][]).map(([k, l]) => (
          <label key={k} className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={!!globals[k]}
              onChange={(e) => setGlobals({ ...globals, [k]: e.target.checked })}
            />
            {l}
          </label>
        ))}
      </div>
      {favoritenKasten}
    </>
  ) : (
    <>
      {ausModellKasten}
      <div className={ruhigerKasten}>
        <AnlassStichworte spec={spec} custom={medData.custom ?? []} fach={fach} value={anlaesse} onChange={setAnlaesse} patientId={patientId || null} person={patient ? { geschlecht: patient.geschlecht ?? null, alter: ageFromBirthDate(patient.birthDate) } : undefined} />
      </div>
      {anlaesse.length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">Noch nichts angekreuzt. Mehrere Anlässe sind möglich.</p>}
      <div className={ohneRahmen}>
        <AnlassPicker spec={spec} custom={medData.custom ?? []} value={anlaesse} onChange={setAnlaesse} hinweis={hinweisAuswahl} person={patient ? { geschlecht: patient.geschlecht ?? null, alter: ageFromBirthDate(patient.birthDate) } : undefined} />
      </div>
      {favoritenKasten}
    </>
  );

  // Gesprächsansicht: große Summen oben, für den Patienten.
  const gespraechSummen = privat ? (
    // PKV: zuerst der Betrag, den die Praxis berechnet; eine Erstattung nur als „falls“ (F2).
    <div className="grid gap-3 sm:grid-cols-2" data-testid="gespraech-summen">
      <div className="rounded-2xl bg-white px-5 py-4 ring-1 ring-slate-200">
        <p className="text-sm text-slate-600">Gesamtbetrag, den Ihnen die Praxis berechnet</p>
        <p className="mt-1 font-display text-4xl tabular-nums text-slate-900">{formatEuro(summary.eigen)}</p>
      </div>
      <div className="rounded-2xl bg-papier-2 px-5 py-4">
        <p className="text-sm text-tinte">Erstattung Ihrer Versicherung</p>
        {satz ? (
          <>
            <p className="mt-1 font-display text-4xl tabular-nums text-slate-900">ca. {formatEuro(summary.erstattet)}</p>
            <p className="mt-1 text-xs text-slate-700">Falls Ihr Tarif {satz} % erstattet. Bitte vorher bei Ihrer Versicherung nachfragen.</p>
          </>
        ) : (
          <p className="mt-1 text-sm text-slate-700">Hängt von Ihrem Tarif ab. Bitte vorher bei Ihrer Versicherung nachfragen.</p>
        )}
      </div>
    </div>
  ) : (
    <div className="grid gap-3 sm:grid-cols-2" data-testid="gespraech-summen">
      <div className="rounded-2xl bg-salbei-50 px-5 py-4">
        <p className="text-sm text-salbei-800">Das übernimmt Ihre Krankenkasse</p>
        <p className="mt-1 font-display text-4xl tabular-nums text-slate-900">{formatEuro(summary.kasse)}</p>
      </div>
      <div className="rounded-2xl bg-white px-5 py-4 ring-1 ring-slate-200">
        <p className="text-sm text-slate-600">Ihr Eigenanteil bei dieser Auswahl</p>
        <p className="mt-1 font-display text-4xl tabular-nums text-slate-900">{formatEuro(summary.eigen)}</p>
        {satz && summary.erstattet > 0.5 && (
          <p className="mt-1 text-xs text-slate-600">Falls Ihre Zusatzversicherung {satz} % erstattet: ca. {formatEuro(summary.erstattet)} zurück.</p>
        )}
      </div>
    </div>
  );

  // Schritt 3: alle Möglichkeiten mit Preis.
  const schritt3 = (
    <>
      {gespraech && gespraechSummen}

      {zeigeVergleich && jv.betroffen && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-medium text-slate-900">Festzuschuss sinkt zum 1.1.2027</h3>
            {showsJahresvergleich() && !gespraech && (
              <span className="rounded-full bg-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                {tage === 0 ? "Heute letzter Tag" : `Noch ${tage} Tage`} für Bewilligung zu den alten Sätzen
              </span>
            )}
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className={`rounded-lg bg-white p-3 ${jahr === 2026 ? "ring-2 ring-brand-600" : ""}`}>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Bewilligt bis 31.12.2026</p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">{formatEuro(jv.netto2026)}</p>
              <p className="text-xs text-slate-500">Festzuschuss nach Befund, {pct(2026)}</p>
            </div>
            <div className={`rounded-lg bg-white p-3 ${jahr === 2027 ? "ring-2 ring-brand-600" : ""}`}>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Bewilligt ab 1.1.2027</p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">{formatEuro(jv.netto2027)}</p>
              <p className="text-xs text-slate-500">Festzuschuss nach Befund, {pct(2027)}{festzuschuss2027Amtlich() ? "" : "; Beträge 2027 voraussichtlich"}</p>
            </div>
            <div className="rounded-lg bg-white p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Mehrkosten {w.fuerPerson}</p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-red-700">+{formatEuro(jv.mehrkosten)}</p>
              <p className="text-xs text-slate-500">bei der gewählten Versorgung</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-600">
            Maßgeblich ist das Bewilligungsdatum der Krankenkasse, nicht der Behandlungstermin. Härtefälle
            erhalten weiter den doppelten Festzuschuss.{" "}
            {festzuschuss2027Amtlich()
              ? "Gerechnet wird mit den Festzuschüssen je Befund ab 1.1.2026 und ab 1.1.2027 (GKV-Spitzenverband)."
              : "Gerechnet wird mit den Festzuschüssen je Befund ab 1.1.2026 (GKV-Spitzenverband); die Beträge für 2027 sind noch nicht veröffentlicht, die Werte für 2027 deshalb voraussichtlich."}{" "}
            Grundlage der Kürzung: GKV-Beitragssatzstabilisierungsgesetz.
          </p>
        </div>
      )}

      {!compact && !gespraech && <div className="flex gap-1 border-b border-slate-200" role="tablist">
        {(["praxis", "patient"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${tab === t ? "border-brand-600 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-700"}`}
          >
            {t === "praxis" ? ft("Praxisansicht") : `Schreiben an ${w.person}`}
          </button>
        ))}
      </div>}

      {tab === "praxis" || gespraech ? (
        items.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">{leerMoeglichkeiten({ privat, kasse: kasseDa })}</p>
        ) : (
          items.map((item) => {
            const chosen = chosenOption(item, choices);
            return (
              <section key={item.key} className={`card space-y-3 p-4 ${gespraech ? "text-base" : ""}`}>
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-xs font-medium text-white">{item.where}</span>
                  <h3 className="font-medium text-slate-900">{item.title}</h3>
                  {item.zusatz && <span className="text-xs text-slate-500" data-testid="zusatz-hinweis">Zusatz zur Kassenleistung, nur auf Wunsch: anklicken, wenn besprochen</span>}
                </div>
                {item.options.length > 0 && (
                  <div className={`grid gap-2 sm:grid-cols-2 ${gespraech ? "xl:grid-cols-3" : ""}`}>
                    {item.options.map((o) => {
                      const m = money(o, factors);
                      const active = chosen?.id === o.id;
                      const aufpreis = aufpreisGegenBasis(item, o, factors, aufpreisCtx);
                      return (
                        <button
                          key={o.id}
                          type="button"
                          disabled={locked}
                          aria-pressed={active}
                          onClick={() =>
                            // Freiwilliger Punkt (Zusatz oder ohne Kassen- bzw. Basisleistung): erneutes Anklicken nimmt ihn wieder heraus.
                            setChoices(istFreiwillig(item) && active ? { ...choices, [item.key]: ABGEWAEHLT } : { ...choices, [item.key]: o.id })
                          }
                          className={`flex flex-col gap-2 rounded-lg border p-3 text-left text-sm transition-colors disabled:cursor-default ${active ? "border-brand-600 bg-brand-50" : "border-slate-200 bg-white hover:border-slate-400"}`}
                        >
                          <span className="flex flex-wrap items-center justify-between gap-1">
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${o.type === "kasse" || o.type === "regel" ? "border-green-600 text-green-700" : "border-slate-300 text-slate-500"}`}
                            >
                              {typeLabelOf(o, factors.insurance)}
                            </span>
                            {o.id === item.recommended && !gespraech && (
                              <span className="text-[11px] font-semibold text-slate-500">Vorauswahl</span>
                            )}
                          </span>
                          <span className="font-medium text-slate-900">{o.name}</span>
                          <ul className="list-disc pl-4 text-xs text-slate-500">
                            {o.benefits.map((b) => <li key={b}>{b}</li>)}
                          </ul>
                          {o.befunde && factors.insurance === "GKV" && (
                            <span className="text-xs text-green-800" data-testid="festzuschuss-befund">
                              Festzuschuss Befund {o.befunde.filter((b, i, a) => a.indexOf(b) === i).map((b) => (o.befunde!.filter((x) => x === b).length > 1 ? `${o.befunde!.filter((x) => x === b).length}× ${b}` : b)).join(" + ")}: {m.kasse.toLocaleString("de-DE", { style: "currency", currency: "EUR" })}
                            </span>
                          )}
                          {o.hinweis && <span className="text-xs text-green-800">{factors.insurance === "PKV" ? "" : "Kasse: "}{o.hinweis}</span>}
                          {o.nutzen && !gespraech && (
                            <span className="text-xs text-amber-800">
                              {o.nutzenVonPraxis ? ft("Hinweis der Praxis") : "Nutzen"}: {o.nutzen}
                              <NutzenQuelleLink quelle={o.nutzenQuelle} link={false} />
                            </span>
                          )}
                          <span className={`mt-auto flex justify-between border-t border-dashed border-slate-200 pt-2 text-slate-500 ${gespraech ? "text-sm" : "text-xs"}`}>
                            {privat ? "Gesamtbetrag" : gespraech ? "Ihr Eigenanteil" : "Eigenanteil"}
                            <b className="tabular-nums text-slate-900">{formatEuro(m.eigen)}</b>
                          </span>
                          {aufpreis && (
                            <span className={`text-slate-800 ${gespraech ? "text-sm" : "text-xs"}`} data-testid="aufpreis">{aufpreisText(aufpreis)}</span>
                          )}
                          {o.einordnung && <span className="text-xs text-slate-500" data-testid="einordnung">{o.einordnung}</span>}
                          {zeigeVergleich && isZahnersatz(o) && (
                            <span className="flex justify-between text-xs text-red-700">
                              {jahr === 2026 ? "Ab 2027" : "Bis 31.12.2026"}
                              <span className="tabular-nums">
                                {formatEuro(money(o, factors, jahr === 2026 ? 2027 : 2026).eigen)}
                              </span>
                            </span>
                          )}
                          {!gespraech && (
                          <span className="flex justify-between text-xs text-slate-500">
                            Volumen <span className="tabular-nums">{formatEuro(m.total)}</span>
                          </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
                {!gespraech && (item.notes.length > 0 || item.excluded.length > 0) && (
                  <ul className="space-y-1 text-sm">
                    {item.notes.map((n) => (
                      <li key={n.text} className={n.kind === "warn" ? "text-amber-800" : "text-slate-700"}>
                        {n.kind === "warn" ? "⚠ " : "• "}
                        {n.text}
                      </li>
                    ))}
                    {item.excluded.map((x) => (
                      <li key={x} className="text-slate-500">○ Ohne Möglichkeit mit Preis: {x}</li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })
        )
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={copyLetter} className="btn-secondary">
              {copied ? "Kopiert" : "Text kopieren"}
            </button>
            <span className="text-xs text-slate-500">
              {ft("Für E-Mail, Patienten-Link oder Ausdruck. Gespeichert wird der Text beim Sichern des Vorschlags.")}
            </span>
          </div>
          {kopierFehler && <p className="text-sm text-red-700" role="alert">Kopieren nicht möglich. Bitte den Text manuell markieren.</p>}
          <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-slate-800">{letter}</pre>
        </div>
      )}

      {gespraech && <p className="text-sm text-slate-600">{ft("Die Beträge sind Schätzungen. Verbindlich sind der Kostenplan und die Vereinbarung Ihrer Praxis.")}</p>}
      <p className={gespraech ? "hidden" : "text-xs text-slate-500"}>
        {dental
          ? ft("Beträge sind Schätzungen aus der Preisliste Ihrer Praxis (Einstellungen → Vorschlagspreise). Vorausgewählt ist immer die Kassen- bzw. Regelleistung. Was Sie mit Ihrer Patientin oder Ihrem Patienten vormerken, wählen Sie selbst; die fachliche Entscheidung trifft die behandelnde Person. HKP und Mehrkostenvereinbarung erstellen Sie wie gewohnt in Ihrer Praxissoftware.")
          : `Beträge sind Schätzungen nach Ihrer Preisliste (Einstellungen → Fachgebiet und Leistungen). ${bietetKasse(fach) ? "Vorausgewählt ist immer die Kassenleistung. " : ""}Was Sie im Gespräch vormerken, wählen Sie selbst; die fachliche Entscheidung trifft die behandelnde Person. ${isTherapie(spec) ? `Selbstzahlerleistungen vereinbaren Sie ${w.vorAbschluss} schriftlich.` : "Die schriftliche IGeL-Vereinbarung schließen Sie vor der Leistung."}`}
      </p>

      {!compact && !gespraech && patientWahl && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${wahlWeichtAb && !locked ? "border-amber-300 bg-amber-50 text-amber-950" : "border-emerald-200 bg-emerald-50 text-emerald-950"}`}
          data-testid="patient-wahl"
        >
          <p className="font-semibold">
            {existing?.patientFirstName ?? w.derPerson} hat {wahlUnterschrieben ? "digital bestätigt" : "gewählt"}:
          </p>
          <p className="mt-0.5">{wahlText}</p>
          {!locked && wahlWeichtAb && (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <span className="text-xs">Ihre Planung oben weicht davon ab.</span>
              <button type="button" className="btn-secondary !py-1 text-xs" onClick={() => setChoices((c) => ({ ...c, ...patientWahl }))} data-testid="wahl-uebernehmen">
                Wahl {w.desPerson} übernehmen
              </button>
            </div>
          )}
          {!locked && !wahlWeichtAb && <p className="mt-1 text-xs">Ihre Planung entspricht dieser Wahl.</p>}
          {locked && wahlWeichtAb && <p className="mt-1 text-xs">Festgehalten ist eine andere Wahl. Für die Wahl {w.desPerson} bitte einen neuen Vorschlag anlegen.</p>}
        </div>
      )}

      {compact && (
        // Im Abschluss: keine Leiste, die Summe steht als einfache Zeile am Ende.
        <p className="border-t border-slate-200 pt-3 text-sm text-slate-700" data-testid="compact-summe">
          {privat ? "Gesamtbetrag, den die Praxis berechnet" : `${w.person} zahlt selbst`}:{" "}
          <b className="tabular-nums text-slate-900">{items.length ? formatEuro(summary.eigen) : "–"}</b>
        </p>
      )}
    </>
  );

  // Status bestehender Vorschläge: neben dem Speichern, aber ohne zweiten Hauptknopf.
  const statusKnoepfe = existing && !compact && !gespraech && (
    <div className="flex flex-wrap gap-2" data-testid="status-knoepfe">
      {(["BESPROCHEN", "ANGENOMMEN", "ABGELEHNT"] as const)
        .filter((s) => s !== status)
        .map((s) =>
          s === "ANGENOMMEN" && !locked && wahlWeichtAb && patientWahl ? (
            <span key={s} className="contents">
              <button type="button" aria-disabled={saving || undefined} onClick={() => save(s, { ...choices, ...patientWahl })} className="btn-secondary min-h-[44px]" data-testid="annehmen-patientenwahl">
                Wahl {w.desPerson} annehmen
              </button>
              <button type="button" aria-disabled={saving || undefined} onClick={() => save(s)} className="btn-secondary min-h-[44px]">
                Mit Ihrer Planung annehmen
              </button>
            </span>
          ) : (
            <button key={s} type="button" aria-disabled={saving || undefined} onClick={() => save(s)} className="btn-secondary min-h-[44px]">
              Als „{PROPOSAL_STATUS_LABELS[s]}“ markieren
            </button>
          ),
        )}
    </div>
  );

  const zweiSpalten = !gespraech;

  return (
    <div ref={editorRef} className="vorschlag-editor space-y-6">
      {locked && (
        <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">
          Dieser Vorschlag ist abgeschlossen ({PROPOSAL_STATUS_LABELS[status]}) und dient als
          Aufklärungsnachweis. Befund und Wahl sind nicht mehr änderbar, nur der Status.
        </p>
      )}

      {entwurf && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-800" data-testid="entwurf-hinweis">
          <span className="min-w-0 flex-[1_1_16rem]">
            Es gibt einen angefangenen Vorschlag von {zeitText(entwurf.zeit)} Uhr{" "}
            {entwurfInhalt({
              dental,
              zaehne: Object.keys(entwurf.daten.teeth ?? {}).length,
              anlaesse: (entwurf.daten.anlaesse ?? []).length,
              name: entwurfName,
              kuerzel: schnell ? entwurf.daten.kuerzel || null : null,
              person: w.person,
            })}.
          </span>
          <button type="button" className="btn-secondary min-h-[44px]" onClick={entwurfUebernehmen} data-testid="entwurf-uebernehmen">Weiterarbeiten</button>
          <button type="button" className="btn-secondary min-h-[44px]" onClick={entwurfVerwerfen} data-testid="entwurf-verwerfen">Verwerfen</button>
        </div>
      )}
      {!compact && (
        <div className={`flex flex-wrap items-center justify-between gap-3 ${gespraech ? "rounded-xl bg-[#F5F2EE] px-4 py-3" : ""}`}>
          <p className="text-sm text-slate-600">
            {gespraech ? ft("Ansicht für das Gespräch: Praxiszahlen und Eingabefelder sind ausgeblendet.") : ft(`Drehen Sie den Bildschirm ${w.zurPerson}? Dann blendet diese Ansicht alles aus, was nur die Praxis betrifft.`)}
          </p>
          <button type="button" className={gespraech ? "btn-primary" : "btn-secondary"} aria-pressed={gespraech} onClick={() => setGespraech((g) => !g)} data-testid="gespraech-schalter" data-hilfe="vorschlag-gespraech">
            {gespraech ? ft("Zurück zur Praxisansicht") : `${w.person} schaut mit`}
          </button>
        </div>
      )}

      {/* Bis 1279 px eine Spalte; ab 1280 links Schritt 1 und 2, rechts Schritt 3. */}
      <div className={zweiSpalten ? "grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]" : "grid gap-6"} data-gespraech={gespraech ? "an" : "aus"}>
        <fieldset disabled={locked} className={gespraech ? "hidden" : "min-w-0 space-y-6"}>
          <SchrittKarte
            id="schritt-1"
            nr={compact ? undefined : 1}
            titel={compact ? "Versicherung und Alter" : "Für wen?"}
            unter={compact ? null : schrittUnter(1, { ...unterArgs, gewaehlt: !!existing || fertig[1] })}
            fertig={!compact && fertig[1]}
          >
            {schritt1}
          </SchrittKarte>
          <SchrittKarte
            id="schritt-2"
            nr={compact ? undefined : 2}
            titel="Worum geht es?"
            unter={schrittUnter(2, unterArgs)}
            fertig={!compact && fertig[2]}
          >
            {schritt2}
          </SchrittKarte>
        </fieldset>

        <div className="min-w-0 space-y-4">
          {gespraech ? (
            <div className="space-y-4">{schritt3}</div>
          ) : (
            <SchrittKarte id="schritt-3" nr={compact ? undefined : 3} titel="Möglichkeiten" unter={schrittUnter(3, unterArgs)}>
              {schritt3}
            </SchrittKarte>
          )}
          {statusKnoepfe}
        </div>
      </div>

      {!compact && !gespraech && (
        <SummenLeiste
          ref={leisteRef}
          summary={summary}
          leer={items.length === 0}
          privat={privat}
          person={w.person}
          stand={stand}
          entwurfGesichert={gesichertUm != null}
          gesichertUm={gesichertUm != null ? zeitText(gesichertUm) : null}
          knopf={locked ? null : { text: existing ? "Änderungen speichern" : "Vorschlag speichern", onClick: () => void save() }}
          speichert={saving}
          fehler={fehler}
          onNochmal={() => nochmalRef.current?.()}
        />
      )}
    </div>
  );
}
