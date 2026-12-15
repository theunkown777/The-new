import { describe, expect, it } from "vitest";
import { BEISPIEL_FACH, BLATT_NOTIZEN, beispielBlatt, blattNotizen } from "./beispielblatt";
import { UNTERSCHRIFT_VORAB } from "./agreement";
import { DENTAL_ID, SPECIALTIES } from "./specialties";
import { VORSCHAU_AUSWAHL, VORSCHAU_PATIENT, vorschauInput, vorschauItems } from "./vorschauDemo";
import { formatEuro, money } from "./proposals";

const woerter = (s: string) => s.trim().split(/\s+/).length;

describe("Beispielblatt der Startseite (Hautarztpraxis)", () => {
  const b = beispielBlatt(BEISPIEL_FACH);

  it("zeigt Hautkrebs-Screening als Kassenleistung zuerst, dann die Auflichtmikroskopie mit Preis", () => {
    expect(BEISPIEL_FACH).toBe("haut");
    expect(b.praxis).toBe("Hautarztpraxis am Markt");
    expect(b.patientin).toBe("Patientin: Martina Weber");
    expect(b.zeilen).toHaveLength(2);
    const [kasse, igel] = b.zeilen;
    expect(kasse).toMatchObject({ name: "Hautkrebs-Screening", art: "Kassenleistung", kasse: true, betrag: "0 €", hinweis: "Kassenleistung ab 35 alle zwei Jahre" });
    expect(igel).toMatchObject({ name: "Auflichtmikroskopie auffälliger Muttermale", art: "Selbstzahlerleistung (IGeL)", kasse: false, betrag: "35 €", kasseWenn: "Bei verdächtigen Malen Kassenleistung." });
    expect(igel.hinweis).toBeUndefined();
    expect(b.eigenanteil).toEqual({ mit: "Auflichtmikroskopie auffälliger Muttermale", betrag: "35 €", zuzahlung: false });
  });

  it("nimmt den Satz zur Unterschrift unverändert aus der Bestätigung", () => {
    expect(b.unterschrift).toBe(UNTERSCHRIFT_VORAB);
    expect(UNTERSCHRIFT_VORAB).toBe("Die schriftliche Vereinbarung unterschreibe ich vor der Behandlung in der Praxis. Ich kann meine Entscheidung bis dahin jederzeit ändern.");
    expect(b.fussnote).toBe("Beispiel mit erfundener Patientin. Den Preis legt jede Praxis selbst fest.");
  });

  it("zeigt nur die Notizen, deren Bezug im Blatt steht, fortlaufend nummeriert", () => {
    const n = blattNotizen(b);
    expect(n.map((x) => x.wo)).toEqual(["kopf", "kasse", "kassewenn", "eigen", "unterschrift"]);
    expect(n.map((x) => x.nr)).toEqual([1, 2, 3, 4, 5]);
  });

  it("Notizen sind kurz: höchstens 25 Wörter, Leitwort und Text enden mit Satzzeichen", () => {
    expect(BLATT_NOTIZEN.map((x) => x.nr)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const x of BLATT_NOTIZEN) {
      expect(woerter(`${x.leitwort} ${x.text}`), x.leitwort).toBeLessThanOrEqual(25);
      expect(x.leitwort, x.leitwort).toMatch(/[.?]$/);
      expect(x.text, x.leitwort).toMatch(/\.$/);
    }
  });
});

describe("Beispielblatt für alle Fächer", () => {
  const faecher = [...new Set([...VORSCHAU_AUSWAHL, ...SPECIALTIES.map((s) => s.id), DENTAL_ID])];

  it.each(faecher)("%s: ohne Fehler, Kassenzeile zuerst, höchstens max Zeilen", (fach) => {
    for (const max of [2, 4]) {
      const b = beispielBlatt(fach, max);
      expect(b.zeilen.length).toBeLessThanOrEqual(max);
      expect(b.praxis.endsWith(" am Markt")).toBe(true);
      // Kasse steht vor allem anderen: Nach der ersten Nicht-Kassenzeile kommt keine Kassenzeile mehr.
      const erste = b.zeilen.findIndex((z) => !z.kasse);
      if (erste >= 0) expect(b.zeilen.slice(erste).some((z) => z.kasse), fach).toBe(false);
      for (const z of b.zeilen) {
        expect(z.betrag, `${fach} ${z.name}`).toMatch(/\d €$/);
        expect(z.art.length, `${fach} ${z.name}`).toBeGreaterThan(3);
        if (!z.kasse) expect(z.hinweis).toBeUndefined();
      }
      expect(b.eigenanteil === null).toBe(!b.zeilen.some((z) => !z.kasse));
    }
  });

  it("Zahn: nur die erste Position, Beträge mit „ca.“", () => {
    const b = beispielBlatt(DENTAL_ID, 4);
    expect(b.praxis).toBe("Zahnarztpraxis am Markt");
    expect(b.zeilen.length).toBeGreaterThan(0);
    for (const z of b.zeilen) expect(z.betrag).toMatch(/^ca\. /);
    expect(b.zeilen[0].kasse).toBe(true);
  });

  it("wer mehr Zeilen zulässt, bekommt dieselben Zeilen am Anfang", () => {
    for (const fach of VORSCHAU_AUSWAHL) {
      const zwei = beispielBlatt(fach, 2).zeilen.map((z) => z.id);
      expect(beispielBlatt(fach, 4).zeilen.slice(0, zwei.length).map((z) => z.id), fach).toEqual(zwei);
    }
  });
});

describe("Beispielblatt mit Zuzahlung (Physiotherapie)", () => {
  it("die Summe ist dieselbe wie in der Patientenansicht: Zuzahlung der Kassenleistung plus Selbstzahlerleistung", () => {
    const b = beispielBlatt("physio", 4);
    const [kasse, selbst] = b.zeilen;
    expect(kasse.kasse).toBe(true);
    expect(selbst.kasse).toBe(false);
    // Patientenansicht: je Position die gewählte Möglichkeit, Betrag über money() (lib/proposals.ts).
    const items = vorschauItems(vorschauInput("physio"));
    const option = (id: string) => items.flatMap((i) => i.options).find((o) => o.id === id)!;
    const app = money(option(kasse.id), VORSCHAU_PATIENT).eigen + money(option(selbst.id), VORSCHAU_PATIENT).eigen;
    expect(money(option(kasse.id), VORSCHAU_PATIENT).eigen).toBeGreaterThan(0);
    expect(b.eigenanteil).toEqual({ mit: selbst.name, betrag: formatEuro(app), zuzahlung: true });
    expect(b.eigenanteil!.betrag).not.toBe(selbst.betrag);
  });

  it("ohne Zuzahlung (Haut) bleibt die Summe der Betrag der Selbstzahlerleistung", () => {
    expect(beispielBlatt(BEISPIEL_FACH).eigenanteil).toMatchObject({ betrag: "35 €", zuzahlung: false });
  });
});
