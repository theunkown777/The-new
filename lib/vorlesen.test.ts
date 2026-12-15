import { describe, expect, it } from "vitest";
import { buildProposal, DEFAULT_PRICES, money, type ProposalInput } from "@/lib/proposals";
import { PATIENT_LANGS, UI, euro } from "@/lib/patientI18n";
import { SPRECH_SPRACHE, lokaleStimme, vorleseTeile, vorleseText } from "@/lib/vorlesen";

const patient = { age: 45, insurance: "GKV" as const, bonusYears: 0 as const, haertefall: false, erstattungProzent: 0 };
const items = buildProposal({ teeth: { "36": "zerstoert" }, globals: {}, patient } as unknown as ProposalInput, DEFAULT_PRICES).filter((i) => i.options.length > 0);
const erste = items[0];
const basis = (lang: (typeof PATIENT_LANGS)[number]) => ({ ueberschrift: UI[lang].pageTitle, items, patient, choices: { [erste.key]: erste.options[0].id }, summe: money(erste.options[0], patient).netto, lang, t: UI[lang] });

describe("Vorlesen", () => {
  it("liest Überschrift, Positionen, Möglichkeiten mit Eigenanteil und die Summe", () => {
    const text = vorleseText(basis("de"));
    expect(text.startsWith("Ihr Behandlungsvorschlag.")).toBe(true);
    for (const i of items) {
      expect(text).toContain(i.title);
      for (const o of i.options) {
        expect(text).toContain(o.name);
        expect(text).toContain(`Ihr Anteil: ${euro(money(o, patient).netto, "de")}`);
      }
    }
    expect(text).toContain("Ihre Wahl.");
    expect(text.endsWith(`Ihr Eigenanteil für diese Auswahl: ${euro(money(erste.options[0], patient).netto, "de")}.`)).toBe(true);
  });

  it("sagt die eigene Wahl nur bei der gewählten Möglichkeit", () => {
    const teile = vorleseTeile(basis("de")).map((x) => x.text);
    expect(teile.filter((x) => x === "Ihre Wahl.").length).toBe(1);
    expect(vorleseTeile({ ...basis("de"), choices: {} }).some((x) => x.text === "Ihre Wahl.")).toBe(false);
  });

  it("übersetzt in jede Sprache, ohne unsichtbare Richtungszeichen, und kennt je Sprache eine Stimme", () => {
    for (const lang of PATIENT_LANGS) {
      const teile = vorleseTeile(basis(lang));
      expect(teile.length).toBeGreaterThan(4);
      for (const t of teile) {
        expect(t.text).not.toMatch(/[⁦-⁩‎‏]/);
        expect(t.text).toMatch(/[.!?:]$/);
        expect(t.lang).toBe(lang);
      }
      expect(SPRECH_SPRACHE[lang]).toMatch(new RegExp(`^${lang}-`));
    }
    expect(vorleseText(basis("en"))).toContain("Your share: €");
  });

  it("lässt in der Lese-Ansicht Wahl und Summe weg", () => {
    const text = vorleseText({ ...basis("de"), choices: {}, summe: null });
    expect(text).not.toContain("Ihre Wahl");
    expect(text).not.toContain("Ihr Eigenanteil für diese Auswahl");
    expect(text).toContain("Ihr Anteil:");
  });

  it("liest mit deutscher Stimme, was es nur auf Deutsch gibt", () => {
    const fremd = [{ ...erste, title: "Diesen Titel kennt keine Sprache" }];
    const teile = vorleseTeile({ ...basis("en"), items: fremd });
    expect(teile.find((x) => x.text.startsWith("Diesen Titel"))?.lang).toBe("de");
  });
});

describe("Vorlesen mit Aufpreis-Zeile", () => {
  const gkv = { age: 46, insurance: "GKV" as const, bonusYears: 10 as const, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026 as const };
  const zahn = buildProposal({ teeth: { "16": "karies_gross" }, globals: {}, patient: gkv } as ProposalInput, DEFAULT_PRICES).filter((i) => i.options.length > 0);
  const podo = buildProposal({ teeth: {}, globals: {}, fach: "podo", anlaesse: ["fuss"], patient: gkv } as ProposalInput, DEFAULT_PRICES).filter((i) => i.options.length > 0);
  const lies = (items: typeof zahn, lang: (typeof PATIENT_LANGS)[number] = "de", dental = true) =>
    vorleseText({ ueberschrift: UI[lang].pageTitle, items, patient: gkv, choices: {}, summe: null, lang, t: UI[lang], dental });

  it("liest nach dem Anteil, was eine Möglichkeit mehr kostet als die Kassenleistung", () => {
    const text = lies(zahn);
    expect(text).toContain("Ihr Anteil: 155 €. Aufpreis: ca. 155 € mehr als die Kassenfüllung.");
    // Die Kassenfüllung selbst hat keine Zeile.
    expect(text.match(/Aufpreis:/g)?.length).toBe(zahn[0].options.length - 1);
  });

  it("liest bei einer Leistung ohne Kassenanteil den Hinweis auf die Zuzahlung mit Verordnung", () => {
    const text = lies(podo, "de", false);
    expect(text).toContain("Ohne Kassenanteil: Sie zahlen ca. 35 € ganz selbst. Mit Verordnung zahlen Sie nur die gesetzliche Zuzahlung, wenn die Voraussetzungen erfüllt sind.");
    expect(text).not.toContain("mehr als die Kassenleistung");
  });

  it("liest die Zeile in jeder Sprache mit dem Betrag", () => {
    // Vorgelesen wird ohne geschützte Leerzeichen und Richtungszeichen (sauber in lib/vorlesen.ts).
    const glatt = (x: string) => x.replace(/[⁦-⁩‎‏]/g, "").replace(/\s+/g, " ");
    for (const lang of PATIENT_LANGS)
      expect(lies(zahn, lang), lang).toContain(glatt(UI[lang].aufpreis({ art: "mehr", betrag: 155, bezug: "kassenfuellung" }, (n) => euro(n, lang))));
  });
});

describe("Vorlesen nur mit Stimmen auf dem Gerät", () => {
  const stimmen = [
    { name: "Google Deutsch", lang: "de-DE", localService: false },
    { name: "Anna", lang: "de-DE", localService: true },
    { name: "Google UK English", lang: "en-GB", localService: false },
    { name: "Samantha", lang: "en-US", localService: true, default: true },
    { name: "Yelda", lang: "tr_TR", localService: true },
    { name: "Google polski", lang: "pl-PL", localService: false },
  ];
  it("nimmt nie eine Online-Stimme, auch wenn sie die einzige für die Sprache ist", () => {
    expect(lokaleStimme(stimmen, "de-DE")?.name).toBe("Anna");
    expect(lokaleStimme(stimmen, "pl-PL")).toBeNull();
    expect(lokaleStimme(stimmen.filter((s) => !s.localService), "de-DE")).toBeNull();
    expect(lokaleStimme([], "de-DE")).toBeNull();
  });
  it("gleiche Sprache mit anderem Land und andere Schreibweise der Kennung zählen", () => {
    expect(lokaleStimme(stimmen, "en-GB")?.name).toBe("Samantha");
    expect(lokaleStimme(stimmen, "tr-TR")?.name).toBe("Yelda");
    expect(lokaleStimme(stimmen, "uk-UA")).toBeNull();
  });
  it("kennt für jede Sprache der Patientenansicht eine Sprachkennung", () => {
    for (const l of Object.values(SPRECH_SPRACHE)) expect(l).toMatch(/^[a-z]{2}-[A-Z]{2}$/);
  });
});
