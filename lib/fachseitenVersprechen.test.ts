import { describe, expect, it } from "vitest";
import { entlastungKarten } from "@/components/Entlastung";
import { DENTAL_SHOWCASE } from "@/lib/dentalShowcase";
import { ALLE_SPECIALTIES } from "@/lib/specialties";

// Feste Regel des Inhabers: Sorrida verspricht keine Zeitersparnis und nicht weniger Arbeit, solange nichts gemessen ist.
// Erlaubt bleibt, das Problem zu benennen („kostet die Erklärung jedes Mal Zeit“). Geprüft werden alle Texte, die auf einer
// Fachseite (app/fachgebiete/[id]) über Sorrida stehen: Überschrift, Einleitung, Beispiel, Kurztext und die Entlastung-Karten.
const VERSPRECHEN =
  /\bspar(t|en|e|st)\b|\bgespart|einspar|Zeitersparnis|Zeitgewinn|\bschneller\b|weniger (Arbeit|Schreibarbeit|Aufwand|Zeit|Anrufe|Rückfragen|Missverständnisse)|\d+\s*(Minuten|Stunden)|mehr Umsatz/i;

describe("Fachseiten versprechen keine Zeitersparnis", () => {
  const seiten = [DENTAL_SHOWCASE, ...ALLE_SPECIALTIES];

  it.each(seiten.map((s) => [s.id, s] as const))("%s", (_id, s) => {
    const { headline, problem, beispiel } = s.marketing;
    for (const text of [s.teaser, headline, problem, beispiel]) {
      expect(text?.length).toBeGreaterThan(10);
      expect(text).not.toMatch(VERSPRECHEN);
    }
  });

  it("die Entlastung-Karten in jeder Fassung", () => {
    for (const gruppe of [undefined, "arzt", "zahn", "therapie", "andere"] as const)
      for (const k of entlastungKarten(gruppe)) expect(`${k.titel} ${k.fakt} ${k.sorrida}`, String(gruppe)).not.toMatch(VERSPRECHEN);
  });

  it("die Prüfung erkennt den alten Satz der Ergotherapie und lässt das Benennen des Problems zu", () => {
    expect("Eine schriftliche Übersicht spart Zeit und Missverständnisse.").toMatch(VERSPRECHEN);
    expect("Am Empfang kostet die Erklärung jedes Mal Zeit.").not.toMatch(VERSPRECHEN);
    expect(ALLE_SPECIALTIES.find((s) => s.id === "ergo")!.marketing.problem).toBe(
      "Angehörige fragen, was die Behandlung ohne neues Rezept kostet. Eine schriftliche Übersicht beantwortet das, bevor die Behandlung weitergeht.",
    );
  });
});
