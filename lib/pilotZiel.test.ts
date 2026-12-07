import { describe, expect, it } from "vitest";
import { PILOT_ZIEL, pilotZiel } from "./pricing";

describe("pilotZiel", () => {
  it("ohne Fach: das gemeinsame Ziel", () => {
    expect(pilotZiel()).toBe(PILOT_ZIEL);
    expect(pilotZiel("")).toBe(PILOT_ZIEL);
  });

  it("mit Fach: das Fach steht in der Adresse, sicher kodiert", () => {
    expect(PILOT_ZIEL).toBe("/hilfe?anliegen=pilot");
    expect(pilotZiel("haut")).toBe("/hilfe?anliegen=pilot&fach=haut");
    expect(pilotZiel("a&b c")).toBe("/hilfe?anliegen=pilot&fach=a%26b%20c");
    expect(pilotZiel("haut").startsWith(PILOT_ZIEL)).toBe(true);
  });
});
