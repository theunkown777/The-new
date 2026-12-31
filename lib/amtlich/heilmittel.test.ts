import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { specialty } from "@/lib/specialties";

// Vertragspreise in data/amtlich/heilmittel.json und voreingestellte Preise daraus (Physiotherapie: lib/vertragspreise.test.ts).
// Quellen, nachgelesen am 30.12.2026, jeweils Anlage 2 zum Vertrag nach § 125 Abs. 1 SGB V:
// - Ergotherapie, Lesefassung vom 01.07.2026, Teil B Abs. 8: „Die Vergütungssätze gelten für Behandlungen, die ab dem 01.07.2026
//   erbracht werden.“
//   https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung/ambulante-leistungen/heilmittel/vertraege-125abs1/ergotherapie/20260629-vertrag-125-ergotherapie-anlage-2.pdf
// - Stimm-, Sprech-, Sprach- und Schlucktherapie (Logopädie), Fassung vom 12.02.2026, Vergütungsliste ab dem 01.07.2026.
//   https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung/ambulante-leistungen/heilmittel/vertraege-125abs1/sssst/anlagen/20260212-vertrag-125-sssst-anlage-2-verguetungsvereinbarung.pdf
// - Podologie, Fassung vom 01.07.2025, § 3 Abs. 2: „Für Behandlungen, die ab dem 01.07.2026 stattfinden, sind pro Behandlung folgende
//   Preise abzurechnen“. Die AOK veröffentlicht dieselbe Liste.
//   https://www.gkv-spitzenverband.de/media/dokumente/krankenversicherung/ambulante-leistungen/heilmittel/vertraege-125abs1/podologie/20250617-podologie-anlage-2.pdf
// - Ernährungstherapie, Lesefassung nach der Änderungsvereinbarung vom 28.05.2025, § 2 Abs. 1: „Die Vergütungssätze nach der
//   Vergütungsliste ab 01.06.2026 gelten für alle Leistungen, die aufgrund von Verordnungen erbracht werden, die ab dem 01.06.2026
//   ausgestellt wurden.“ Die Preisliste der KV Sachsen (Stand Juni 2026) nennt dieselben 27 Beträge.
//   https://www.aok.de/gp/fileadmin/user_upload/Heilmittel/Ernaehrungstherapie/Anlage_2_Verguetungsvereinbarung_Ernaehrungstherapie.PDF

type Eintrag = { code: string; text: string; hinweis: string | null; kapitel: string; euroCent: number | null };
const LISTE = (JSON.parse(readFileSync("data/amtlich/heilmittel.json", "utf8")) as { leistungen: Eintrag[] }).leistungen;
const kapitel = (name: string) => LISTE.filter((l) => l.kapitel === name);
const PODO = kapitel("Podologie");
const ERNAEHRUNG = kapitel("Ernährungstherapie");
const euro = (cent: number) => (cent / 100).toFixed(2).replace(".", ",");

/** Podologie: Position, Preis bis 30.6.2026, Preis für Behandlungen ab 1.7.2026 (in Cent). */
const PODO_PREISE: [code: string, bis: number, ab: number][] = [
  ["78010", 3516, 3610],
  ["78020", 5055, 5192],
  ["78030", 347, 357],
  ["78040", 2248, 2311],
  ["78210", 9904, 10165],
  ["78220", 5424, 5566],
  ["78230", 4964, 5095],
  ["78300", 9764, 9990],
  ["78400", 5389, 5520],
  ["78610", 5590, 5720],
  ["78620", 1686, 1733],
  ["78100", 5600, 5752],
  ["78110", 2790, 2863],
  ["78510", 1721, 1764],
  ["78520", 2591, 2659],
  ["78530", 1686, 1733],
  ["79933", 2361, 2554],
  ["79934", 1360, 1666],
];

/** Ernährungstherapie: Preis für Verordnungen bis 31.5.2026 und ab 1.6.2026 (in Cent), dazu alle Positionen mit diesem Preis. */
const ERNAEHRUNG_PREISE: [bis: number, ab: number, codes: string[]][] = [
  [7966, 8165, ["X5001", "X5021", "X5031", "X5003", "X5023", "X5033", "X5005", "X5025", "X5035"]],
  [3982, 4082, ["X5002", "X5022", "X5032", "X5004", "X5024", "X5034"]],
  [5576, 5715, ["X5006", "X5026", "X5036"]],
  [2788, 2858, ["X5007", "X5027", "X5037"]],
  [6518, 6681, ["X5008", "X5009"]],
  [31, 32, ["X9937", "X9942"]],
  [88, 90, ["X9941", "X9943"]],
];

/** Zehn Einheiten auf Verordnung: [Fach, Anlass, Option, Position, Vertragspreis je Einheit in Cent, voreingestellter Preis in Euro] */
const ZEHN_EINHEITEN: [fach: string, anlass: string, id: string, code: string, cent: number, preis: number][] = [
  ["ergo", "ergo_behandlung", "ergo_rezept", "X4102", 5927, 593],
  ["ergo", "ergo_behandlung", "ergo_sensomotorisch", "X4103", 7903, 790],
  ["ergo", "ergo_behandlung", "ergo_hirnleistung", "X4104", 5927, 593],
  ["ergo", "ergo_behandlung", "ergo_psychisch", "X4105", 9879, 988],
  ["ergo", "ergo_behandlung", "ergo_gruppe", "X4209", 2075, 208],
  ["ergo", "ergo_behandlung", "ergo_thermisch", "X4301", 886, 89],
  ["ergo", "ergo_privat", "er_hand_kasse", "X4102", 5927, 593],
  ["logo", "sprache", "logo_rezept", "33102", 5706, 571],
  ["logo", "sprache", "logo_45", "33103", 7606, 761],
  ["logo", "sprache", "logo_60", "33104", 9510, 951],
  ["logo", "sprache", "logo_gruppe", "33222", 3424, 342],
  ["logo", "logo_stimme_beruf", "lo_stimme_kasse", "33103", 7606, 761],
];

describe("Ergotherapie und Logopädie: Preise für Behandlungen ab 1.7.2026", () => {
  it.each(ZEHN_EINHEITEN)("%s/%s/%s: zehn Einheiten zum Vertragspreis (%s), auf ganze Euro gerundet", (fach, anlass, id, code, cent, preis) => {
    const position = LISTE.filter((l) => l.code === code);
    expect(position.map((l) => l.euroCent)).toEqual([cent]);
    const o = specialty(fach)!.anlaesse.find((a) => a.id === anlass)!.options.find((x) => x.id === id)!;
    expect(o.name).toMatch(/10 Einheiten/);
    expect(o.price).toBe(Math.round((10 * cent) / 100));
    expect(o.price).toBe(preis);
    expect(o.preis2027).toBeUndefined(); // keine neue Preisstufe zum 1.1.2027
  });

  it("die Zeit an der Leistung (Ergotherapie) und im Namen (Logopädie) ist die aus dem Vertrag", () => {
    const o = (fach: string, anlass: string, id: string) => specialty(fach)!.anlaesse.find((a) => a.id === anlass)!.options.find((x) => x.id === id)!;
    for (const [id, code, minuten] of [["ergo_rezept", "X4102", "30"], ["ergo_sensomotorisch", "X4103", "45"], ["ergo_hirnleistung", "X4104", "mind. 30"], ["ergo_psychisch", "X4105", "60"]] as const) {
      expect(LISTE.find((l) => l.code === code)!.text, code).toContain(`davon ${minuten} Minuten Therapiezeit`);
      expect(o("ergo", "ergo_behandlung", id).einordnung, id).toBe(`${minuten.replace("mind.", "Mindestens")} Minuten Therapiezeit je Einheit.`);
    }
    for (const [id, code, minuten] of [["logo_rezept", "33102", 30], ["logo_45", "33103", 45], ["logo_60", "33104", 60]] as const) {
      expect(LISTE.find((l) => l.code === code)!.hinweis, code).toMatch(new RegExp(`^Regelbehandlungszeit: ${minuten} Minuten`));
      expect(o("logo", "sprache", id).name, id).toBe(`Logopädie auf Verordnung (10 Einheiten à ${minuten} Minuten)`);

    }
  });

  it("die Zuzahlung für Bedarfsanalyse und Erstdiagnostik in den Hinweisen ist 10 % des Vertragspreises", () => {
    const zehnProzent = (code: string) => Math.round(LISTE.find((l) => l.code === code)!.euroCent! / 1000);
    const hinweise = (fach: string, anlass: string) => specialty(fach)!.anlaesse.find((a) => a.id === anlass)!.notes!.join(" ");
    expect(zehnProzent("X4002")).toBe(4); // 43,16 €; bei der Blankoverordnung 49,65 €, das sind 5 €
    expect(hinweise("ergo", "ergo_behandlung")).toContain("Ihre gesetzliche Zuzahlung dafür: ca. 4 bis 5 €, für Kinder nichts.");
    expect(zehnProzent("33010")).toBe(12); // 120,86 €
    expect(hinweise("logo", "sprache")).toContain("Ihre gesetzliche Zuzahlung dafür: ca. 12 €, für Kinder nichts.");
  });

  it("die Namen der Leistungen enthalten keine Kennung einer anderen Zeile", () => {
    for (const l of [...kapitel("Ergotherapie"), ...kapitel("Stimm-, Sprech-, Sprach- und Schlucktherapie")]) expect(l.text, l.code).not.toMatch(/\b(?:ZL|KH|KB)\b/);
  });
});

describe("Podologie: Preise für Behandlungen ab 1.7.2026", () => {
  it("hat alle 18 Positionen mit dem Preis aus dem Vertrag", () => {
    expect(PODO.map((l) => [l.code, l.euroCent])).toEqual(PODO_PREISE.map(([code, , ab]) => [code, ab]));
  });

  it("nennt den Tag, ab dem der Preis gilt, und den Preis davor", () => {
    for (const [code, bis] of PODO_PREISE)
      expect(PODO.find((l) => l.code === code)!.hinweis, code).toMatch(new RegExp(`^Preis für Behandlungen ab 1\\.7\\.2026\\. Bis 30\\.6\\.2026: ${euro(bis)} €\\.`));
  });

  it("sagt bei den Nagelspangen, für welche Verordnungen die Position gilt (§ 3 Abs. 2 b und c)", () => {
    const mit = (satz: string) => PODO.filter((l) => l.hinweis!.endsWith(satz)).map((l) => l.code);
    expect(mit(" Nur für Verordnungen bis 30.9.2025.")).toEqual(["78210", "78220", "78230", "78300", "78400"]);
    expect(mit(" Nur für Verordnungen ab 1.10.2025.")).toEqual(["78610", "78620"]);
  });

  it("der voreingestellte Preis für den Hausbesuch ist der Vertragspreis, auf ganze Euro gerundet", () => {
    const hb = specialty("podo")!.anlaesse.flatMap((a) => a.options).find((o) => o.id === "podo_hb")!;
    expect(hb.price).toBe(Math.round(PODO.find((l) => l.code === "79933")!.euroCent! / 100));
    expect(hb.price).toBe(26);
  });

  it("klein und groß: sechs Behandlungen mit Befundung zum Vertragspreis, auf ganze Euro gerundet", () => {
    const cent = (code: string) => PODO.find((l) => l.code === code)!.euroCent!;
    const fuss = specialty("podo")!.anlaesse.find((a) => a.id === "fuss")!.options;
    for (const [id, code, preis] of [["podo_rezept", "78010", 238], ["podo_gross", "78020", 333]] as const) {
      const o = fuss.find((x) => x.id === id)!;
      expect(o.name, id).toMatch(/\(6 Behandlungen\)$/);
      expect(o.price, id).toBe(Math.round((6 * (cent(code) + cent("78030"))) / 100));
      expect(o.price, id).toBe(preis);
    }
  });
});

describe("Ernährungstherapie: Preise für Verordnungen ab 1.6.2026", () => {
  it("hat alle 27 Positionen mit dem Preis aus dem Vertrag", () => {
    expect(ERNAEHRUNG).toHaveLength(27);
    const soll = ERNAEHRUNG_PREISE.flatMap(([, ab, codes]) => codes.map((c) => [c, ab] as const));
    expect(Object.fromEntries(ERNAEHRUNG.map((l) => [l.code, l.euroCent]))).toEqual(Object.fromEntries(soll));
  });

  it("nennt den Tag der Verordnung, ab dem der Preis gilt, und den Preis davor", () => {
    for (const [bis, , codes] of ERNAEHRUNG_PREISE)
      for (const code of codes)
        expect(ERNAEHRUNG.find((l) => l.code === code)!.hinweis, code).toMatch(
          new RegExp(`^Preis für Verordnungen ab 1\\.6\\.2026\\. Für Verordnungen bis 31\\.5\\.2026: ${euro(bis)} €\\.`),
        );
  });

  it("jeder Preis steigt um 2,5 Prozent, kein Lesefehler", () => {
    for (const [bis, ab] of ERNAEHRUNG_PREISE) expect(ab, euro(bis)).toBe(Math.round(bis * 1.025));
  });
});

describe("Namen der Leistungen in beiden Kapiteln", () => {
  it("enthalten keinen Betrag, keine offene Klammer und keine zusammengeklebten Wörter", () => {
    for (const l of [...PODO, ...ERNAEHRUNG]) {
      expect(l.text, l.code).not.toMatch(/\d,\d\d|oder Metall- |Sitzund|Kunststoffoder|jahrabgerechnet/);
      expect(l.text.split("(").length, l.code).toBe(l.text.split(")").length);
      // Beim Übernehmen in den Katalog der Praxis ist der Name auf 300 Zeichen begrenzt
      expect(l.text.length, l.code).toBeLessThanOrEqual(300);
    }
  });
});
