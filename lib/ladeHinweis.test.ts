import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";

// Ladehinweis der App (app/(app)/loading.tsx): unsichtbar bis 300 ms, dann 150 ms Einblenden, kein Spinner.
// Bei weniger Bewegung ohne Einblenden, aber ebenfalls erst nach 300 ms.
const css = fs.readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
const seite = fs.readFileSync(path.join(process.cwd(), "app/(app)/loading.tsx"), "utf8");

/** Inhalt der ersten Regel mit genau diesem Selektor (ohne Media-Query davor). */
const regel = (quelle: string, selektor: string) => {
  const m = quelle.match(new RegExp(`(^|\\n)${selektor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`));
  return m?.[2] ?? null;
};

describe("Ladehinweis der App", () => {
  it("startet unsichtbar und blendet erst nach 300 ms in 150 ms ein", () => {
    const r = regel(css, ".lade-hinweis");
    expect(r).not.toBeNull();
    expect(r).toMatch(/opacity:\s*0\s*;/);
    // Kurzform: Name, Dauer, Kurve, Verzögerung, Füllung. Die zweite Zeitangabe ist die Verzögerung.
    expect(r).toMatch(/animation:\s*lade-hinweis-ein\s+150ms\s+[a-z-]+\s+300ms\s+forwards/);
    expect(css).toMatch(/@keyframes lade-hinweis-ein\s*\{\s*from\s*\{\s*opacity:\s*0;\s*\}\s*to\s*\{\s*opacity:\s*1;\s*\}\s*\}/);
  });

  it("bei weniger Bewegung: ohne Übergang, aber auch erst nach 300 ms (gewinnt gegen die allgemeine Regel)", () => {
    const allgemein = css.indexOf("animation-delay: 0s !important");
    const block = css.match(/@media \(prefers-reduced-motion: reduce\) \{\s*\.lade-hinweis \{([^}]*)\}/);
    expect(allgemein).toBeGreaterThan(0);
    expect(block).not.toBeNull();
    expect(block![1]).toMatch(/animation-delay:\s*300ms\s*!important/);
    expect(block![1]).toMatch(/animation-duration:\s*0\.01ms\s*!important/);
    // Steht hinter der allgemeinen Regel, damit sie bei gleichem Gewicht nicht überschrieben wird.
    expect(css.indexOf(block![0])).toBeGreaterThan(allgemein);
  });

  it("die Seite: Satz mit role=status, Klasse lade-hinweis, kein Spinner", () => {
    expect(seite).toContain('className="lade-hinweis');
    expect(seite).toMatch(/role="status"[^>]*>\s*Wird geladen …/);
    expect(seite).not.toMatch(/animate-(spin|pulse)|className="[^"]*spinner/i);
  });
});
