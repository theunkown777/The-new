import { describe, expect, it } from "vitest";
import { ART_HINWEIS, ART_TITEL, artAusSchluessel, artHinweis, artTitel, billingCheck, erledigtTrennen, type CatalogItem, type CheckInput } from "./billingCheck";
const cat = (id: string, x: Partial<CatalogItem> = {}): CatalogItem => ({
  id, code: id.toUpperCase(), title: "Pos " + id, faktorMin: 1, faktorMax: 3.5, regelhoechstfaktor: 2.3, begruendungspflichtAbFaktor: null,
  ausschlussMit: null, frequenzlimitAnzahl: null, frequenzlimitZeitraumTage: null, ...x,
});
const now = new Date("2026-11-20T12:00:00Z");
const catalog = new Map([
  ["a", cat("a")], ["b", cat("b")], ["c", cat("c", { ausschlussMit: "d" })], ["d", cat("d")],
  ["f", cat("f", { frequenzlimitAnzahl: 1, frequenzlimitZeitraumTage: 365 })],
]);
const en = (id: string, x = {}) => ({ catalogItemId: id, performed: true, faktor: null, begruendung: null, quantity: 1, ...x });
const base = { now, appointments: [], reports: [], proposals: [], catalog, patientName: new Map([["p", "Anna Müller"]]) };

describe("Abrechnungsprüfung", () => {
  it("findet Termin ohne Dokumentation und Vorschlag ohne Rechnung", () => {
    const r = billingCheck({
      ...base,
      appointments: [{ id: "t", patientId: "p", start: new Date("2026-11-18T09:00:00Z"), status: "ERSCHIENEN", reason: "Füllung" }],
      proposals: [{ id: "v", patientId: "p", status: "ANGENOMMEN", eigenanteilCent: 45000, updatedAt: new Date("2026-11-10"), invoiced: false }],
    });
    expect(r.map((x) => x.art)).toEqual(["ohne_doku", "ohne_rechnung"]);
    expect(r[1].betragCent).toBe(45000);
    // „Prüfen“ führt direkt zur Karte „Abrechnung“ mit dem Haken.
    expect(r[1].href).toBe("/proposals/v#abgerechnet");
  });
  it("Termin mit Bericht am selben Tag ist in Ordnung", () => {
    const r = billingCheck({
      ...base,
      appointments: [{ id: "t", patientId: "p", start: new Date("2026-11-18T09:00:00Z"), status: "ERSCHIENEN", reason: "Füllung" }],
      reports: [{ id: "r", patientId: "p", createdAt: new Date("2026-11-18T15:00:00Z"), treatmentDate: null, entries: [en("b")] }],
    });
    expect(r).toEqual([]);
  });
  it("prüft Faktor, Begleitleistung, Ausschluss und Häufigkeit", () => {
    const r = billingCheck({
      ...base,
      reports: [
        { id: "r1", patientId: "p", createdAt: new Date("2026-05-01"), treatmentDate: null, entries: [en("f")] },
        { id: "r2", patientId: "p", createdAt: new Date("2026-11-01"), treatmentDate: null, entries: [en("a", { faktor: 3.0 }), en("c"), en("d"), en("f")] },
      ],
    });
    expect(r.map((x) => x.art).sort()).toEqual(["ausschluss", "faktor", "frequenz"]);
  });

  it("gibt jedem Hinweis einen festen Schlüssel", () => {
    const eingabe = {
      ...base,
      appointments: [{ id: "t", patientId: "p", start: new Date("2026-11-18T09:00:00Z"), status: "ERSCHIENEN", reason: "Füllung" }],
      proposals: [{ id: "v", patientId: "p", status: "ANGENOMMEN", eigenanteilCent: 45000, updatedAt: new Date("2026-11-10"), invoiced: false }],
      reports: [
        { id: "r1", patientId: "p", createdAt: new Date("2026-05-01"), treatmentDate: null, entries: [en("f")] },
        { id: "r2", patientId: "p", createdAt: new Date("2026-11-01"), treatmentDate: null, entries: [en("a", { faktor: 3.0 }), en("d"), en("c"), en("f")] },
      ],
    };
    const a = billingCheck(eingabe).map((b) => b.schluessel).sort();
    expect(a).toEqual(["ausschluss:r2:c:d", "faktor:r2:a", "frequenz:r2:f", "ohne_doku:t", "ohne_rechnung:v"]);
    // Gleich bei jedem Laden, und jeder Schlüssel lässt sich wieder lesen.
    expect(billingCheck(eingabe).map((b) => b.schluessel).sort()).toEqual(a);
    for (const k of a) expect(artAusSchluessel(k), k).not.toBeNull();
  });

  it("Häufigkeit: derselbe Schlüssel, egal in welcher Reihenfolge die Berichte kommen", () => {
    const reports = [
      { id: "r1", patientId: "p", createdAt: new Date("2026-05-01"), treatmentDate: null, entries: [en("f")] },
      { id: "r2", patientId: "p", createdAt: new Date("2026-08-01"), treatmentDate: null, entries: [en("f")] },
      { id: "r3", patientId: "p", createdAt: new Date("2026-11-01"), treatmentDate: null, entries: [en("f")] },
    ];
    const frequenz = (rs: typeof reports) => billingCheck({ ...base, reports: rs }).filter((b) => b.art === "frequenz").map((b) => b.schluessel);
    expect(frequenz(reports)).toEqual(["frequenz:r2:f"]);
    expect(frequenz([...reports].reverse())).toEqual(["frequenz:r2:f"]);
    // Ein später dazukommender Bericht ändert den Schlüssel nicht.
    const r4 = { id: "r0", patientId: "p", createdAt: new Date("2026-11-15"), treatmentDate: null, entries: [en("f")] };
    expect(frequenz([r4, ...reports])).toEqual(["frequenz:r2:f"]);
  });
});

const vorschlag = (x: Partial<CheckInput["proposals"][number]> = {}): CheckInput["proposals"][number] => ({
  id: "v", patientId: "p", status: "ANGENOMMEN", eigenanteilCent: 45000, updatedAt: new Date("2026-11-10"), invoiced: false,
  agreedAt: null, baseTotalCent: 20000, planTotalCent: 65000, vereinbarungVermerkt: false, ...x,
});

describe("Abrechnungsprüfung: Vereinbarung auf Papier", () => {
  it("steht ganz oben, ist „hoch“ und hat keinen Eurobetrag", () => {
    const r = billingCheck({
      ...base,
      appointments: [{ id: "t", patientId: "p", start: new Date("2026-11-18T09:00:00Z"), status: "ERSCHIENEN", reason: "Füllung" }],
      proposals: [vorschlag()],
    });
    expect(r.map((x) => x.art)).toEqual(["ohne_vereinbarung", "ohne_doku", "ohne_rechnung"]);
    expect(r[0].schwere).toBe("hoch");
    expect(r[0].betragCent).toBeUndefined();
    expect(r[0].href).toBe("/proposals/v#vereinbarung");
    expect(r[0].schluessel).toBe("ohne_vereinbarung:v");
    expect(r[0].text).toBe("Anna Müller: Vorschlag seit 10.11. angenommen. Eine Vereinbarung auf Papier ist nicht vermerkt.");
  });

  it("meldet auch nur digital bestätigte Vorschläge, die noch nicht angenommen sind", () => {
    const r = billingCheck({ ...base, proposals: [vorschlag({ status: "BESPROCHEN", agreedAt: new Date("2026-11-12T10:00:00Z") })] });
    expect(r.map((x) => x.art)).toEqual(["ohne_vereinbarung"]);
    expect(r[0].text).toBe("Anna Müller: Kosteninformation am 12.11. digital bestätigt. Eine Vereinbarung auf Papier ist nicht vermerkt.");
    // Besprochen ohne digitale Bestätigung: noch nichts zu tun.
    expect(billingCheck({ ...base, proposals: [vorschlag({ status: "BESPROCHEN" })] })).toEqual([]);
  });

  it("meldet nichts mit Papier-Vermerk, ohne Mehrleistung, bei Ablehnung oder ohne Angaben", () => {
    const art = (x: Partial<CheckInput["proposals"][number]>) => billingCheck({ ...base, proposals: [vorschlag({ invoiced: true, ...x })] }).map((b) => b.art);
    expect(art({})).toEqual(["ohne_vereinbarung"]);
    expect(art({ vereinbarungVermerkt: true })).toEqual([]);
    expect(art({ planTotalCent: 20000 })).toEqual([]);
    expect(art({ planTotalCent: 10000 })).toEqual([]);
    expect(art({ status: "ABGELEHNT", agreedAt: new Date("2026-11-12") })).toEqual([]);
    // Alte Aufrufer ohne die neuen Felder: keine Prüfung der Vereinbarung.
    expect(art({ vereinbarungVermerkt: undefined })).toEqual([]);
    expect(art({ baseTotalCent: undefined, planTotalCent: undefined })).toEqual([]);
  });

  it("Ärzte: Basis 0, Selbstzahleranteil im Plan, braucht eine Vereinbarung", () => {
    const r = billingCheck({ ...base, proposals: [vorschlag({ baseTotalCent: 0, planTotalCent: 8000, invoiced: true })] });
    expect(r.map((x) => x.art)).toEqual(["ohne_vereinbarung"]);
  });
});

describe("Abrechnungsprüfung: Praxissoftware und Abhaken", () => {
  it("nennt bei Abrechnung über die Praxissoftware den Haken statt der Rechnung", () => {
    const mit = billingCheck({ ...base, ueberPvs: true, proposals: [vorschlag({ vereinbarungVermerkt: true })] });
    expect(mit.map((b) => b.art)).toEqual(["ohne_rechnung"]);
    expect(mit[0].text).toBe("Anna Müller: Vorschlag seit 10.11. angenommen, in der Praxissoftware noch nicht als abgerechnet vermerkt.");
    expect(mit[0].betragCent).toBe(45000);
    const ohne = billingCheck({ ...base, ueberPvs: false, proposals: [vorschlag({ vereinbarungVermerkt: true })] });
    expect(ohne[0].text).toBe("Anna Müller: Vorschlag seit 10.11. angenommen, Eigenanteil noch nicht in Rechnung gestellt.");
    // Haken gesetzt oder Rechnung da (der Lader setzt dann invoiced): kein Hinweis.
    expect(billingCheck({ ...base, ueberPvs: true, proposals: [vorschlag({ vereinbarungVermerkt: true, invoiced: true })] })).toEqual([]);
  });

  it("Überschriften und Hinweise je Abrechnungsweg", () => {
    expect(ART_TITEL.ohne_vereinbarung).toBe("Vereinbarung auf Papier nicht vermerkt");
    expect(artTitel("ohne_rechnung", true)).toBe("Angenommen, noch nicht als abgerechnet vermerkt");
    expect(artTitel("ohne_rechnung", false)).toBe(ART_TITEL.ohne_rechnung);
    expect(artTitel("faktor", true)).toBe(ART_TITEL.faktor);
    expect(artHinweis("ohne_rechnung", true)).toBe("Setzen Sie den Haken, sobald der Eigenanteil in Ihrer Praxissoftware abgerechnet ist.");
    expect(artHinweis("ohne_rechnung", false)).toContain("Erstellen Sie die Rechnung unter Zahlungen.");
    expect(artHinweis("ohne_vereinbarung")).toBe(ART_HINWEIS.ohne_vereinbarung);
    expect(artHinweis("frequenz")).toBeNull();
  });

  it("trennt abgehakte Hinweise mit Zeit und Name ab", () => {
    const befunde = billingCheck({
      ...base,
      appointments: [{ id: "t", patientId: "p", start: new Date("2026-11-18T09:00:00Z"), status: "ERSCHIENEN", reason: "Füllung" }],
      proposals: [vorschlag()],
    });
    const am = new Date("2026-11-19T08:00:00Z");
    const { offen, erledigt } = erledigtTrennen(befunde, new Map([["ohne_vereinbarung:v", { am, von: "Maria Beispiel" }], ["ohne_doku:anders", { am, von: "X" }]]));
    expect(offen.map((b) => b.art)).toEqual(["ohne_doku", "ohne_rechnung"]);
    expect(erledigt).toHaveLength(1);
    expect(erledigt[0]).toMatchObject({ schluessel: "ohne_vereinbarung:v", erledigt: { am, von: "Maria Beispiel" } });
    expect(erledigtTrennen(befunde, new Map()).offen).toHaveLength(3);
  });

  it("liest nur gültige Schlüssel", () => {
    expect(artAusSchluessel("ohne_rechnung:abc")).toEqual({ art: "ohne_rechnung", teile: ["abc"] });
    expect(artAusSchluessel("ausschluss:r:a:b")).toEqual({ art: "ausschluss", teile: ["r", "a", "b"] });
    for (const k of ["", "ohne_rechnung", "ohne_rechnung:", "faktor:r", "unbekannt:x", "ohne_doku:a:b", "ausschluss:r:a", "toString:x"]) expect(artAusSchluessel(k), k).toBeNull();
  });

  it("benutzt keine Werbesätze", () => {
    const r = billingCheck({ ...base, ueberPvs: true, proposals: [vorschlag(), vorschlag({ id: "w", status: "BESPROCHEN", agreedAt: new Date("2026-11-12") })] });
    const texte = [...r.map((b) => b.text), ...Object.values(ART_TITEL), ...Object.values(ART_HINWEIS), artTitel("ohne_rechnung", true)];
    for (const t of texte) expect(t).not.toMatch(/Mehrumsatz|liegen bleibt|mehr Umsatz/i);
  });
});
