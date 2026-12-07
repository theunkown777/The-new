import { describe, expect, it } from "vitest";
import { PILOT_ZIEL, pilotZiel } from "./pricing";

describe("pilotZiel", () => {
  it("ohne Fach: das gemeinsame Ziel", () => {
    expect(pilotZiel()).toBe(PILOT_ZIEL);
    expect(pilotZiel("")).toBe(PILOT_ZIEL);
  });

  it("mit Fach: das Fach steht in der Adresse, sicher kodiert", () => {
    expect(pilotZiel("haut")).toBe("/hilfe?fach=haut#pilot");
    expect(pilotZiel("a&b c")).toBe("/hilfe?fach=a%26b%20c#pilot");
    expect(pilotZiel("haut").endsWith("#pilot")).toBe(true);
  });
});
