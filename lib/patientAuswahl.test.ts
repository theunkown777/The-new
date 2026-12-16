import { describe, expect, it } from "vitest";
import { AUSWAHL_MAX, datumPasst, faktorenNachWechsel, geburtsdatumText, jahrAusZwei, patientenFiltern, suchform } from "./patientAuswahl";
import type { PatientFactors } from "./proposals";

const p = (id: string, firstName: string, lastName: string) => ({ id, firstName, lastName });
const viele = Array.from({ length: 300 }, (_, i) => p(`n${i}`, `Vor${i}`, `Nach${i}`));

describe("Patienten-Auswahl in langen Listen", () => {
  it("vergleicht ohne Großschreibung, Umlautpunkte und ß", () => {
    expect(suchform("Müller")).toBe("muller");
    expect(suchform("Weiß")).toBe("weiss");
    expect(suchform("René")).toBe("rene");
  });

  it("zeigt ohne Suche höchstens die Obergrenze und nennt den Rest", () => {
    const r = patientenFiltern(viele, "", "");
    expect(r.liste).toHaveLength(AUSWAHL_MAX);
    expect(r.weitere).toBe(300 - AUSWAHL_MAX);
  });

  it("findet nach Nachname, Vorname und beidem in jeder Reihenfolge", () => {
    const alle = [p("a", "Anna", "Müller"), p("b", "Bernd", "Maier"), p("c", "Anna", "Schmidt")];
    expect(patientenFiltern(alle, "muller", "").liste.map((x) => x.id)).toEqual(["a"]);
    expect(patientenFiltern(alle, "anna", "").liste.map((x) => x.id)).toEqual(["a", "c"]);
    expect(patientenFiltern(alle, "Schmidt, Anna", "").liste.map((x) => x.id)).toEqual(["c"]);
    expect(patientenFiltern(alle, "anna schmidt", "").liste.map((x) => x.id)).toEqual(["c"]);
    expect(patientenFiltern(alle, "xyz", "").liste).toEqual([]);
  });

  it("zeigt Treffer am Wortanfang von Vor- oder Nachname zuerst", () => {
    const alle = [p("j", "Johanna", "Frank"), p("a", "Anna", "Müller"), p("s", "Susanne", "Annabichl"), p("b", "Anna-Lena", "Berg")];
    expect(patientenFiltern(alle, "anna", "").liste.map((x) => x.id)).toEqual(["a", "s", "b", "j"]);
    expect(patientenFiltern(alle, "Müller anna", "").liste.map((x) => x.id)).toEqual(["a"]);
  });

  it("hält den gewählten Patienten in der Liste, auch wenn die Suche ihn nicht trifft", () => {
    const r = patientenFiltern(viele, "Nach12", "n299");
    expect(r.liste[0].id).toBe("n299");
    expect(r.liste.filter((x) => x.id === "n299")).toHaveLength(1);
    const ohneDoppel = patientenFiltern(viele, "Nach299", "n299");
    expect(ohneDoppel.liste.map((x) => x.id)).toEqual(["n299"]);
  });

  it("lässt kurze Listen unverändert", () => {
    const alle = [p("a", "Anna", "Müller"), p("b", "Bernd", "Maier")];
    expect(patientenFiltern(alle, "", "b")).toEqual({ liste: alle, weitere: 0 });
  });

  describe("Suche nach dem Geburtsdatum (Vorschlag, Schritt 1)", () => {
    const heute = new Date("2026-12-15T12:00:00Z");
    const mit = (id: string, firstName: string, lastName: string, birthDate: string | null) => ({ id, firstName, lastName, birthDate });
    const alle = [
      mit("a1", "Anna", "Müller", "1968-03-12T00:00:00.000Z"),
      mit("a2", "Anna", "Müller", "1991-07-03T00:00:00.000Z"),
      mit("p", "Peter", "Schmidt", "2005-02-01T00:00:00.000Z"),
      mit("o", "Olga", "Ohne", null),
    ];
    const ids = (s: string) => patientenFiltern(alle, s, "", AUSWAHL_MAX, heute).liste.map((x) => x.id);

    it("„müller“ trifft beide „Müller, Anna“, ohne Großschreibung", () => {
      expect(ids("müller")).toEqual(["a1", "a2"]);
      expect(ids("MÜL")).toEqual(["a1", "a2"]);
      expect(ids("mul")).toEqual(["a1", "a2"]);
    });

    it("findet das Geburtsdatum in allen Schreibweisen", () => {
      for (const s of ["12.03.1968", "12.3.68", "12.3.1968", "12.03.68", "120368", "12031968", "1968"]) expect(ids(s), s).toEqual(["a1"]);
      expect(ids("1991")).toEqual(["a2"]);
      expect(ids("3.7.91")).toEqual(["a2"]);
      expect(ids("12.3.")).toEqual(["a1"]);
    });

    it("angefangene Eingabe trifft den Anfang des Datums", () => {
      expect(ids("12.03.19")).toEqual(["a1"]);
      expect(ids("1203")).toEqual(["a1"]);
    });

    it("Name und Datum zusammen", () => {
      expect(ids("müller 1991")).toEqual(["a2"]);
      expect(ids("anna 12.3.68")).toEqual(["a1"]);
      expect(ids("schmidt 1968")).toEqual([]);
    });

    it("zweistellige Jahre: bis zum laufenden Jahr 20xx, sonst 19xx", () => {
      expect(jahrAusZwei(5, heute)).toBe(2005);
      expect(jahrAusZwei(26, heute)).toBe(2026);
      expect(jahrAusZwei(27, heute)).toBe(1927);
      expect(jahrAusZwei(68, heute)).toBe(1968);
      expect(ids("1.2.05")).toEqual(["p"]);
      expect(datumPasst("010205", "1905-02-01T00:00:00.000Z", heute)).toBe(false);
      expect(datumPasst("1.2.05", "1905-02-01T00:00:00.000Z", heute)).toBe(false);
      expect(datumPasst("1.2.27", "1927-02-01T00:00:00.000Z", heute)).toBe(true);
      expect(datumPasst("010205", "2005-02-01T00:00:00.000Z", heute)).toBe(true);
    });

    it("ohne Geburtsdatum trifft nur der Name; Ziffern treffen nie einen Namen", () => {
      expect(ids("ohne")).toEqual(["o"]);
      expect(ids("12")).toEqual(["a1"]);
      expect(datumPasst("1968", null)).toBe(false);
    });

    it("schreibt das Geburtsdatum deutsch, ohne Verschiebung durch die Zeitzone", () => {
      expect(geburtsdatumText("1968-03-12T00:00:00.000Z")).toBe("12.03.1968");
      expect(geburtsdatumText(new Date("1991-07-03T00:00:00.000Z"))).toBe("03.07.1991");
      expect(geburtsdatumText(null)).toBeNull();
    });
  });

  describe("Patientenwechsel im Vorschlag", () => {
    const f = (x: Partial<PatientFactors> = {}): PatientFactors => ({ age: 58, insurance: "GKV", bonusYears: 10, haertefall: true, erstattungProzent: 20, zuschussJahr: 2027, ...x });

    it("gleiche Versicherung: Bonusheft, Härtefall, Erstattung und Jahr bleiben, nur das Alter kommt aus der Akte", () => {
      const r = faktorenNachWechsel(f(), { age: 35, insurance: "GKV" });
      expect(r.zurueckgesetzt).toBe(false);
      expect(r.factors).toEqual(f({ age: 35 }));
    });

    it("andere Versicherung: Bonusheft, Härtefall und Erstattung zurückgesetzt, das Jahr bleibt", () => {
      const r = faktorenNachWechsel(f(), { age: null, insurance: "PKV" });
      expect(r.zurueckgesetzt).toBe(true);
      expect(r.factors).toEqual({ age: null, insurance: "PKV", bonusYears: 0, haertefall: false, erstattungProzent: 0, zuschussJahr: 2027 });
    });
  });
});
