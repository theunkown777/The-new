import { describe, expect, it } from "vitest";
import { BEREICHE, BOTULINUMTOXIN_IDS, FRUEHERE_KATEGORIEN, FRUEHERE_NAMEN, KATALOG, LEISTUNGEN, NUR_SUCHE, abstand, alsEigeneLeistung, filtern, katalogVorschlag, kostenHinweis, leistung, navigation, normalisieren, ohneHandelsnamen, suchen, vorherNachherErlaubt } from "./leistungskatalog";
import { neueKatalogBezeichnung, passtZuSuche, schonUebernommen } from "./katalogUebernahme";
import { leistungssucheOhneHandelsnamen } from "./handelsnamen";

const erster = (q: string) => suchen(q)[0]?.id;

describe("Leistungskatalog", () => {
  it("lädt, Meta stimmt, alle IDs eindeutig und als Slug", () => {
    expect(LEISTUNGEN.length).toBe(KATALOG.meta.anzahl);
    expect(LEISTUNGEN.length).toBeGreaterThanOrEqual(538);
    const ids = LEISTUNGEN.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("jede Leistung hat Pflichtfelder und gültige Codes", () => {
    for (const l of LEISTUNGEN) {
      expect(l.name && l.bereich && l.kategorie && l.beschreibung && l.behandler).toBeTruthy();
      expect(["GKV", "GKV_EA", "IND", "PKV", "SZ"]).toContain(l.kostentraeger_code);
      expect(["ja", "prüfen", "nein"]).toContain(l.hwg_vorher_nachher);
    }
  });

  it("Navigation Bereich → Kategorie → Leistung deckt alles ab", () => {
    const nav = navigation();
    expect(nav.map((b) => b.bereich)).toEqual(BEREICHE);
    expect(nav.flatMap((b) => b.kategorien.flatMap((k) => k.leistungen)).length).toBe(LEISTUNGEN.length);
  });

  it("Umlaute und Tippfehler", () => {
    expect(normalisieren("Hüft-TEP & Knie")).toBe("hueft tep und knie");
    expect(abstand("kreutzband", "kreuzband")).toBe(1);
    expect(erster("Kreuzbandriss")).toBe("orthopaedie-unfallchirurgie-kreuzband-op");
    expect(erster("kreuzband riss")).toBe("orthopaedie-unfallchirurgie-kreuzband-op");
    expect(erster("Kreutzbandriss")).toBe("orthopaedie-unfallchirurgie-kreuzband-op");
    expect(erster("Hueftprothese")).toBe("orthopaedie-unfallchirurgie-kuenstliches-hueftgelenk");
    expect(erster("hüftprotese")).toBe("orthopaedie-unfallchirurgie-kuenstliches-hueftgelenk");
    expect(erster("Grauer Star")).toBe("augenheilkunde-grauer-star-op");
    expect(erster("gelber Schein")).toBe("allgemeinmedizin-hausarzt-krankschreibung");
    // nur Suchwort (Umgangswort für GLP-1-Mittel), bei beiden Leistungen
    expect(suchen("Abnehmspritze").slice(0, 2).map((l) => l.id)).toContain("innere-medizin-medikamentoese-adipositastherapie");
    expect(suchen("Zecke").map((l) => l.id)).toContain("impfungen-reisemedizin-fsme-impfung");
    expect(suchen("xyzqv")).toEqual([]);
  });

  it("Zahnmedizin: „dritte Zähne“ findet die Vollprothese", () => {
    expect(suchen("dritte Zähne")[0]?.name).toMatch(/Vollprothese/);
  });
  it("Ästhetik: „Hollywood-Lächeln“ findet Keramik-Veneers", () => {
    expect(suchen("Hollywood-Lächeln")[0]?.name).toMatch(/Veneer/);
  });
  it("Übernahme in eigene Leistungen: „Kasse zahlt“ nur mit dem Satz zur Indikation, nie mit dem Katalog-Hinweis", () => {
    for (const l of LEISTUNGEN) {
      const e = alsEigeneLeistung(l);
      if (l.kostentraeger_code === "IND") expect(e.kasseWenn, l.id).toBe(kostenHinweis(l));
      else expect(e.kasseWenn, l.id).toBeUndefined();
      if (l.hinweis) expect(e.kasseWenn, l.id).not.toBe(l.hinweis);
    }
    // Beispiele aus der Prüfung: NiSV- und BGH-Hinweise und der Hinweis zu Abnehmmedikamenten landeten als „Kasse zahlt: …“ beim Patienten.
    for (const id of ["aesthetische-medizin-minimal-invasiv-jawline-kieferkontur", "aesthetische-medizin-minimal-invasiv-tattooentfernung", "innere-medizin-medikamentoese-adipositastherapie"])
      expect(alsEigeneLeistung(leistung(id)!).kasseWenn, id).toBeUndefined();
  });
  it("nennt eine Zuzahlung in Euro immer mit dem Betrag ab 1.1.2027 (§ 61 SGB V)", () => {
    const mitBetrag = LEISTUNGEN.filter((l) => /Zuzahlung[^|]*\d ?€/.test(`${l.beschreibung} ${l.hinweis}`));
    expect(mitBetrag.map((l) => l.name)).toEqual(["Krankengymnastik", "Arzneimittel auf Rezept", "Stationäre Behandlung"]);
    for (const l of mitBetrag) expect(l.hinweis, l.id).toMatch(/ab 1\.1\.2027.* 15 €/);
  });
  it("Suchwörter mit Wirkversprechen und Handelsnamen finden die Leistung, stehen aber nicht in den sichtbaren Feldern", () => {
    const sichtbar = (l: (typeof LEISTUNGEN)[number]) => normalisieren([l.name, l.fachbegriff, l.kategorie, ...l.synonyme, l.beschreibung, l.hinweis].join(" | "));
    for (const [id, woerter] of Object.entries(NUR_SUCHE)) {
      const l = leistung(id);
      expect(l, id).not.toBeNull();
      for (const w of woerter) {
        // Teilen sich mehrere Leistungen ein Suchwort („Botox“), stehen sie alle vorn.
        const mit = Object.values(NUR_SUCHE).filter((x) => x.includes(w)).length;
        expect(suchen(w).slice(0, Math.max(3, mit)).map((x) => x.id), w).toContain(id);
        expect(l!.synonyme, w).not.toContain(w);
        expect(sichtbar(l!), `${id}: ${w}`).not.toContain(normalisieren(w));
      }
    }
  });
  it("„Botox“ findet alle Leistungen mit Botulinumtoxin, angezeigt wird nur der Wirkstoff", () => {
    expect(BOTULINUMTOXIN_IDS.length).toBe(15);
    expect(new Set(suchen("Botox").map((l) => l.id))).toEqual(new Set(BOTULINUMTOXIN_IDS));
    expect(erster("Botox Zornesfalte")).toBe("aesthetische-medizin-minimal-invasiv-botox-zornesfalte");
    expect(erster("Botox Blase")).toBe("urologie-andrologie-botox-in-die-blase");
    expect(erster("Botox Zähneknirschen")).toBe("zahnmedizin-botox-gegen-zaehneknirschen");
    expect(erster("Botox Migräne")).toBe("aesthetische-medizin-minimal-invasiv-botox-bei-migraene");
    for (const id of BOTULINUMTOXIN_IDS) expect(leistung(id)!.name, id).not.toMatch(/botox/i);
  });
  it("umbenannte Leistungen behalten ihre Adresse (id_name)", () => {
    expect(leistung("aesthetische-medizin-minimal-invasiv-fett-weg-spritze")?.name).toBe("Injektionslipolyse");
    expect(leistung("zahnmedizin-feste-zaehne-an-einem-tag")?.name).toBe("Feste Brücke auf Implantaten im zahnlosen Kiefer");
    expect(leistung("sportmedizin-kinesio-taping")?.name).toBe("Kinesiologisches Taping");
    expect(leistung("kieferorthopaedie-unsichtbare-zahnspange")?.name).toBe("Durchsichtige Zahnschienen (Aligner)");
    expect(leistung("urologie-andrologie-botox-in-die-blase")?.name).toBe("Botulinumtoxin in die Blase");
  });
  it("frühere Namen finden ihre Leistung (auch mit „gegen“)", () => {
    expect(Object.keys(FRUEHERE_NAMEN).length).toBe(28);
    for (const [id, alt] of Object.entries(FRUEHERE_NAMEN)) {
      expect(leistung(id), id).not.toBeNull();
      expect(erster(alt), alt).toBe(id);
      expect(NUR_SUCHE[id].map(normalisieren), id).toContain(normalisieren(alt));
    }
    expect(erster("Botox gegen Zähneknirschen")).toBe("zahnmedizin-botox-gegen-zaehneknirschen");
    expect(erster("Botox gegen Schwitzen")).toBe("aesthetische-medizin-minimal-invasiv-behandlung-von-starkem-schwitzen");
    expect(erster("Komplettes Smile Makeover")).toBe("aesthetische-zahnmedizin-komplettes-smile-makeover");
    expect(erster("Chemisches Browlift")).toBe("aesthetische-medizin-minimal-invasiv-brauenlifting-mit-botox");
    expect(erster("Masseter-Reduktion")).toBe("aesthetische-medizin-minimal-invasiv-gesicht-verschmaelern-masseter-botox");
    // frühere Kategorien gibt es nicht mehr
    for (const [alt, neu] of Object.entries(FRUEHERE_KATEGORIEN)) {
      expect(LEISTUNGEN.some((l) => l.kategorie === alt), alt).toBe(false);
      expect(LEISTUNGEN.some((l) => l.kategorie === neu), neu).toBe(true);
    }
  });
  it("öffentliche Suche: Handelsname wird zum Wirkstoff", () => {
    expect(ohneHandelsnamen("Botox")).toBe("Botulinumtoxin");
    expect(ohneHandelsnamen("botox zornesfalte")).toBe("Botulinumtoxin zornesfalte");
    expect(ohneHandelsnamen("Masseter-Botox")).toBe("Masseter-Botulinumtoxin");
    expect(ohneHandelsnamen("BOTOXBEHANDLUNG Stirn")).toBe("Botulinumtoxin Stirn");
    expect(ohneHandelsnamen("Wegovy")).toBe("GLP-1");
    expect(ohneHandelsnamen("Shingrix")).toBe("Gürtelrose-Impfung");
    expect(ohneHandelsnamen("Zahnreinigung")).toBe("Zahnreinigung");
    expect(new Set(suchen("Botulinumtoxin").map((l) => l.id))).toEqual(new Set(suchen("Botox").map((l) => l.id)));
    expect(erster(ohneHandelsnamen("Botox Zornesfalte"))).toBe("aesthetische-medizin-minimal-invasiv-botox-zornesfalte");
    expect(erster(ohneHandelsnamen("Wegovy"))).toBe("innere-medizin-medikamentoese-adipositastherapie");
    expect(erster(ohneHandelsnamen("Shingrix"))).toBe("impfungen-reisemedizin-guertelrose-impfung");
    // Adresse der öffentlichen Suche (proxy.ts und app/leistungen/page.tsx)
    expect(leistungssucheOhneHandelsnamen(new URLSearchParams("q=Botox&bereich=x&kt=SZ&foo=1"))?.toString()).toBe("bereich=x&kt=SZ&q=Botulinumtoxin&ws=1");
    expect(leistungssucheOhneHandelsnamen(new URLSearchParams("q=Botulinumtoxin&ws=1"))).toBeNull();
    expect(leistungssucheOhneHandelsnamen(new URLSearchParams("q=Zahnreinigung"))).toBeNull();
    expect(leistungssucheOhneHandelsnamen(new URLSearchParams("bereich=zahnmedizin"))).toBeNull();
  });
  it("Übernahme in der Praxis: früher übernommene Leistung wird erkannt und nicht doppelt angeboten", () => {
    const k = katalogVorschlag(leistung("aesthetische-medizin-minimal-invasiv-botox-zornesfalte")!);
    expect(k).toMatchObject({ name: "Botulinumtoxin an der Zornesfalte", kategorie: "Botulinumtoxin", frueher: "Botox Zornesfalte" });
    expect(k.suche).toMatch(/Botox/);
    const alt = { name: "Botox Zornesfalte", anlass: "Botulinumtoxin (Botox)" };
    expect(schonUebernommen(k, [alt])).toBe(true);
    expect(schonUebernommen(k, [{ name: k.name, anlass: "x" }])).toBe(true);
    expect(schonUebernommen(k, [{ name: "Botox Stirnfalten", anlass: "x" }])).toBe(false);
    expect(neueKatalogBezeichnung(alt, [k], FRUEHERE_KATEGORIEN)).toEqual({ name: "Botulinumtoxin an der Zornesfalte", anlass: "Botulinumtoxin" });
    // nur der Anlass ist alt (Leistung nicht umbenannt)
    expect(neueKatalogBezeichnung({ name: "Lip Flip", anlass: "Botulinumtoxin (Botox)" }, [k], FRUEHERE_KATEGORIEN)).toEqual({ name: "Lip Flip", anlass: "Botulinumtoxin" });
    // eigene Namen der Praxis und heutige Namen bleiben
    expect(neueKatalogBezeichnung({ name: k.name, anlass: k.kategorie }, [k], FRUEHERE_KATEGORIEN)).toBeNull();
    expect(neueKatalogBezeichnung({ name: "Faltenbehandlung", anlass: "constructor" }, [k], FRUEHERE_KATEGORIEN)).toBeNull();
    // Suche im Übernahme-Feld findet den Handelsnamen (Seite nur für die Praxis)
    expect(passtZuSuche(k, "botox")).toBe(true);
    expect(passtZuSuche(k, "zornes")).toBe(true);
    expect(passtZuSuche(k, "stirn")).toBe(false);
    expect(passtZuSuche(k, "  ")).toBe(true);
    // nicht umbenannte Leistung: kein früherer Name
    expect(katalogVorschlag(leistung("zahnmedizin-kontrolluntersuchung")!).frueher).toBeUndefined();
  });
  it("HWG: keine Galerie bei Lippenunterspritzung", () => {
    const l = suchen("Lippenunterspritzung")[0];
    expect(l).toBeTruthy();
    expect(vorherNachherErlaubt(l, true)).toBe(false);
  });

  it("HWG-Regel: ja verbietet, prüfen braucht Admin-Freigabe", () => {
    expect(vorherNachherErlaubt({ hwg_vorher_nachher: "ja" }, true)).toBe(false);
    expect(vorherNachherErlaubt({ hwg_vorher_nachher: "prüfen" })).toBe(false);
    expect(vorherNachherErlaubt({ hwg_vorher_nachher: "prüfen" }, true)).toBe(true);
    expect(vorherNachherErlaubt({ hwg_vorher_nachher: "nein" })).toBe(true);
  });

  it("Kostenhinweis: Selbstzahler mit USt, keine Gebührenziffern", () => {
    expect(kostenHinweis({ kostentraeger_code: "SZ", ust_pflichtig: true })).toBe("Selbstzahlerleistung, zzgl. 19 % USt.");
    expect(kostenHinweis({ kostentraeger_code: "SZ", ust_pflichtig: false })).toBe("Selbstzahlerleistung.");
    for (const l of LEISTUNGEN) expect(kostenHinweis(l)).not.toMatch(/EBM|GOÄ|GOZ|BEMA/);
  });

  it("Filter nach Bereich, Kostenträger, Invasivität, Ausfallzeit", () => {
    const op = filtern(LEISTUNGEN, { inv: "operativ", kt: "GKV" });
    expect(op.length).toBeGreaterThan(10);
    expect(op.every((l) => l.invasivitaet === "operativ" && l.kostentraeger_code === "GKV")).toBe(true);
    expect(suchen("OP", { bereich: "Chirurgie" }).every((l) => l.bereich === "Chirurgie")).toBe(true);
    expect(leistung("orthopaedie-unfallchirurgie-kreuzband-op")?.ausfallzeit).toBe("mehr als 3 Wochen");
  });
});

describe("Fach → Katalog-Bereich", () => {
  it("jeder Eintrag trifft Leistungen, jedes Fach hat ein volles Angebot", async () => {
    const { FACH_LEISTUNGEN, leistungenFuerFach, LEISTUNGEN, leistung } = await import("./leistungskatalog");
    const { FACHPROFILE } = await import("./fachprofile");
    for (const fach of Object.keys(FACHPROFILE)) {
      expect(FACH_LEISTUNGEN[fach], fach).toBeTruthy();
      for (const e of FACH_LEISTUNGEN[fach]) {
        const n = e.startsWith("#") ? (leistung(e.slice(1)) ? 1 : 0) : LEISTUNGEN.filter((l) => l.bereich === e.split(" › ")[0] && (!e.includes(" › ") || l.kategorie === e.split(" › ")[1])).length;
        expect(n, `${fach}: ${e}`).toBeGreaterThan(0);
      }
      expect(leistungenFuerFach(fach).length, fach).toBeGreaterThanOrEqual(7);
    }
    // keine fachfremden Leistungen
    expect(leistungenFuerFach("kardio").some((l) => /Magen|Darm/.test(l.kategorie))).toBe(false);
    expect(leistungenFuerFach("optik").some((l) => /Hörgerät|Rollstuhl/.test(l.name))).toBe(false);
  });
});

describe("Zuordnung Anlass → Katalog", () => {
  it("jede Zuordnung zeigt auf vorhandene Anlässe und Katalog-IDs", async () => {
    const { ZUORDNUNG_ANLAESSE, leistung } = await import("./leistungskatalog");
    const { ALLE_SPECIALTIES } = await import("./specialties");
    const { DENTAL_SHOWCASE } = await import("./dentalShowcase");
    const anlaesse = new Set([DENTAL_SHOWCASE, ...ALLE_SPECIALTIES].flatMap((s) => s.anlaesse.map((a) => `${s.id}:${a.id}`)));
    expect(Object.keys(ZUORDNUNG_ANLAESSE).length).toBeGreaterThan(80);
    for (const [k, ids] of Object.entries(ZUORDNUNG_ANLAESSE)) {
      expect(anlaesse.has(k), k).toBe(true);
      for (const id of ids) expect(leistung(id), `${k} → ${id}`).not.toBeNull();
    }
  });
});
