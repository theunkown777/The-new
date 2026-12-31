// Festzuschüsse ab 1.1.2027: jeder Betrag der App gegen die amtliche Tabelle, je Befund alle vier Stufen auf den Cent.
// Die Zahlen hier sind abgeschrieben, nicht gerechnet: G-BA, Beschluss vom 17.12.2026 zur Festzuschuss-Richtlinie, Teil B
// (Beträge gültig ab dem 1. Januar 2027), Spalten 50 %, 60 %, 65 % und 100 %. Am 31.12.2026 mit der Abrechnungshilfe der KZBV
// (Stand 1.1.2027) verglichen. Schlägt der Test an, ist data/festzuschuss-2027.json oder die Rechnung falsch, nicht der Test.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
// Nur der Rahmen (Menü, Hilfe) braucht den Router; der Artikel selbst ist echt.
vi.mock("@/components/ArticlePage", () => ({ ArticlePage: ({ children }: { children: React.ReactNode }) => children }));
import RatgeberFestzuschuss from "@/app/ratgeber/festzuschuss-2027/page";
import datei from "@/data/festzuschuss-2027.json";
import { FESTZUSCHUSS_BEFUNDE, festzuschuss2027Amtlich, festzuschussEuro, type PatientFactors } from "@/lib/proposals";

/** Befund → ohne Bonus (50 %), Bonusheft 5 Jahre (60 %), 10 Jahre (65 %), Härtefall (100 %) */
const AMTLICH: Record<string, [number, number, number, number]> = {
  "1.1": [206.02, 247.22, 267.82, 412.03],
  "1.2": [236.46, 283.75, 307.40, 472.92],
  "1.3": [69.52, 83.42, 90.37, 139.03],
  "1.4": [43.20, 51.83, 56.15, 86.39],
  "1.5": [130.09, 156.10, 169.11, 260.17],
  "2.1": [476.55, 571.86, 619.52, 953.10],
  "2.2": [543.90, 652.68, 707.07, 1087.80],
  "2.3": [607.53, 729.04, 789.79, 1215.06],
  "2.4": [665.97, 799.16, 865.76, 1331.94],
  "2.5": [264.42, 317.30, 343.74, 528.83],
  "2.6": [195.84, 235.00, 254.59, 391.67],
  "2.7": [68.49, 82.18, 89.03, 136.97],
  "3.1": [492.33, 590.79, 640.02, 984.65],
  "3.2": [345.38, 414.45, 448.99, 690.75],
  "4.1": [514.37, 617.24, 668.68, 1028.74],
  "4.2": [496.76, 596.11, 645.79, 993.52],
  "4.3": [531.54, 637.85, 691.00, 1063.08],
  "4.4": [532.34, 638.81, 692.04, 1064.68],
  "5.1": [171.63, 205.96, 223.12, 343.26],
  "5.2": [235.76, 282.91, 306.48, 471.51],
  "5.3": [305.76, 366.91, 397.49, 611.52],
  "5.4": [418.69, 502.43, 544.30, 837.38],
};

const patient = (bonusYears: 0 | 5 | 10, haertefall = false): PatientFactors => ({ age: 46, insurance: "GKV", bonusYears, haertefall, erstattungProzent: 0, zuschussJahr: 2027 });

describe("Festzuschüsse 2027 wie in der Tabelle des Gemeinsamen Bundesausschusses", () => {
  it("die Tabelle ist eingelesen, mit Quelle und Tag", () => {
    expect(festzuschuss2027Amtlich()).toBe(true);
    expect(datei.quelle).toMatch(/Gemeinsamer Bundesausschuss, Beschluss vom 17\.12\.2026/);
    expect(datei.eingelesenAm).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("alle Befunde, alle Stufen: Betrag der App gleich Betrag der amtlichen Tabelle", () => {
    expect(Object.keys(AMTLICH)).toEqual(Object.keys(FESTZUSCHUSS_BEFUNDE));
    for (const [befund, [ohne, fuenf, zehn, haerte]] of Object.entries(AMTLICH)) {
      const betrag = (p: PatientFactors) => festzuschussEuro({ befunde: [befund] }, p);
      expect([betrag(patient(0)), betrag(patient(5)), betrag(patient(10)), betrag(patient(0, true))], `Befund ${befund}`).toEqual([ohne, fuenf, zehn, haerte]);
    }
  });

  it("Ratgeber: rechnet mit den Durchschnittskosten beider Jahre und erklärt die Spalte „Mehr“", () => {
    const text = renderToStaticMarkup(createElement(RatgeberFestzuschuss)).replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
    expect(text).toContain("mit 921,60 € an, ab 1. Januar 2027 mit 953,10 €. Der Festzuschuss");
    // 921,60 × 40/30/25 % = 368,64/276,48/230,40; 953,10 × 50/40/35 % = 476,55/381,24/333,59
    for (const zeile of ["369 €|477 €|+108 €", "276 €|381 €|+105 €", "230 €|334 €|+103 €"]) expect(text).toContain(zeile);
    expect(text).toContain("steckt beides: der niedrigere Satz und die gestiegenen Durchschnittskosten");
    expect(text).not.toMatch(/in Euro derselbe|voraussichtlich/);
  });
});
