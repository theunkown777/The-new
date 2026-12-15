import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PilotProgram, TEILEN_BETREFF } from "@/components/PilotProgram";

// Pilot-Karte (Verkauf 2): Einwände direkt am Formular, ehrliche Sätze, Demo-Link je Gastzugang, Weg zur Praxisleitung.

type Props = Parameters<typeof PilotProgram>[0];
const karte = (p: Partial<Props> = {}) =>
  renderToStaticMarkup(
    createElement(PilotProgram, { fach: "hausarzt", kurz: "Hausarztpraxis", gastzugang: true, teilenAdresse: "https://sorrida.de/fachgebiete/hausarzt", ...p }),
  );
/** Fettgedruckte Anfänge der Listenpunkte, in der Reihenfolge der Karte. */
const punkte = (html: string) => {
  const ul = html.match(/<ul class="space-y-2 text-slate-700"[^>]*>([\s\S]*?)<\/ul>/)?.[1] ?? "";
  return [...ul.matchAll(/<li><b>([^<]+)<\/b>/g)].map((m) => m[1]);
};
const ohneTags = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&");

describe("Pilot-Karte", () => {
  it("acht Punkte in fester Reihenfolge, ohne Platzzahl, Rabatt oder Pilotvertrag", () => {
    const html = karte();
    expect(punkte(html)).toEqual([
      "Erfundene Testdaten:",
      "Ihr Team:",
      "Drei Monate kostenlos",
      "Persönliche Einrichtung",
      "Ihre Praxissoftware:",
      "Im Pilot nutzen Sie:",
      "Ihr Fach-Regelwerk",
      "Ihr Teil:",
    ]);
    const text = ohneTags(html);
    expect(text).toContain("Wir suchen Pilotpraxen in Ihrem Fach");
    expect(text).toContain("Was danach gilt, legen wir Ihnen vor dem Start schriftlich vor.");
    expect(text).toContain("Mit einer echten Praxissoftware getestet ist sie noch nicht.");
    expect(text).toContain("Termine und Rechnungen sind im Pilot noch aus.");
    expect(text).toContain("Was müsste nach drei Monaten passiert sein, damit es sich für Sie lohnt? Daran messen wir den Pilot gemeinsam.");
    for (const falsch of ["zehn", "30 %", "Nachlass", "Pilotvertrag"]) expect(text).not.toContain(falsch);
  });

  it("Therapie: kein Punkt zur Praxissoftware, sonst dieselben Punkte", () => {
    const p = punkte(karte({ fach: "physio", kurz: "Physiotherapiepraxis", therapie: true }));
    expect(p).not.toContain("Ihre Praxissoftware:");
    expect(p).toHaveLength(7);
  });

  it("mit Fachwahl (/hilfe) heißt die Karte „Pilotplatz für Ihre Praxis anfragen“", () => {
    const html = karte({ fach: "andere", faecher: [{ id: "augen", name: "Augenheilkunde", art: "arzt" }], teilenAdresse: "https://sorrida.de" });
    expect(ohneTags(html)).toContain("Pilotplatz für Ihre Praxis anfragen");
    expect(ohneTags(html)).not.toContain("Wir suchen Pilotpraxen");
  });

  it("Gastzugang offen: Demo-Praxis; zu: Vorschau des Fachs, bei „andere“ die Vorschau ohne Fach", () => {
    const offen = karte();
    expect(offen).toContain('href="/demo?fach=hausarzt"');
    expect(ohneTags(offen)).toContain("Lieber erst selbst ansehen? Demo-Praxis öffnen, ohne Anmeldung.");
    const zu = karte({ gastzugang: false });
    expect(zu).not.toContain('href="/demo');
    expect(zu).toContain('href="/vorschau?fach=hausarzt"');
    expect(ohneTags(zu)).toContain("Lieber erst selbst ansehen? Vorschau ansehen, ohne Anmeldung.");
    const andere = karte({ fach: "andere", kurz: "Ihre Fachrichtung", gastzugang: false });
    expect(andere).toContain('href="/vorschau"');
    for (const html of [offen, zu]) {
      expect(html).toContain('href="/vertrauen"');
      expect(ohneTags(html)).toContain("Wie Sorrida mit Daten umgeht: So geht Sorrida mit Daten um.");
    }
  });

  it("Team-Satz mit E-Mail ohne Empfänger: Betreff und Adresse der Seite", () => {
    const html = karte();
    expect(ohneTags(html)).toContain("Sie arbeiten im Team einer Praxis und möchten Sorrida vorschlagen? Fragen Sie gern an. Auf Wunsch sprechen wir gemeinsam mit Ihrer Praxisleitung.");
    const href = html.match(/href="(mailto:[^"]*)"[^>]*data-testid="pilot-teilen"/)?.[1]?.replace(/&amp;/g, "&");
    expect(href).toBe(
      `mailto:?subject=${encodeURIComponent(TEILEN_BETREFF)}&body=${encodeURIComponent("Zum Ansehen: https://sorrida.de/fachgebiete/hausarzt")}`,
    );
    expect(TEILEN_BETREFF).toBe("Sorrida: Pilotprogramm für unsere Praxis");
  });

  it("jede Seite mit der Karte gibt Gastzugang und Adresse vom Server mit", () => {
    const wurzel = path.resolve(__dirname, "..");
    for (const datei of ["app/fachgebiete/[id]/page.tsx", "app/fachgebiete/andere/page.tsx", "app/register/page.tsx", "app/hilfe/page.tsx"]) {
      const s = readFileSync(path.join(wurzel, datei), "utf8");
      expect(s, datei).toMatch(/gastzugang=\{gastzugangOffen\(\)\}/);
      expect(s, datei).toMatch(/teilenAdresse=\{/);
    }
    expect(readFileSync(path.join(wurzel, "app/fachgebiete/[id]/page.tsx"), "utf8")).toContain("teilenAdresse={`${websiteBasis()}/fachgebiete/${s.id}`}");
  });
});
