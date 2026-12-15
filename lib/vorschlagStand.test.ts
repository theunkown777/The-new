import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ENDGUELTIG_HINWEIS, endgueltigFrage, gespeichertZiel, istEndgueltig, patientWahlGueltig, vorschlagStand, wahlWeichtAb, zielHatLinkKasten, type VorschlagStandEingabe } from "@/lib/vorschlagStand";
import type { ProposalItem } from "@/lib/proposals";

const jetzt = new Date("2026-12-15T10:00:00Z");
const tag = (n: number) => new Date(jetzt.getTime() + n * 864e5);
const basis: VorschlagStandEingabe = { status: "ENTWURF", baseTotalCent: 0, planTotalCent: 12000, eigenanteilCent: 12000 };
const erledigt = (p: VorschlagStandEingabe) => vorschlagStand(p, jetzt).schritte.filter((s) => s.erledigt).map((s) => s.id);

describe("vorschlagStand: sechs Schritte aus vorhandenen Feldern", () => {
  it("frischer Entwurf: nichts erledigt, nächster Schritt ist der Link", () => {
    const s = vorschlagStand(basis, jetzt);
    expect(s.schritte.map((x) => x.titel)).toEqual(["Link gegeben", "Geöffnet", "Rückmeldung", "Digital bestätigt", "Papier vermerkt", "Abgerechnet"]);
    expect(erledigt(basis)).toEqual([]);
    expect(s.offen).toBe(true);
    expect(s.naechster?.id).toBe("link");
    expect(s.naechster?.ziel).toBe("#patient-link");
  });

  it("Link gegeben, geöffnet, Rückmeldung: Schritte der Reihe nach erledigt", () => {
    const gegeben = { ...basis, shareCreatedAt: tag(-2), shareTokenHash: "h", shareExpiresAt: tag(28) };
    expect(erledigt(gegeben)).toEqual(["link"]);
    expect(vorschlagStand(gegeben, jetzt).naechster?.id).toBe("papier");
    expect(erledigt({ ...gegeben, patientViewedAt: tag(-1) })).toEqual(["link", "geoeffnet"]);
    expect(erledigt({ ...gegeben, patientViewedAt: tag(-1), patientResponse: "INTERESSE" })).toEqual(["link", "geoeffnet", "rueckmeldung"]);
  });

  it("digital bestätigt am Tablet zählt als Rückmeldung, aber nicht als geöffneter Link", () => {
    expect(erledigt({ ...basis, agreedAt: tag(0) })).toEqual(["rueckmeldung", "digital"]);
  });

  it("nur Kassenleistung gewählt: Papier entfällt", () => {
    const s = vorschlagStand({ ...basis, planTotalCent: 0, eigenanteilCent: 0 }, jetzt);
    expect(s.schritte.find((x) => x.id === "papier")?.entfaellt).toBe(true);
    expect(s.schritte.find((x) => x.id === "abgerechnet")?.entfaellt).toBe(true);
  });

  it("angenommen: offen, bis Papier und Abrechnung vermerkt sind; Sprung zu #abgerechnet", () => {
    const angenommen = { ...basis, status: "ANGENOMMEN", shareCreatedAt: tag(-5) };
    const a = vorschlagStand(angenommen, jetzt);
    expect(a.offen).toBe(true);
    expect(a.naechster?.id).toBe("papier");
    expect(a.naechster?.ziel).toBe("#vereinbarung");
    const b = vorschlagStand({ ...angenommen, vereinbarungPapierAt: tag(-1) }, jetzt);
    expect(b.naechster?.id).toBe("abgerechnet");
    expect(b.naechster?.ziel).toBe("#abgerechnet");
    const c = vorschlagStand({ ...angenommen, vereinbarungPapierAt: tag(-1), pvsAbgerechnetAt: tag(0) }, jetzt);
    expect(c.offen).toBe(false);
    expect(c.naechster).toBeNull();
  });

  it("„Abgerechnet“ springt erst nach der Annahme, vorher gibt es den Bereich nicht", () => {
    expect(vorschlagStand(basis, jetzt).schritte.find((x) => x.id === "abgerechnet")?.ziel).toBeNull();
  });

  it("abgelehnt: nichts mehr offen, keine Sprünge zur Vereinbarung", () => {
    const s = vorschlagStand({ ...basis, status: "ABGELEHNT" }, jetzt);
    expect(s.offen).toBe(false);
    expect(s.naechster).toBeNull();
    expect(s.schritte.find((x) => x.id === "papier")?.ziel).toBeNull();
  });

  it("die Sprungziele gibt es auf der Detailseite", () => {
    const seite = readFileSync("app/(app)/proposals/[id]/page.tsx", "utf8");
    const panel = readFileSync("components/PatientLinkPanel.tsx", "utf8");
    expect(panel).toMatch(/id="patient-link"/);
    expect(panel).toMatch(/scroll-mt-6/);
    expect(seite).toMatch(/id="vereinbarung"/);
    expect(seite).toMatch(/id="abgerechnet"/);
  });
});

describe("gespeichertZiel: nach dem ersten Speichern", () => {
  it("Standard: Detailseite beim Link-Kasten", () => {
    expect(gespeichertZiel({ prefix: "/proposals/", id: "v1", mitLink: zielHatLinkKasten("/proposals/") })).toBe("/proposals/v1#patient-link");
  });
  it("Schnellvorschlag: QR-Code-Abfrage vor dem Hash", () => {
    expect(gespeichertZiel({ prefix: "/proposals/", id: "v1", schnell: true, mitLink: true })).toBe("/proposals/v1?qr=1#patient-link");
  });
  it("Einbettung in die Praxissoftware: hat den Link-Kasten auch", () => {
    expect(zielHatLinkKasten("/embed/proposal/")).toBe(true);
    expect(gespeichertZiel({ prefix: "/embed/proposal/", id: "v1", mitLink: zielHatLinkKasten("/embed/proposal/") })).toBe("/embed/proposal/v1#patient-link");
    expect(gespeichertZiel({ prefix: "/embed/proposal/", id: "v1", schnell: true, mitLink: true })).toBe("/embed/proposal/v1?qr=1#patient-link");
    expect(readFileSync("app/embed/proposal/[id]/page.tsx", "utf8")).toContain("<PatientLinkPanel");
  });
  it("ohne Link-Kasten (Bericht): kein Hash", () => {
    expect(zielHatLinkKasten("/embed/report/")).toBe(false);
    expect(gespeichertZiel({ prefix: "/embed/report/", id: "r1", mitLink: zielHatLinkKasten("/embed/report/") })).toBe("/embed/report/r1");
    expect(gespeichertZiel({ prefix: "/proposals/", id: "v1" })).toBe("/proposals/v1");
  });
  it("der Editor nutzt die Funktion", () => {
    expect(readFileSync("components/ProposalEditor.tsx", "utf8")).toMatch(/gespeichertZiel\(\{ prefix: savedHrefPrefix/);
  });
});

describe("Wahl des Patienten und Rückfrage vor endgültigem Status", () => {
  const opt = (id: string, type = "kasse") => ({ id, type }) as unknown as ProposalItem["options"][number];
  const items = [
    { key: "a", where: "", title: "A", options: [opt("a1"), opt("a2", "privat")], recommended: "a1", notes: [], excluded: [] },
    { key: "b", where: "", title: "B", options: [opt("b1", "privat")], recommended: null, notes: [], excluded: [] },
  ] as ProposalItem[];

  it("bestätigte Wahl vor bloß gewählter, nur bekannte Einträge", () => {
    expect(patientWahlGueltig(items, { a: "a2" }, { a: "a1" })).toEqual({ a: "a2" });
    expect(patientWahlGueltig(items, null, { a: "a1", x: "y", b: "zz" })).toEqual({ a: "a1" });
    expect(patientWahlGueltig(items, null, { b: "-" })).toEqual({ b: "-" });
    expect(patientWahlGueltig(items, null, null)).toBeNull();
    expect(patientWahlGueltig(items, undefined, { x: "1" })).toBeNull();
  });

  it("erkennt, ob die Planung von der Wahl abweicht", () => {
    expect(wahlWeichtAb(items, {}, { a: "a1" })).toBe(false);
    expect(wahlWeichtAb(items, {}, { a: "a2" })).toBe(true);
    expect(wahlWeichtAb(items, { a: "a2" }, { a: "a2" })).toBe(false);
    expect(wahlWeichtAb(items, { b: "-" }, { b: "-" })).toBe(false);
    expect(wahlWeichtAb(items, {}, null)).toBe(false);
  });

  it("fragt nur vor Angenommen und Abgelehnt", () => {
    expect(["ENTWURF", "BESPROCHEN", "ANGENOMMEN", "ABGELEHNT"].filter(istEndgueltig)).toEqual(["ANGENOMMEN", "ABGELEHNT"]);
    expect(endgueltigFrage("Angenommen")).toBe("Als „Angenommen“ markieren? Danach lassen sich Befund und Wahl nicht mehr ändern.");
    expect(endgueltigFrage("Abgelehnt")).toContain(ENDGUELTIG_HINWEIS);
  });
});
