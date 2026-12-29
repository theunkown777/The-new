import { describe, expect, it } from "vitest";
import { ARTEN, artenFuer } from "./abrechnungsarten";
import { ALLE_SPECIALTIES } from "./specialties";

describe("Abrechnungsarten", () => {
  it("jedes Fach bekommt mindestens eine Abrechnungsart mit Begriffen und Geldhebeln", () => {
    for (const f of ["zahn", ...ALLE_SPECIALTIES.map((s) => s.id)]) {
      const a = artenFuer(f);
      expect(a.length, f).toBeGreaterThan(0);
      for (const x of a) { expect(x.begriffe.length).toBeGreaterThan(0); expect(x.geldhebel.length).toBeGreaterThan(0); }
    }
  });
  it("ordnet typische Fächer richtig zu", () => {
    expect(artenFuer("zahn")[0].id).toBe("gkv_bema");
    expect(artenFuer("physio").map((a) => a.id)).toContain("heilmittel");
    expect(artenFuer("ortho").map((a) => a.id)).toContain("bg");
    expect(artenFuer("kardio").map((a) => a.id)).toEqual(["gkv_ebm", "pkv_goae", "beihilfe", "igel"]);
    expect(artenFuer("apotheke")[0].id).toBe("apotheke");
    expect(artenFuer("apotheke").map((a) => a.id)).not.toContain("gkv_ebm");
    expect(artenFuer("klinik")[0].id).toBe("klinik_wahl");
    expect(artenFuer("heilpraktiker")[0].id).toBe("heilpraktiker");
    expect(artenFuer("aesthetik").map((a) => a.id)).not.toContain("gkv_ebm");
  });
  it("EBM spricht die Sprache des Fachs: Vorsorge-Beispiele und Pauschalen nur, wo das Fach sie erbringt", () => {
    const ebm = (f: string) => artenFuer(f).find((a) => a.id === "gkv_ebm");
    const texte = (f: string) => JSON.stringify(ebm(f));
    expect(ebm("zahn")).toBeUndefined();
    expect(ebm("physio")).toBeUndefined();
    expect(texte("hausarzt")).toContain("Check-up, Hautkrebs-Screening, Impfungen");
    expect(texte("hausarzt")).toContain("Chronikerpauschale");
    expect(ebm("hausarzt")!.geldhebel[0].inSorrida).toBe("Vorsorge fällig");
    expect(texte("haut")).toContain("Fällige Vorsorge (Hautkrebs-Screening)");
    expect(texte("gastro")).toContain("Darmkrebs-Früherkennung");
    expect(ebm("gastro")!.geldhebel[0].inSorrida).toBeUndefined();
    for (const f of ["kardio", "radiologie", "ortho", "augen"]) {
      expect(texte(f), f).not.toMatch(/Check-up|Impfungen|Hautkrebs|Versichertenpauschale|Chronikerpauschale|Fällige Vorsorge/);
      expect(texte(f), f).toContain('["extrabudgetär","außerhalb des Budgets voll vergütet"]');
      expect(texte(f), f).toContain("Grundpauschale");
    }
    expect(ARTEN.gkv_ebm.geldhebel[0].problem).toContain("Check-up");
  });
  // Welcher Tag zählt, mit Quellen: lib/zuzahlung.ts. Das Datum der Verordnung ist nie der Maßstab.
  it("Zuzahlung am Jahreswechsel: Heilmittel nach erster Behandlung, Rezept nach Einlösung, Hilfsmittel nach Abgabe", () => {
    const heil = ARTEN.heilmittel;
    expect(heil.zahler).toContain("10 % + 10 € je Verordnung, bei erster Behandlung ab 1.1.2027: 10 % + 15 €");
    const begriff = heil.begriffe.find(([wort]) => wort === "Zuzahlung")![1];
    expect(begriff).toContain("10 € bei erster Behandlung bis 31.12.2026, 15 € bei erster Behandlung ab 1.1.2027");
    expect(begriff).toContain("§ 8 der Verträge nach § 125 Abs. 1 SGB V");
    expect(ARTEN.apotheke.regeln.join(" ")).toContain("wird das Rezept ab 1.1.2027 eingelöst, mindestens 7,50 €, höchstens 15 €");
    expect(ARTEN.hilfsmittel.regeln.join(" ")).toContain("bei Abgabe ab 1.1.2027 mindestens 7,50 €, höchstens 15 €");
    expect(JSON.stringify(ARTEN)).not.toMatch(/für Verordnungen ab 1\.1\.2027|ab 2027: 15 €/);
  });
  it("alle Arten sind vollständig beschrieben", () => {
    for (const a of Object.values(ARTEN)) { expect(a.rechenweg.length).toBeGreaterThan(20); expect(a.regeln.length).toBeGreaterThan(0); }
  });
  it("Hinweise beschreiben: kein „aktiv ansprechen“, kein Erinnern zur Vorsorge, keine Mengen ohne Quelle, keine Wertung", () => {
    for (const a of Object.values(ARTEN)) {
      const texte = [...a.regeln, ...a.geldhebel.flatMap((g) => [g.problem, g.massnahme, g.inSorrida ?? ""])];
      for (const t of texte) {
        expect(t, a.id).not.toMatch(/aktiv ansprechen|ansprechen|ausschöpfen|unter Wert|\b(kaum|viele|vielen|oft|meist|häufig)\b/i);
        expect(t, a.id).not.toMatch(/(lehnen|zahlen nicht) ab, weil|ablehnen, weil/i);
      }
      for (const g of a.geldhebel) if (/Vorsorge/.test(g.problem)) expect(g.massnahme, a.id).not.toMatch(/erinnern/i);
    }
  });
  it("kein Text rät zu Raten oder Teilzahlung (Raten sind angehalten, lib/installments.ts)", () => {
    for (const a of Object.values(ARTEN)) {
      const texte = [a.zahler, a.rechenweg, ...a.regeln, ...a.begriffe.flat(), ...a.geldhebel.flatMap((g) => [g.problem, g.massnahme, g.inSorrida ?? ""])];
      for (const t of texte) expect(t, a.id).not.toMatch(/\brate|ratenwunsch|teilzahl|finanzier/i);
    }
  });
});
