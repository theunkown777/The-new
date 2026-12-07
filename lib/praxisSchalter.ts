// Schalter einer Praxis, die nur das Sorrida-Team umlegt (F3, F4): Pilot mit erfundenen Daten (Practice.nurTestdaten,
// Practice.echteDatenAb) und Zusatzmodule (Practice.zusatzmodule, lib/module.ts). Skript: scripts/praxis-schalter.ts.
// Es gibt bewusst keine Oberfläche dafür, weder für die Praxis noch für das Team.
//
// Reine Datei ohne Datenbank: Befehlszeile lesen, Änderung prüfen und planen, Texte für die Ausgabe.
// lib/praxisSchalter.test.ts prüft die Regeln ohne Datenbank. Ausgaben und Protokoll enthalten nur Name und Kennung
// der Praxis, Modulschlüssel und Daten, nie Angaben zu Patienten.
import { ALLE_ZUSATZMODULE, ZUSATZMODULE, istZusatzmodul, modulAn, type Zusatzmodul } from "./module";
import type { AuditAction, AuditEntry } from "./audit";

export { datenbankZiel } from "./databaseUrl";

/** Hinweis, sobald Rechnungen eingeschaltet werden (Ideen-Check 5.1). */
export const RECHNUNGEN_HINWEIS = "Nur für reine Privatpraxen (Ideen-Check 5.1). Bitte im Pilotvertrag festhalten.";

export type Aktion =
  | { art: "module"; module: Zusatzmodul[] }
  | { art: "echteDaten"; ab: string }
  | { art: "testdatenAn" };

export type Aufruf = {
  praxisId: string;
  /** null: nur den Stand zeigen */
  aktion: Aktion | null;
  ausfuehren: boolean;
  wer?: string;
  bestaetigen?: string;
  datenbank?: string;
};

/** Stand der Praxis, wie das Skript ihn liest. */
export type PraxisStand = {
  id: string;
  name: string;
  isDemo: boolean;
  nurTestdaten: boolean;
  echteDatenAb: Date | null;
  zusatzmodule: readonly string[];
};

export type Plan = {
  action: Extract<AuditAction, "praxis.testdaten" | "praxis.module">;
  data: { nurTestdaten?: boolean; echteDatenAb?: Date | null; zusatzmodule?: Zusatzmodul[] };
  /** Kurztext für das Protokoll und die Ausgabe, ohne Patientendaten */
  summary: string;
  hinweise: string[];
  /** Die Praxis hat diesen Stand schon */
  unveraendert: boolean;
};

const SKRIPT = "npx tsx scripts/praxis-schalter.ts";

export const NUTZUNG = [
  "Nutzung:",
  "  Probelauf (ändert nichts, zeigt den Stand):",
  `    ${SKRIPT} --praxis <Kennung>`,
  "  Zusatzmodule setzen (die Liste ersetzt die bisherige; „keine“ = nur Kern):",
  `    ${SKRIPT} --praxis <Kennung> --module termine,rechnungen --wer "<Name>" --ausfuehren --datenbank <Rechner:Port/Datenbank>`,
  "  Echte Patientendaten freigeben (Tag, den Sorrida der Praxis schriftlich bestätigt):",
  `    ${SKRIPT} --praxis <Kennung> --echte-daten-ab JJJJ-MM-TT --wer "<Name>" --bestaetigen "<genauer Praxisname>" --ausfuehren --datenbank <Rechner:Port/Datenbank>`,
  "  Zurück auf erfundene Testdaten:",
  `    ${SKRIPT} --praxis <Kennung> --testdaten-an --wer "<Name>" --ausfuehren --datenbank <Rechner:Port/Datenbank>`,
  "  Ohne --ausfuehren ist es ein Probelauf: Er zeigt die geplante Änderung und den fertigen Befehl.",
  "  --datenbank: genau wie in der Zeile „Datenbank:“ des Probelaufs.",
  `  Module: ${ALLE_ZUSATZMODULE.join(", ")}`,
].join("\n");

const MIT_WERT = ["--praxis", "--module", "--echte-daten-ab", "--wer", "--bestaetigen", "--datenbank"] as const;
type MitWert = (typeof MIT_WERT)[number];
const SCHALTER = ["--ausfuehren", "--testdaten-an"] as const;
type Schalter = (typeof SCHALTER)[number];

/** Höchstlänge für den Namen hinter --wer (steht im Protokoll der Praxis). */
export const WER_MAX = 80;

/** Modulliste lesen: „termine,rechnungen“ oder „keine“. Unbekannte und doppelte Schlüssel sind ein Fehler. */
export function moduleLesen(wert: string): Zusatzmodul[] | { fehler: string } {
  const roh = wert.trim();
  if (roh === "keine") return [];
  const teile = roh.split(",").map((t) => t.trim()).filter(Boolean);
  if (!teile.length) return { fehler: "--module braucht eine Liste, z. B. termine,rechnungen, oder „keine“ für nur Kern." };
  const unbekannt = teile.filter((t) => !istZusatzmodul(t));
  if (unbekannt.length) return { fehler: `Unbekanntes Modul: ${unbekannt.join(", ")}. Erlaubt sind: ${ALLE_ZUSATZMODULE.join(", ")}.` };
  const doppelt = teile.find((t, i) => teile.indexOf(t) !== i);
  if (doppelt) return { fehler: `Modul doppelt angegeben: ${doppelt}.` };
  const liste = teile as Zusatzmodul[];
  // Abhängigkeiten (lib/module.ts): z. B. „rueckmeldung“ nur zusammen mit „termine“.
  for (const m of liste) {
    const braucht = (ZUSATZMODULE[m] as { braucht?: string }).braucht;
    if (braucht && !liste.includes(braucht as Zusatzmodul)) return { fehler: `„${m}“ geht nur zusammen mit „${braucht}“. Bitte beide angeben.` };
  }
  return ALLE_ZUSATZMODULE.filter((m) => liste.includes(m));
}

/** Heutiger Tag in Deutschland als JJJJ-MM-TT. */
export function heuteBerlin(heute: Date): string {
  const t = Object.fromEntries(
    new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(heute)
      .map((p) => [p.type, p.value]),
  );
  return `${t.year}-${t.month}-${t.day}`;
}

/** Tag JJJJ-MM-TT prüfen: echtes Datum, nicht in der Zukunft. */
export function tagLesen(wert: string, heute: Date): string | { fehler: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(wert)) return { fehler: "--echte-daten-ab braucht ein Datum in der Form JJJJ-MM-TT." };
  const d = new Date(`${wert}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== wert) return { fehler: `--echte-daten-ab: ${wert} ist kein gültiges Datum.` };
  if (wert > heuteBerlin(heute)) return { fehler: "--echte-daten-ab darf nicht in der Zukunft liegen. Erst am bestätigten Tag umschalten." };
  return wert;
}

/** Befehlszeile lesen. Unbekannte oder doppelte Angaben sind ein Fehler. */
export function argumenteLesen(argv: readonly string[], heute = new Date()): Aufruf | { fehler: string } {
  const werte: Partial<Record<MitWert, string>> = {};
  const schalter = new Set<Schalter>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if ((SCHALTER as readonly string[]).includes(a)) {
      if (schalter.has(a as Schalter)) return { fehler: `${a} ist doppelt angegeben.` };
      schalter.add(a as Schalter);
    } else if ((MIT_WERT as readonly string[]).includes(a)) {
      const wert = argv[++i];
      if (wert === undefined || wert.trim() === "" || wert.startsWith("--")) return { fehler: `${a} braucht einen Wert.` };
      if (werte[a as MitWert] !== undefined) return { fehler: `${a} ist doppelt angegeben.` };
      werte[a as MitWert] = wert;
    } else {
      return { fehler: `Unbekannte Angabe: ${a}` };
    }
  }
  const praxisId = werte["--praxis"];
  if (!praxisId) return { fehler: "--praxis <Kennung> fehlt." };

  const gewaehlt = [werte["--module"] !== undefined && "--module", werte["--echte-daten-ab"] !== undefined && "--echte-daten-ab", schalter.has("--testdaten-an") && "--testdaten-an"].filter(Boolean);
  if (gewaehlt.length > 1) return { fehler: `Bitte nur eine Änderung je Aufruf (${gewaehlt.join(", ")}).` };

  let aktion: Aktion | null = null;
  if (werte["--module"] !== undefined) {
    const m = moduleLesen(werte["--module"]);
    if ("fehler" in m) return m;
    aktion = { art: "module", module: m };
  } else if (werte["--echte-daten-ab"] !== undefined) {
    const tag = tagLesen(werte["--echte-daten-ab"], heute);
    if (typeof tag !== "string") return tag;
    aktion = { art: "echteDaten", ab: tag };
  } else if (schalter.has("--testdaten-an")) {
    aktion = { art: "testdatenAn" };
  }

  const ausfuehren = schalter.has("--ausfuehren");
  if (werte["--bestaetigen"] !== undefined && aktion?.art !== "echteDaten") return { fehler: "--bestaetigen gilt nur zusammen mit --echte-daten-ab." };
  if (!ausfuehren) {
    const zuviel = (["--wer", "--bestaetigen", "--datenbank"] as const).find((k) => werte[k] !== undefined);
    if (zuviel) return { fehler: `${zuviel} gilt nur zusammen mit --ausfuehren.` };
    return { praxisId, aktion, ausfuehren };
  }
  if (!aktion) return { fehler: "--ausfuehren braucht eine Änderung: --module, --echte-daten-ab oder --testdaten-an." };
  const wer = werte["--wer"]?.replace(/\s+/g, " ").trim();
  if (!wer) return { fehler: '--ausfuehren braucht --wer "<Name>": Wer im Sorrida-Team schaltet? Das steht im Protokoll der Praxis.' };
  if (wer.length > WER_MAX) return { fehler: `--wer: höchstens ${WER_MAX} Zeichen.` };
  if (werte["--datenbank"] === undefined) return { fehler: "--ausfuehren braucht --datenbank <Rechner:Port/Datenbank> (wie im Probelauf angezeigt)." };
  if (aktion.art === "echteDaten" && werte["--bestaetigen"] === undefined) {
    return { fehler: '--echte-daten-ab braucht --bestaetigen "<genauer Praxisname>".' };
  }
  return { praxisId, aktion, ausfuehren, wer, bestaetigen: werte["--bestaetigen"], datenbank: werte["--datenbank"] };
}

/** „08.06.2027“ aus einem Tag (gespeichert als Mitternacht UTC). */
export function tagText(d: Date): string {
  const [j, m, t] = d.toISOString().slice(0, 10).split("-");
  return `${t}.${m}.${j}`;
}

/** Tag JJJJ-MM-TT als Datum (Mitternacht UTC), wie echteDatenAb gespeichert wird. */
export const tagAlsDatum = (tag: string) => new Date(`${tag}T00:00:00.000Z`);

const modulListe = (m: readonly string[]) => (m.length ? m.join(", ") : "keine");
const datenStand = (p: Pick<PraxisStand, "nurTestdaten" | "echteDatenAb">) =>
  p.nurTestdaten ? "erfundene Testdaten" : p.echteDatenAb ? `echte Daten ab ${tagText(p.echteDatenAb)}` : "echte Daten (ohne Tag)";

/**
 * Änderung gegen den Stand der Praxis prüfen und planen. Bei --ausfuehren ruft das Skript das in der Transaktion noch
 * einmal mit dem frisch gelesenen Stand auf.
 */
export function planen(aufruf: Aufruf, praxis: PraxisStand): Plan | { fehler: string } {
  const a = aufruf.aktion;
  if (!a) return { fehler: "Keine Änderung angegeben." };
  if (a.art === "echteDaten") {
    if (praxis.isDemo) return { fehler: "Demo-Praxis: Hier gibt es keine echten Patientendaten. Nichts geändert." };
    if (aufruf.ausfuehren && aufruf.bestaetigen !== praxis.name) {
      return { fehler: "Der Name hinter --bestaetigen stimmt nicht genau mit dem Namen der Praxis überein. Nichts geändert." };
    }
    const ab = tagAlsDatum(a.ab);
    return {
      action: "praxis.testdaten",
      data: { nurTestdaten: false, echteDatenAb: ab },
      summary: `Echte Daten ab ${tagText(ab)} · vorher: ${datenStand(praxis)}`,
      hinweise: ["Diesen Tag der Praxis schriftlich bestätigen. Danach verschwindet das Band, Liste einlesen und E-Mails an Patienten gehen."],
      unveraendert: !praxis.nurTestdaten && praxis.echteDatenAb?.getTime() === ab.getTime(),
    };
  }
  if (a.art === "testdatenAn") {
    return {
      action: "praxis.testdaten",
      data: { nurTestdaten: true, echteDatenAb: null },
      summary: `Zurück auf erfundene Testdaten · vorher: ${datenStand(praxis)}`,
      hinweise: ["Die Praxis sieht wieder das Band. Liste einlesen und E-Mails an Patienten sind gesperrt."],
      unveraendert: praxis.nurTestdaten && praxis.echteDatenAb === null,
    };
  }
  const vorher = [...praxis.zusatzmodule];
  return {
    action: "praxis.module",
    data: { zusatzmodule: a.module },
    summary: `an: ${modulListe(a.module)} · vorher: ${modulListe(vorher)}`,
    hinweise: a.module.includes("rechnungen") ? [RECHNUNGEN_HINWEIS] : [],
    unveraendert: vorher.length === a.module.length && a.module.every((m, i) => vorher[i] === m),
  };
}

/** Eintrag im Protokoll der Praxis: wie audit() (lib/audit.ts), ohne Konto, mit dem Namen aus --wer. */
export function protokollEintrag(praxisId: string, wer: string, plan: Plan): AuditEntry {
  return { practiceId: praxisId, userId: null, userName: `Sorrida-Team: ${wer}`, action: plan.action, entityType: "Praxis", entityId: praxisId, summary: plan.summary };
}

/** Stand der Praxis für die Ausgabe: nur Name, Kennung und Schalter. */
export function standText(a: { ziel: string; praxis: PraxisStand }): string {
  const p = a.praxis;
  const an = ALLE_ZUSATZMODULE.filter((m) => modulAn(p, m));
  const unbekannt = p.zusatzmodule.filter((m) => !istZusatzmodul(m));
  return [
    `Datenbank:     ${a.ziel}`,
    `Praxis:        ${p.name}`,
    `Kennung:       ${p.id}`,
    `Demo-Praxis:   ${p.isDemo ? "ja" : "nein"}`,
    `Patientendaten: ${p.nurTestdaten ? "nur erfundene Testdaten (Pilot)" : datenStand(p)}`,
    `Zusatzmodule:  ${an.length ? an.map((m) => `${m} (${ZUSATZMODULE[m].name})`).join(", ") : "keine (nur Kern)"}`,
    ...(unbekannt.length ? [`Unbekannte Einträge (zählen nicht): ${unbekannt.join(", ")}`] : []),
  ].join("\n");
}

/** Geplante Änderung mit Hinweisen. */
export function planText(plan: Plan): string {
  return [
    plan.unveraendert ? "Keine Änderung: Die Praxis hat diesen Stand schon." : `Änderung: ${plan.summary}`,
    ...plan.hinweise.map((h) => `Hinweis: ${h}`),
  ].join("\n");
}

/** Shell-taugliche Schreibweise eines Werts für den Beispielbefehl. */
const shellWort = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

/** Probelauf: fertiger Befehl. NAME trägt das Teammitglied selbst ein. */
export function probelaufText(aufruf: Aufruf, praxis: PraxisStand, ziel: string): string {
  const a = aufruf.aktion;
  if (!a) return ["Probelauf: Es wurde nichts geändert.", "", NUTZUNG].join("\n");
  const aenderung =
    a.art === "module" ? `--module ${a.module.length ? a.module.join(",") : "keine"}` : a.art === "echteDaten" ? `--echte-daten-ab ${a.ab}` : "--testdaten-an";
  const name = a.art === "echteDaten" ? ` --bestaetigen ${shellWort(praxis.name)}` : "";
  return [
    "Probelauf: Es wurde nichts geändert.",
    "Zum Ausführen, wenn Datenbank und Praxis stimmen. NAME durch Ihren Namen ersetzen (steht im Protokoll der Praxis):",
    `  ${SKRIPT} --praxis ${praxis.id} ${aenderung} --wer NAME${name} --ausfuehren --datenbank ${shellWort(ziel)}`,
  ].join("\n");
}
