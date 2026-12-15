import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { entlastungKarten } from "@/components/Entlastung";
import { EMPFANG_ANTWORT, EMPFANG_SATZ } from "@/components/PraxisFaq";
import { WEBSITE_WISSEN } from "@/lib/hilfeWissen/website";

// Was der Empfang davon hat: drei Handgriffe am Tresen, ohne Zeitzahl, nur mit Kern-Funktionen. Dazu der Satz,
// dass Sorrida von selbst nichts an Patienten schickt, und die Frage „Macht das unserem Empfang mehr Arbeit?“.

const lies = (datei: string) => readFileSync(join(process.cwd(), datei), "utf8");
const ZEITZAHL = /\d+\s*(Minuten|Min\.|Stunden|Std\.|h\b)|Zeitersparnis|ohne Abtippen/u;

describe("Startseite: Was Ihr Empfang davon hat", () => {
  const seite = lies("app/page.tsx");
  const ablauf = seite.slice(seite.indexOf('id="ablauf"'), seite.indexOf("<Grundsaetze />"));

  it("steht im Abschnitt #ablauf direkt nach dem Patienten-Teil, kein neuer Abschnitt", () => {
    const patienten = ablauf.indexOf('id="fuer-patienten"');
    const empfang = ablauf.indexOf('id="fuer-empfang"');
    expect(patienten).toBeGreaterThan(0);
    expect(empfang).toBeGreaterThan(patienten);
    // Zwischen beiden schließt nur der Patienten-Teil, kein Abschnitt.
    expect(ablauf.slice(patienten, empfang)).not.toMatch(/<\/?section/);
    expect(empfang).toBeLessThan(ablauf.indexOf("</section>"));
    expect(seite.match(/<section /g)?.length).toBe(4);
  });

  it("gleiche Bausteine wie „Was Ihre Patienten davon haben“", () => {
    const teil = ablauf.slice(ablauf.indexOf('id="fuer-empfang"'));
    expect(teil).toContain('<h3 className="j-titel text-[2.2rem] text-tinte">');
    expect(teil).toContain('Was Ihr Empfang <em className="text-brand-700">davon hat</em>');
    expect(teil).toContain('<ul className="j-staffel mt-10 grid gap-4 md:grid-cols-3">');
    expect(teil).toContain('<li key={t} className="j-ein rounded-[6px] border border-linie p-6">');
    expect(teil).toContain("bg-[#F3E4DF] text-brand-700");
    expect(teil).toMatch(/<Link href=\{PILOT_ZIEL\}[^>]*data-testid="empfang-pilot"/);
  });

  it("drei Kästen mit Symbol, ohne Zeitzahl", () => {
    const daten = seite.slice(seite.indexOf("const FUER_EMPFANG"), seite.indexOf("// Kleine Strichsymbole"));
    const titel = ["Anamnese ohne Klemmbrett", "Kontaktdaten vom Patienten selbst", "Vereinbarung fertig zum Drucken"];
    for (const t of titel) {
      expect(daten, t).toContain(`["${t}", `);
      expect(seite, t).toMatch(new RegExp(`"${t}": sym\\(`));
    }
    expect(daten.split("\n").filter((z) => z.trimStart().startsWith('["'))).toHaveLength(3);
    expect(daten.replace(/^\s*\/\/.*$/gm, "")).not.toMatch(ZEITZAHL);
  });

  it("die Funktionen dahinter gehören zum Kern", () => {
    const module = lies("lib/module.ts");
    for (const datei of ["(app)/empfang/page.tsx", "api/empfang/patient/anamnese/[id]/route.ts", "api/empfang/patient/kontakt/route.ts", "api/empfang/patient/vereinbarung/[id]/route.ts", "portal/[token]/anamnese/[id]/page.tsx"])
      expect(module, datei).toContain(`{ datei: "${datei}", modul: "kern" }`);
    expect(lies("components/Empfang.tsx")).toContain("Tablet übergeben oder QR-Code");
    expect(lies("components/EmpfangKontakt.tsx")).toMatch(/Kontaktdaten prüfen und berichtigen, Einwilligung/);
    expect(lies("components/PatientLinkPanel.tsx")).toContain("href={`sms:?&body=");
  });
});

describe("Entlastung: Anamnese am Tablet und Kontrolle bei der Praxis", () => {
  it("die Karte „Entlastung für das Team“ nennt den Anamnesebogen in beiden Fassungen", () => {
    for (const g of [undefined, "arzt", "zahn", "therapie", "andere"] as const) {
      const k = entlastungKarten(g).find((x) => x.titel === "Entlastung für das Team")!;
      expect(k.sorrida, String(g)).toMatch(/Den Anamnesebogen füllen Patienten am Tablet oder vorab auf dem Handy aus\.$/);
    }
  });

  it("der Kontroll-Satz steht nur in der Fassung der Startseite, unter den Karten", () => {
    const text = lies("components/Entlastung.tsx");
    const journal = text.slice(text.indexOf("if (journal)"), text.indexOf("\n  return (", text.indexOf("if (journal)")));
    const satz = "Von selbst schickt Sorrida nichts an Patienten.";
    expect(journal).toContain(satz);
    expect(journal.indexOf(satz)).toBeGreaterThan(journal.indexOf("</ul>"));
    expect(text.split(satz)).toHaveLength(2);
  });

  it("es gibt keinen Versand an Patienten von selbst", () => {
    const crons = JSON.parse(lies("vercel.json")).crons.map((c: { path: string }) => c.path);
    expect(crons).toEqual(["/api/cron/aufraeumen", "/api/cron/morgenmail"]);
    expect(lies("app/api/cron/morgenmail/route.ts")).toMatch(/sendEmail\(\{ to: p\.morgenMailAn!/);
    expect(lies("app/api/cron/aufraeumen/route.ts")).not.toMatch(/sendEmail|sendSms/);
    expect(lies("lib/erinnerungWunsch.ts")).toContain("Sorrida verschickt hier NIE von selbst eine Nachricht an Patienten.");
  });
});

describe("Häufige Fragen: Macht das unserem Empfang mehr Arbeit?", () => {
  it("ohne Zeitzahl, mit Link zum Zeitrechner; Frag Sorrida sagt dasselbe", () => {
    expect(EMPFANG_ANTWORT).not.toMatch(ZEITZAHL);
    expect(EMPFANG_ANTWORT.startsWith(EMPFANG_SATZ)).toBe(true);
    expect(lies("components/PraxisFaq.tsx")).toMatch(/\{EMPFANG_SATZ\}\{" "\}\s*<Link href="\/#zeitrechner" className="underline">\s*Zeitrechner\s*<\/Link>\{" "\}\s*mit Ihren eigenen Zahlen nach\./);
    const e = WEBSITE_WISSEN.find((x) => x.id === "web-empfang")!;
    expect(e).toMatchObject({ frage: "Macht das unserem Empfang mehr Arbeit?", antwort: EMPFANG_ANTWORT, href: "/#zeitrechner", anker: "website:faq" });
    expect(e.stichwoerter).toEqual(expect.arrayContaining(["Empfang", "MFA", "Anmeldung", "Team", "Mehrarbeit", "Tresen"]));
    expect(lies("components/ZeitRechner.tsx").match(/\sid="zeitrechner"/g)).toHaveLength(1);
  });
});
