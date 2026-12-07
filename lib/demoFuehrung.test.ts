import { describe, expect, it } from "vitest";
import { FUEHRUNG_LEER, FUEHRUNG_SCHRITTE, fuehrungAktuell, fuehrungErledigt, fuehrungFertig, fuehrungLesen, fuehrungNachSeite, fuehrungZiel, type FuehrungSchritt } from "./demoFuehrung";
import { DEMO_BESTAETIGT_NACHNAME, PATIENTS, demoDigitalBestaetigt, demoPapierVermerk } from "./demo";
import { DEFAULT_PRICES, defaultZuschussJahr, type ProposalInput } from "./proposals";
import { computeProposal } from "./proposalSchema";
import { vereinbarungNoetig, vereinbarungStand } from "./vereinbarung";
import { billingCheck } from "./billingCheck";

const schritt = (nr: FuehrungSchritt) => FUEHRUNG_SCHRITTE.find((s) => s.nr === nr)!;

describe("Führung im Gastzugang", () => {
  it("hat vier Schritte in fester Reihenfolge, Schritt 4 führt zur Prüfart „ohne Vereinbarung“", () => {
    expect(FUEHRUNG_SCHRITTE.map((s) => `${s.nr} ${s.text}`)).toEqual([
      "1 Vorschlag anlegen",
      "2 Patientenansicht öffnen",
      "3 Vereinbarung drucken",
      "4 Leistung ohne Vereinbarung prüfen",
    ]);
    expect(schritt(1).href).toBe("/proposals/new");
    expect(schritt(2).href).toBeNull();
    expect(schritt(3).href).toBe("/proposals");
    expect(schritt(4).href).toBe("/abrechnungspruefung#ohne_vereinbarung");
  });

  it("liest gespeicherte Stände robust und nur die Schritte 1 bis 4", () => {
    expect(fuehrungLesen(null)).toEqual(FUEHRUNG_LEER);
    expect(fuehrungLesen("kein json")).toEqual(FUEHRUNG_LEER);
    expect(fuehrungLesen("null")).toEqual(FUEHRUNG_LEER);
    expect(fuehrungLesen('{"erledigt":[4,1,7,"x"]}').erledigt).toEqual([1, 4]);
    expect(fuehrungLesen(JSON.stringify({ erledigt: [3, 1, 7, "x"], warNeu: true, zu: "ja" }))).toEqual({ erledigt: [1, 3], warNeu: true, zu: false });
  });

  it("Schritt 1 ist geschafft, wenn nach „Vorschlag anlegen“ ein Vorschlag offen ist", () => {
    let z = fuehrungNachSeite(FUEHRUNG_LEER, "/proposals/new");
    expect(z.warNeu).toBe(true);
    expect(z.erledigt).toEqual([]);
    z = fuehrungNachSeite(z, "/proposals/cabc123");
    expect(z.erledigt).toEqual([1]);
  });

  it("ein Vorschlag ohne den Weg über „neu“ zählt nicht als Schritt 1", () => {
    expect(fuehrungNachSeite(FUEHRUNG_LEER, "/proposals/cabc123").erledigt).toEqual([]);
    expect(fuehrungNachSeite({ ...FUEHRUNG_LEER, warNeu: true }, "/proposals/nachfassen").erledigt).toEqual([]);
    expect(fuehrungNachSeite({ ...FUEHRUNG_LEER, warNeu: true }, "/proposals").erledigt).toEqual([]);
  });

  it("die Abrechnungsprüfung hakt Schritt 4 ab, der Eingang nichts mehr", () => {
    expect(fuehrungNachSeite(FUEHRUNG_LEER, "/abrechnungspruefung").erledigt).toEqual([4]);
    expect(fuehrungNachSeite(FUEHRUNG_LEER, "/eingang")).toBe(FUEHRUNG_LEER);
    expect(fuehrungNachSeite(FUEHRUNG_LEER, "/eingang/irgendwas")).toBe(FUEHRUNG_LEER);
    // Seiten mit ähnlichem Anfang zählen nicht
    expect(fuehrungNachSeite(FUEHRUNG_LEER, "/abrechnung").erledigt).toEqual([]);
  });

  it("Klicks haken Schritt 2 und 3 ab, ohne Doppel", () => {
    expect(fuehrungErledigt(FUEHRUNG_LEER, 2).erledigt).toEqual([2]);
    expect(fuehrungErledigt({ ...FUEHRUNG_LEER, erledigt: [2] }, 2).erledigt).toEqual([2]);
    expect(fuehrungErledigt({ ...FUEHRUNG_LEER, erledigt: [4, 1] }, 3).erledigt).toEqual([1, 3, 4]);
  });

  it("der aktuelle Schritt ergibt sich aus der Seite, sonst ist es der erste offene", () => {
    expect(fuehrungAktuell(FUEHRUNG_LEER, "/dashboard")).toBe(1);
    expect(fuehrungAktuell({ ...FUEHRUNG_LEER, erledigt: [1] }, "/dashboard")).toBe(2);
    expect(fuehrungAktuell({ ...FUEHRUNG_LEER, erledigt: [1, 2] }, "/dashboard")).toBe(3);
    expect(fuehrungAktuell({ ...FUEHRUNG_LEER, erledigt: [1, 2, 3] }, "/dashboard")).toBe(4);
    expect(fuehrungAktuell({ ...FUEHRUNG_LEER, erledigt: [2] }, "/proposals/new")).toBe(1);
    // Auf der Vorschlagsseite: erst die Patientenansicht, dann die Vereinbarung drucken.
    expect(fuehrungAktuell({ ...FUEHRUNG_LEER, erledigt: [1], warNeu: true }, "/proposals/cabc123")).toBe(2);
    expect(fuehrungAktuell({ ...FUEHRUNG_LEER, erledigt: [1, 2] }, "/proposals/cabc")).toBe(3);
    expect(fuehrungAktuell({ ...FUEHRUNG_LEER, erledigt: [1, 2, 3] }, "/proposals/cabc")).toBe(4);
    // In der Abrechnungsprüfung ist Schritt 4 schon erledigt: gezeigt wird der erste offene von 1 bis 3.
    expect(fuehrungAktuell({ ...FUEHRUNG_LEER, erledigt: [4] }, "/abrechnungspruefung")).toBe(1);
    expect(fuehrungAktuell({ ...FUEHRUNG_LEER, erledigt: [1, 2, 4] }, "/abrechnungspruefung")).toBe(3);
    // Im Eingang gibt es keine Sonderregel mehr.
    expect(fuehrungAktuell({ ...FUEHRUNG_LEER, erledigt: [1] }, "/eingang")).toBe(2);
  });

  it("Schritt 3 springt auf der Vorschlagsseite zur Karte der Vereinbarung", () => {
    expect(fuehrungZiel(schritt(3), "/proposals/cabc")).toBe("/proposals/cabc#vereinbarung");
    expect(fuehrungZiel(schritt(3), "/dashboard")).toBe("/proposals");
    expect(fuehrungZiel(schritt(3), "/proposals/new")).toBe("/proposals");
    expect(fuehrungZiel(schritt(3), "/proposals/nachfassen")).toBe("/proposals");
    expect(fuehrungZiel(schritt(1), "/proposals/cabc")).toBe("/proposals/new");
    expect(fuehrungZiel(schritt(2), "/proposals/cabc")).toBeNull();
    expect(fuehrungZiel(schritt(4), "/proposals/cabc")).toBe("/abrechnungspruefung#ohne_vereinbarung");
  });

  it("ist erst fertig, wenn alle vier Schritte erledigt sind", () => {
    expect(fuehrungFertig({ ...FUEHRUNG_LEER, erledigt: [1, 2] })).toBe(false);
    expect(fuehrungFertig({ ...FUEHRUNG_LEER, erledigt: [1, 2, 3] })).toBe(false);
    const fertig = { ...FUEHRUNG_LEER, erledigt: [1, 2, 3, 4] as FuehrungSchritt[] };
    expect(fuehrungFertig(fertig)).toBe(true);
    expect(fuehrungAktuell(fertig, "/dashboard")).toBeNull();
  });
});

describe("Demo-Daten für Schritt 3 und 4", () => {
  const now = new Date("2026-11-02T09:00:00Z");
  const k = PATIENTS.find((p) => p.lastName === DEMO_BESTAETIGT_NACHNAME)!;
  const input: ProposalInput = {
    ...k.proposal!.input,
    patient: { age: 51, insurance: k.insuranceType, bonusYears: k.proposal!.bonusYears, haertefall: false, erstattungProzent: 0, zuschussJahr: defaultZuschussJahr(now) },
  };
  const computed = computeProposal({ input, choices: k.proposal!.choices ?? {}, prices: DEFAULT_PRICES, patientName: "Anna Krüger", practiceName: "Praxis am Markt (Demo)", date: now });
  const status = k.proposal!.status;
  const bestaetigt = demoDigitalBestaetigt({ status, ...computed, input, name: "Anna Krüger", practiceName: "Praxis am Markt (Demo)", am: now });

  it("Anna Krügers Vorschlag ist angenommen und braucht eine Vereinbarung (Plan über der Basis)", () => {
    expect(status).toBe("ANGENOMMEN");
    expect(computed.planTotalCent).toBeGreaterThan(computed.baseTotalCent);
    expect(vereinbarungNoetig({ status, ...computed })).toBe(true);
  });

  it("er ist digital bestätigt (Portal, ohne Bild), aber ohne Papier-Vermerk", () => {
    expect(bestaetigt).not.toBeNull();
    expect(bestaetigt).toMatchObject({ agreedAt: now, agreedName: "Anna Krüger", agreedWeg: "PORTAL", agreedSignature: null });
    expect(bestaetigt!.agreedText).toContain("Praxis am Markt (Demo)");
    expect(bestaetigt!.agreedText).toContain("schriftliche Vereinbarung");
    expect(bestaetigt).not.toHaveProperty("vereinbarungPapierAt");
    // Ohne die Bestätigung hätte die Demo hier den Papier-Vermerk gesetzt.
    expect(demoPapierVermerk({ status, ...computed }, now)).toHaveProperty("vereinbarungPapierAt");

    const stand = vereinbarungStand({ status, ...computed, ...bestaetigt! });
    expect(stand.digital?.weg).toBe("PORTAL");
    expect(stand.papier).toBeNull();
    expect(stand.noetig).toBe(true);
  });

  it("die Abrechnungsprüfung zeigt dafür „Vereinbarung auf Papier nicht vermerkt“", () => {
    const befunde = billingCheck({
      now,
      appointments: [],
      reports: [],
      proposals: [
        {
          id: "demo-krueger",
          patientId: "p1",
          status,
          eigenanteilCent: computed.eigenanteilCent,
          updatedAt: now,
          invoiced: true,
          agreedAt: bestaetigt!.agreedAt,
          baseTotalCent: computed.baseTotalCent,
          planTotalCent: computed.planTotalCent,
          vereinbarungVermerkt: false,
        },
      ],
      catalog: new Map(),
      patientName: new Map([["p1", "Anna Krüger"]]),
    });
    expect(befunde.some((b) => b.art === "ohne_vereinbarung" && b.schluessel === "ohne_vereinbarung:demo-krueger")).toBe(true);
  });

  it("ohne Wahl über der Basis gibt es keine erfundene Bestätigung", () => {
    expect(demoDigitalBestaetigt({ status: "ANGENOMMEN", baseTotalCent: 1000, planTotalCent: 1000, input, choices: {}, name: "Anna Krüger", practiceName: "Praxis", am: now })).toBeNull();
    expect(demoDigitalBestaetigt({ status: "ABGELEHNT", baseTotalCent: 0, planTotalCent: 5000, input, choices: {}, name: "Anna Krüger", practiceName: "Praxis", am: now })).toBeNull();
  });
});
