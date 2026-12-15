import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { entlastungKarten } from "@/components/Entlastung";
import { BINDUNG_SATZ, EINFUEHRUNG_SATZ, SCHNITTSTELLE_SATZ, faqVerkaufen } from "@/components/PraxisFaq";
import { WEBSITE_WISSEN } from "@/lib/hilfeWissen/website";
import { NOCH_NICHT } from "@/lib/vertrauen";

// Einwände vor der Pilot-Anfrage (Praxissoftware, Aufwand, Daten, Recht, Bindung): Die Website sagt nicht mehr, als stimmt.
// Die Anbindung an Praxissoftware ist gebaut, aber mit keiner echten Praxissoftware getestet; eine Einführungszeit ist nicht gemessen.

const lies = (datei: string) => readFileSync(join(process.cwd(), datei), "utf8");
const eintrag = (id: string) => WEBSITE_WISSEN.find((e) => e.id === id)!;
const GETESTET = "Mit einer echten Praxissoftware getestet ist das noch nicht";

describe("Anbindung an Praxissoftware: gebaut, noch nicht getestet", () => {
  it("Häufige Fragen, Frag Sorrida und /vertrauen sagen es offen", () => {
    expect(SCHNITTSTELLE_SATZ).toContain(GETESTET);
    expect(SCHNITTSTELLE_SATZ).not.toMatch(/auf Anfrage/);
    expect(eintrag("web-praxissoftware").antwort).toContain(GETESTET);
    expect(eintrag("web-doppelt").antwort).toContain(GETESTET);
    expect(NOCH_NICHT.map((p) => p.titel)).toContain("Anbindung noch nicht im Praxisalltag getestet");
  });

  it("die Karte „Kein weiteres Insel-System“ verspricht keine getestete Anbindung", () => {
    for (const g of [undefined, "zahn", "arzt"] as const) {
      const k = entlastungKarten(g).find((x) => x.titel === "Kein weiteres Insel-System")!;
      expect(k.sorrida, String(g)).toMatch(/^Gebaut, um sich aus Ihrer Praxissoftware zu öffnen/);
      expect(k.sorrida, String(g)).toContain("Den Test mit einer echten Praxissoftware machen wir im Pilot.");
    }
    expect(JSON.stringify(entlastungKarten())).not.toMatch(/Öffnet sich aus/);
  });

  it("die Fachseite nennt den Test im Pilot und die Zusatzmodule", () => {
    const seite = lies("app/fachgebiete/[id]/page.tsx");
    expect(seite.match(/öffnen\. Getestet wird das im Pilot\./g)?.length).toBe(2);
    expect(seite.match(/\(Zusatzmodul, im Pilot noch aus\)/g)?.length).toBe(2);
    expect(seite).not.toMatch(/Vorausgewählt ist immer|steht bei jeder Leistung/);
  });
});

describe("Häufige Fragen: Einwände ehrlich beantwortet", () => {
  const faq = lies("components/PraxisFaq.tsx");

  it("Reihenfolge der Fragen", () => {
    const fragen = [
      "Ist das nicht Verkaufen am Patienten?",
      "Wobei hilft Sorrida rechtlich, und was bleibt bei uns?",
      "Wo liegen die Daten?",
      "Können wir schon mit echten Patientendaten arbeiten?",
      "Bekommen wir einen Vertrag zur Auftragsverarbeitung (AVV)?",
      "Was passiert mit unseren Daten, wenn wir aufhören?",
      "Müssen wir unsere Praxissoftware wechseln?",
      "Muss unser Team Daten doppelt eingeben?",
      "Wie viel Arbeit macht die Einführung?",
      "Macht das unserem Empfang mehr Arbeit?",
      "Wie lange binden wir uns?",
      "Wer steht hinter Sorrida?",
      "Was kostet es?",
    ];
    const stellen = fragen.map((f) => faq.indexOf(`"${f}"`));
    for (const [i, s] of stellen.entries()) expect(s, fragen[i]).toBeGreaterThan(-1);
    expect([...stellen].sort((a, b) => a - b)).toEqual(stellen);
  });

  it("keine unbelegte Stundenzahl für die Einführung, Frag Sorrida sagt dasselbe", () => {
    expect(faq).not.toMatch(/etwa eine Stunde|Erfahrungswert/);
    expect(eintrag("web-einfuehrung").antwort).toBe(EINFUEHRUNG_SATZ);
    expect(eintrag("web-laufzeit").antwort).toBe(BINDUNG_SATZ);
    expect(BINDUNG_SATZ).toContain("stehen noch nicht fest");
  });

  it("„immer zuerst“ nur, wo es eine Kassenleistung gibt", () => {
    expect(faqVerkaufen({})).toMatch(/^Nein\. Gibt es eine Kassenleistung, steht sie zuerst und ist vorausgewählt\./);
    expect(faqVerkaufen({ dental: true })).not.toMatch(/\bimmer\b/);
    expect(eintrag("web-kasse").antwort).toMatch(/^Gibt es eine Kassenleistung, steht sie zuerst/);
    expect(lies("lib/hilfeWissen/bedienung.ts")).not.toContain("Die Kassenleistung steht immer zuerst.");
  });

  it("AVV, Datenrückgabe und Betreiber mit Link auf die Seite, die es belegt", () => {
    expect(faq).toMatch(/§ 203 StGB[\s\S]{0,300}<Link href="\/avv" className="underline">/);
    expect(faq).toMatch(/<Link href="\/vertrauen#loeschen" className="underline">/);
    expect(faq).toMatch(/<Link href="\/impressum" className="underline">/);
    // Beleg im AVV-Muster: § 4 (Berufsgeheimnis) und § 10 (Export, Löschung nach 30 Tagen, Bestätigung in Textform).
    const avv = lies("app/avv/page.tsx").replace(/\s+/g, " ");
    expect(avv).toContain("§ 203 Abs. 4 Satz 1 StGB");
    expect(avv).toMatch(/vollständigen Export in einem gängigen maschinenlesbaren Format bereit und löscht die Daten 30 Tage nach Bereitstellung/);
    expect(avv).toContain("Sorrida bestätigt die Löschung in Textform.");
    expect(eintrag("web-daten-ende")).toMatchObject({ href: "/avv", anker: "website:faq" });
    expect(eintrag("web-wer")).toMatchObject({ href: "/impressum", anker: "website:faq" });
  });

  it("die Schnittstellen übergeben Name und Geburtsdatum, der Import gehört zum Kern", () => {
    const connector = lies("lib/connector.ts");
    expect(connector).toMatch(/"3101": "LASTNAME", "3102": "FIRSTNAME", "3103": "BIRTHDAY"/);
    expect(connector).toMatch(/VDDS_PATIENT_FIELDS = \[[^\]]*"LASTNAME",[^\]]*"BIRTHDAY"/);
    expect(lies("lib/module.ts")).toContain('{ datei: "(app)/patients/import/page.tsx", modul: "kern" }');
  });
});
