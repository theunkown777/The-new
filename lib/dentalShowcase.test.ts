import { afterEach, describe, expect, it, vi } from "vitest";
import { DENTAL_SHOWCASE, DENTAL_SHOWCASE_AUFPREIS, DENTAL_SHOWCASE_EINORDNUNG, dentalShowcase } from "./dentalShowcase";

// Die Beispielkarte auf /fachgebiete/zahn rechnet mit dem echten Regelwerk (buildProposal) für einen festen
// Beispielpatienten. Der Kassenanteil beim Zahnersatz folgt dem Bewilligungsjahr: bis 31.12.2026 die Sätze 2026,
// ab 1.1.2027 die Sätze 2027 (deutsches Datum), ohne neuen Bau.
const option = (anlaesse: typeof DENTAL_SHOWCASE.anlaesse, anlass: string, id: string) =>
  anlaesse.find((a) => a.id === anlass)!.options.find((o) => o.id === id)!;

describe("Beispielkarte Zahn: aus dem Regelwerk", () => {
  afterEach(() => vi.useRealTimers());

  it("Anlass-IDs bleiben, Kassenleistung steht zuerst, jede weitere Möglichkeit folgt", () => {
    const s = dentalShowcase(2026);
    expect(s.anlaesse.map((a) => a.id)).toEqual(["fuellung", "krone", "luecke", "endo", "prophylaxe"]);
    for (const a of s.anlaesse) expect(a.options[0].type, a.id).toBe("kasse");
    const ids = (a: string) => s.anlaesse.find((x) => x.id === a)!.options.map((o) => o.id);
    expect(ids("fuellung")).toEqual(["fk", "komp", "inlay", "goldinlay"]);
    expect(ids("krone")).toEqual(["kr", "krgold", "krvmk", "krvk"]);
    expect(ids("luecke")).toEqual(["br", "brvmk", "brvk", "impl"]);
    // Zahn entfernen als weitere Kassenleistung hinter der Wurzelbehandlung
    expect(ids("endo")).toEqual(["wk", "wkplus", "wkprivat", "ext"]);
    expect(ids("prophylaxe")).toEqual(["zst", "pzr"]);
  });

  it("jede Option außer der Kassenleistung hat die Aufpreis-Zeile wie im Vorschlag", () => {
    const a = dentalShowcase(2026).aufpreis;
    expect(a.fuellung).toEqual({
      komp: "Aufpreis: ca. 155 € mehr als die Kassenfüllung.",
      inlay: "Aufpreis: ca. 805 € mehr als die Kassenfüllung.",
      goldinlay: "Aufpreis: ca. 865 € mehr als die Kassenfüllung.",
    });
    expect(a.krone.krgold).toBe("Aufpreis: ca. 350 € mehr als die Regelversorgung.");
    expect(a.endo.wkprivat).toBe("Ohne Kassenanteil: Sie zahlen ca. 650 € ganz selbst.");
    expect(a.prophylaxe.pzr).toBe("Ohne Kassenanteil: Sie zahlen ca. 110 € ganz selbst.");
    for (const an of dentalShowcase(2026).anlaesse) {
      for (const o of an.options) {
        if (o.type === "kasse") expect(a[an.id][o.id], `${an.id}/${o.id}`).toBeUndefined();
        else expect(a[an.id][o.id], `${an.id}/${o.id}`).toMatch(/^(Aufpreis: ca\. .+ mehr als die |Ohne Kassenanteil: Sie zahlen ca\. )/);
      }
    }
    expect(Object.keys(DENTAL_SHOWCASE_AUFPREIS)).toEqual(["fuellung", "krone", "luecke", "endo", "prophylaxe"]);
  });

  it("das Inlay rechnet mit dem Kassenanteil der Füllung (nicht mehr „Privat“)", () => {
    const inlay = option(dentalShowcase(2026).anlaesse, "fuellung", "inlay");
    expect(inlay.type).toBe("igel");
    expect(inlay.kasseAnteil).toBe(85);
    expect(inlay.kasseWenn).toMatch(/Mehrkostenvereinbarung \(§ 28 Abs\. 2 SGB V\)/);
  });

  it("bis 31.12.2026 mit den Sätzen 2026", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-31T22:00:00Z")); // 23:00 Uhr in Berlin, noch 2026
    expect(option(DENTAL_SHOWCASE.anlaesse, "luecke", "impl").kasseAnteil).toBe(option(dentalShowcase(2026).anlaesse, "luecke", "impl").kasseAnteil);
  });

  it("ab 1.1.2027 mit den Sätzen 2027, ohne neuen Bau", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-31T23:30:00Z")); // 0:30 Uhr in Berlin, schon 2027
    const k2027 = option(DENTAL_SHOWCASE.anlaesse, "luecke", "impl").kasseAnteil;
    expect(k2027).toBe(option(dentalShowcase(2027).anlaesse, "luecke", "impl").kasseAnteil);
    expect(k2027).toBeLessThan(option(dentalShowcase(2026).anlaesse, "luecke", "impl").kasseAnteil!);
  });
});

describe("Fachseite: Aufpreis-Zeile je Option", () => {
  it("die Seite nimmt für Zahn DENTAL_SHOWCASE_AUFPREIS und für jedes andere Fach websiteAufpreise", async () => {
    const { readFileSync } = await import("node:fs");
    const seite = readFileSync("app/fachgebiete/[id]/page.tsx", "utf8");
    expect(seite).toContain("dental ? DENTAL_SHOWCASE_AUFPREIS[a.id] ?? {} : websiteAufpreise(s.id, a.id)");
    expect(seite).toContain('data-testid="aufpreis"');
  });

  it("die Einordnung aus dem Vorschlag steht auch auf der Fachseite (Wurzelbehandlung als Privatleistung)", async () => {
    const { ZAHN_TEXTE } = await import("@/lib/proposals");
    expect(DENTAL_SHOWCASE_EINORDNUNG.endo.wkprivat).toBe(ZAHN_TEXTE.wurzelPrivat);
    expect(DENTAL_SHOWCASE_EINORDNUNG.endo.wk).toBeUndefined();
    const { readFileSync } = await import("node:fs");
    const seite = readFileSync("app/fachgebiete/[id]/page.tsx", "utf8");
    expect(seite).toContain("DENTAL_SHOWCASE_EINORDNUNG[a.id]");
    expect(seite).toContain('data-testid="einordnung"');
  });
});
