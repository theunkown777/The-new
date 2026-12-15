import { describe, expect, it } from "vitest";
import { WEITER_ZIELE, istWeiter, weiterZiel } from "@/lib/weiterZiel";

describe("weiterZiel: Rückweg nach „Neu anlegen“", () => {
  it("führt zu den festen Zielen mit der neuen Id", () => {
    expect(weiterZiel("vorschlag", "cmabc123")).toBe("/proposals/new?patientId=cmabc123");
    expect(weiterZiel("abschluss", "cmabc123")).toBe("/abschluss/new?patientId=cmabc123");
    expect(weiterZiel("empfang", "cmabc123")).toBe("/empfang?patientId=cmabc123");
  });

  it("ohne oder mit fremdem Wert: in die Akte", () => {
    for (const w of [undefined, null, "", "VORSCHLAG", "https://boese.example", "//boese.example", "/proposals/new", "__proto__", "constructor", "toString", "../x", ["vorschlag"]]) {
      expect(weiterZiel(w, "cmabc123")).toBe("/patients/cmabc123");
    }
  });

  it("nie ein Ziel außerhalb der App, auch nicht über die Id", () => {
    for (const id of ["//boese.example", "a/../../x", "x?y=1", "x#y", "https://boese.example", " a", "a b", "%2F%2Fboese"]) {
      expect(weiterZiel("vorschlag", id)).toBe("/patients");
    }
    for (const w of Object.keys(WEITER_ZIELE)) expect(weiterZiel(w, "id1").startsWith("/")).toBe(true);
    for (const w of Object.keys(WEITER_ZIELE)) expect(weiterZiel(w, "id1").startsWith("//")).toBe(false);
  });

  it("leere oder fehlende Id: zur Liste", () => {
    expect(weiterZiel("vorschlag", "")).toBe("/patients");
    expect(weiterZiel("vorschlag", undefined)).toBe("/patients");
    expect(weiterZiel(undefined, null)).toBe("/patients");
  });

  it("istWeiter kennt nur die festen Werte", () => {
    expect(istWeiter("vorschlag")).toBe(true);
    expect(istWeiter("hasOwnProperty")).toBe(false);
    expect(istWeiter(1)).toBe(false);
  });
});
