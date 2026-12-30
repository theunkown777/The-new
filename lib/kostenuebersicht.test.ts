import { describe, expect, it } from "vitest";
import { ABGEWAEHLT, buildProposal, DEFAULT_PRICES, money, type ProposalInput } from "@/lib/proposals";
import { KOSTEN_EINREICHEN, KOSTEN_EINREICHEN_ALLGEMEIN, hinweisText, kostenuebersicht } from "@/lib/kostenuebersicht";
import { buildKostenuebersichtPdf } from "@/lib/pdf";
import { LEERE_STAMMDATEN } from "@/lib/praxisStammdaten";

const patient = { age: 45, insurance: "GKV" as const, bonusYears: 0 as const, haertefall: false, erstattungProzent: 0 };
const input = { teeth: { "36": "zerstoert", "46": "fehlt" }, globals: { bleaching: true }, patient } as unknown as ProposalInput;
const items = buildProposal(input, DEFAULT_PRICES).filter((i) => i.options.length > 0);
const basis = { praxis: "Zahnarztpraxis Beispiel", items, patient, dental: true, therapie: false, now: new Date("2026-11-15T10:00:00Z") };
const mehr = items.find((i) => i.options.length > 1)!;

describe("Kostenübersicht für Patienten", () => {
  it("zeigt je Position alle Möglichkeiten mit Art und Eigenanteil", () => {
    const k = kostenuebersicht({ ...basis, praxisWahl: {}, patientWahl: null });
    expect(k.datum).toBe("15.11.2026");
    expect(k.positionen.length).toBe(items.length);
    k.positionen.forEach((p, i) => {
      expect(p.optionen.map((o) => o.name)).toEqual(items[i].options.map((o) => o.name));
      for (const o of p.optionen) {
        expect(o.art).not.toBe("");
        expect(o.eigen).toMatch(/€|Zuzahlung/);
        expect(o.markierung).toBe("");
      }
    });
  });

  it("rechnet ohne Wahl und ohne Vormerkung mit der Kassen- bzw. Regelleistung und hebt nichts hervor", () => {
    const k = kostenuebersicht({ ...basis, praxisWahl: {}, patientWahl: null });
    expect(k.grundlage).toBe("kasse");
    // Freiwillig (ohne Kassen- bzw. Regelleistung, z. B. Bleaching mit mehreren Verfahren) zählt ohne Wahl nicht.
    const erwartet = items.filter((i) => !(i.zusatz || !i.options.some((o) => o.type === "kasse" || o.type === "regel"))).reduce((s, i) => s + money(i.options[0], patient).eigen, 0);
    expect(k.summe).toBe(`ca. ${Math.round(erwartet).toLocaleString("de-DE")} €`);
    expect(k.summeText).toContain("Kassen- bzw. Regelleistung");
  });

  it("markiert die Vormerkung der Praxis, solange der Patient nichts gesendet hat", () => {
    const vor = mehr.options[mehr.options.length - 1];
    const k = kostenuebersicht({ ...basis, praxisWahl: { [mehr.key]: vor.id }, patientWahl: null });
    expect(k.grundlage).toBe("praxis");
    const marken = k.positionen.flatMap((p) => p.optionen).filter((o) => o.markierung);
    expect(marken.map((o) => [o.name, o.markierung])).toEqual([[vor.name, "von Ihrer Praxis vorgemerkt"]]);
  });

  it("zeigt nach dem Senden die Wahl des Patienten statt der Vormerkung", () => {
    const wahl = Object.fromEntries(items.map((i) => [i.key, i.options.length === 1 && i.options[0].type !== "kasse" && i.options[0].type !== "regel" ? ABGEWAEHLT : i.options[0].id]));
    const k = kostenuebersicht({ ...basis, praxisWahl: { [mehr.key]: mehr.options[mehr.options.length - 1].id }, patientWahl: wahl });
    expect(k.grundlage).toBe("patient");
    const marken = k.positionen.flatMap((p) => p.optionen).filter((o) => o.markierung);
    expect(new Set(marken.map((o) => o.markierung))).toEqual(new Set(["Ihre Wahl"]));
    expect(k.positionen.some((p) => p.abgewaehlt)).toBe(items.some((i) => wahl[i.key] === ABGEWAEHLT));
  });

  it("trennt Kassenanteil und geschätzte Erstattung der Zusatzversicherung, die nur als „falls“ erscheint", () => {
    const ohne = kostenuebersicht({ ...basis, praxisWahl: {}, patientWahl: null });
    expect(ohne.zusatzSumme).toBe("");
    const mit = kostenuebersicht({ ...basis, patient: { ...patient, erstattungProzent: 50 }, praxisWahl: {}, patientWahl: null });
    expect(mit.zusatzSumme).toMatch(/^\d.* €$/);
    expect(mit.zusatzText).toBe("Falls Ihre Zusatzversicherung zahlt, zurück ca.");
    // Der Betrag, den die Praxis berechnet, hängt nicht von der Zusatzversicherung ab.
    expect(mit.summe).toBe(ohne.summe);
    expect(mit.kasseSumme).toBe(ohne.kasseSumme);
    expect(mit.kasseText).toBe("Das übernimmt Ihre Kasse voraussichtlich");
    expect(mit.eigenWort).toBe("Eigenanteil");
    expect(mit.positionen.flatMap((p) => p.optionen).filter((o) => o.zusatz).every((o) => o.zusatz.startsWith("Falls Ihre Zusatzversicherung zahlt"))).toBe(true);
  });

  it("PKV: Gesamtbetrag zuerst, keine Kassenzeile, Erstattung nur mit eingetragenem Satz", () => {
    const pkv = { ...patient, insurance: "PKV" as const };
    const ohneSatz = kostenuebersicht({ ...basis, patient: { ...pkv, erstattungProzent: 0 }, praxisWahl: {}, patientWahl: null });
    expect(ohneSatz.kasseText).toBe("");
    expect(ohneSatz.eigenWort).toBe("Gesamtbetrag");
    expect(ohneSatz.summeText).toMatch(/^Gesamtbetrag/);
    expect(ohneSatz.zusatzSumme).toBe("");
    expect(ohneSatz.positionen.flatMap((p) => p.optionen).every((o) => o.kasse === "" && o.zusatz === "")).toBe(true);
    const mitSatz = kostenuebersicht({ ...basis, patient: { ...pkv, erstattungProzent: 80 }, praxisWahl: {}, patientWahl: null });
    expect(mitSatz.summe).toBe(ohneSatz.summe);
    expect(mitSatz.zusatzText).toBe("Falls Ihr Tarif zahlt, zurück ca.");
    expect(mitSatz.zusatzSumme).not.toBe("");
  });

  it("nennt die Praxisangaben nur, soweit vorhanden", () => {
    expect(kostenuebersicht({ ...basis, praxisWahl: {}, patientWahl: null }).praxisZeilen).toEqual([]);
    const k = kostenuebersicht({ ...basis, stammdaten: { ...LEERE_STAMMDATEN, strasse: "Hauptstr. 1", plzOrt: "10115 Berlin", telefon: "030 123456" }, praxisWahl: {}, patientWahl: null });
    expect(k.praxisZeilen).toEqual(["Hauptstr. 1", "10115 Berlin", "Telefon 030 123456"]);
  });

  it("trägt Hinweis und Einreichen-Zeile, aber keine internen Zahlen, Raten oder Wertungen", () => {
    const k = kostenuebersicht({ ...basis, praxisWahl: {}, patientWahl: null });
    expect(k.hinweis).toMatch(/^Unverbindliche Kostenschätzung/);
    expect(k.hinweis).not.toContain("Dieser Link");
    expect(k.einreichen).toBe(KOSTEN_EINREICHEN);
    expect(hinweisText({ gkv: true, dental: false, therapie: false })).toContain("GOÄ");
    expect(hinweisText({ gkv: true, dental: false, therapie: true })).toContain("Preisliste");
    const alles = JSON.stringify(k);
    expect(alles).not.toMatch(/Mehrumsatz|Volumen|Rate|Teilzahlung|Empfehlung|empfohlen|sinnvoll|beste|Geburt|Versichertennummer/i);
  });

  it("nennt den Heil- und Kostenplan nur in der Zahnarztpraxis", () => {
    const zahn = kostenuebersicht({ ...basis, dental: true, therapie: false, praxisWahl: {}, patientWahl: null });
    expect(zahn.einreichen).toBe(KOSTEN_EINREICHEN);
    expect(zahn.fuss).toMatch(/keine Rechnung und kein Heil- und Kostenplan\.$/);
    for (const therapie of [false, true]) {
      const k = kostenuebersicht({ ...basis, dental: false, therapie, praxisWahl: {}, patientWahl: null });
      expect(k.einreichen).toBe(KOSTEN_EINREICHEN_ALLGEMEIN);
      expect(k.fuss).toMatch(/Dieses Blatt ist keine Rechnung\.$/);
      expect(k.einreichen + k.hinweis + k.fuss).not.toMatch(/Heil- und Kostenplan|Zahnersatz|Festzuschuss|Bonusheft/);
    }
  });

  it("erzeugt ein PDF", async () => {
    const pdf = await buildKostenuebersichtPdf(kostenuebersicht({ ...basis, praxisWahl: {}, patientWahl: null }));
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(1500);
  });
});

describe("Kostenübersicht: Aufpreis gegenüber der Kassen- bzw. Basisleistung", () => {
  const gkv = { age: 46, insurance: "GKV" as const, bonusYears: 10 as const, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026 as const };
  const mit = (input: Omit<ProposalInput, "patient">, p = gkv, dental = true) =>
    kostenuebersicht({ praxis: "Praxis", items: buildProposal({ ...input, patient: p } as ProposalInput, DEFAULT_PRICES), patient: p, praxisWahl: {}, patientWahl: null, dental, therapie: !dental, now: new Date("2026-12-15T10:00:00Z") });

  it("nennt je Möglichkeit den Aufpreis, bei der Kassenfüllung keinen", () => {
    const k = mit({ teeth: { "16": "karies_gross" }, globals: {} });
    const o = k.positionen[0].optionen;
    expect(o[0].aufpreis).toBe("");
    expect(o.find((x) => x.name.startsWith("Mehrschicht-Komposit"))?.aufpreis).toBe("Aufpreis: ca. 155 € mehr als die Kassenfüllung.");
    for (const x of o.slice(1)) expect(x.aufpreis, x.name).toMatch(/^Aufpreis: ca\. [\d.]+ € mehr als die Kassenfüllung\.$/);
  });

  it("gibt die Einordnung mit, wo eine Möglichkeit nur selten passt", () => {
    const k = mit({ teeth: { "25": "karies_klein" }, globals: {} });
    const inlay = k.positionen[0].optionen.find((x) => x.name.startsWith("Keramik-Inlay"));
    expect(inlay?.einordnung).toMatch(/Ihre Praxis/);
    expect(k.positionen[0].optionen[0].einordnung).toBe("");
  });

  it("Fußpflege neben der Podologie auf Verordnung: ganz selbst, mit Hinweis auf die Zuzahlung", () => {
    const k = mit({ teeth: {}, globals: {}, fach: "podo", anlaesse: ["fuss"] }, gkv, false);
    expect(k.positionen[0].optionen.map((x) => x.aufpreis)).toEqual([
      "", // kleine podologische Behandlung
      "", // große podologische Behandlung
      "Ohne Kassenanteil: Sie zahlen ca. 35 € ganz selbst. Mit Verordnung zahlen Sie nur die gesetzliche Zuzahlung, wenn die Voraussetzungen erfüllt sind.",
    ]);
  });

  it("schreibt die Zeile ins PDF, ohne dass das Blatt bricht", async () => {
    const pdf = await buildKostenuebersichtPdf(mit({ teeth: { "16": "karies_gross" }, globals: {} }));
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  });
});
