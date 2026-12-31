// Hinweis zur Frist im Zahn-Vorschlag (components/vorschlag/FristZeile.tsx). Die Eurobeträge für 2027 sind seit dem
// 17.12.2026 beschlossen (Gemeinsamer Bundesausschuss): Solange sie in Sorrida fehlen, sagt der Text genau das. Und ab dem
// 1.1.2027 spricht die Zeile in der Vergangenheit, statt eine Kürzung anzukündigen, die schon gilt.
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FristZeile } from "@/components/vorschlag/FristZeile";
import { tageBisStichtag, type JahresVergleich, type ZuschussJahr } from "@/lib/proposals";

const lies = (datei: string) => readFileSync(join(process.cwd(), datei), "utf8");

const zeile = (tag: string) => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(`${tag}T10:00:00+01:00`));
  const jv = { betroffen: true, netto2026: 159, netto2027: 199, mehrkosten: 40 } as unknown as JahresVergleich;
  const jahr: ZuschussJahr = tag < "2027-01-01" ? 2026 : 2027;
  const html = renderToStaticMarkup(createElement(FristZeile, { jv, jahr, bonusYears: 0, tage: tageBisStichtag(), derPerson: "Der Patient", fuerPerson: "für den Patienten", betrifft: ["Zahn 36 (Krone)"] }));
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
};

describe("Frist-Zeile im Vorschlag", () => {
  afterEach(() => vi.useRealTimers());

  it("sagt, dass Sorrida die Beträge 2027 noch nicht eingetragen hat, nicht dass sie unveröffentlicht sind", () => {
    const quelle = lies("components/vorschlag/FristZeile.tsx");
    expect(quelle).not.toContain("noch nicht veröffentlicht");
    expect(quelle).toContain("Die Beträge für 2027 sind in Sorrida noch nicht eingetragen");
    expect(quelle).toContain("voraussichtlich");
  });

  it("vor dem Stichtag: sinkt, mit Frist", () => {
    const t = zeile("2026-12-30");
    expect(t).toMatch(/Festzuschuss sinkt am 1\.1\.2027\. Bei dieser Wahl zahlt der Patient dann (voraussichtlich )?ca\. 40\s€ mehr\. Noch 1 Tag /);
    expect(zeile("2026-12-31")).toContain("Heute ist der letzte Tag für die Bewilligung zu den alten Sätzen.");
  });

  it("ab dem 1.1.2027: ist gesunken, der Unterschied gilt für schon bewilligte Pläne, keine Frist mehr", () => {
    for (const tag of ["2027-01-01", "2027-02-15"]) {
      const t = zeile(tag);
      expect(t, tag).toMatch(/Der Festzuschuss ist am 1\.1\.2027 gesunken\. Hat die Krankenkasse schon bis 31\.12\.2026 bewilligt, zahlt der Patient bei dieser Wahl (voraussichtlich )?ca\. 40\s€ weniger\./);
      expect(t, tag).not.toMatch(/sinkt am|Noch \d+ Tag|letzte Tag|zahlt der Patient dann/);
    }
  });

  it("„Patient schaut mit“: Der Satz passt zu dem Jahr, für das die Beträge daneben gerechnet sind", () => {
    const editor = lies("components/ProposalEditor.tsx");
    const i = editor.indexOf("Bewilligt Ihre Krankenkasse erst 2027");
    expect(editor.slice(i - 120, i)).toContain("jahr === 2026");
    expect(editor.slice(i, i + 420)).toMatch(/Hat Ihre Krankenkasse schon bis 31\.12\.2026 bewilligt, zahlen Sie bei dieser Auswahl .* weniger\./);
  });
});
