import { describe, expect, it } from "vitest";
import { ZEICHENFLAECHE_AN, agreementSchema, agreementText } from "@/lib/agreement";

describe("agreement", () => {
  it("prüft Name und Bestätigung; ein Bild ist nicht nötig", () => {
    // Seit F1 bestätigt der Patient seine Wahl ohne Zeichenfläche.
    expect(agreementSchema.safeParse({ name: "Martina Weber", accept: true }).success).toBe(true);
    expect(agreementSchema.safeParse({ name: "M", accept: true }).success).toBe(false);
    expect(agreementSchema.safeParse({ name: "Martina Weber", accept: false }).success).toBe(false);
    // Ein mitgeschicktes Bild bleibt streng geprüft (ältere Clients).
    expect(agreementSchema.safeParse({ name: "Martina Weber", accept: true, signature: "data:image/png;base64,iVBORw0KGgo=" }).success).toBe(true);
    expect(agreementSchema.safeParse({ name: "Martina Weber", accept: true, signature: "javascript:alert(1)" }).success).toBe(false);
    expect(ZEICHENFLAECHE_AN).toBe(false);
  });
  it("GKV: Kasse zuerst, dann der Betrag, den die Praxis berechnet, und der Hinweis auf die Schriftform", () => {
    const t = agreementText({ practiceName: "Praxis", date: "01.11.2026", choices: ["Zahn 36: Keramik-Inlay"], kasse: 85, eigen: 805 });
    expect(t).toContain("Ich wähle: Zahn 36: Keramik-Inlay.");
    expect(t).toContain("Mir ist bekannt, dass meine Krankenkasse voraussichtlich 85 € übernimmt und die Praxis mir voraussichtlich 805 € berechnet.");
    expect(t.indexOf("85 €")).toBeLessThan(t.indexOf("805 €"));
    expect(t).toContain("berechnet");
    expect(t).toContain("Die schriftliche Vereinbarung unterschreibe ich vor der Behandlung in der Praxis. Ich kann meine Entscheidung bis dahin jederzeit ändern.");
    expect(t).not.toContain("Zusatzversicherung");
  });
  it("GKV mit Zusatzversicherung: Erstattung klärt der Patient selbst, ohne Betrag", () => {
    const t = agreementText({ practiceName: "Praxis", date: "01.11.2026", choices: [], kasse: 85, eigen: 805, zusatz: true });
    expect(t).toContain("Ob meine Zusatzversicherung davon etwas erstattet, kläre ich selbst mit ihr.");
    expect(t.match(/\d+ €/g)).toEqual(["85 €", "805 €"]);
  });
  it("PKV: nur der Gesamtbetrag, die Erstattung hängt vom Tarif ab und ist nicht Teil der Bestätigung", () => {
    const t = agreementText({ practiceName: "Praxis", date: "01.11.2026", choices: ["Zahn 36: Keramik-Inlay"], kasse: 0, eigen: 1200, privat: true, zusatz: true });
    expect(t).toContain("Mir ist bekannt, dass die Praxis mir voraussichtlich 1.200 € berechnet.");
    expect(t).toContain("hängt von meinem Tarif ab");
    expect(t).toContain("Das ist nicht Teil dieser Bestätigung.");
    // Kein zweiter Betrag (keine geschätzte Erstattung), keine Krankenkasse
    expect(t.match(/\d[\d.]* €/g)).toEqual(["1.200 €"]);
    expect(t).not.toContain("Krankenkasse");
    expect(t).not.toContain("Zusatzversicherung");
  });
  it("in den Wörtern des Fachs: „die Apotheke mir … berechnet“", () => {
    const t = agreementText({ practiceName: "Apotheke am Markt", date: "01.11.2026", choices: [], kasse: 0, eigen: 40, privat: true, fach: "apotheke" });
    expect(t).toContain("dass die Apotheke mir voraussichtlich 40 € berechnet");
  });
});
