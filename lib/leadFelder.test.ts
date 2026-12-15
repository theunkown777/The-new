// Die Prüfung im Browser (pilotPflichtPruefen, ohne zod) gibt je Feld dieselbe erste Meldung wie leadSchema auf dem Server.
import { describe, expect, it } from "vitest";
import { kontaktGueltig, LEAD_BEHANDLER, LEAD_PVS, pilotPflichtPruefen, supportPflichtPruefen, type PilotPflichtFeld, type SupportFeld } from "@/lib/leadFelder";
import { LEAD_PVS as LEAD_PVS_ALT, leadSchema, supportEmailHtml, supportSchema } from "@/lib/leads";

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

// Hilfe-Anfrage (components/SupportForm.tsx): dieselbe erste Meldung je Feld wie supportSchema; die Fachrichtung ist freiwillig.
const SUPPORT_FELDER = ["contactName", "practiceName", "fach", "contact", "message"] as const;
const SUPPORT_GUT: Record<SupportFeld, string> = { contactName: "Anna Weber", practiceName: "", fach: "", contact: "anna@praxis.de", message: "" };

function supportMitZod(form: Record<SupportFeld, string>) {
  const neu: Partial<Record<SupportFeld, string>> = {};
  const r = supportSchema.safeParse(form);
  if (!r.success) for (const i of r.error.issues) neu[i.path[0] as SupportFeld] ??= i.message;
  return neu;
}

describe("lib/leadFelder.ts: Felder der Hilfe-Anfrage ohne zod", () => {
  it("gibt je Feld dieselbe erste Meldung wie supportSchema", () => {
    let geprueft = 0;
    for (const feld of SUPPORT_FELDER) {
      for (const wert of [...EINGABEN, "x".repeat(2000), "x".repeat(2001)]) {
        const form = { ...SUPPORT_GUT, [feld]: wert };
        expect(supportPflichtPruefen(form), `${feld} = ${JSON.stringify(wert).slice(0, 30)}`).toEqual(supportMitZod(form));
        geprueft++;
      }
    }
    expect(geprueft).toBeGreaterThanOrEqual(100);
  });

  it("ohne Fachrichtung, Praxis und Nachricht geht die Anfrage durch", () => {
    expect(supportPflichtPruefen(SUPPORT_GUT)).toEqual({});
    expect(supportSchema.safeParse({ contactName: "Anna Weber", contact: "0171 2345678" }).success).toBe(true);
  });

  it("alles leer: Name und Kontakt fehlen, sonst nichts", () => {
    const leer = { contactName: "", practiceName: "", fach: "", contact: "", message: "" };
    expect(Object.keys(supportPflichtPruefen(leer)).sort()).toEqual(["contact", "contactName"]);
    expect(supportPflichtPruefen(leer)).toEqual(supportMitZod(leer));
  });
});

describe("lib/leads.ts: E-Mail zur Hilfe-Anfrage", () => {
  it("ohne Fach: Kopf ohne Zusatz, Fachrichtung „nicht angegeben“", () => {
    const html = supportEmailHtml({ contactName: "Anna Weber", contact: "anna@praxis.de" });
    expect(html).toContain("<p>Neue Hilfe-Anfrage über die Sorrida-Website:</p>");
    expect(html).not.toContain("Fachrichtung nicht gefunden");
    expect(html).toContain("<li><b>Fachrichtung:</b> nicht angegeben</li>");
  });

  it("mit Fach: Kopf mit Zusatz, Fach maskiert", () => {
    const html = supportEmailHtml({ contactName: "Anna", contact: "a@b", fach: "Nephrologie <b>" });
    expect(html).toContain("(Fachrichtung nicht gefunden):");
    expect(html).toContain("<li><b>Fachrichtung:</b> Nephrologie &lt;b&gt;</li>");
  });
});

describe("lib/leadFelder.ts: Psychotherapie als eigene Art", () => {
  it("Feld heißt nach Psychotherapeuten, „andere“ steht in der Software-Liste vorn", async () => {
    const { behandlerWort, pvsAuswahl } = await import("@/lib/leadFelder");
    expect(behandlerWort("psych")).toBe("Psychotherapeutinnen und Psychotherapeuten");
    expect(pvsAuswahl("psych")[0]).toBe("andere");
    expect(pvsAuswahl("psych").at(-1)).toBe("weiß nicht");
    expect(pvsAuswahl("arzt").slice(-2)).toEqual(["andere", "weiß nicht"]);
    for (const art of ["arzt", "zahn", "therapie", "psych", "andere"] as const) for (const v of pvsAuswahl(art)) expect(LEAD_PVS as readonly string[]).toContain(v);
  });

  it("Register und Pilot-Anfrage führen die psychotherapeutische Praxis als „psych“", async () => {
    const { fachRegister, pilotFaecher } = await import("@/lib/fachRegister");
    const psych = fachRegister().flatMap((g) => g.kacheln).find((k) => k.id === "psych");
    expect(psych?.art).toBe("psych");
    expect(fachRegister()[0].titel).toContain("psychotherapeutische");
    expect(pilotFaecher().flatMap((g) => g.eintraege).find((e) => e.id === "psych")?.art).toBe("psych");
  });
});
