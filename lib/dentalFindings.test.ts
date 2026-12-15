import { describe, expect, it } from "vitest";
import { BEFUND_KNOPF, BEFUND_KUERZEL, FINDINGS, GLOBAL_BEFUNDE, GLOBAL_FINDINGS, GLOBAL_KNOPF, befundKurzname, nachbarZahn, zahnReihenfolge } from "@/lib/dentalFindings";

// Anzeige im Vorschlags-Editor (Schritt 2): jeder Befund hat Knopf und Kürzel, nur übliche Kürzel.
describe("Befund-Knöpfe und Kürzel", () => {
  it("jeder Befund hat genau einen Knopf, dazu „Kein Befund“ zuerst", () => {
    expect(BEFUND_KNOPF[0]).toMatchObject({ code: "", knopf: "Kein Befund" });
    expect(BEFUND_KNOPF.slice(1).map((b) => b.code).sort()).toEqual(Object.keys(FINDINGS).sort());
  });
  it("Knopf und kleine Zeile ergeben zusammen den Befund aus FINDINGS (nur ohne Klammern)", () => {
    for (const b of BEFUND_KNOPF.slice(1)) {
      const lang = b.klein ? `${b.knopf} (${b.klein})` : b.knopf;
      expect(FINDINGS[b.code as keyof typeof FINDINGS]).toBe(lang);
    }
  });
  it("Kürzel: nur c, f, ww, pw oder ein Punkt", () => {
    expect(Object.keys(BEFUND_KUERZEL).sort()).toEqual(Object.keys(FINDINGS).sort());
    for (const k of Object.values(BEFUND_KUERZEL)) expect(["c", "f", "ww", "pw", "•"]).toContain(k);
  });
  it("kurze Namen", () => {
    expect(befundKurzname("zerstoert")).toBe("Stark zerstört");
    expect(befundKurzname("karies_klein")).toBe("Karies, 1–2 Flächen");
  });
  it("„Für den ganzen Mund“: vier Befunde, der Wunsch getrennt, jeder mit Knopf", () => {
    expect(Object.keys(GLOBAL_KNOPF).sort()).toEqual(Object.keys(GLOBAL_FINDINGS).sort());
    expect(GLOBAL_BEFUNDE).toEqual(["zahnstein", "psi", "bruxismus", "raucher"]);
  });
});

describe("Zahn davor und danach", () => {
  it("folgt dem Schema: 36 → 35 und 37, 16 → 17 und 15", () => {
    expect(nachbarZahn(36, -1)).toBe(35);
    expect(nachbarZahn(36, 1)).toBe(37);
    expect(nachbarZahn(16, -1)).toBe(17);
    expect(nachbarZahn(16, 1)).toBe(15);
  });
  it("vom Ober- in den Unterkiefer, an den Enden nichts", () => {
    expect(nachbarZahn(28, 1)).toBe(48);
    expect(nachbarZahn(18, -1)).toBeNull();
    expect(nachbarZahn(38, 1)).toBeNull();
    expect(nachbarZahn(99, 1)).toBeNull();
  });
  it("Reihenfolge wie im Schema", () => {
    expect(zahnReihenfolge(["46", "16", "36", "11", "21"])).toEqual([16, 11, 21, 46, 36]);
  });
});
