// Fachsuche der Startseite (components/FachWahl.tsx): Die Wörter aus lib/fachSuche.ts gehören zu sichtbaren Fächern, und
// typische Suchwörter finden ein Fach. Ausnahmen: Wörter für ausgeblendete Fächer und „MVZ“ (kein Fach, eine Form der Praxis).
import { describe, expect, it } from "vitest";
import { FACH_SYNONYME, fachTrifft, suchtextVorbereiten } from "@/lib/fachSuche";
import { fachRegisterMitSuche } from "@/lib/fachRegister";
import { ALLE_SPECIALTIES, DENTAL_ID, SPECIALTIES } from "@/lib/specialties";

const kacheln = fachRegisterMitSuche().flatMap((g) => g.kacheln);
/** Wie FachWahl: Name und Zeile darunter überall, Suchtext am Wortanfang, ohne Akzente. */
const treffer = (q: string) => kacheln.filter((k) => fachTrifft(suchtextVorbereiten(k.name, k.teaser, k.suche), q)).map((k) => k.id);

// Dieselben 30 Wörter wie in der Prüfung der Bedienung (Ausgangslage: 18 ohne Treffer).
const WOERTER = ["Zahnarzt", "Zahn", "Psychotherapie", "Psychotherapeut", "Gynäkologie", "Dermatologie", "Orthopädie", "Kinder", "Pädiatrie", "MVZ", "HNO", "Osteopathie", "Urologie", "Allgemeinmedizin", "Innere", "Internist", "IGeL", "Selbstzahler", "Kardiologie", "Hebamme", "Pflege", "Apotheke", "Optiker", "Hörgerät", "Klinik", "Heilpraktiker", "Podologie", "Zahnreinigung", "PZR", "Screening"];
// Für diese Fächer gibt es keine Seite im Register (lib/specialties.ts, ausgeblendet; „Pflege“ meint den Pflegedienst).
// „MVZ“ ist kein Fach.
const AUSGENOMMEN = ["MVZ", "Hebamme", "Pflege", "Apotheke", "Optiker", "Hörgerät", "Klinik", "Heilpraktiker"];

describe("lib/fachSuche.ts", () => {
  it("Schlüssel sind Ids sichtbarer Fächer", () => {
    const sichtbar = new Set([DENTAL_ID, ...SPECIALTIES.map((s) => s.id)]);
    const versteckt = ALLE_SPECIALTIES.filter((s) => !SPECIALTIES.includes(s)).map((s) => s.id);
    expect(versteckt.length).toBeGreaterThan(0);
    for (const id of Object.keys(FACH_SYNONYME)) {
      expect(sichtbar.has(id), id).toBe(true);
      expect(versteckt).not.toContain(id);
    }
  });

  it("jedes Fach im Register hat einen Suchtext mit seinem Namen", () => {
    for (const k of kacheln) expect(k.suche, k.id).toContain(k.name);
  });

  it.each(WOERTER.filter((w) => !AUSGENOMMEN.includes(w)))("„%s“ findet mindestens ein Fach", (w) => {
    expect(treffer(w).length).toBeGreaterThan(0);
  });

  it("die Fachbezeichnung findet die Praxis: Dermatologie, Zahnarzt, Gynäkologie, Allgemeinmedizin", () => {
    expect(treffer("Dermatologie")).toContain("haut");
    expect(treffer("dermatologie")).toEqual(["haut"]);
    expect(treffer("Zahnarzt")).toEqual([DENTAL_ID]);
    expect(treffer("Gynäkologie")).toEqual(["gyn"]);
    expect(treffer("gynakologie")).toEqual(["gyn"]);
    expect(treffer("Allgemeinmedizin")).toContain("hausarzt");
  });

  it("weitere Wörter nur am Wortanfang: „Urologie“ findet nicht die Neurologie", () => {
    expect(treffer("Urologie")).toEqual(["uro"]);
    expect(treffer("Neurologie")).toEqual(["neuro"]);
    expect(treffer("Früherkennung").length).toBeGreaterThan(0);
    expect(treffer("")).toHaveLength(kacheln.length);
  });

  it("Wörter für ausgeblendete Fächer finden keine ausgeblendete Seite", () => {
    const versteckt = new Set(ALLE_SPECIALTIES.filter((s) => !SPECIALTIES.includes(s)).map((s) => s.id));
    for (const w of AUSGENOMMEN) for (const id of treffer(w)) expect(versteckt.has(id), `${w} -> ${id}`).toBe(false);
  });

  it("ohne Treffer bleiben nur die ausgenommenen Wörter", () => {
    const ohne = WOERTER.filter((w) => treffer(w).length === 0);
    expect(ohne.every((w) => AUSGENOMMEN.includes(w)), ohne.join(", ")).toBe(true);
  });
});
