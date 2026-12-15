import { describe, expect, it } from "vitest";
import { ZEIT_FELDER, zeitRechnen, zeitStart, type ZeitFeld } from "@/lib/zeitRechner";

const mit = (werte: Partial<Record<ZeitFeld, string>>) => zeitRechnen({ ...zeitStart(), ...werte });
const kleinste = Object.fromEntries(ZEIT_FELDER.map((f) => [f.id, String(f.min)])) as Record<ZeitFeld, string>;

describe("Zeit-Rechner", () => {
  it("die Startwerte ergeben 19,7 Stunden im Monat, kein Feld leer", () => {
    const r = zeitRechnen(zeitStart());
    expect(r.minutenProMonat).toBe(1183); // 25 × 4,3 × (50 % × 6 + 8)
    expect(r.stunden).toBe(19.7);
    expect(r.tage).toBe(2);
    expect(r.leer).toBe(false);
  });

  it("die kleinsten Werte ergeben keinen Arbeitstag (unter acht Stunden kein Satz dazu)", () => {
    const r = zeitRechnen(kleinste);
    expect(r.stunden).toBeLessThan(8);
    expect(r.tage).toBeNull();
  });

  it("genau acht Stunden ergeben einen Arbeitstag", () => {
    const r = mit({ gespraeche: "10", rueckfragen: "10", minuten: "2", schreiben: "11" });
    expect(r.stunden).toBe(8);
    expect(r.tage).toBe(1);
    expect(mit({ gespraeche: "10", rueckfragen: "0", minuten: "2", schreiben: "11" }).tage).toBeNull(); // 7,9 Stunden
  });

  it("ein leeres Feld zählt mit dem kleinsten Wert und wird gemeldet", () => {
    const r = mit({ schreiben: "" });
    expect(r.leer).toBe(true);
    expect(r.leereFelder).toBe(1);
    expect(r.werte.schreiben).toBe(0);
    expect(r.minutenProMonat).toBe(Math.round(25 * 4.3 * (0.5 * 6 + 0)));
    expect(mit({ gespraeche: " " }).werte.gespraeche).toBe(5);
    expect(mit({ gespraeche: "", minuten: "" }).leereFelder).toBe(2);
  });

  it("Grenzen bleiben: zu große Werte zählen mit dem größten Wert", () => {
    expect(mit({ gespraeche: "999" }).werte.gespraeche).toBe(150);
    expect(mit({ minuten: "1" }).werte.minuten).toBe(2);
  });
});
