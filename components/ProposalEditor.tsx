"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PatientLinkPanel } from "@/components/PatientLinkPanel";
import { ErgebnisGespraech } from "@/components/vorschlag/ErgebnisGespraech";
import type { PatientLinkState } from "@/lib/patientLink";
import {
  gespeichertSatz,
  gespeichertTitel,
  gespeichertZiel,
  gespraechTitel,
  patientWahlGueltig,
  wahlWeichtAb as weichtAbVon,
  zielHatLinkKasten,
  type StandSchritt,
} from "@/lib/vorschlagStand";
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
  PROPOSAL_STATUS_LABELS,
  ageFromBirthDate,
  auswahlHinweis,
  chosenOption,
  isZahnersatz,
  buildLetter,
  buildProposal,
  defaultZuschussJahr,
  tageBisStichtag,
  vergleicheJahre,
  wort2027,
  formatEuro,
  LEER_MEDIZIN,
  LEER_ZAHN,
  summarize,
  PLUS_ZUZAHLUNG,
  summeOhneZuzahlung,
  zuzahlungHinweisText,
  zuzahlungLage,
  zuzahlungSummeText,
  erstattungSatz,
  type FindingCode,
  type GlobalCode,
  type PatientFactors,
  type Prices,
  type ProposalInput,
  type MedInput,
  type ZuschussJahr,
} from "@/lib/proposals";
import { SchrittPatient } from "@/components/vorschlag/SchrittPatient";
import { faktorenNachWechsel } from "@/lib/patientAuswahl";
import { SchrittKarte } from "@/components/vorschlag/SchrittKarte";
import { SummenLeiste } from "@/components/vorschlag/SummenLeiste";
import { Zahnschema } from "@/components/vorschlag/Zahnschema";
import { BefundWahl, Eingetragen, GanzerMund } from "@/components/vorschlag/BefundWahl";
import { AusModell } from "@/components/vorschlag/AusModell";
import { Favoriten } from "@/components/vorschlag/Favoriten";
import { Punkt } from "@/components/vorschlag/Punkt";
import { FristZeile } from "@/components/vorschlag/FristZeile";
import { ZuzahlungZeile } from "@/components/vorschlag/ZuzahlungZeile";
import {
  alteWahlBehalten,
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
import { zahnReihenfolge } from "@/lib/dentalFindings";

/**
 * Wohin der Fokus in Schritt 2 geht: zuerst der Zahn im Tab-Weg des Schemas, sonst die erste Kachel, erst danach irgendein Feld.
 * Die Ziele werden nacheinander gesucht: querySelector mit einer Komma-Liste nähme das erste passende Element der Seite,
 * und das wäre der Knopf [Diktieren oder tippen] im Kopf von Schritt 2.
 */
function ersterInSchritt2(karte: HTMLElement | null): HTMLElement | null {
  if (!karte) return null;
  return (
    karte.querySelector<HTMLElement>("[data-zahn-fokus]") ??
    karte.querySelector<HTMLElement>('[data-testid="anlass-picker"] input[type="checkbox"]:not([disabled])') ??
    karte.querySelector<HTMLElement>("input:not([disabled]), button:not([disabled])")
  );
}

type EntwurfDaten = { patientId: string; kuerzel: string; factors: PatientFactors; teeth: Partial<Record<string, FindingCode>>; globals: Partial<Record<GlobalCode, boolean>>; anlaesse: string[]; anzahl?: Record<string, number>; choices: Record<string, string> };

/** Eingaben von Schritt 2 und die Wahl: Stand vor und nach Diktat oder Favorit (für [Rückgängig]). */
type Stand = { teeth: Partial<Record<string, FindingCode>>; globals: Partial<Record<GlobalCode, boolean>>; anlaesse: string[]; anzahl: Record<string, number>; choices: Record<string, string> };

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
  /** Das gespeicherte Schreiben nennt Punkte, die noch nicht entschieden waren (lib/vorschlagLeiste.ts schreibenMitOffenenPunkten). */
  offenGespeichert?: boolean;
  /** Schnellvorschlag ohne Akte: Es gibt keinen Namen (Gespräch „Ihr Vorschlag“, nach dem Speichern „den QR-Code zeigen“). */
  ohneAkte?: boolean;
};

/** Link-Kasten eines gespeicherten Vorschlags (components/PatientLinkPanel.tsx), vom Server vorbereitet. */
export type LinkKastenDaten = {
  state: PatientLinkState;
  /** Schnellvorschlag (?qr=1): Link und QR-Code gleich erzeugen. */
  sofort: boolean;
  stand: StandSchritt[];
  /** Hinweis auf Lese-Links für Vertrauenspersonen (lib/leseLink.ts), sonst null. */
  vermerk?: string | null;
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
  suche = false,
  linkKasten,
  gespeichert = false,
}: {
  /** Gespeicherter Vorschlag: Link-Kasten und „Ergebnis des Gesprächs“ stellt der Editor selbst, damit er sie ordnen kann. */
  linkKasten?: LinkKastenDaten;
  /** Gleich nach dem ersten Speichern (?gespeichert=1): Erfolg und Link oben, der Editor zugeklappt darunter. */
  gespeichert?: boolean;
  /** Neuer Vorschlag mit der Liste der Praxis: Schritt 1 sucht nach Name oder Geburtsdatum, mit „Neu anlegen“ und „Ohne Akte weiter“. */
  suche?: boolean;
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
  /** Im Abschluss-Schritt: ohne eigene Speichern-Knöpfe und ohne Brief-Kasten, gespeichert wird gemeinsam. */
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
  // Alte, gespeicherte Vorschläge behalten ihre Wahl: Wo früher still die erste Möglichkeit zählte, wird sie eingetragen,
  // damit die Summe bleibt, die der Patient gesehen hat. Nennt das gespeicherte Schreiben schon offene Punkte, galt beim
  // Speichern die neue Regel; dann bleibt die Wahl, wie sie ist. Neue Vorschläge: nichts still gewählt.
  const [choices, setChoices] = useState<Record<string, string>>(() => {
    if (!existing) return {};
    if (existing.offenGespeichert) return existing.choices;
    const e = existing.input;
    const start: ProposalInput = istZahnVorschlag(e.fach)
      ? { teeth: e.teeth, globals: e.globals, patient: e.patient }
      : { teeth: {}, globals: {}, patient: e.patient, fach: e.fach, anlaesse: e.anlaesse ?? [], anzahl: e.anzahl, med: e.med ?? practiceMed ?? {} };
    return alteWahlBehalten(buildProposal(start, prices), existing.choices);
  });
  // Gespeicherte Vorschläge: ohne fach ein Zahnvorschlag (istZahnVorschlag). Neue Vorschläge: das Fach der Praxis.
  const fach = existing ? existing.input.fach : practiceFach || "andere";
  const dental = existing ? istZahnVorschlag(fach) : isDental(fach);
  const spec = specialty(fach);
  const w = fachWoerter(fach);
  const medData = existing?.input.med ?? practiceMed ?? {};
  const [anlaesse, setAnlaesse] = useState<string[]>(existing?.input.anlaesse ?? []);
  // Therapie-Fächer: Zahl der Behandlungen auf der Verordnung je Anlass, wo die Praxis sie eingetragen hat. Wird ein Anlass
  // abgewählt und wieder angekreuzt, ist seine Zahl noch da; gespeichert wird sie nur für angekreuzte (anzahlGewaehlt).
  const [anzahl, setAnzahl] = useState<Record<string, number>>(existing?.input.anzahl ?? {});
  const anzahlGewaehlt = Object.fromEntries(Object.entries(anzahl).filter(([a]) => anlaesse.includes(a)));
  // Vorgewählt ist nur ein Zahn aus dem Modell bzw. der erste schon eingetragene Zahn, sonst keiner: Ein Befund kommt
  // erst nach dem ersten Tipp auf einen Zahn (sonst setzt ein schneller Tipp leicht einen Befund an einem nie gewählten Zahn).
  const [selected, setSelected] = useState<number | null>(
    modellZaehne[0]?.zahn ?? zahnReihenfolge(Object.keys(existing?.input.teeth ?? {}))[0] ?? null,
  );
  // Befund-Wahl zugeklappt (nur die Zeile „Zahn 46: Entzündeter Nerv [Ändern]“): nach einem Tipp auf einen Befund, und bei
  // einem gespeicherten Vorschlag, dessen erster Zahn schon einen Befund hat. Ein Tipp auf einen Zahn öffnet sie wieder.
  const [befundZu, setBefundZu] = useState(() => {
    const t = existing?.input.teeth ?? {};
    const erster = zahnReihenfolge(Object.keys(t))[0];
    return !modellZaehne.length && erster != null && !!t[String(erster)];
  });
  /** Zahn wählen (Zahnschema, ‹ ›, „Eingetragen“, „Im Modell markiert“): Die Befund-Wahl steht dann offen da. */
  function zahnSetzen(n: number) {
    setSelected(n);
    setBefundZu(false);
  }
  const [saving, setSaving] = useState(false);
  // Meldungen zum Speichern stehen in der Leiste unten (role="alert"), nie still.
  const [fehler, setFehler] = useState<SpeicherFehler | null>(null);
  const [copied, setCopied] = useState(false);
  const [kopierFehler, setKopierFehler] = useState(false);
  // Zeitpunkt, zu dem der Entwurf zuletzt wirklich im Speicher dieses Tabs gelandet ist.
  const [gesichertUm, setGesichertUm] = useState<number | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const leisteRef = useRef<HTMLElement>(null);
  // „Nochmal versuchen“ nach einem Netzfehler wiederholt den letzten Versuch (Status, übernommene Wahl), aber immer mit
  // dem Stand von jetzt: saveRef zeigt in jedem Render auf die aktuelle save(), nicht auf die vom Zeitpunkt des Fehlers.
  const nochmalRef = useRef<(() => void) | null>(null);
  const saveRef = useRef<(nextStatus?: string, choicesOverride?: Record<string, string>) => Promise<boolean>>(async () => false);
  const [kuerzel, setKuerzel] = useState(schnell?.vorschlag ?? "");
  // „Patient schaut mit“: ruhige Ansicht für das Gespräch, ohne Praxiszahlen, Eingabefelder und Praxis-Navigation.
  const [gespraech, setGespraech] = useState(false);
  const schalterRef = useRef<HTMLButtonElement>(null);
  // Fehler beim Statuswechsel stehen in der Karte „Ergebnis des Gesprächs“ (die Leiste kann zugeklappt sein).
  const [statusFehler, setStatusFehler] = useState<SpeicherFehler | null>(null);
  // Nach „Besprochen“: Status davor für [Rückgängig], bis zur nächsten Änderung.
  const [statusRueck, setStatusRueck] = useState<string | null>(null);
  // Nach dem ersten Speichern ist der Editor zugeklappt; aufgeklappt bleibt er auch beim Wechsel ins Gespräch und zurück.
  const [editorOffen, setEditorOffen] = useState(false);
  const erfolgRef = useRef<HTMLDivElement>(null);
  const [favoriten, setFavoriten] = useState<Favorit[]>(favoritenStart);
  const [favName, setFavName] = useState<string | null>(null);
  // Meldung beim Speichern eines Favoriten (am Ende von Schritt 3).
  const [favMeldung, setFavMeldung] = useState<string | null>(null);
  // Gelöschter Favorit: [Rückgängig] legt ihn wieder an.
  const [favGeloescht, setFavGeloescht] = useState<Favorit | null>(null);
  // „Diktieren oder tippen“ in Schritt 2: zugeklappt nimmt der Kasten keinen Platz weg.
  const [diktatOffen, setDiktatOffen] = useState(false);
  // Aus den Stichworten erkannte, noch nicht angekreuzte Anlässe: in den Kacheln gestrichelt markiert.
  const [erkannteAnlaesse, setErkannteAnlaesse] = useState<string[]>([]);
  const [entwurf, setEntwurf] = useState<{ zeit: number; daten: EntwurfDaten } | null>(null);

  const status = existing?.status ?? "ENTWURF";
  const locked = status === "ANGENOMMEN" || status === "ABGELEHNT";

  const input: ProposalInput = dental
    ? { teeth, globals, patient: factors }
    : { teeth: {}, globals: {}, patient: factors, fach, anlaesse, ...(Object.keys(anzahlGewaehlt).length ? { anzahl: anzahlGewaehlt } : {}), med: medData };
  const items = useMemo(() => buildProposal(input, prices), [teeth, globals, factors, prices, anlaesse, anzahl]); // eslint-disable-line react-hooks/exhaustive-deps
  const summary = summarize(items, choices, factors);
  const privat = factors.insurance === "PKV";
  // Hinweis unter der Befund- bzw. Anlass-Auswahl: danach erscheinen alle Möglichkeiten mit Preis, die Kassen- bzw. Basisleistung zuerst.
  const hinweisAuswahl = auswahlHinweis({ pkv: privat, kasse: dental || bietetKasse(fach) });
  const satz = erstattungSatz(factors);
  const patientName = patient ? `${patient.firstName} ${patient.lastName}` : "";
  const letter = buildLetter({ items, choices, patient: factors, patientName, practiceName, date: new Date(), fach });
  const jv = vergleicheJahre(items, choices, factors);
  const jahr: ZuschussJahr = factors.zuschussJahr ?? defaultZuschussJahr();
  const zeigeVergleich = factors.insurance === "GKV" && !factors.haertefall;
  const tage = tageBisStichtag();

  useEffect(() => {
    onChange?.(input, choices);
  }, [teeth, globals, factors, choices, anlaesse, anzahl]); // eslint-disable-line react-hooks/exhaustive-deps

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
  // Nach „Neu anlegen“ oder „Ohne Akte weiter“ schreibt ein noch laufender Zeitgeber den Entwurf nicht noch einmal.
  const weggegangen = useRef(false);
  useEffect(() => {
    if (!entwurfKey || entwurf) return;
    weggegangen.current = false;
    const t = setTimeout(() => {
      if (weggegangen.current) return;
      try {
        if (hatInhalt) {
          const zeit = Date.now();
          window.sessionStorage.setItem(entwurfKey, JSON.stringify({ zeit, daten: { patientId, kuerzel, factors, teeth, globals, anlaesse, anzahl, choices } satisfies EntwurfDaten }));
          setGesichertUm(zeit);
        } else {
          window.sessionStorage.removeItem(entwurfKey);
          setGesichertUm(null);
        }
      } catch { setGesichertUm(null); /* Speicher voll oder gesperrt */ }
    }, 500);
    return () => clearTimeout(t);
  }, [entwurfKey, entwurf, hatInhalt, patientId, kuerzel, factors, teeth, globals, anlaesse, anzahl, choices]);
  function entwurfUebernehmen() {
    if (!entwurf) return;
    const d = entwurf.daten;
    // Ist inzwischen jemand gewählt (z. B. nach „Neu anlegen“ mit ?patientId=), bleibt diese Person.
    // Alter und Versicherung kommen dann aus ihrer Akte, der Rest aus dem Entwurf (lib/patientAuswahl.ts).
    if (patient && d.patientId !== patient.id) {
      setFactors(faktorenNachWechsel(d.factors, defaultFactors(patient)).factors);
    } else {
      if (d.patientId && patients.some((p) => p.id === d.patientId)) setPatientId(d.patientId);
      setFactors(d.factors);
    }
    if (schnell && d.kuerzel) setKuerzel(d.kuerzel);
    setTeeth(d.teeth ?? {}); setGlobals(d.globals ?? {}); setAnlaesse(d.anlaesse ?? []); setAnzahl(d.anzahl ?? {}); setChoices(d.choices ?? {});
    setEntwurf(null);
  }
  /**
   * Vor „Neu anlegen“ oder „Ohne Akte weiter“: den Stand sofort sichern (nicht erst nach 500 ms), damit nichts verloren geht.
   * „Ohne Akte weiter“ legt die Einträge ohne Patient in den Entwurf des Schnellvorschlags (sorrida:entwurf:schnell:<fach>).
   */
  function entwurfSichernFuer(ziel: "neu" | "schnell") {
    if (!entwurfKey || !hatInhalt) return;
    weggegangen.current = true;
    try {
      const daten: EntwurfDaten = ziel === "schnell"
        ? { patientId: "", kuerzel: "", factors, teeth, globals, anlaesse, anzahl, choices }
        : { patientId, kuerzel, factors, teeth, globals, anlaesse, anzahl, choices };
      const zeit = Date.now();
      window.sessionStorage.setItem(`sorrida:entwurf:${ziel}:${fach}`, JSON.stringify({ zeit, daten }));
      // Die Einträge gehen in den Schnellvorschlag; hier bietet sie sonst später noch einmal „Weiterarbeiten“ an.
      if (ziel === "schnell" && entwurfKey !== `sorrida:entwurf:schnell:${fach}`) window.sessionStorage.removeItem(entwurfKey);
    } catch { /* Speicher voll oder gesperrt */ }
  }
  function entwurfVerwerfen() {
    if (entwurfKey) try { window.sessionStorage.removeItem(entwurfKey); } catch { /* egal */ }
    setEntwurf(null);
  }

  // Favoriten: häufige Kombinationen mit einem Klick übernehmen bzw. die aktuelle Auswahl speichern.
  const favoritFach = dental ? DENTAL_ID : fach || "andere";
  const meineFavoriten = favoritenFuerFach(favoriten, favoritFach);
  function favoritAnwenden(f: Favorit) {
    const nachher: Stand = dental
      ? { teeth: f.teeth as Partial<Record<string, FindingCode>>, globals: Object.fromEntries(f.globals.map((k) => [k, true])), anlaesse, anzahl, choices: f.choices }
      : { teeth, globals, anlaesse: f.anlaesse, anzahl: f.anzahl ?? {}, choices: f.choices };
    const ersetzt = hatInhalt;
    standSetzen(nachher);
    setFavMeldung(null);
    setFavGeloescht(null);
    merkeRueck("favorit", ersetzt ? `„${f.name}“ übernommen. Ihre Einträge davor sind ersetzt.` : `„${f.name}“ übernommen. Bitte prüfen und anpassen.`, nachher, ersetzt);
  }
  async function favoritSpeichern() {
    const name = (favName ?? "").trim();
    if (name.length < 2) return setFavMeldung("Bitte einen Namen mit mindestens 2 Zeichen eingeben.");
    const res = await fetch("/api/praxis/vorschlag-favoriten", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, fach: favoritFach, teeth: dental ? teeth : {}, globals: dental ? Object.entries(globals).filter(([, v]) => v).map(([k]) => k) : [], anlaesse: dental ? [] : anlaesse, anzahl: dental ? undefined : input.anzahl, choices }),
    }).catch(() => null);
    const d = await res?.json().catch(() => null);
    if (!res?.ok) return setFavMeldung(d?.error ?? "Der Favorit konnte nicht gespeichert werden.");
    setFavoriten(d.favoriten); setFavName(null); setFavMeldung(`„${name}“ gespeichert.`);
    setRueck((r) => (r?.art === "favorit" ? null : r));
  }
  async function favoritLoeschen(f: Favorit) {
    const res = await fetch("/api/praxis/vorschlag-favoriten", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: f.id }) }).catch(() => null);
    const d = await res?.json().catch(() => null);
    if (res?.ok) { setFavoriten(d.favoriten); setFavMeldung(null); setFavGeloescht(f); setRueck((r) => (r?.art === "favorit" ? null : r)); }
  }
  /** Gelöschten Favoriten wieder anlegen (gleiche Auswahl, gleicher Name). */
  async function favoritZurueck() {
    const f = favGeloescht;
    if (!f) return;
    const res = await fetch("/api/praxis/vorschlag-favoriten", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: f.name, fach: f.fach, teeth: f.teeth, globals: f.globals, anlaesse: f.anlaesse, anzahl: f.anzahl, choices: f.choices }),
    }).catch(() => null);
    const d = await res?.json().catch(() => null);
    if (res?.ok) { setFavoriten(d.favoriten); setFavGeloescht(null); }
  }

  // Wechsel der Person: Alter und Versicherung aus der Akte, der Rest bleibt bei gleicher Versicherung.
  // Ändert sich die Versicherung, sagt eine Meldung, was zurückgesetzt ist; Rückgängig bleibt bis zur nächsten Änderung.
  const [wechsel, setWechsel] = useState<{ text: string; vorher: { patientId: string; factors: PatientFactors } } | null>(null);
  const wechselFrisch = useRef(false);
  function changePatient(id: string) {
    const neu = patients.find((p) => p.id === id);
    const r = faktorenNachWechsel(factors, defaultFactors(neu));
    setPatientId(id);
    setFactors(r.factors);
    if (patientId && patientId !== id && r.zurueckgesetzt) {
      const vers = r.factors.insurance === "PKV" ? "privat" : "gesetzlich";
      wechselFrisch.current = true;
      setWechsel({
        text: `Versicherung aus der Akte übernommen (${vers}).${dental ? " Bonusheft und Härtefall zurückgesetzt." : ""}`,
        vorher: { patientId, factors },
      });
    } else setWechsel(null);
  }
  function wechselZurueck() {
    if (!wechsel) return;
    wechselFrisch.current = true;
    setPatientId(wechsel.vorher.patientId);
    setFactors(wechsel.vorher.factors);
    setWechsel(null);
  }
  useEffect(() => {
    if (wechselFrisch.current) { wechselFrisch.current = false; return; }
    setWechsel(null);
  }, [patientId, factors, teeth, globals, anlaesse, anzahl, choices]);
  /**
   * Nach der Wahl geht es mit Schritt 2 weiter: Fokus auf seinen Titel (wie nach ?patientId=). Auf Zahn 18 sähe der
   * Fokusrahmen aus, als wäre der Zahn gewählt. Der nächste Tab führt zu [Diktieren oder tippen], dann zum Zahn bzw. zur Kachel.
   */
  function fokusSchritt2() {
    requestAnimationFrame(() => {
      const titel = document.getElementById("schritt-2-titel");
      if (!titel) return;
      titel.focus({ preventScroll: true });
      // Nur so weit scrollen, dass der Anfang von Schritt 2 im Bild ist.
      if (titel.getBoundingClientRect().top > window.innerHeight * 0.6) document.getElementById("schritt-2")?.scrollIntoView({ block: "start" });
    });
  }
  // Mit ?patientId= steht die Person schon fest: Der Fokus steht gleich auf Schritt 2 (auf seinem Titel, die Seite bleibt oben).
  // Der nächste Tab führt zuerst zu [Diktieren oder tippen] im Kopf (bzw. zu „Im Modell markiert“), dann zum Zahn bzw. zur ersten Kachel.
  useEffect(() => {
    if (!existing && !compact && initialPatientId && patients.some((p) => p.id === initialPatientId)) {
      requestAnimationFrame(() => document.getElementById("schritt-2-titel")?.focus({ preventScroll: true }));
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  function setFinding(n: number, f: string) {
    setTeeth((t) => {
      const next = { ...t };
      if (f) next[String(n)] = f as FindingCode;
      else delete next[String(n)];
      return next;
    });
  }

  function applyDiktat(r: DiktatResult) {
    const naechste = { ...teeth };
    for (const [n, c] of Object.entries(r.teeth)) {
      if (c === "ok") delete naechste[n];
      else if (c) naechste[n] = c;
    }
    const nachher: Stand = { teeth: naechste, globals: r.globals.length ? { ...globals, ...Object.fromEntries(r.globals.map((k) => [k, true])) } : globals, anlaesse, anzahl, choices };
    standSetzen(nachher);
    const first = Object.keys(r.teeth).map(Number)[0];
    if (first) setSelected(first);
    const zahl = Object.keys(r.teeth).length + r.globals.length;
    merkeRueck("diktat", zahl === 1 ? "1 Befund übernommen." : `${zahl} Befunde übernommen.`, nachher, true);
  }

  // [Rückgängig] nach Diktat oder Favorit: bleibt stehen, bis sich danach etwas ändert (keine Zeitgrenze).
  const [rueck, setRueck] = useState<{ art: "diktat" | "favorit"; text: string; vorher: Stand | null; nach: string } | null>(null);
  const standText = (x: Stand) => JSON.stringify([x.teeth, x.globals, x.anlaesse, x.anzahl, x.choices]);
  const standJetzt = standText({ teeth, globals, anlaesse, anzahl, choices });
  function standSetzen(x: Stand) {
    setTeeth(x.teeth); setGlobals(x.globals); setAnlaesse(x.anlaesse); setAnzahl(x.anzahl); setChoices(x.choices);
  }
  function merkeRueck(art: "diktat" | "favorit", text: string, nachher: Stand, mitRueckgaengig: boolean) {
    setRueck({ art, text, vorher: mitRueckgaengig ? { teeth, globals, anlaesse, anzahl, choices } : null, nach: standText(nachher) });
  }
  function rueckgaengig() {
    if (!rueck?.vorher) return;
    standSetzen(rueck.vorher);
    setRueck(null);
  }
  useEffect(() => {
    setRueck((r) => (r && r.nach !== standJetzt ? null : r));
  }, [standJetzt]);
  // [Rückgängig] nach „Besprochen“ gilt bis zur nächsten Änderung an Befund, Anlass, Zahl der Behandlungen oder Wahl.
  const standBeimStatus = useRef(standJetzt);
  useEffect(() => {
    if (standBeimStatus.current === standJetzt) return;
    standBeimStatus.current = standJetzt;
    setStatusRueck(null);
  }, [standJetzt]);

  // Gespräch: Seitenleiste, Kopfzeile und App-Leiste der Praxis sind ausgeblendet (app/globals.css, html[data-gespraech]).
  useEffect(() => {
    const html = document.documentElement;
    if (gespraech) html.dataset.gespraech = "an";
    else delete html.dataset.gespraech;
    return () => { delete html.dataset.gespraech; };
  }, [gespraech]);
  // Woher das Gespräch kam: aus dem Kopf von Schritt 3 oder aus dem Kasten „Gespeichert …“ oben. Dorthin geht es zurück.
  const gespraechVon = useRef<"schritt-3" | "erfolg">("schritt-3");
  const erfolgSchalterRef = useRef<HTMLButtonElement>(null);
  function gespraechUmschalten(von: "schritt-3" | "erfolg" = "schritt-3") {
    const an = !gespraech;
    if (an) gespraechVon.current = von;
    setGespraech(an);
    // Der Schalter steht im Gespräch oben im Kopf, sonst im Kopf von Schritt 3 bzw. im Kasten oben: Fokus wandert mit.
    requestAnimationFrame(() => {
      if (an) {
        window.scrollTo({ top: 0 });
        schalterRef.current?.focus({ preventScroll: true });
      } else if (gespraechVon.current === "erfolg" && erfolgSchalterRef.current) {
        erfolgSchalterRef.current.scrollIntoView({ block: "center" });
        erfolgSchalterRef.current.focus({ preventScroll: true });
      } else {
        // Zurück an die Stelle, an der man war: Schritt 3 oben im Bild, nicht irgendwo in Schritt 2.
        document.getElementById("schritt-3")?.scrollIntoView({ block: "start" });
        schalterRef.current?.focus({ preventScroll: true });
      }
    });
  }
  /** Zahn wählen und den Fokus auf ihn setzen (aus „Eingetragen“, „Im Modell markiert“). */
  function zahnWaehlen(n: number, fokus = true) {
    zahnSetzen(n);
    if (fokus) requestAnimationFrame(() => document.querySelector<HTMLElement>(`#schritt-2 [data-zahn="${n}"]`)?.focus());
  }

  // Wahl des Patienten (digital bestätigt geht vor Rückmeldung), nur für Positionen, die es im Vorschlag gibt.
  const patientWahl = patientWahlGueltig(items, existing?.agreedChoices, existing?.patientChoices);
  const wahlUnterschrieben = !!existing?.agreedChoices;
  const wahlWeichtAb = weichtAbVon(items, choices, patientWahl);
  const wahlText = patientWahl
    ? Object.entries(patientWahl)
        .map(([k, v]) => {
          const it = items.find((x) => x.key === k)!;
          return v === ABGEWAEHLT ? `${it.where}: ${it.title} nicht gewünscht` : `${it.where}: ${it.options.find((o) => o.id === v)?.name ?? v}`;
        })
        .join(" · ")
    : "";

  const leerHinweis = dental ? LEER_ZAHN : LEER_MEDIZIN;
  // Geschlecht aus der Akte, Alter aus Schritt 1 (factors.age): Dasselbe Alter gilt für den Filter und die Kassenregeln.
  const anlassPerson = patient || factors.age != null ? { geschlecht: patient?.geschlecht ?? null, alter: factors.age } : undefined;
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
  // Ein Netzfehler gilt für den Stand beim Versuch: Ändert sich danach Befund, Anlass, Zahl, Wahl oder eine Angabe zur Person,
  // verschwindet er; gespeichert wird dann mit dem nächsten Tipp auf Speichern der Stand von jetzt.
  const standBeimFehler = useRef(standJetzt);
  const faktorenText = JSON.stringify(factors);
  const faktorenBeimFehler = useRef(faktorenText);
  useEffect(() => {
    if (standBeimFehler.current === standJetzt && faktorenBeimFehler.current === faktorenText) return;
    standBeimFehler.current = standJetzt;
    faktorenBeimFehler.current = faktorenText;
    const weg = (f: SpeicherFehler | null) => (f?.nochmal ? null : f);
    setFehler(weg);
    setStatusFehler(weg);
    nochmalRef.current = null;
  }, [standJetzt, faktorenText]);

  // Fokus nie unter der Leiste: Liegt das fokussierte Element unter ihrer Oberkante, rückt die Seite nach.
  useEffect(() => {
    const root = editorRef.current;
    if (!root) return;
    const nachfuehren = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      requestAnimationFrame(() => {
        const leiste = leisteRef.current;
        if (!el || !leiste || !leiste.offsetHeight || leiste.contains(el)) return;
        // Was nach der Leiste kommt (Link-Kasten, Ergebnis des Gesprächs), kann sie nicht verdecken: Sie klebt nur bis zum Ende
        // ihres Teils. Sonst schöbe ein Fokus dort die Seite weiter, und QR-Code und Link lägen über dem Fenster.
        if (!(leiste.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING)) return;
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
      const el = ziel === "schritt-1"
        ? karte.querySelector<HTMLElement>('#proposal-kuerzel, [data-testid="proposal-patient-suche"], #proposal-patient')
        : ersterInSchritt2(karte);
      karte.scrollIntoView({ block: "start" });
      el?.focus({ preventScroll: true });
    });
  }

  async function save(nextStatus?: string, choicesOverride?: Record<string, string>): Promise<boolean> {
    if (saving) return false;
    // Ein Statuswechsel meldet sich in seiner Karte, das Speichern in der Leiste.
    const melde = nextStatus ? setStatusFehler : setFehler;
    const hindernis = speicherHindernis({ schnell: ohneAkte, kuerzel, patientId, locked, eintraege: items.length, leerText: leerHinweis });
    if (hindernis) {
      melde(hindernis);
      if (hindernis.ziel) { setEditorOffen(true); hinfuehren(hindernis.ziel); }
      return false;
    }
    setSaving(true);
    setFehler(null);
    setStatusFehler(null);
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
      nochmalRef.current = () => void saveRef.current(nextStatus, choicesOverride);
      melde(netzFehler(gesichertUm != null));
      return false;
    }
    let data: { error?: string; proposal?: { id: string } } | null = null;
    try { data = await res.json(); } catch { data = null; }
    setSaving(false);
    if (!res.ok || (!existing && !data?.proposal?.id)) {
      melde(serverFehler(data?.error));
      return false;
    }
    // Übernommene Wahl auch in der Ansicht zeigen, nicht erst nach dem Neuladen.
    if (choicesOverride) setChoices(choicesOverride);
    if (entwurfKey) try { window.sessionStorage.removeItem(entwurfKey); setGesichertUm(null); } catch { /* egal */ }
    if (existing) {
      // Nach der ersten Änderung gilt wieder die gewohnte Reihenfolge: ohne ?gespeichert=1 (die Seite lädt dabei neu).
      if (gespeichert) {
        const u = new URL(window.location.href);
        u.searchParams.delete("gespeichert");
        router.replace(`${u.pathname}${u.search}`, { scroll: false });
      } else router.refresh();
    } else {
      // Ziel: der Link-Kasten oben (#patient-link) mit dem Erfolg-Kasten; beim Schnellvorschlag mit QR-Code (?qr=1).
      router.push(gespeichertZiel({ prefix: savedHrefPrefix, id: data!.proposal!.id, schnell: !!schnell, mitLink: zielHatLinkKasten(savedHrefPrefix), gespeichert: true }));
    }
    return true;
  }
  saveRef.current = save;

  /** Statuswechsel aus „Ergebnis des Gesprächs“. Nach „Besprochen“ bietet die Karte [Rückgängig] an. */
  async function statusSetzen(s: string, mitPatientWahl = false) {
    const vorher = status;
    const ok = await save(s, mitPatientWahl && patientWahl ? { ...choices, ...patientWahl } : undefined);
    if (ok) setStatusRueck(s === "BESPROCHEN" && vorher !== "BESPROCHEN" ? vorher : null);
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

  const entwurfName = (() => {
    if (!entwurf) return null;
    const p = patients.find((x) => x.id === entwurf.daten.patientId);
    return p ? `${p.firstName} ${p.lastName}` : null;
  })();

  const ausModellKasten = !existing && (
    <AusModell
      stellen={ausModell}
      dental={dental}
      teeth={teeth}
      onZahn={(n) => zahnWaehlen(n)}
      fachSatz={ft(`Diese Stellen hat die Praxis im Modell ${w.fuerPerson} markiert. Bitte den passenden Anlass ankreuzen.`)}
    />
  );

  // Fach ohne Leistungen (z. B. „andere“ ohne eigene): Leer-Zustand mit Link, ohne Favoriten und ohne Diktat.
  const anlassAnzahl = (spec?.anlaesse.length ?? 0) + (medData.custom?.length ?? 0);
  const mitFavoriten = !existing && !compact && (dental || anlassAnzahl > 0);
  const favoritenZeile = mitFavoriten && (
    <Favoriten
      favoriten={meineFavoriten}
      dental={dental}
      onAnwenden={favoritAnwenden}
      onLoeschen={(f) => void favoritLoeschen(f)}
      meldung={
        favGeloescht
          ? { text: `„${favGeloescht.name}“ gelöscht.`, rueckgaengig: () => void favoritZurueck() }
          : rueck?.art === "favorit"
            ? { text: rueck.text, rueckgaengig: rueck.vorher ? rueckgaengig : undefined }
            : null
      }
    />
  );

  // „Aktuelle Auswahl als Favorit speichern“: am Ende von Schritt 3.
  const favoritSpeichernKasten = mitFavoriten && (
    <div className="space-y-2 border-t border-slate-200 pt-4">
      {favName === null ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <button type="button" className="btn-secondary min-h-[44px]" disabled={!hatInhalt} onClick={() => { setFavName(""); setFavMeldung(null); }} data-testid="favorit-neu">Aktuelle Auswahl als Favorit speichern</button>
          {meineFavoriten.length === 0 && hatInhalt && (
            <span className="text-[12.5px] text-slate-600">Häufige Kombinationen wählen Sie danach in Schritt 2 mit einem Tipp.</span>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[10rem] flex-1">
            <label className="label" htmlFor="favorit-name">Name des Favoriten</label>
            <input id="favorit-name" className="input min-h-[44px] text-base sm:text-sm" maxLength={60} value={favName} onChange={(e) => setFavName(e.target.value)} placeholder="z. B. Check-up mit Labor" data-testid="favorit-name" />
          </div>
          {/* Auf der Seite gibt es genau einen Hauptknopf: das Speichern des Vorschlags in der Leiste. */}
          <button type="button" className="btn-secondary min-h-[44px]" onClick={favoritSpeichern} data-testid="favorit-speichern">Speichern</button>
          <button type="button" className="btn-secondary min-h-[44px]" onClick={() => setFavName(null)}>Abbrechen</button>
        </div>
      )}
      {favMeldung && <p className="text-[12.5px] text-slate-700" role="status" data-testid="favorit-meldung">{favMeldung}</p>}
    </div>
  );

  // Kopf von Schritt 2: [Diktieren oder tippen] klappt den Kasten über dem Schema bzw. den Kacheln auf.
  // Die Hilfe („Zeig mir wo“) zeigt auf diesen Knopf.
  const diktatKnopfKlasse = "btn-secondary min-h-[44px]";
  const diktatKnopf = dental ? (
    <button type="button" className={diktatKnopfKlasse} aria-expanded={diktatOffen} aria-controls="diktat-kasten" onClick={() => setDiktatOffen((o) => !o)} data-hilfe="vorschlag-befund-diktat">
      {diktatOffen ? "Diktat schließen" : "Diktieren oder tippen"}
    </button>
  ) : anlassAnzahl > 0 ? (
    <button type="button" className={diktatKnopfKlasse} aria-expanded={diktatOffen} aria-controls="diktat-kasten" onClick={() => setDiktatOffen((o) => !o)} data-hilfe="vorschlag-stichworte">
      {diktatOffen ? "Diktat schließen" : "Diktieren oder tippen"}
    </button>
  ) : null;

  // Schritt 2: Zähne und Befunde bzw. Anlässe.
  // Zahn: 12 statt 16 px zwischen den Teilen, damit die Möglichkeiten näher am Zahnschema stehen.
  const schritt2 = dental ? (
    <div className="space-y-3">
      {ausModellKasten}
      <div id="diktat-kasten" hidden={!diktatOffen}>
        <BefundDiktat onApply={applyDiktat} meldung={rueck?.art === "diktat" ? rueck.text : null} onRueckgaengig={rueckgaengig} />
      </div>
      <Zahnschema teeth={teeth} selected={selected} onSelect={zahnSetzen} ausModell={modellZaehne.map((m) => m.zahn!)} />
      <BefundWahl
        zahn={selected}
        befund={selected != null ? teeth[String(selected)] : undefined}
        onBefund={(c) => { if (selected != null) setFinding(selected, c); }}
        onZahn={zahnSetzen}
        zu={befundZu}
        onZu={setBefundZu}
      />
      <Eingetragen teeth={teeth} onZahn={(n) => zahnWaehlen(n)} />
      {favoritenZeile}
      <GanzerMund
        globals={globals}
        onChange={setGlobals}
        ausAnamnese={!existing ? (initialGlobals ?? []) : []}
        wunschTitel={`Wunsch ${w.desPerson}`}
        hinweis={hinweisAuswahl}
      />
    </div>
  ) : (
    <>
      {ausModellKasten}
      {favoritenZeile}
      <div id="diktat-kasten" hidden={!diktatOffen}>
        {anlassAnzahl > 0 && (
          <AnlassStichworte spec={spec} custom={medData.custom ?? []} fach={fach} value={anlaesse} onChange={setAnlaesse} patientId={patientId || null} person={anlassPerson} onErkannt={setErkannteAnlaesse} />
        )}
      </div>
      <AnlassPicker spec={spec} custom={medData.custom ?? []} value={anlaesse} onChange={setAnlaesse} hinweis={hinweisAuswahl} person={anlassPerson} erkannt={diktatOffen ? erkannteAnlaesse : []} />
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

  // Schritt 3: alle Möglichkeiten mit Preis. Je Punkt echte Radios, Zusatzleistungen direkt unter ihrer Hauptposition.
  const zusaetzeZu = (key: string) => items.filter((z) => z.zusatz && z.hauptKey === key);
  const ohneHaupt = (z: (typeof items)[number]) => z.zusatz && !items.some((x) => !x.zusatz && x.key === z.hauptKey);
  const punktWoerter = { person: w.person, mitPerson: w.mitPerson, fuerPerson: w.fuerPerson };
  const waehle = (key: string, wert: string) => setChoices((c) => ({ ...c, [key]: wert }));
  const setzeAnzahl = (anlass: string, zahl: number) => setAnzahl((a) => ({ ...a, [anlass]: zahl }));
  const fristGreift = zeigeVergleich && jv.betroffen;
  // Gesetzliche Zuzahlung am Jahreswechsel: die Praxis wählt, ob die erste Behandlung bis 31.12.2026 oder ab 1.1.2027 ist.
  // Bei einem Vorschlag aus 2026 bleibt die Auswahl stehen, auch wenn die Praxis auf 2027 umschaltet.
  const zuzahlung = zuzahlungLage(items, choices, factors, new Date(), existing?.input.patient.zuzahlungJahr === 2026);
  // Eine gewählte Leistung ohne hinterlegten Preis: Ihre Zuzahlung fehlt in der Summe, das steht in beiden Ansichten dabei.
  const ohneBetrag = summeOhneZuzahlung(items, choices, factors);
  const schritt3 = (
    <>
      {gespraech && gespraechSummen}

      {fristGreift && !gespraech && (
        <FristZeile
          jv={jv}
          jahr={jahr}
          bonusYears={factors.bonusYears}
          tage={tage}
          derPerson={w.derPerson}
          fuerPerson={w.fuerPerson}
          betrifft={items.flatMap((it) => {
            const o = chosenOption(it, choices);
            return o && isZahnersatz(o) ? [`${it.where} (${o.name})`] : [];
          })}
        />
      )}
      {fristGreift && gespraech && jv.mehrkosten > 0.5 && (
        <p className="rounded-xl bg-white px-4 py-3 text-sm text-slate-800 ring-1 ring-slate-200">
          {/* Die Beträge daneben gelten für `jahr`: gerechnet für 2027 ist der andere Fall der schon bis 31.12.2026 bewilligte Plan. */}
          {jahr === 2026
            ? `Bewilligt Ihre Krankenkasse erst 2027, zahlen Sie bei dieser Auswahl ${wort2027("dahinter")}ca. ${formatEuro(jv.mehrkosten)} mehr.`
            : `Hat Ihre Krankenkasse schon bis 31.12.2026 bewilligt, zahlen Sie bei dieser Auswahl ${wort2027("dahinter")}ca. ${formatEuro(jv.mehrkosten)} weniger.`}
        </p>
      )}
      {zuzahlung && !gespraech && (
        <ZuzahlungZeile
          lage={zuzahlung}
          person={w.person}
          fach={fach}
          ohneBetrag={ohneBetrag}
          gesperrt={locked}
          onJahr={(zuzahlungJahr) => setFactors((f) => ({ ...f, zuzahlungJahr }))}
        />
      )}
      {zuzahlung && gespraech && (
        <div className="space-y-1 rounded-xl bg-white px-4 py-3 text-sm text-slate-800 ring-1 ring-slate-200" data-testid="gespraech-zuzahlung">
          <p>
            {zuzahlungHinweisText(zuzahlung)} {zuzahlungSummeText(zuzahlung, ohneBetrag ? PLUS_ZUZAHLUNG : "")}
          </p>
          {ohneBetrag && <p>Für eine gewählte Leistung ist kein Preis hinterlegt. Die gesetzliche Zuzahlung dafür kommt zur Summe dazu.</p>}
        </div>
      )}

      {items.length === 0 ? (
        <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">{leerMoeglichkeiten({ privat, kasse: kasseDa })}</p>
      ) : (
        <div className={gespraech ? "card space-y-4 p-4 sm:p-5" : "space-y-4"} data-testid="moeglichkeiten">
          {items
            .filter((it) => !it.zusatz || ohneHaupt(it))
            .map((item) => (
              <Punkt
                key={item.key}
                item={item}
                zusaetze={item.zusatz ? [] : zusaetzeZu(item.key)}
                alle={items}
                choices={choices}
                onWahl={waehle}
                gesperrt={locked}
                factors={factors}
                zahn={dental}
                gespraech={gespraech}
                jahr={jahr}
                zeigeVergleich={zeigeVergleich}
                woerter={punktWoerter}
                fach={fach}
                onAnzahl={setzeAnzahl}
              />
            ))}
        </div>
      )}

      {gespraech && (
        <p className="text-sm text-slate-600">
          {dental || isTherapie(spec)
            ? ft("Die Beträge sind Schätzungen. Verbindlich sind der Kostenplan und die Vereinbarung Ihrer Praxis.")
            : "Die Beträge sind Schätzungen. Verbindlich ist die schriftliche Vereinbarung Ihrer Praxis."}
        </p>
      )}
      {/* Leer: Nur der Satz aus leerMoeglichkeiten steht da; der Fußsatz zu den Beträgen kommt mit den Möglichkeiten. */}
      <p className={gespraech || items.length === 0 ? "hidden" : "text-[12.5px] text-slate-600"}>
        {dental
          ? ft("Beträge sind Schätzungen aus der Preisliste Ihrer Praxis (Einstellungen → Vorschlagspreise). Vorausgewählt ist immer die Kassen- bzw. Regelleistung. Was Sie mit Ihrer Patientin oder Ihrem Patienten vormerken, wählen Sie selbst; die fachliche Entscheidung trifft die behandelnde Person. HKP und Mehrkostenvereinbarung erstellen Sie wie gewohnt in Ihrer Praxissoftware.").replace("die Kassen- bzw. Regelleistung", privat ? "die Basisleistung" : "die Kassen- bzw. Regelleistung")
          : `Beträge sind Schätzungen nach Ihrer Preisliste (Einstellungen → Fachgebiet und Leistungen). ${bietetKasse(fach) ? `Vorausgewählt ist immer die ${privat ? "Basisleistung" : "Kassenleistung"}. ` : ""}Was Sie im Gespräch vormerken, wählen Sie selbst; die fachliche Entscheidung trifft die behandelnde Person. ${isTherapie(spec) ? `Selbstzahlerleistungen vereinbaren Sie ${w.vorAbschluss} schriftlich.` : "Die schriftliche IGeL-Vereinbarung schließen Sie vor der Leistung."}`}
      </p>

      {/* Der Brief statt eines Reiters: zugeklappt, gespeichert wird er mit dem Vorschlag. */}
      {!compact && !gespraech && items.length > 0 && (
        <details className="rounded-xl border border-slate-200 bg-white" data-testid="brief">
          <summary className="flex min-h-[44px] cursor-pointer items-center px-4 py-2 text-sm font-medium text-slate-900">
            Text für Brief oder E-Mail ansehen und kopieren
          </summary>
          <div className="space-y-3 border-t border-slate-200 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={copyLetter} className="btn-secondary min-h-[44px]">
                {copied ? "Kopiert" : "Text kopieren"}
              </button>
              <span className="text-[12.5px] text-slate-600">Der Text wird mit dem Vorschlag gespeichert. Sie müssen hier nichts tun.</span>
            </div>
            {copied && <p className="sr-only" role="status">Text kopiert.</p>}
            {kopierFehler && <p className="text-sm text-red-700" role="alert">Kopieren nicht möglich. Bitte den Text manuell markieren.</p>}
            <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-slate-800">{letter}</pre>
          </div>
        </details>
      )}

      {!gespraech && favoritSpeichernKasten}

      {compact && (
        // Im Abschluss: keine Leiste, die Summe steht als einfache Zeile am Ende.
        <p className="border-t border-slate-200 pt-3 text-sm text-slate-700" data-testid="compact-summe">
          {privat ? "Gesamtbetrag, den die Praxis berechnet" : `${w.person} zahlt selbst`}:{" "}
          <b className="tabular-nums text-slate-900">{items.length ? formatEuro(summary.eigen) : "–"}</b>
        </p>
      )}
    </>
  );

  // Schalter „Patient schaut mit“: im Kopf von Schritt 3; im Gespräch derselbe Knopf als [Zurück zur Eingabe] oben.
  // Darunter eine Zeile, was er tut (sonst versteht man ihn erst nach dem Antippen).
  const GESPRAECH_ZEILE = "Gesprächsansicht, ohne Praxis-Hinweise";
  const gespraechKnopf = (
    <button
      ref={schalterRef}
      type="button"
      className="btn-secondary min-h-[44px] shrink-0"
      aria-pressed={gespraech}
      aria-describedby={gespraech ? undefined : "gespraech-zeile"}
      onClick={() => gespraechUmschalten("schritt-3")}
      data-testid="gespraech-schalter"
      data-hilfe="vorschlag-gespraech"
    >
      {gespraech ? "Zurück zur Eingabe" : `${w.person} schaut mit`}
    </button>
  );
  const gespraechSchalter = !compact && (gespraech ? gespraechKnopf : (
    <span className="grid justify-items-start gap-0.5 sm:justify-items-end">
      {gespraechKnopf}
      <span id="gespraech-zeile" className="text-[12.5px] text-slate-600">{GESPRAECH_ZEILE}</span>
    </span>
  ));
  // Name für das Gespräch und den Erfolg-Kasten: Vor- und Nachname, ohne Akte keiner.
  const ohneName = ohneAkte || !!existing?.ohneAkte;
  const anzeigeName = !ohneName && patient ? `${patient.firstName} ${patient.lastName}` : null;
  const gespraechKopf = (
    <div className="card flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
      <div className="min-w-0 flex-[1_1_16rem]">
        <h2 className="font-display text-2xl text-slate-900 sm:text-3xl">{gespraechTitel(anzeigeName)}</h2>
        <p className="mt-1 text-sm text-slate-600">{locked ? "So ist der Vorschlag festgehalten." : "Wählen Sie gemeinsam. Antippen ändert die Auswahl."}</p>
      </div>
      {gespraechSchalter}
    </div>
  );

  // Nach dem ersten Speichern (?gespeichert=1, noch Entwurf): Erfolg und Link oben, der Editor zugeklappt darunter.
  const erfolg = !!existing && !!linkKasten && gespeichert && status === "ENTWURF" && !compact;
  useEffect(() => {
    if (erfolg) requestAnimationFrame(() => erfolgRef.current?.focus());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const linkPanel = existing && linkKasten && (
    <div>
      <PatientLinkPanel
        proposalId={existing.id}
        state={linkKasten.state}
        firstName={patient?.firstName ?? ""}
        sofort={linkKasten.sofort}
        stand={linkKasten.stand}
        hauptweg={erfolg || locked}
        imErfolg={erfolg}
      />
      {linkKasten.vermerk && <p className="mt-2 text-[12.5px] text-slate-600" data-testid="lese-link-vermerk">{linkKasten.vermerk}</p>}
    </div>
  );
  const ergebnisKarte = existing && !compact && (
    <ErgebnisGespraech
      status={status}
      locked={locked}
      speichert={saving}
      fehler={statusFehler}
      derPerson={w.derPerson.charAt(0).toLowerCase() + w.derPerson.slice(1)}
      desPerson={w.desPerson}
      wahl={patientWahl ? { wer: existing.patientFirstName ?? w.derPerson, bestaetigt: wahlUnterschrieben, text: wahlText, weichtAb: wahlWeichtAb } : null}
      rueckgaengig={statusRueck ? () => void save(statusRueck).then((ok) => { if (ok) setStatusRueck(null); }) : null}
      onStatus={(st, mit) => void statusSetzen(st, mit)}
      onWahlUebernehmen={() => setChoices((c) => ({ ...c, ...patientWahl }))}
      onNochmal={() => nochmalRef.current?.()}
    />
  );
  const zusammenfassung = `${stand} · ${privat ? "Gesamtbetrag" : `${w.person} zahlt selbst`} ${items.length ? formatEuro(summary.eigen) : "–"}`;

  const zweiSpalten = !gespraech;

  // Der Editor selbst mit der Leiste: Die Leiste klebt unten, solange dieser Teil im Bild ist.
  const editorTeil = (
    <div className="space-y-6">
      {locked && !gespraech && (
        <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">
          Dieser Vorschlag ist abgeschlossen ({PROPOSAL_STATUS_LABELS[status]}) und dient als
          Aufklärungsnachweis. Befund und Wahl sind nicht mehr änderbar, nur der Status.
        </p>
      )}

      {entwurf && !gespraech && (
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

      {/* Bis 1279 px eine Spalte; ab 1280 links Schritt 1 und 2, rechts Schritt 3. */}
      <div className={zweiSpalten ? "grid items-start gap-3 sm:gap-4 xl:gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]" : "grid gap-6"} data-gespraech={gespraech ? "an" : "aus"}>
        <fieldset disabled={locked} className={gespraech ? "hidden" : "min-w-0 space-y-3 sm:space-y-4 xl:space-y-6"}>
          <SchrittPatient
            nr={compact ? undefined : 1}
            titel={compact ? "Versicherung und Alter" : "Für wen?"}
            unter={compact ? null : schrittUnter(1, { ...unterArgs, gewaehlt: !!existing || fertig[1] })}
            fertig={!compact && fertig[1]}
            dental={dental}
            ohneAkte={ohneAkte}
            compact={compact}
            person={w.person}
            patients={patients}
            patient={patient}
            aenderbar={suche && !existing}
            factors={factors}
            setFactors={setFactors}
            kuerzel={kuerzel}
            setKuerzel={setKuerzel}
            onWahl={(id) => { changePatient(id); fokusSchritt2(); }}
            onNeu={() => entwurfSichernFuer("neu")}
            onOhneAkte={() => entwurfSichernFuer("schnell")}
            wechsel={wechsel ? { text: wechsel.text, rueckgaengig: wechselZurueck } : null}
            erstattungAlt80={!!existing && !locked && factors.insurance === "PKV" && existing.input.patient.erstattungProzent === 80 && factors.erstattungProzent === 80}
          />
          <SchrittKarte
            id="schritt-2"
            nr={compact ? undefined : 2}
            titel="Worum geht es?"
            unter={schrittUnter(2, unterArgs)}
            fertig={!compact && fertig[2]}
            aktionen={diktatKnopf}
          >
            {schritt2}
          </SchrittKarte>
        </fieldset>

        <div className="min-w-0 space-y-4">
          {gespraech ? (
            <div className="space-y-4">
              {gespraechKopf}
              {schritt3}
            </div>
          ) : (
            <SchrittKarte id="schritt-3" nr={compact ? undefined : 3} titel="Möglichkeiten" unter={items.length ? schrittUnter(3, unterArgs) : null} aktionen={gespraechSchalter}>
              {schritt3}
            </SchrittKarte>
          )}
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
          sprung={items.length ? { ziel: "schritt-3" } : null}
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

  return (
    <div ref={editorRef} className="vorschlag-editor space-y-6">
      {erfolg && !gespraech && (
        // Erledigtes in Salbei; der Fokus steht hier, damit Screenreader die Meldung hören.
        <div
          ref={erfolgRef}
          tabIndex={-1}
          role="region"
          aria-labelledby="erfolg-titel"
          className="space-y-3 rounded-2xl border border-salbei-300 bg-salbei-50 p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 sm:p-5"
          data-testid="gespeichert-kasten"
        >
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="mt-0.5 inline-grid h-8 w-8 shrink-0 place-items-center rounded-full bg-salbei-600 text-sm font-semibold text-white">✓</span>
            <div className="min-w-0">
              <h2 id="erfolg-titel" className="text-lg font-semibold leading-tight text-slate-900">{gespeichertTitel(anzeigeName)}</h2>
              <p className="mt-1 text-sm text-slate-700">{gespeichertSatz({ name: anzeigeName, geschlecht: patient?.geschlecht, derPerson: w.derPerson })}</p>
              {/* Den Vorschlag gemeinsam am Bildschirm ansehen, ohne erst den Editor aufzuklappen. */}
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                <button
                  ref={erfolgSchalterRef}
                  type="button"
                  className="btn-secondary min-h-[44px]"
                  aria-pressed={false}
                  aria-describedby="gespraech-zeile-oben"
                  onClick={() => gespraechUmschalten("erfolg")}
                  data-testid="gespraech-schalter-oben"
                >
                  {w.person} schaut mit
                </button>
                <span id="gespraech-zeile-oben" className="text-[12.5px] text-slate-600">{GESPRAECH_ZEILE}</span>
              </div>
            </div>
          </div>
          {linkPanel}
        </div>
      )}
      {erfolg && !gespraech && ergebnisKarte}

      {erfolg && !gespraech ? (
        <details className="card p-0" open={editorOffen} onToggle={(e) => setEditorOffen((e.currentTarget as HTMLDetailsElement).open)} data-testid="vorschlag-zugeklappt">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-3 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium text-brand-700">Vorschlag ansehen und ändern</span>
              <span className="text-[13px] text-slate-600">{zusammenfassung}</span>
            </span>
            {/* Zeichen fürs Aufklappen wie bei „Weitere Angaben“: dreht beim Öffnen. */}
            <span aria-hidden="true" className={`inline-block shrink-0 text-xl leading-none text-brand-700 transition-transform ${editorOffen ? "rotate-90" : ""}`}>›</span>
          </summary>
          <div className="border-t border-slate-200 p-3 sm:p-4">{editorOffen && editorTeil}</div>
        </details>
      ) : (
        editorTeil
      )}

      {!erfolg && !gespraech && linkPanel}
      {!erfolg && !gespraech && ergebnisKarte}
    </div>
  );
}
