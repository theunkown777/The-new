import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PatientProposalView } from "@/components/PatientProposalView";
import { AnlassPicker } from "@/components/AnlassPicker";
import { auswahlHinweis, buildProposal, DEFAULT_PRICES, type PatientFactors, type ProposalInput } from "@/lib/proposals";
import { specialty } from "@/lib/specialties";
import type { PatientLang } from "@/lib/patientI18n";
import { DEFAULT_INSTALLMENTS } from "@/lib/installments";

// Anzeige der Aufpreis-Zeile (Paket „Anzeige überall“): Patientenansicht als Server-Markup gerendert,
// Praxis-Editor über seinen Quelltext (er braucht Router und Anmeldung).

const gkv: PatientFactors = { age: 46, insurance: "GKV", bonusYears: 10, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026 };
const pkv: PatientFactors = { ...gkv, insurance: "PKV" };
const items = (input: Omit<ProposalInput, "patient">, patient: PatientFactors) =>
  buildProposal({ ...input, patient } as ProposalInput, DEFAULT_PRICES).filter((i) => i.options.length > 0);

function ansicht(input: Omit<ProposalInput, "patient">, patient: PatientFactors, lang: PatientLang = "de", dental = true) {
  return renderToStaticMarkup(
    createElement(PatientProposalView, {
      token: "t",
      practiceName: "Praxis Beispiel",
      firstName: "Zofia",
      items: items(input, patient),
      patient,
      initialChoices: {},
      empfehlung: {},
      alreadyResponded: null,
      showJahresvergleich: false,
      tageBisStichtag: 16,
      expiresAt: "2027-01-15T10:00:00Z",
      installments: DEFAULT_INSTALLMENTS,
      lang,
      dental,
    }),
  );
}
const zeilen = (html: string) => [...html.matchAll(/data-testid="aufpreis">(.*?)<\/p>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&"));

describe("Patientenansicht zeigt die Aufpreis-Zeile", () => {
  it("Zahn 16, Karies ab 3 Flächen: jede Möglichkeit außer der Kassenfüllung mit Betrag gegenüber der Kassenfüllung", () => {
    const z = zeilen(ansicht({ teeth: { "16": "karies_gross" }, globals: {} }, gkv));
    expect(z[0]).toBe("Aufpreis: ca. 155 € mehr als die Kassenfüllung.");
    expect(z.length).toBe(items({ teeth: { "16": "karies_gross" }, globals: {} }, gkv)[0].options.length - 1);
    for (const x of z) expect(x).toMatch(/mehr als die Kassenfüllung\.$/);
  });

  it("PKV: gegenüber der Basisleistung, ohne Kassenwort", () => {
    const z = zeilen(ansicht({ teeth: { "16": "karies_gross" }, globals: {} }, pkv));
    expect(z[0]).toBe("Aufpreis: ca. 155 € mehr als die Basisleistung.");
    for (const x of z) expect(x).not.toMatch(/Kasse/);
  });

  it("übersetzt die Zeile (Englisch) und zeigt die Einordnung bei kleinem Defekt", () => {
    expect(zeilen(ansicht({ teeth: { "16": "karies_gross" }, globals: {} }, gkv, "en"))[0]).toContain("€155");
    const html = ansicht({ teeth: { "25": "karies_klein" }, globals: {} }, gkv);
    expect(html).toContain('data-testid="einordnung"');
    expect(html).toContain("Ob es in Frage kommt, entscheidet Ihre Praxis.");
  });

  it("Podologie: Fußpflege ganz selbst, mit Hinweis auf die Zuzahlung mit Verordnung", () => {
    const z = zeilen(ansicht({ teeth: {}, globals: {}, fach: "podo", anlaesse: ["fuss"] }, gkv, "de", false));
    expect(z).toEqual(["Ohne Kassenanteil: Sie zahlen ca. 35 € ganz selbst. Mit Verordnung zahlen Sie nur die gesetzliche Zuzahlung, wenn die Voraussetzungen erfüllt sind."]);
  });
});

describe("Hinweis unter der Auswahl", () => {
  it("Anlass-Auswahl zeigt den Hinweis, wenn er übergeben wird", () => {
    const hinweis = auswahlHinweis({ pkv: false, kasse: true });
    const html = renderToStaticMarkup(createElement(AnlassPicker, { spec: specialty("podo"), custom: [], value: [], onChange: () => {}, hinweis }));
    expect(html).toContain(`data-testid="auswahl-hinweis">${hinweis}</p>`);
    expect(renderToStaticMarkup(createElement(AnlassPicker, { spec: specialty("podo"), custom: [], value: [], onChange: () => {} }))).not.toContain("auswahl-hinweis");
  });

  it("Editor: Hinweis einmal je Weg (Zahn unter „Für den ganzen Mund“, Fächer unter den Kacheln), Aufpreis unter dem Betrag", () => {
    const t = readFileSync(join(__dirname, "../components/ProposalEditor.tsx"), "utf8");
    // Der Satz steht nicht mehr doppelt im Editor, sondern je Weg einmal im Baustein.
    expect(t).not.toContain('data-testid="auswahl-hinweis"');
    expect(t.match(/hinweis=\{hinweisAuswahl\}/g)?.length).toBe(2);
    const zahn = readFileSync(join(__dirname, "../components/vorschlag/BefundWahl.tsx"), "utf8");
    expect(zahn.match(/data-testid="auswahl-hinweis"/g)?.length).toBe(1);
    expect(zahn).toContain("Für den ganzen Mund");
    expect(t).toContain('data-testid="aufpreis"');
    expect(t).toContain('data-testid="einordnung"');
    expect(t).toContain("○ Ohne Möglichkeit mit Preis:");
    expect(t).not.toContain("Nicht vorgeschlagen:");
    // Freiwilliger Punkt: zweiter Klick auf die aktive Karte nimmt ihn wieder heraus.
    expect(t).toMatch(/istFreiwillig\(item\) && active \? \{ \.\.\.choices, \[item\.key\]: ABGEWAEHLT \}/);
  });
});
