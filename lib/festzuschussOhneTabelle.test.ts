// Zustand ohne eingelesene Tabelle 2027 (data/festzuschuss-2027.json leer): Sorrida rechnet 2027 mit den Beträgen 2026 und den
// neuen Sätzen und nennt das Ergebnis „voraussichtlich“. Bis zum 31.12.2026 war das der echte Zustand; diese Erwartungen standen
// bis dahin in den Tests zu Vorschlag, Aufgabenliste, Nachfass-Liste und Rechner. Sie gelten weiter, falls die Datei leer oder
// unvollständig ist (lib/festzuschuss2027.ts, tabelle2027).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/data/festzuschuss-2027.json", () => ({ default: {} }));
// Nur der Rahmen (Menü, Hilfe) braucht den Router; der Artikel selbst ist echt.
vi.mock("@/components/ArticlePage", () => ({ ArticlePage: ({ children }: { children: React.ReactNode }) => children }));

import { buildLetter, buildProposal, DEFAULT_PRICES, FESTZUSCHUSS_2027, festzuschuss2027Amtlich, money, vergleicheJahre, wort2027, type PatientFactors, type ProposalOption } from "./proposals";
import { buildNextSteps } from "./nextSteps";
import { nachfassListe } from "./nachfassen";
import { festzuschussVergleich } from "./rechner";
import RatgeberFestzuschuss from "@/app/ratgeber/festzuschuss-2027/page";

const GKV10: PatientFactors = { age: 46, insurance: "GKV", bonusYears: 10, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026 };
const OKT = new Date(2026, 9, 30);
const bruecke = buildProposal({ teeth: { "36": "fehlt" }, globals: {}, patient: GKV10 }, DEFAULT_PRICES);

describe("Tabelle 2027 fehlt: Beträge 2026 mit den Sätzen 2027, „voraussichtlich“", () => {
  it("die Datei gilt als leer", () => {
    expect(FESTZUSCHUSS_2027).toBeNull();
    expect(festzuschuss2027Amtlich()).toBe(false);
    expect(wort2027("dahinter")).toBe("voraussichtlich ");
  });

  it("Vorschlag: jede Bonusstufe sinkt um zehn Punkte vom Betrag 2026", () => {
    const br = bruecke[0].options[0];
    const ohneBonus = { ...GKV10, bonusYears: 0 as const };
    expect(money(br, ohneBonus, 2026).kasse).toBeCloseTo(552.96);
    expect(money(br, ohneBonus, 2027).kasse).toBeCloseTo(460.8);
    expect(money(br, GKV10, 2027).kasse).toBeCloseTo(599.04);
    const v = vergleicheJahre(bruecke, {}, GKV10);
    expect(v.netto2027 - v.netto2026).toBeCloseTo(921.6 * 0.1);
  });

  it("gleichartige Krone 890 €, 10 Jahre Bonus, Plan 2027: Kasse 346,34 €", () => {
    // 398,39 × 65 % = 258,9535 → 258,95; 134,44 × 65 % = 87,386 → 87,39
    const krone: ProposalOption = { id: "x", type: "gleichartig", name: "Versorgung", total: 890, benefits: [], befunde: ["1.1", "1.3"] };
    const m = money(krone, { ...GKV10, zuschussJahr: 2027 });
    expect(m.kasse).toBeCloseTo(346.34, 2);
    expect(m.eigen).toBeCloseTo(543.66, 2);
  });

  it("Brief: kennzeichnet die Beträge für 2027 als vorläufig", () => {
    const text = buildLetter({ items: bruecke, choices: { t36: "br" }, patient: GKV10, patientName: "Frau Weber", practiceName: "Praxis Test", date: OKT });
    expect(text).toMatch(/per Gesetz[\s\S]*vorläufig/);
    expect(text).toMatch(/bei Bewilligung ab 1\.1\.2027 voraussichtlich: ca\. /);
  });

  it("Aufgabenliste: „voraussichtlich ca. 92 € mehr“", () => {
    const s = buildNextSteps({ items: bruecke, choices: {}, patient: GKV10, reportFinal: false, hasProposal: true, today: OKT, fach: "zahn" });
    expect(s.find((x) => x.id === "frist2027")!.detail).toMatch(/voraussichtlich ca\. 92\s€ mehr/);
  });

  it("Nachfass-Liste: Vollkeramik-Krone, ein Zehntel von 398,39 € mehr", () => {
    const jetzt = new Date("2026-11-13T10:00:00Z");
    const [z] = nachfassListe(
      [{
        id: "a", status: "ENTWURF", input: { teeth: { "36": "zerstoert" }, globals: {}, patient: GKV10 }, choices: { t36: "krvk" }, createdAt: new Date("2026-11-03T10:00:00Z"),
        shareCreatedAt: null, shareExpiresAt: null, patientViewedAt: null, patientResponse: null, patientRespondedAt: null, agreedAt: null, nachgefasstAt: null, hkpEingereichtAt: null,
        patient: { id: "p1", firstName: "Thomas", lastName: "Beispielmann" },
      }],
      DEFAULT_PRICES,
      jetzt,
    );
    expect(z.stichtag?.mehr).toBeCloseTo(398.39 * 0.1, 1);
  });

  it("Rechner: 2027 vom Betrag 2026, Härtefall in beiden Jahren gleich", () => {
    const krone = festzuschussVergleich("1.1", 0, false);
    expect(krone.vorlaeufig2027).toBe(true);
    expect(krone.zuschuss2026).toBeCloseTo(398.39 * 0.6, 2);
    expect(krone.zuschuss2027).toBeCloseTo(398.39 * 0.5, 2);
    expect(krone.mehr).toBeCloseTo(398.39 * 0.1, 1);
    expect(festzuschussVergleich("2.1", 10, false, 2400).eigen2027).toBeCloseTo(2400 - 921.6 * 0.65, 2);
    const haerte = festzuschussVergleich("1.1", 0, true);
    expect(haerte.zuschuss2026).toBe(haerte.zuschuss2027);
    expect(haerte.mehr).toBe(0);
  });

  it("Ratgeber: dieselben Kosten in beiden Jahren, 2027 „voraussichtlich“", () => {
    const text = renderToStaticMarkup(createElement(RatgeberFestzuschuss)).replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
    expect(text).toContain("369 €|461 €|+92 €");
    expect(text).toContain("Der Mehrbetrag ist deshalb in Euro derselbe");
    expect(text).toContain("deshalb voraussichtlich.");
    expect(text).not.toMatch(/953,10|steckt beides/);
  });
});
