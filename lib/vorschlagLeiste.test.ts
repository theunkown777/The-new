import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ABGEWAEHLT, DEFAULT_PRICES, LEER_MEDIZIN, LEER_ZAHN, buildLetter, buildProposal, summarize, type ProposalInput } from "@/lib/proposals";
import {
  alteWahlBehalten,
  entwurfInhalt,
  schreibenMitOffenenPunkten,
  fokusVersatz,
  leerMoeglichkeiten,
  leisteStand,
  netzFehler,
  nochNichtEntschieden,
  schritteFertig,
  schrittUnter,
  serverFehler,
  speicherHindernis,
} from "@/lib/vorschlagLeiste";

const patient = { age: 45, insurance: "GKV" as const, bonusYears: 0 as const, haertefall: false, erstattungProzent: 0 };
const fach = (f: string, anlaesse: string[]): ProposalInput => ({ teeth: {}, globals: {}, patient, fach: f, anlaesse });
const zahn = (teeth: ProposalInput["teeth"]): ProposalInput => ({ teeth, globals: {}, patient });

describe("Schritte: wann fertig", () => {
  it("1 = Patient oder Kürzel, 2 = mindestens ein Eintrag", () => {
    expect(schritteFertig({ schnell: false, kuerzel: "", patientId: "", eintraege: 0 })).toEqual({ 1: false, 2: false });
    expect(schritteFertig({ schnell: false, kuerzel: "", patientId: "p1", eintraege: 2 })).toEqual({ 1: true, 2: true });
    expect(schritteFertig({ schnell: true, kuerzel: " K ", patientId: "", eintraege: 0 })[1]).toBe(false);
    expect(schritteFertig({ schnell: true, kuerzel: "K-1", patientId: "", eintraege: 0 })[1]).toBe(true);
  });

  it("Zeilen unter den Titeln, mit den Wörtern des Fachs", () => {
    const basis = { dental: true, schnell: false, gewaehlt: false, privat: false, kasse: true, mitPerson: "mit dem Patienten", person: "Patient" };
    expect(schrittUnter(1, basis)).toBe("Name oder Geburtsdatum eingeben");
    expect(schrittUnter(1, { ...basis, schnell: true })).toBe("Ohne Akte: nur ein Kürzel");
    expect(schrittUnter(1, { ...basis, gewaehlt: true })).toBeNull();
    expect(schrittUnter(2, basis)).toBe("Zahn antippen, dann darunter den Befund wählen");
    expect(schrittUnter(2, { ...basis, dental: false })).toBe("Ankreuzen, worum es im Gespräch geht. Mehrere sind möglich.");
    expect(schrittUnter(3, basis)).toBe("Mit dem Patienten wählen. Die Kassenleistung ist vorgewählt.");
    expect(schrittUnter(3, { ...basis, privat: true })).toBe("Mit dem Patienten wählen. Die Basisleistung ist vorgewählt.");
    expect(schrittUnter(3, { ...basis, dental: false, kasse: false, mitPerson: "mit der Klientin" })).toBe("Mit der Klientin wählen.");
  });

  it("leerer Schritt 3", () => {
    expect(leerMoeglichkeiten({ privat: false, kasse: true })).toBe("Hier stehen dann alle Möglichkeiten mit Preis. Die Kassenleistung steht zuerst und ist vorgewählt.");
    expect(leerMoeglichkeiten({ privat: true, kasse: true })).toContain("Die Basisleistung steht zuerst");
    expect(leerMoeglichkeiten({ privat: false, kasse: false })).toBe("Hier stehen dann alle Möglichkeiten mit Preis.");
  });
});

describe("Leiste: Stand", () => {
  it("leer, Zahn und Fach", () => {
    expect(leisteStand([], {}, true)).toBe("Noch nichts eingetragen");
    const z = buildProposal(zahn({ "36": "zerstoert", "16": "karies_gross" }), DEFAULT_PRICES);
    expect(leisteStand(z, {}, true)).toBe(`${z.filter((i) => !i.zusatz).length} Behandlungen`);
    const h = buildProposal(fach("hausarzt", ["checkup"]), DEFAULT_PRICES);
    expect(leisteStand(h, {}, false)).toBe("1 Anlass");
  });

  it("freiwillige Punkte ohne Wahl zählen als „noch nicht entschieden“, abgewählte nicht", () => {
    const items = buildProposal(fach("hausarzt", ["checkup", "reise"]), DEFAULT_PRICES);
    const reise = items.find((i) => i.key === "a_reise")!;
    expect(nochNichtEntschieden(items, {})).toBe(1);
    expect(leisteStand(items, {}, false)).toBe("2 Anlässe · 1 noch nicht entschieden");
    expect(nochNichtEntschieden(items, { a_reise: ABGEWAEHLT })).toBe(0);
    expect(nochNichtEntschieden(items, { a_reise: reise.options[0].id })).toBe(0);
  });

  it("Zusatzleistungen zählen weder als Punkt noch als offen", () => {
    const items = buildProposal(fach("haut", ["hautkrebs"]), DEFAULT_PRICES);
    expect(items.some((i) => i.zusatz)).toBe(true);
    expect(leisteStand(items, {}, false)).toBe("1 Anlass");
  });
});

describe("Speichern sagt immer, was fehlt", () => {
  const ok = { schnell: false, kuerzel: "", patientId: "p1", locked: false, eintraege: 1, leerText: LEER_ZAHN };
  it("ohne Patient, ohne Kürzel, ohne Eintrag", () => {
    expect(speicherHindernis(ok)).toBeNull();
    expect(speicherHindernis({ ...ok, patientId: "" })).toEqual({ fett: "Noch nicht gespeichert.", text: "Bitte zuerst wählen, für wen der Vorschlag ist. Das Suchfeld ist ausgewählt.", ziel: "schritt-1" });
    expect(speicherHindernis({ ...ok, patientId: "", schnell: true, kuerzel: "K" })?.ziel).toBe("schritt-1");
    expect(speicherHindernis({ ...ok, patientId: "", schnell: true, kuerzel: "K-1" })).toBeNull();
    expect(speicherHindernis({ ...ok, eintraege: 0 })).toEqual({ fett: "Noch nicht gespeichert.", text: "Bitte zuerst einen Zahn antippen und den Befund wählen.", ziel: "schritt-2" });
    expect(speicherHindernis({ ...ok, eintraege: 0, leerText: LEER_MEDIZIN })?.text).toBe("Bitte zuerst ankreuzen, worum es geht.");
    // Abgeschlossen: Es ändert sich nur der Status, nichts fehlt.
    expect(speicherHindernis({ ...ok, patientId: "", eintraege: 0, locked: true })).toBeNull();
  });

  it("Netz- und Server-Fehler", () => {
    expect(netzFehler(true)).toEqual({ fett: "Noch nicht gespeichert:", text: "keine Verbindung. Ihr Entwurf ist in diesem Browser gesichert.", nochmal: true });
    expect(netzFehler(false).text).toBe("keine Verbindung.");
    expect(serverFehler("Kein Zugriff.")).toEqual({ fett: "Noch nicht gespeichert:", text: "Kein Zugriff." });
    expect(serverFehler(undefined).text).toBe("Bitte noch einmal versuchen.");
  });

  it("LEER_* ohne „links“", () => {
    expect(LEER_MEDIZIN).not.toMatch(/links/);
  });
});

describe("Fokus unter der Leiste", () => {
  it("scrollt um den Unterschied plus 16 px", () => {
    expect(fokusVersatz(500, 700)).toBe(0);
    expect(fokusVersatz(700, 700)).toBe(0);
    expect(fokusVersatz(730, 700)).toBe(46);
  });
});

describe("Hinweis auf den angefangenen Vorschlag", () => {
  it("nennt Umfang und für wen", () => {
    expect(entwurfInhalt({ dental: true, zaehne: 2, anlaesse: 0, name: null, kuerzel: null, person: "Patient" })).toBe("(2 Zähne, noch ohne Patient)");
    expect(entwurfInhalt({ dental: false, zaehne: 0, anlaesse: 3, name: "Peter Schmidt", kuerzel: null, person: "Patient" })).toBe("(3 Anlässe, für Peter Schmidt)");
    expect(entwurfInhalt({ dental: true, zaehne: 1, anlaesse: 0, name: null, kuerzel: "K-1205-3", person: "Patient" })).toBe("(1 Zahn, Kürzel K-1205-3)");
  });
});

describe("Alte gespeicherte Vorschläge behalten ihre Wahl", () => {
  it("Punkt ohne Kassenleistung und ohne gespeicherte Wahl: die erste Möglichkeit wie früher, sonst nichts", () => {
    const items = buildProposal(fach("hausarzt", ["checkup", "reise"]), DEFAULT_PRICES);
    const reise = items.find((i) => i.key === "a_reise")!;
    const alt = alteWahlBehalten(items, {});
    expect(alt).toEqual({ a_reise: reise.options[0].id });
    // Die Summe ist wieder die, die der Patient beim Speichern gesehen hat (früher: erste Möglichkeit).
    expect(summarize(items, alt, patient).eigen).toBeGreaterThan(summarize(items, {}, patient).eigen);
    // Zusatzleistungen und Punkte mit Kassenleistung bleiben, wie sie sind; eine gespeicherte Wahl auch.
    expect(Object.keys(alt)).not.toContain(items.find((i) => i.zusatz)?.key);
    expect(alteWahlBehalten(items, { a_reise: ABGEWAEHLT })).toEqual({ a_reise: ABGEWAEHLT });
    expect(alteWahlBehalten(items, { a_reise: reise.options[1].id })).toEqual({ a_reise: reise.options[1].id });
  });

  it("ein Schreiben nach der neuen Regel erkennt man am Satz zu den offenen Punkten", () => {
    const items = buildProposal(fach("hausarzt", ["checkup", "reise"]), DEFAULT_PRICES);
    const brief = (choices: Record<string, string>) => buildLetter({ items, choices, patient, patientName: "Anna Müller", practiceName: "Praxis", date: new Date(), fach: "hausarzt" });
    expect(schreibenMitOffenenPunkten(brief({}))).toBe(true);
    expect(schreibenMitOffenenPunkten(brief(alteWahlBehalten(items, {})))).toBe(false);
    expect(schreibenMitOffenenPunkten(null)).toBe(false);
  });
});

describe("Editor: Fokus in Schritt 2 und „Nochmal versuchen“", () => {
  const editor = readFileSync("components/ProposalEditor.tsx", "utf8");
  it("sucht die Fokus-Ziele nacheinander (Zahn, Kachel, dann ein Feld), nicht mit einer Komma-Liste", () => {
    expect(editor).not.toMatch(/querySelector[^(]*\(\s*'\[data-zahn-fokus\],/);
    expect(editor).toMatch(/querySelector<HTMLElement>\("\[data-zahn-fokus\]"\) \?\?/);
    // Definition und „Zum fehlenden Schritt springen“ (hinfuehren).
    expect(editor.match(/ersterInSchritt2\(/g)?.length).toBeGreaterThanOrEqual(2);
  });
  it("nach der Wahl der Person steht der Fokus auf dem Titel von Schritt 2, nicht auf Zahn 18", () => {
    const f = editor.slice(editor.indexOf("function fokusSchritt2()"), editor.indexOf("function fokusSchritt2()") + 500);
    expect(f).toContain('document.getElementById("schritt-2-titel")');
    expect(f).not.toContain("ersterInSchritt2");
  });
  it("„Nochmal versuchen“ nimmt die save() von jetzt, nicht die vom Zeitpunkt des Fehlers", () => {
    expect(editor).toContain("saveRef.current = save;");
    expect(editor).toContain("nochmalRef.current = () => void saveRef.current(nextStatus, choicesOverride);");
    expect(editor).not.toContain("nochmalRef.current = () => void save(");
  });
});
