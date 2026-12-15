// Die Prüfung im Browser (pilotPflichtPruefen, ohne zod) gibt je Feld dieselbe erste Meldung wie leadSchema auf dem Server.
import { describe, expect, it } from "vitest";
import { kontaktGueltig, LEAD_BEHANDLER, LEAD_PVS, pilotPflichtPruefen, type PilotPflichtFeld } from "@/lib/leadFelder";
import { LEAD_PVS as LEAD_PVS_ALT, leadSchema } from "@/lib/leads";

const PFLICHT = leadSchema.pick({ practiceName: true, contactName: true, contact: true });

/** Erste Meldung je Feld aus leadSchema, wie das Formular sie früher bildete. */
function mitZod(form: Record<PilotPflichtFeld, string>) {
  const neu: Partial<Record<PilotPflichtFeld, string>> = {};
  const r = PFLICHT.safeParse(form);
  if (!r.success) for (const i of r.error.issues) neu[i.path[0] as PilotPflichtFeld] ??= i.message;
  return neu;
}

const GUT = { practiceName: "Praxis am Markt", contactName: "Anna Weber", contact: "anna@praxis.de" };
const lang = "x".repeat(121);

/** Eingaben für alle drei Felder: leer, ein Zeichen, nur Leerzeichen, zu lang, Grenzfälle beim Kontakt, gültige Werte. */
const EINGABEN = ["", "a", "ab", "   ", "  a  ", " ab ", lang, "x".repeat(120), "a@b", "12345", "12 34 5", "+49 (0) 30/1234", "abcde", "1234", "0171-234 56 78", "1234@", "  12345  ", "1".repeat(121), "Dr. Müller", "info@praxis-sonnenberg.de"];

describe("lib/leadFelder.ts: Pflichtfelder der Pilot-Anfrage ohne zod", () => {
  it("gibt je Feld dieselbe erste Meldung wie leadSchema", () => {
    let geprueft = 0;
    for (const feld of ["practiceName", "contactName", "contact"] as const) {
      for (const wert of EINGABEN) {
        const form = { ...GUT, [feld]: wert };
        expect(pilotPflichtPruefen(form), `${feld} = ${JSON.stringify(wert)}`).toEqual(mitZod(form));
        geprueft++;
      }
    }
    expect(geprueft).toBeGreaterThanOrEqual(36);
  });

  it("alles leer: drei Meldungen, gültige Werte: keine", () => {
    const leer = { practiceName: "", contactName: "", contact: "" };
    expect(pilotPflichtPruefen(leer)).toEqual(mitZod(leer));
    expect(Object.keys(pilotPflichtPruefen(leer))).toHaveLength(3);
    expect(pilotPflichtPruefen(GUT)).toEqual({});
    expect(mitZod(GUT)).toEqual({});
  });

  it("Kontakt: „@“ oder mindestens 5 Ziffern", () => {
    expect(kontaktGueltig("a@b")).toBe(true);
    expect(kontaktGueltig("12 34 5")).toBe(true);
    expect(kontaktGueltig("+49 (0) 30/1234")).toBe(true);
    expect(kontaktGueltig("1234")).toBe(false);
    expect(kontaktGueltig("abcde")).toBe(false);
  });

  it("Listen wie bisher; lib/leads.ts gibt dieselben weiter", () => {
    expect(LEAD_BEHANDLER).toEqual(["1", "2–3", "4–5", "mehr als 5"]);
    expect(LEAD_PVS_ALT).toBe(LEAD_PVS);
    expect(leadSchema.shape.dentists.options).toEqual([...LEAD_BEHANDLER]);
  });
});
