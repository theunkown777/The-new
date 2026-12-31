// Hinweis zur Frist im Zahn-Vorschlag (components/vorschlag/FristZeile.tsx): Die Eurobeträge für 2027 sind seit dem
// 17.12.2026 beschlossen (Gemeinsamer Bundesausschuss). Solange sie in Sorrida fehlen, sagt der Text genau das.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const lies = (datei: string) => readFileSync(join(process.cwd(), datei), "utf8");

describe("Frist-Zeile im Vorschlag", () => {
  it("sagt, dass Sorrida die Beträge 2027 noch nicht eingetragen hat, nicht dass sie unveröffentlicht sind", () => {
    const zeile = lies("components/vorschlag/FristZeile.tsx");
    expect(zeile).not.toContain("noch nicht veröffentlicht");
    expect(zeile).toContain("Die Beträge für 2027 sind in Sorrida noch nicht eingetragen");
    expect(zeile).toContain("voraussichtlich");
  });
});
