import { describe, expect, it } from "vitest";
import { FRAGEN, praxisManager, themaAusAdresse, themaFuerFrage, vorschlagKnopf, type Snapshot } from "./praxisManager";

const now = new Date("2026-11-20T10:00:00");
const d = (s: string) => new Date(s);
const base: Snapshot = { now, invoices: [], reports: [], proposals: [], anamnesis: [], recallDue: 0, recallNeverReminded: 0 };
const get = (s: Snapshot, t: string) => praxisManager(s).find((a) => a.thema === t)!;

describe("Praxismanager", () => {
  it("meldet ruhige Lage ohne erfundene Zahlen", () => {
    const a = praxisManager(base);
    expect(a.map((x) => x.stufe)).toEqual(["ok", "ok", "ok", "ok", "ok", "ok"]);
    expect(get(base, "termine").kurz).toMatch(/kein Termin eingetragen/);
    expect(a.find((x) => x.thema === "abrechnung")).toBeUndefined();
  });

  it("findet überfällige Rechnungen und schlägt Erinnerungen vor, ohne zu versenden", () => {
    const s = {
      ...base,
      invoices: [
        { id: "1", status: "OFFEN", dueDate: d("2026-10-01"), amountCent: 50000, paidAt: null, reminderLevel: 1, remindedAt: d("2026-10-05") },
        { id: "2", status: "OFFEN", dueDate: d("2026-12-01"), amountCent: 10000, paidAt: null, reminderLevel: 0, remindedAt: null },
        { id: "3", status: "GEMELDET", dueDate: d("2026-11-25"), amountCent: 2000, paidAt: null, reminderLevel: 0, remindedAt: null },
      ],
    };
    const a = get(s, "rechnungen");
    expect(a.kurz).toBe("500,00 € sind überfällig.");
    expect(a.stufe).toBe("dringend");
    expect(a.punkte[0]).toContain("3 Rechnungen offen, zusammen 620,00 €");
    expect(a.vorschlag?.href).toBe("/zahlungen?f=ueberfaellig");
    expect(a.vorschlag?.text).toMatch(/vor dem Versand/);
  });

  it("vergleicht den Umsatz mit dem gleichen Zeitraum im Vormonat", () => {
    const paid = (at: string, c: number) => ({ id: at, status: "BEZAHLT", dueDate: d(at), amountCent: c, paidAt: d(at), reminderLevel: 0, remindedAt: null });
    const s = { ...base, invoices: [paid("2026-11-05", 20000), paid("2026-10-10", 10000), paid("2026-10-25", 99999)] };
    expect(get(s, "umsatz").kurz).toBe("Diesen Monat eingegangen: 200,00 €, +100 % zum gleichen Zeitraum im Vormonat.");
  });

  it("zählt Engpässe: liegende Vorschläge, offene Anamnese, alte Entwürfe", () => {
    const s = {
      ...base,
      proposals: [{ id: "p", status: "BESPROCHEN", createdAt: d("2026-10-01"), patientViewedAt: null, eigenanteilCent: 0 }],
      anamnesis: [{ createdAt: d("2026-11-15"), submittedAt: null, expiresAt: d("2026-12-15") }],
      reports: [{ id: "r", status: "ENTWURF", createdAt: d("2026-11-10") }],
    };
    const a = get(s, "engpaesse");
    expect(a.punkte).toHaveLength(3);
    expect(a.stufe).toBe("dringend");
    expect(a.punkte[0]).toContain("nie geöffnet");
    expect(get(s, "berichte").vorschlag?.href).toBe("/reports?status=ENTWURF");
  });

  it("nutzt eingetragene Termine und die Abrechnungsprüfung", () => {
    const s = { ...base, termine: { heute: 12, auslastungHeute: 85, kapazitaetAngenommen: false, morgenUnbestaetigt: 4, ausfallquote: 18 }, pruefung: { hinweise: 3, ohneRechnungCent: 45000, ohneDoku: 1 } };
    const t = get(s, "termine");
    expect(t.kurz).toBe("12 Termine heute, 85 % ausgelastet.");
    expect(t.stufe).toBe("beachten");
    expect(t.punkte[1]).toContain("4 Termine morgen sind noch nicht bestätigt");
    expect(get(s, "abrechnung").punkte[0]).toContain("450,00 €");
    expect(themaFuerFrage("Was haben wir vergessen abzurechnen?")).toBe("abrechnung");
  });

  it("nennt die fehlende Vereinbarung und den Haken der Praxissoftware", () => {
    const a = get({ ...base, pruefung: { hinweise: 4, ohneRechnungCent: 45000, ohneDoku: 0, ohneVereinbarung: 2, ueberPvs: true } }, "abrechnung");
    expect(a.punkte[0]).toBe("Bei 2 Vorschlägen ist die Vereinbarung auf Papier nicht vermerkt.");
    expect(a.punkte[1]).toContain("450,00 €");
    expect(a.punkte[1]).toContain("noch nicht als abgerechnet vermerkt");
    expect(a.stufe).toBe("beachten");
    const eins = get({ ...base, pruefung: { hinweise: 1, ohneRechnungCent: 0, ohneDoku: 0, ohneVereinbarung: 1, ueberPvs: false } }, "abrechnung");
    expect(eins.punkte).toEqual(["Bei 1 Vorschlag ist die Vereinbarung auf Papier nicht vermerkt."]);
    expect(eins.stufe).toBe("beachten");
    const ohnePvs = get({ ...base, pruefung: { hinweise: 1, ohneRechnungCent: 45000, ohneDoku: 0, ueberPvs: false } }, "abrechnung");
    expect(ohnePvs.punkte[0]).toContain("noch nicht in Rechnung gestellt");
    for (const t of [...a.punkte, a.kurz]) expect(t).not.toMatch(/Mehrumsatz|liegen bleibt/);
  });

  it("ordnet freie Fragen nachvollziehbar zu", () => {
    expect(themaFuerFrage("Welche Rechnungen sind noch offen?")).toBe("rechnungen");
    expect(themaFuerFrage("Wie war der Umsatz im Vormonat?")).toBe("umsatz");
    expect(themaFuerFrage("Wie voll sind die Termine morgen?")).toBe("termine");
    expect(themaFuerFrage("Welche Berichte muss ich freigeben?")).toBe("berichte");
    expect(themaFuerFrage("Wo hakt es?")).toBe("engpaesse");
    expect(themaFuerFrage("Wie wird das Wetter?")).toBeNull();
  });

  it("liest das Thema aus der Adresse nur, wenn es ein echtes Thema ist", () => {
    for (const t of Object.keys(FRAGEN)) expect(themaAusAdresse(t)).toBe(t);
    // Namen aus dem Objekt-Prototyp sind keine Themen (früher mit „in“ geprüft und durchgelassen).
    for (const w of ["toString", "constructor", "__proto__", "hasOwnProperty", "valueOf", "", "Rechnungen", "rechnungen "]) expect(themaAusAdresse(w), w).toBeNull();
    for (const w of [undefined, null, 1, ["rechnungen"], { thema: "rechnungen" }]) expect(themaAusAdresse(w)).toBeNull();
  });

  it("beschriftet den Knopf unter einem Vorschlag mit der Seite, die sich öffnet", () => {
    expect(vorschlagKnopf("/zahlungen?filter=ueberfaellig")).toBe("Zahlungen öffnen");
    expect(vorschlagKnopf("/reports")).toBe("Berichte öffnen");
    expect(vorschlagKnopf("/abrechnungspruefung")).toBe("Abrechnungsprüfung öffnen");
    expect(vorschlagKnopf("/termine?tag=morgen")).toBe("Termine öffnen");
    expect(vorschlagKnopf("/irgendwo")).toBe("Seite öffnen");
    expect(vorschlagKnopf("toString")).toBe("Seite öffnen");
    expect(vorschlagKnopf("constructor")).toBe("Seite öffnen");
  });
});
