// Fachsuche der Startseite (components/FachWahl.tsx): Wer die Fachbezeichnung eintippt („Zahnarzt“, „Dermatologie“),
// findet seine Praxis. Die Kacheln werden hier so gebaut wie in app/page.tsx (kachel() und ZAHN).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FACH_SYNONYME, fachTrifft, ohneAkzent, suchtextVorbereiten } from "@/lib/fachSuche";
import { ALLE_SPECIALTIES, DENTAL_ID, SPECIALTIES } from "@/lib/specialties";

const kacheln = [
  ...SPECIALTIES.map((x) => ({ id: x.id, name: x.kurz, teaser: x.teaser ?? x.name, suche: [x.name, ...(FACH_SYNONYME[x.id] ?? [])].join(" ") })),
  { id: DENTAL_ID, name: "Zahnmedizin", teaser: "Zahnschema, Festzuschuss, Mehrkostenvereinbarung", suche: FACH_SYNONYME.zahn.join(" ") },
];
const treffer = (q: string) => kacheln.filter((k) => fachTrifft(suchtextVorbereiten(k.name, k.teaser, k.suche), q)).map((k) => k.id);

describe("lib/fachSuche.ts", () => {
  it("Schlüssel sind Ids sichtbarer Fächer", () => {
    const sichtbar = new Set([DENTAL_ID, ...SPECIALTIES.map((s) => s.id)]);
    const versteckt = ALLE_SPECIALTIES.filter((s) => !SPECIALTIES.includes(s)).map((s) => s.id);
    for (const id of Object.keys(FACH_SYNONYME)) {
      expect(sichtbar.has(id), id).toBe(true);
      expect(versteckt).not.toContain(id);
    }
  });

  it("die Fachbezeichnung findet die Praxis: Zahnarzt, Dermatologie, Gynäkologie, Allgemeinmedizin", () => {
    expect(treffer("Zahnarzt")).toEqual([DENTAL_ID]);
    expect(treffer("dermatologie")).toEqual(["haut"]);
    expect(treffer("Dermatologie")).toContain("haut");
    expect(treffer("Gynäkologie")).toEqual(["gyn"]);
    expect(treffer("gynakologie")).toEqual(["gyn"]);
    expect(treffer("Allgemeinmedizin")).toContain("hausarzt");
  });

  it("weitere Wörter nur am Wortanfang: „Urologie“ findet nicht die Neurologie", () => {
    expect(treffer("Urologie")).toContain("uro");
    expect(treffer("Urologie")).not.toContain("neuro");
  });

  it("leere Suche findet alles", () => {
    expect(treffer("")).toHaveLength(kacheln.length);
    expect(treffer("   ")).toHaveLength(kacheln.length);
  });

  it("„Ärztin“ und „arztin“ sind gleich", () => {
    expect(ohneAkzent("Ärztin")).toBe("arztin");
    expect(treffer("Hautärztin")).toEqual(treffer("hautarztin"));
    expect(treffer("Hautärztin")).toContain("haut");
  });

  it("die Startseite gibt jeder Kachel ihren Suchtext, die Fachwahl sucht damit", () => {
    const seite = readFileSync("app/page.tsx", "utf8");
    expect(seite).toContain('suche: [x.name, ...(FACH_SYNONYME[x.id] ?? [])].join(" ")');
    expect(seite).toContain("suche: FACH_SYNONYME.zahn");
    const wahl = readFileSync("components/FachWahl.tsx", "utf8");
    expect(wahl).toContain("fachTrifft(");
    expect(wahl).toContain("Kein Fach gefunden für");
  });
});
