import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  ENDGUELTIG_HINWEIS,
  abschlussFrage,
  artImGespraech,
  gespeichertSatz,
  gespeichertTitel,
  gespeichertZiel,
  gespraechTitel,
  istEndgueltig,
  patientWahlGueltig,
  vorschlagStand,
  wahlWeichtAb,
  zielHatLinkKasten,
} from "@/lib/vorschlagStand";
import type { OptionType, ProposalItem } from "@/lib/proposals";

const lies = (d: string) => readFileSync(d, "utf8");
const erledigt = (p: Parameters<typeof vorschlagStand>[0]) => vorschlagStand(p).filter((s) => s.erledigt).map((s) => s.id);

describe("vorschlagStand: fünf Schritte aus vorhandenen Feldern", () => {
  it("frisch gespeichert: nur „Gespeichert“; der zweite Schritt heißt „Link erzeugt“", () => {
    expect(vorschlagStand({}).map((s) => s.titel)).toEqual(["Gespeichert", "Link erzeugt", "Geöffnet", "Rückmeldung", "Bestätigt"]);
    expect(erledigt({})).toEqual(["gespeichert"]);
  });
  it("der Reihe nach erledigt", () => {
    const link = { shareCreatedAt: new Date(), shareTokenHash: "h" };
    expect(erledigt(link)).toEqual(["gespeichert", "link"]);
    expect(erledigt({ ...link, patientViewedAt: new Date() })).toEqual(["gespeichert", "link", "geoeffnet"]);
    expect(erledigt({ ...link, patientViewedAt: new Date(), patientResponse: "INTERESSE" })).toEqual(["gespeichert", "link", "geoeffnet", "rueckmeldung"]);
  });
  it("am Tablet bestätigt zählt als Rückmeldung, aber nicht als geöffneter Link", () => {
    expect(erledigt({ agreedAt: new Date() })).toEqual(["gespeichert", "rueckmeldung", "bestaetigt"]);
  });
  it("nie „Link gegeben“: Sorrida weiß nicht, ob der Link angekommen ist", () => {
    expect(lies("lib/vorschlagStand.ts")).not.toContain("Link gegeben");
  });
});

describe("gespeichertZiel: nach dem ersten Speichern", () => {
  const ziel = (prefix: string, schnell = false) => gespeichertZiel({ prefix, id: "v1", schnell, mitLink: zielHatLinkKasten(prefix), gespeichert: true });
  it("Detailseite mit Erfolg-Kasten am Link", () => {
    expect(ziel("/proposals/")).toBe("/proposals/v1?gespeichert=1#patient-link");
  });
  it("Schnellvorschlag: qr=1 bleibt, beides vor dem Hash", () => {
    expect(ziel("/proposals/", true)).toBe("/proposals/v1?qr=1&gespeichert=1#patient-link");
  });
  it("eingebettet: hat den Link-Kasten auch", () => {
    expect(ziel("/embed/proposal/")).toBe("/embed/proposal/v1?gespeichert=1#patient-link");
    expect(lies("app/embed/proposal/[id]/page.tsx")).toContain("gespeichert={abfrage.gespeichert === \"1\"}");
  });
  it("Bericht ohne Link-Kasten: weder Hash noch gespeichert=1", () => {
    expect(ziel("/embed/report/")).toBe("/embed/report/v1");
    expect(gespeichertZiel({ prefix: "/proposals/", id: "v1" })).toBe("/proposals/v1");
  });
  it("der Editor nutzt die Funktion, die Detailseite liest gespeichert=1", () => {
    expect(lies("components/ProposalEditor.tsx")).toMatch(/gespeichertZiel\(\{ prefix: savedHrefPrefix/);
    expect(lies("app/(app)/proposals/[id]/page.tsx")).toContain('abfrage.gespeichert === "1"');
    expect(lies("components/PatientLinkPanel.tsx")).toMatch(/id="patient-link"/);
  });
});

describe("Wortlaut nach dem Speichern und im Gespräch", () => {
  it("Erfolg: Link an Vor- und Nachname, ohne Akte den QR-Code zeigen", () => {
    expect(gespeichertTitel("Anna Müller")).toBe("Gespeichert. Jetzt den Link an Anna Müller geben.");
    expect(gespeichertTitel(null)).toBe("Gespeichert. Jetzt den QR-Code zeigen.");
    expect(gespeichertSatz({ name: "Anna Müller", geschlecht: "W", derPerson: "Der Patient" })).toBe(
      "Zeigen Sie den QR-Code am Empfang oder schicken Sie den Link. Anna Müller sieht ihre Möglichkeiten mit Eigenanteil auf dem Handy und meldet sich mit einem Tipp zurück.",
    );
    expect(gespeichertSatz({ name: "Peter Schmidt", geschlecht: "M", derPerson: "Der Patient" })).toContain("Peter Schmidt sieht seine Möglichkeiten");
    expect(gespeichertSatz({ name: null, derPerson: "Die Klientin" })).toContain("Die Klientin sieht die Möglichkeiten");
  });
  it("Gespräch: „Ihr Vorschlag, Anna Müller“, ohne Anrede", () => {
    expect(gespraechTitel("Anna Müller")).toBe("Ihr Vorschlag, Anna Müller");
    expect(gespraechTitel(null)).toBe("Ihr Vorschlag");
  });
  it("Art der Möglichkeit in Patientensprache", () => {
    const art = (t: OptionType, pkv = false) => artImGespraech({ type: t }, pkv);
    expect([art("kasse"), art("regel"), art("mehrkosten"), art("gleichartig"), art("andersartig"), art("privatzusatz"), art("privat"), art("igel")]).toEqual([
      "Kassenleistung", "Kassenleistung", "Mit Aufpreis", "Mit Aufpreis", "Mit Aufpreis", "Mit Aufpreis", "Selbst zahlen", "Selbst zahlen",
    ]);
    expect([art("kasse", true), art("mehrkosten", true), art("igel", true)]).toEqual(["Basisleistung", "Wahlleistung", "Wahlleistung"]);
  });
  it("die Praxis-Navigation ist im Gespräch ausgeblendet", () => {
    const css = lies("app/globals.css");
    expect(css).toMatch(/html\[data-gespraech\] :is\(\.praxis-leiste, \.leiste-unten, \.praxis-app > div > header/);
    expect(css).toContain("html[data-gespraech] .praxis-app { --leiste-unten: 0px;");
    expect(lies("components/ProposalEditor.tsx")).toContain('html.dataset.gespraech = "an"');
  });
});

describe("Wahl des Patienten und Rückfrage vor einem endgültigen Status", () => {
  const opt = (id: string, type = "kasse") => ({ id, type }) as unknown as ProposalItem["options"][number];
  const items = [
    { key: "a", where: "", title: "A", options: [opt("a1"), opt("a2", "privat")], recommended: "a1", notes: [], excluded: [] },
    { key: "b", where: "", title: "B", options: [opt("b1", "privat")], recommended: null, notes: [], excluded: [] },
  ] as unknown as ProposalItem[];

  it("bestätigte Wahl vor bloß gewählter, nur bekannte Einträge", () => {
    expect(patientWahlGueltig(items, { a: "a2" }, { a: "a1" })).toEqual({ a: "a2" });
    expect(patientWahlGueltig(items, null, { a: "a1", x: "y", b: "zz" })).toEqual({ a: "a1" });
    expect(patientWahlGueltig(items, null, { b: "-" })).toEqual({ b: "-" });
    expect(patientWahlGueltig(items, undefined, null)).toBeNull();
  });
  it("erkennt, ob die Planung abweicht", () => {
    expect(wahlWeichtAb(items, {}, { a: "a1" })).toBe(false);
    expect(wahlWeichtAb(items, {}, { a: "a2" })).toBe(true);
    expect(wahlWeichtAb(items, { b: "-" }, { b: "-" })).toBe(false);
    expect(wahlWeichtAb(items, {}, null)).toBe(false);
  });
  it("fragt nur vor Angenommen und Abgelehnt, mit dem Satz zum Aufklärungsnachweis", () => {
    expect(["ENTWURF", "BESPROCHEN", "ANGENOMMEN", "ABGELEHNT"].filter(istEndgueltig)).toEqual(["ANGENOMMEN", "ABGELEHNT"]);
    expect(abschlussFrage("ANGENOMMEN")).toBe("Vorschlag als angenommen abschließen?");
    expect(abschlussFrage("ABGELEHNT")).toBe("Vorschlag als abgelehnt abschließen?");
    expect(ENDGUELTIG_HINWEIS).toBe("Danach lassen sich Befund und Wahl nicht mehr ändern. Der Vorschlag dient dann als Aufklärungsnachweis.");
  });
  it("die Rückfrage ist ein alertdialog mit Fokus auf [Abbrechen]; alle Status-Knöpfe sind Nebenknöpfe", () => {
    const q = lies("components/vorschlag/ErgebnisGespraech.tsx");
    expect(q).toContain('role="alertdialog"');
    expect(q).toContain("abbrechenRef.current?.focus()");
    expect(q).toContain("Ja, abschließen");
    expect(q).not.toMatch(/className="btn-primary[^"]*"[^>]*>\s*(Besprochen|Angenommen|Abgelehnt)/);
    for (const t of ["patient-wahl", "wahl-uebernehmen", "annehmen-patientenwahl"]) expect(q).toContain(`data-testid="${t}"`);
  });
});
