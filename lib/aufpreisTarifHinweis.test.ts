import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TARIF_HINWEIS, hinweisNebenAufpreis } from "@/lib/aufpreisSatz";
import { aufpreisGegenBasis, buildProposal, DEFAULT_PRICES, type PatientFactors, type ProposalInput } from "@/lib/proposals";
import { Punkt } from "@/components/vorschlag/Punkt";
import { SPECIALTIES } from "@/lib/specialties";

// Privatversicherte: Die Aufpreis-Zeile nennt den Tarif schon („Ob Ihre Versicherung etwas erstattet, hängt von Ihrem
// Tarif ab.“). Der fast gleiche Tarif-Hinweis steht dann nicht noch einmal darunter.

const pkv: PatientFactors = { age: 46, insurance: "PKV", bonusYears: 0, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026 };

describe("Tarif-Hinweis neben der Aufpreis-Zeile", () => {
  it("fällt nur weg, wenn die Aufpreis-Zeile den Tarif nennt", () => {
    expect(hinweisNebenAufpreis(TARIF_HINWEIS, { art: "tarif", betrag: 90, zusatz: true, ohneErstattung: false })).toBeUndefined();
    expect(hinweisNebenAufpreis(TARIF_HINWEIS, { art: "tarif", betrag: 90, zusatz: false, ohneErstattung: true })).toBe(TARIF_HINWEIS);
    expect(hinweisNebenAufpreis(TARIF_HINWEIS, null)).toBe(TARIF_HINWEIS);
    expect(hinweisNebenAufpreis("Kasse zahlt bei Verordnung.", { art: "tarif", betrag: 90, zusatz: true, ohneErstattung: false })).toBe("Kasse zahlt bei Verordnung.");
    expect(hinweisNebenAufpreis(undefined, null)).toBeUndefined();
  });

  it("steht in keinem Fach zweimal untereinander in der Karte", () => {
    let geprueft = 0;
    for (const spec of SPECIALTIES) {
      const input = { teeth: {}, globals: {}, patient: pkv, fach: spec.id, anlaesse: spec.anlaesse.map((a) => a.id), med: {} } as ProposalInput;
      const items = buildProposal(input, DEFAULT_PRICES);
      for (const item of items) {
        const html = renderToStaticMarkup(createElement(Punkt, {
          item, zusaetze: items.filter((z) => z.zusatz && z.hauptKey === item.key), alle: items, choices: {}, onWahl: () => {}, gesperrt: false,
          factors: pkv, zahn: false, gespraech: false, jahr: 2026, zeigeVergleich: false,
          woerter: { person: "Patient", mitPerson: "mit dem Patienten", fuerPerson: "für den Patienten" },
        }));
        for (const o of item.options) {
          const a = aufpreisGegenBasis(item, o, pkv, { zahn: false, alle: items });
          if (o.hinweis === TARIF_HINWEIS && a?.art === "tarif" && !a.ohneErstattung) geprueft++;
        }
        // Je Karte bzw. Zusatzzeile (ein label): Aufpreis-Zeile mit Tarif und Tarif-Hinweis nie zusammen.
        for (const teil of html.split("<label").slice(1).map((x) => x.split("</label>")[0])) {
          if (teil.includes("Ob Ihre Versicherung etwas erstattet")) expect(teil).not.toContain(TARIF_HINWEIS);
        }
      }
    }
    expect(geprueft).toBeGreaterThan(0);
  });
});
