// Entscheidung des Inhabers „Doppelte Zeile weg“: Nennt bei Privatversicherten die Aufpreis-Zeile dieselbe Zahl wie der Betrag
// der Karte („Gesamtbetrag“, Betrag der Zusatzzeile), fällt sie in der Praxisansicht weg (lib/aufpreisSatz.ts
// aufpreisInDerPraxis). Der Tarif-Hinweis geht dabei nicht verloren. Bei Kassenpatienten bleibt die Zeile. Patientenansicht,
// PDF, Vorlesen und Einwilligung bleiben.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  OHNE_ERSTATTUNG,
  TARIF_HINWEIS,
  ZUZAHLUNG_HINWEIS,
  aufpreisDoppelt,
  aufpreisInDerPraxis,
  hinweisNebenAufpreis,
  type Aufpreis,
} from "@/lib/aufpreisSatz";
import { aufpreisGegenBasis, aufpreisText, buildProposal, DEFAULT_PRICES, formatEuro, money, type PatientFactors, type ProposalInput, type ProposalItem } from "@/lib/proposals";
import { Punkt } from "@/components/vorschlag/Punkt";
import { nameFuerScreenreader } from "@/lib/klareNamen";
import { PatientProposalView } from "@/components/PatientProposalView";
import { DEFAULT_INSTALLMENTS } from "@/lib/installments";
import { DENTAL_ID, SPECIALTY_IDS, specialty } from "@/lib/specialties";

const gkv: PatientFactors = { age: 46, insurance: "GKV", bonusYears: 10, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026, zuzahlungJahr: 2026 };
const pkv: PatientFactors = { ...gkv, insurance: "PKV" };
const woerter = { person: "Patient", mitPerson: "mit dem Patienten", fuerPerson: "für den Patienten" };

const vorschlag = (input: Omit<ProposalInput, "patient">, p: PatientFactors) => buildProposal({ ...input, patient: p } as ProposalInput, DEFAULT_PRICES);

/** Editor-Markup je Möglichkeit (ein label je Karte bzw. Zusatzzeile), nach Name der Option; dazu je Punkt und Option. */
function karten(items: ProposalItem[], p: PatientFactors, zahn: boolean): Map<string, string> {
  const out = new Map<string, string>();
  for (const item of items.filter((i) => !i.zusatz || !items.some((h) => h.key === i.hauptKey))) {
    const zusaetze = items.filter((z) => z.zusatz && z.hauptKey === item.key);
    const html = renderToStaticMarkup(createElement(Punkt, {
      item, zusaetze, alle: items, choices: {}, onWahl: () => {}, gesperrt: false, factors: p, zahn, gespraech: false, jahr: 2026, zeigeVergleich: false, woerter,
    }));
    const teile = html.replace(/&amp;/g, "&").replace(/&quot;/g, '"').split("<label").slice(1).map((x) => x.split("</label>")[0]);
    for (const it of [item, ...zusaetze]) for (const o of it.options) {
      const teil = teile.find((t) => t.includes(`aria-label="${nameFuerScreenreader(o)}, `));
      if (teil) {
        out.set(o.name, teil);
        out.set(`${it.key}/${o.id}`, teil);
      }
    }
  }
  return out;
}
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const zaehle = (s: string, teil: string) => s.split(teil).length - 1;

describe("aufpreisDoppelt: dieselbe Zahl, wie sie angezeigt wird", () => {
  it("vergleicht auf ganze Euro gerundet wie formatEuro", () => {
    const tarif = (betrag: number): Aufpreis => ({ art: "tarif", betrag, zusatz: false, ohneErstattung: false });
    expect(aufpreisDoppelt(tarif(200), 200)).toBe(true);
    expect(aufpreisDoppelt(tarif(199.6), 200.4)).toBe(true);
    expect(formatEuro(199.6)).toBe(formatEuro(200.4));
    expect(aufpreisDoppelt(tarif(199.4), 199.6)).toBe(false);
    expect(aufpreisDoppelt({ art: "mehr", betrag: 350, bezug: "basisversorgung" }, 1030)).toBe(false);
    expect(aufpreisDoppelt({ art: "mehr", betrag: 85, bezug: "basisleistung" }, 85)).toBe(true);
    // Kassenpatienten: nie doppelt, die Zeile sagt, womit verglichen wird
    expect(aufpreisDoppelt({ art: "zusaetzlich", betrag: 45, mitKasse: true }, 45)).toBe(false);
    expect(aufpreisDoppelt({ art: "ohneKasse", betrag: 30, zuzahlungHinweis: false }, 30)).toBe(false);
    expect(aufpreisDoppelt({ art: "mehr", betrag: 155, bezug: "kassenfuellung" }, 155)).toBe(false);
    expect(aufpreisDoppelt({ art: "fest", text: "Sie zahlen ca. 15 € je Impfung selbst, dazu den Impfstoff." }, 15)).toBe(false);
    expect(aufpreisDoppelt(null, 0)).toBe(false);
  });

  it("aufpreisInDerPraxis: Zeile weg, der Satz ohne Zahl bleibt, der Tarif-Hinweis nur einmal", () => {
    const tarif: Aufpreis = { art: "tarif", betrag: 200, zusatz: false, ohneErstattung: false };
    expect(aufpreisInDerPraxis(tarif, 200, TARIF_HINWEIS)).toEqual({ aufpreis: null, satz: TARIF_HINWEIS, hinweis: undefined });
    expect(aufpreisInDerPraxis(tarif, 200, undefined)).toEqual({ aufpreis: null, satz: TARIF_HINWEIS, hinweis: undefined });
    expect(aufpreisInDerPraxis(tarif, 200, "Eigener Hinweis.")).toEqual({ aufpreis: null, satz: TARIF_HINWEIS, hinweis: "Eigener Hinweis." });
    expect(aufpreisInDerPraxis({ ...tarif, ohneErstattung: true }, 200, undefined)).toEqual({ aufpreis: null, satz: OHNE_ERSTATTUNG, hinweis: undefined });
    const ohneKasse: Aufpreis = { art: "ohneKasse", betrag: 35, zuzahlungHinweis: true };
    expect(aufpreisInDerPraxis(ohneKasse, 35, undefined)).toEqual({ aufpreis: ohneKasse, satz: undefined, hinweis: undefined });
    const zusaetzlich: Aufpreis = { art: "zusaetzlich", betrag: 45, mitKasse: true };
    expect(aufpreisInDerPraxis(zusaetzlich, 45, "Bei Beschwerden Kassenleistung.")).toEqual({ aufpreis: zusaetzlich, satz: undefined, hinweis: "Bei Beschwerden Kassenleistung." });
    // Andere Zahl: alles wie bisher (hinweisNebenAufpreis)
    const mehr: Aufpreis = { art: "mehr", betrag: 350, bezug: "basisversorgung" };
    expect(aufpreisInDerPraxis(mehr, 1030, TARIF_HINWEIS)).toEqual({ aufpreis: mehr, satz: undefined, hinweis: hinweisNebenAufpreis(TARIF_HINWEIS, mehr) });
    expect(aufpreisInDerPraxis(null, 0, "Kasse zahlt bei Verordnung.")).toEqual({ aufpreis: null, satz: undefined, hinweis: "Kasse zahlt bei Verordnung." });
  });
});

describe("Praxisansicht: doppelte Aufpreis-Zeile weg", () => {
  it("PKV Physio: Manuelle Therapie 200 € ohne „Sie zahlen ca. 200 €“, mit Tarif-Hinweis", () => {
    const items = vorschlag({ teeth: {}, globals: {}, fach: "physio", anlaesse: ["ruecken"] }, pkv);
    const k = karten(items, pkv, false);
    const mt = k.get("Manuelle Therapie auf Verordnung (6 Einheiten)")!;
    expect(mt).toBeDefined();
    expect(text(mt)).toContain("Gesamtbetrag 200 €");
    expect(mt).not.toContain("Sie zahlen ca. 200 €");
    expect(mt).not.toContain('data-testid="aufpreis"');
    expect(zaehle(mt, TARIF_HINWEIS)).toBe(1);
    // Zusatzzeilen („Zusätzlich: Sie zahlen ca. 270 €. …“): ebenso weg, Tarif-Hinweis da
    for (const [name, html] of k) {
      if (!/Selbstzahler|Osteopathie/.test(name)) continue;
      expect(html, name).not.toMatch(/Sie zahlen ca\./);
      expect(zaehle(html, TARIF_HINWEIS), name).toBe(1);
    }
    // Patientenansicht unverändert: dort steht die Zeile weiter
    const ansicht = renderToStaticMarkup(createElement(PatientProposalView, {
      token: "t", practiceName: "Praxis Beispiel", firstName: "Zofia", items: items.filter((i) => i.options.length > 0), patient: pkv, initialChoices: {}, empfehlung: {},
      alreadyResponded: null, showJahresvergleich: false, tageBisStichtag: 16, expiresAt: "2027-01-15T10:00:00Z", installments: DEFAULT_INSTALLMENTS, lang: "de", dental: false,
    }));
    expect(ansicht).toContain("Sie zahlen ca. 200 €. Ob Ihre Versicherung etwas erstattet, hängt von Ihrem Tarif ab.");
  });

  // Bleaching: Zahnzusatzversicherungen erstatten tarifabhängig einen Teil (Verbraucherzentrale), deshalb der Tarif-Hinweis.
  it("PKV Zahn: Fissurenversiegelung, Zahnreinigung und Bleaching ohne Zeile, Kronen behalten den Aufpreis", () => {
    const items = vorschlag({ teeth: { "16": "fissur", "36": "zerstoert" }, globals: { zahnstein: true, bleaching: true } }, pkv);
    const k = karten(items, pkv, true);
    for (const name of ["Fissurenversiegelung", "Professionelle Zahnreinigung"]) {
      const html = k.get(name)!;
      expect(html, name).toBeDefined();
      expect(html, name).not.toMatch(/Sie zahlen ca\./);
      expect(zaehle(html, TARIF_HINWEIS), name).toBe(1);
    }
    const bl = k.get("Bleaching")!;
    expect(bl).not.toContain("Sie zahlen ca. 390 €");
    expect(text(bl)).toContain("Gesamtbetrag 390 €");
    expect(bl).not.toContain(OHNE_ERSTATTUNG);
    expect(zaehle(bl, TARIF_HINWEIS)).toBe(1);
    // Andere Zahl als der Betrag: Zeile bleibt (Goldkrone 1.030 €, Aufpreis 350 €)
    const kronen = [...k].filter(([, html]) => html.includes("mehr als die Basisversorgung"));
    expect(kronen.length).toBeGreaterThan(0);
    for (const [, html] of kronen) expect(html).toContain('data-testid="aufpreis"');
  });

  it("GKV Hausarzt: „Zusätzlich zur Kassenleistung: Sie zahlen ca. 45 € selbst.“ neben 45 € bleibt (Kassenpatient), „Kasse: …“ auch", () => {
    const items = vorschlag({ teeth: {}, globals: {}, fach: "hausarzt", anlaesse: ["checkup"] }, gkv);
    const zusatz = items.filter((i) => i.zusatz);
    expect(zusatz.length).toBeGreaterThan(0);
    const k = karten(items, gkv, false);
    let mit45 = 0;
    for (const z of zusatz) for (const o of z.options) {
      const a = aufpreisGegenBasis(z, o, gkv, { zahn: false, alle: items });
      // Kassen-Zusätze ohne Eigenanteil (z. B. Hautkrebs-Früherkennung zum Check-up): keine Aufpreis-Zeile.
      if (o.type === "kasse" && money(o, gkv).eigen < 0.5) { expect(a?.art).toBeUndefined(); continue; }
      expect(a?.art).toBe("zusaetzlich");
      const html = k.get(o.name)!;
      expect(html, o.name).toContain(aufpreisText(a!));
      expect(html, o.name).toContain(formatEuro(money(o, gkv).eigen));
      if (o.hinweis) expect(html, o.name).toContain(`Kasse: ${o.hinweis}`);
      if (Math.round(money(o, gkv).eigen) === 45) mit45++;
    }
    expect(mit45).toBe(1);
  });

  it("GKV Zahn: „155 € mehr als die Kassenfüllung“ bei „zahlt selbst 155 €“ bleibt (Kassenpatient), andere Zahl auch", () => {
    const fuellung = vorschlag({ teeth: { "16": "karies_gross" }, globals: {} }, gkv);
    const k = karten(fuellung, gkv, true);
    const komposit = [...k].find(([, html]) => text(html).includes("Patient zahlt selbst 155 €"));
    expect(komposit).toBeDefined();
    expect(komposit![1]).toContain("Aufpreis: ca. 155 € mehr als die Kassenfüllung.");
    // Zahnersatz mit Festzuschuss: Eigenanteil der Verblendkrone ist höher als ihr Aufpreis gegenüber der Regelversorgung
    const krone = vorschlag({ teeth: { "36": "zerstoert" }, globals: {} }, gkv);
    const kk = karten(krone, gkv, true);
    const bleibt = [...kk].filter(([, html]) => html.includes("mehr als die Regelversorgung"));
    expect(bleibt.length).toBeGreaterThan(0);
    for (const [, html] of bleibt) expect(html).toContain('data-testid="aufpreis"');
  });

  it("GKV Podologie: Zeile mit dem Satz zur Zuzahlung mit Verordnung bleibt (Kassenpatient)", () => {
    const items = vorschlag({ teeth: {}, globals: {}, fach: "podo", anlaesse: ["fuss"] }, gkv);
    const k = karten(items, gkv, false);
    const fuss = [...k].filter(([schluessel, html]) => schluessel.includes("/") && html.includes(ZUZAHLUNG_HINWEIS));
    expect(fuss.length).toBe(1);
    expect(fuss[0][1]).toContain("Ohne Kassenanteil");
    expect(fuss[0][1]).toContain('data-testid="aufpreis"');
  });

  it("alle Fächer, GKV und PKV: keine Zeile mit derselben Zahl, keine mit anderer Zahl fehlt, Tarif-Hinweis immer einmal", () => {
    let weg = 0;
    let bleibt = 0;
    for (const p of [gkv, pkv]) {
      const faelle: [Omit<ProposalInput, "patient">, boolean][] = [
        ...SPECIALTY_IDS.filter((id) => id !== DENTAL_ID && id !== "andere").map((fach): [Omit<ProposalInput, "patient">, boolean] => [{ teeth: {}, globals: {}, fach, anlaesse: specialty(fach)!.anlaesse.map((x) => x.id) }, false]),
        [{ teeth: { "16": "karies_gross", "36": "zerstoert", "46": "fissur", "25": "wurzel" }, globals: { zahnstein: true, bleaching: true } }, true],
      ];
      for (const [input, zahn] of faelle) {
        const items = vorschlag(input, p);
        const k = karten(items, p, zahn);
        for (const it of items) for (const o of it.options) {
          const html = k.get(`${it.key}/${o.id}`);
          expect(html, `${it.key}/${o.id}`).toBeDefined();
          if (!html) continue;
          const a = aufpreisGegenBasis(it, o, p, { zahn, alle: items });
          if (!a || a.art === "fest") continue;
          const satz = aufpreisText(a);
          if (aufpreisDoppelt(a, money(o, p).eigen)) {
            weg++;
            expect(p.insurance, `${o.name}`).toBe("PKV");
            expect(html, `${o.name}`).not.toContain(satz);
            if (a.art === "tarif" && !a.ohneErstattung) expect(zaehle(html, TARIF_HINWEIS), o.name).toBe(1);
          } else {
            bleibt++;
            expect(html, `${o.name}`).toContain(satz);
          }
        }
      }
    }
    expect(weg).toBeGreaterThan(50);
    expect(bleibt).toBeGreaterThan(5);
  });
});
