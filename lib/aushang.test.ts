// Aushang zum Ausdrucken (lib/aushang.ts, components/ratgeber/AushangDruck.tsx): Beträge und Sätze kommen aus dem Regelwerk,
// jede Sprache nennt beide Fälle, und die Wörterbücher bleiben aus dem Browser-Paket draußen.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AushangLink } from "@/components/vorschlag/AushangLink";
import { aushang, type AushangArt } from "./aushang";
import { FESTZUSCHUSS_SAETZE } from "./proposals";
import { PATIENT_LANGS, uiFuer } from "./patientI18n";
import { zuzahlungText } from "./zuzahlung";

const ARTEN: AushangArt[] = ["therapie", "arzt", "zahn"];
const glatt = (t: string) => t.replace(/\u00a0/g, " ");
const lies = (datei: string) => readFileSync(join(process.cwd(), datei), "utf8");
const alles = (art: AushangArt) => {
  const b = aushang(art);
  return glatt([b.marke, b.titel, ...b.spalten, ...b.zeilen.flatMap((z) => [z.was, z.alt, z.neu]), ...b.saetze, b.grundlage].join(" "));
};

describe("Aushang: deutscher Teil", () => {
  it("Therapie: die Zuzahlung zu Heilmitteln aus dem Regelwerk, vorher und ab 2027", () => {
    const b = aushang("therapie");
    expect(b.zeilen).toHaveLength(1);
    expect(glatt(b.zeilen[0].alt)).toBe(zuzahlungText("heilmittel", 2026));
    expect(glatt(b.zeilen[0].neu)).toBe("10 % der Kosten plus 15 € je Verordnung");
    expect(b.spalten).toEqual(["Erste Behandlung bis 31.12.2026", "Erste Behandlung ab 1.1.2027"]);
  });

  it("Arzt: Arznei- und Hilfsmittel teilen eine Zeile, weil ihre Beträge gleich sind", () => {
    for (const jahr of [2026, 2027] as const) expect(zuzahlungText("hilfsmittel", jahr)).toBe(zuzahlungText("arzneimittel", jahr));
    const b = aushang("arzt");
    expect(b.zeilen.map((z) => glatt(z.neu))).toEqual([zuzahlungText("arzneimittel", 2027), zuzahlungText("heilmittel", 2027), "15 € je Tag"]);
    // dieselben Beträge wie in der Tabelle des Ratgebers
    const ratgeber = lies("app/ratgeber/zuzahlungen-2027/page.tsx");
    expect(ratgeber).toMatch(/alt: "10 € je Kalendertag", neu: "15 € je Kalendertag"/);
  });

  it("Zahn: die Sätze des Festzuschusses aus dem Regelwerk", () => {
    const b = aushang("zahn");
    const soll = (jahr: 2026 | 2027) => ([0, 5, 10] as const).map((x) => `${Math.round(FESTZUSCHUSS_SAETZE[jahr][x] * 100)} %`);
    expect(b.zeilen.map((z) => glatt(z.alt))).toEqual(soll(2026));
    expect(b.zeilen.map((z) => glatt(z.neu))).toEqual(soll(2027));
    expect(b.zeilen.map((z) => glatt(z.neu))).toEqual(["50 %", "60 %", "65 %"]);
  });

  it("sagt in jeder Fassung, welcher Tag zählt, und nennt die Rechtsgrundlage", () => {
    for (const art of ARTEN) {
      expect(alles(art), art).toMatch(/Es zählt der Tag/);
      expect(aushang(art).grundlage, art).toMatch(/^§§? .*SGB V$/);
    }
  });

  it("bleibt neutral und verspricht nichts: keine Wertung, kein Druck, kein Werbewort", () => {
    for (const art of ARTEN) expect(alles(art), art).not.toMatch(/besser|höherwertig|empfohlen|empfehl|sinnvoll|nötig|\bmeist|einfach|gering|jetzt noch|sichern|kostenlos|!/i);
  });

  it("bleibt kurz genug für ein Blatt", () => {
    for (const art of ARTEN) {
      expect(aushang(art).titel.length, art).toBeLessThanOrEqual(28);
      expect(aushang(art).saetze.length, art).toBeLessThanOrEqual(5);
      for (const s of aushang(art).saetze) expect(s.length, s).toBeLessThanOrEqual(165);
    }
  });
});

describe("Aushang: weitere Sprachen", () => {
  it("jede Sprache der Patientenansicht außer Deutsch, in derselben Reihenfolge, Arabisch von rechts nach links", () => {
    for (const art of ARTEN) {
      const s = aushang(art).sprachen;
      expect(s.map((x) => x.lang), art).toEqual(PATIENT_LANGS.filter((l) => l !== "de"));
      for (const x of s) {
        expect(x.dir).toBe(x.lang === "ar" ? "rtl" : "ltr");
        expect(x.titel.length, `${art} ${x.lang}`).toBeGreaterThan(15);
      }
    }
  });

  it("Zuzahlung: dieselben Sätze wie in der Patientenansicht", () => {
    for (const [art, was] of [["therapie", "heilmittel"], ["arzt", "arzneimittel"]] as const)
      for (const x of aushang(art).sprachen) {
        expect(x.titel).toBe(uiFuer(x.lang).zuzahlungTitel);
        expect(x.saetze.map(glatt)).toEqual([glatt(uiFuer(x.lang).zuzahlungRegel({ art: was }))]);
      }
  });

  it("Zahn: beide Tage und alle sechs Sätze stehen in jeder Sprache, das deutsche Fachwort dabei", () => {
    for (const x of aushang("zahn").sprachen) {
      const t = glatt(x.saetze.join(" "));
      for (const teil of ["31.12.2026", "1.1.2027", "Heil- und Kostenplan", "Festzuschuss", "Bonusheft"]) expect(t, `${x.lang}: ${teil}`).toContain(teil);
      const zahlen = [...t.matchAll(/(\d+) ?%|%(\d+)/g)].map((m) => Number(m[1] ?? m[2]));
      expect(zahlen, x.lang).toEqual([60, 70, 75, 50, 60, 65]);
    }
  });

  it("Zahl und Prozentzeichen oder Euro trennen sich nicht am Zeilenende", () => {
    for (const art of ARTEN) {
      const b = aushang(art);
      for (const t of [...b.zeilen.flatMap((z) => [z.alt, z.neu]), ...b.saetze, ...b.sprachen.flatMap((s) => s.saetze)]) expect(t, t).not.toMatch(/\d [€%]/);
    }
  });
});

describe("Aushang: Seite und Druck", () => {
  const baustein = lies("components/ratgeber/AushangDruck.tsx");

  it("der Baustein im Browser holt aus lib/aushang nur Typen, nicht Regelwerk und Wörterbücher", () => {
    expect(baustein).toMatch(/^import type \{[^}]+\} from "@\/lib\/aushang";$/m);
    expect(baustein).not.toMatch(/^import (?!type)[^;]*"@\/lib\//m);
  });

  it("der Praxisname bleibt im Browser: keine Anfrage, kein Speicher, kein Formular", () => {
    expect(baustein).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie|<form/);
    expect(baustein).toContain("Der Name bleibt in Ihrem Browser");
  });

  it("steht mit Sprungmarke in den beiden Artikeln zum Jahreswechsel und ist von Heilmittel-Artikel und Fachseiten verlinkt", () => {
    for (const s of ["zuzahlungen-2027", "festzuschuss-2027"]) {
      expect(lies(`app/ratgeber/${s}/page.tsx`), s).toContain('<h2 id="aushang"');
      expect(lies(`app/ratgeber/${s}/page.tsx`), s).toContain("<AushangDruck");
    }
    expect(lies("app/ratgeber/heilmittel-zuzahlung/page.tsx")).toContain("/ratgeber/zuzahlungen-2027#aushang");
    const fach = lies("app/fachgebiete/[id]/page.tsx");
    expect(fach).toContain("/ratgeber/festzuschuss-2027#aushang");
    expect(fach).toContain('"?aushang=arzt"');
  });

  it("ist im Vorschlag unter „Mehr dazu“ verlinkt, je Fach mit der passenden Fassung und in einem neuen Fenster", () => {
    const link = (fassung: AushangArt) => renderToStaticMarkup(createElement(AushangLink, { fassung }));
    expect(link("therapie")).toContain('href="/ratgeber/zuzahlungen-2027#aushang"');
    expect(link("arzt")).toContain('href="/ratgeber/zuzahlungen-2027?aushang=arzt#aushang"');
    expect(link("zahn")).toContain('href="/ratgeber/festzuschuss-2027#aushang"');
    for (const f of ARTEN) expect(link(f), f).toContain('target="_blank"');
    expect(lies("components/vorschlag/ZuzahlungZeile.tsx")).toContain('<AushangLink fassung={isTherapie(specialty(fach)) ? "therapie" : "arzt"} />');
    expect(lies("components/vorschlag/FristZeile.tsx")).toContain('<AushangLink fassung="zahn" />');
  });

  it("druckt mit einer eigenen Seite A4, die andere Ausdrucke nicht verändert", () => {
    const css = lies("app/globals.css");
    expect(css).toContain("@page aushang { size: A4 portrait; margin: 0; }");
    expect(css).not.toMatch(/@page\s*\{/);
    expect(css).toMatch(/html\[data-druck="aushang"\] \.aushang-blatt \{ page: aushang;/);
  });
});
