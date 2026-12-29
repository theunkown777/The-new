import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { VorschauDemo } from "@/components/VorschauDemo";
import { DENTAL_ID, SPECIALTIES, specialty } from "./specialties";
import { vereinbarungFuer } from "./fachprofile";
import { chosenOption } from "./proposals";
import { STARTFACH, VORSCHAU_AUSWAHL, vorschauAufpreise, vorschauAuswahl, vorschauBlaetter, vorschauFach, vorschauInput, vorschauItems } from "./vorschauDemo";

const alleFaecher = [DENTAL_ID, ...SPECIALTIES.map((s) => s.id)];
const istWunsch = (fach: string, id: string) => !!specialty(fach)?.anlaesse.find((a) => a.id === id)?.nurAufWunsch;

/** Blätter zu einem Fach; mit `waehlen` tippt die Patientin bei jeder Position die erste Möglichkeit an, die nicht die Kassenleistung ist. */
function blaetter(fach: string, o: { waehlen?: boolean; gesendet?: boolean; patientFragt?: boolean } = {}) {
  const items = vorschauItems(vorschauInput(fach, !!o.patientFragt));
  const choices: Record<string, string> = {};
  if (o.waehlen) for (const it of items) {
    const anders = it.options.find((x) => x.type !== "kasse" && x.type !== "regel");
    if (anders) choices[it.key] = anders.id;
  }
  return { items, choices, b: vorschauBlaetter({ fach, items, choices, gesendet: !!o.gesendet, patientFragt: !!o.patientFragt }) };
}

describe("Vorschau: Fach aus der Adresse", () => {
  it("nimmt Zahnmedizin und jedes sichtbare Fach, sonst nichts", () => {
    expect(vorschauFach("augen")).toBe("augen");
    expect(vorschauFach("zahn")).toBe("zahn");
    for (const f of SPECIALTIES) expect(vorschauFach(f.id)).toBe(f.id);
    // ausgeblendet (Versorgung), unbekannt, Schadcode, mehrfach, fehlend
    expect(vorschauFach("optik")).toBeNull();
    expect(vorschauFach("<script>")).toBeNull();
    expect(vorschauFach(["augen", "haut"])).toBeNull();
    expect(vorschauFach(undefined)).toBeNull();
    expect(vorschauFach("")).toBeNull();
  });

  it("die Reiter beginnen ohne Fach mit Hausarzt, sonst mit dem Fach aus der Adresse, ohne Dopplung", () => {
    expect(STARTFACH).toBeNull();
    const ohne = vorschauAuswahl(null);
    expect(ohne[0]).toBe("hausarzt");
    expect(ohne).toEqual(VORSCHAU_AUSWAHL);
    const augen = vorschauAuswahl("augen");
    expect(augen[0]).toBe("augen");
    expect(augen).toHaveLength(VORSCHAU_AUSWAHL.length + 1);
    const haut = vorschauAuswahl("haut");
    expect(haut[0]).toBe("haut");
    expect(new Set(haut).size).toBe(haut.length);
    expect(haut).toHaveLength(VORSCHAU_AUSWAHL.length);
    // Ein ungeprüfter Wert kommt nicht in die Reiter.
    expect(vorschauAuswahl("optik")).toEqual(VORSCHAU_AUSWAHL);
  });

  it("die Seite reicht das geprüfte Fach weiter, die Fachseite verlinkt mit Fach", () => {
    const seite = readFileSync("app/vorschau/page.tsx", "utf8");
    expect(seite).toContain("<VorschauDemo startFach={vorschauFach(fach)} gastzugang={gastzugangOffen()} />");
    expect(seite).toContain("searchParams: Promise<{ fach?: string | string[] }>");
    expect(readFileSync("app/fachgebiete/[id]/page.tsx", "utf8")).toContain("href={`/vorschau?fach=${s.id}`}");
    expect(readFileSync("components/VorschauDemo.tsx", "utf8")).toContain('useState(startFach ?? "hausarzt")');
  });

  it("das Ende der Vorschau bietet zuerst den Pilot an, die Demo-Praxis nur bei offenem Gastzugang", () => {
    const k = readFileSync("components/VorschauDemo.tsx", "utf8");
    const ende = k.slice(k.indexOf("Gefällt Ihnen das?"));
    const pilot = ende.indexOf('data-testid="vorschau-ende-pilot"');
    expect(pilot).toBeGreaterThan(0);
    expect(ende).toContain('pilotZiel({ fach })');
    expect(ende.indexOf("{gastzugang && (")).toBeGreaterThan(pilot);
    expect(ende.indexOf("Eigene Demo-Praxis öffnen")).toBeGreaterThan(ende.indexOf("{gastzugang && ("));
    expect(ende.indexOf("Meine Praxis wählen")).toBeGreaterThan(ende.indexOf("Eigene Demo-Praxis öffnen"));
  });

  it("gerendert: Pilot mit Fach zuerst; ohne Gastzugang kein Link auf /demo", () => {
    const ende = (gastzugang: boolean, startFach = "augen") => {
      const html = renderToStaticMarkup(createElement(VorschauDemo, { startFach, gastzugang }));
      return html.slice(html.indexOf("Gefällt Ihnen das?"));
    };
    const offen = ende(true);
    expect(offen).toContain('href="/hilfe?anliegen=pilot&amp;fach=augen#pilot"');
    expect(offen.indexOf("Pilotplatz anfragen")).toBeLessThan(offen.indexOf("Eigene Demo-Praxis öffnen"));
    expect(offen).toContain('href="/demo?fach=augen"');
    const zu = ende(false);
    expect(zu).toContain("Pilotplatz anfragen");
    expect(zu).toContain("Meine Praxis wählen");
    expect(zu).not.toContain("/demo");
    expect(ende(false, "hausarzt")).toContain('href="/hilfe?anliegen=pilot&amp;fach=hausarzt#pilot"');
  });
});

describe("Vorschau: Eingaben", () => {
  it("jedes sichtbare Fach und Zahnmedizin liefert Einträge, mit und ohne „Patient fragt danach“", () => {
    for (const f of alleFaecher) {
      expect(vorschauItems(vorschauInput(f)).length, f).toBeGreaterThan(0);
      expect(vorschauItems(vorschauInput(f, true)).length, f).toBeGreaterThan(0);
    }
  });

  it("ohne Schalter wählt die Praxis keinen Anlass, den es nur auf Wunsch gibt", () => {
    for (const f of SPECIALTIES.map((s) => s.id)) {
      const a = vorschauInput(f).anlaesse ?? [];
      expect(a.some((id) => istWunsch(f, id)), f).toBe(false);
      expect(a.length, f).toBeLessThanOrEqual(2);
    }
  });

  it("„Patient fragt danach“ zieht den Anlass auf Wunsch nach vorn", () => {
    for (const f of ["haut", "psych", "aesthetik"]) {
      const a = vorschauInput(f, true).anlaesse ?? [];
      expect(istWunsch(f, a[0]), f).toBe(true);
      expect(a.length, f).toBeLessThanOrEqual(2);
      expect(vorschauItems(vorschauInput(f, true))[0].key, f).not.toBe(vorschauItems(vorschauInput(f))[0].key);
    }
    // Fächer ohne solchen Anlass bleiben gleich.
    expect(vorschauInput("hausarzt", true)).toEqual(vorschauInput("hausarzt"));
  });
});

describe("Vorschau: Muster-Blätter", () => {
  it("die Vereinbarung heißt wie im Fach und hat Linien zum Unterschreiben", () => {
    for (const f of alleFaecher) {
      const { b } = blaetter(f, { waehlen: true });
      expect(b.vereinbarung.titel).toBe(`${vereinbarungFuer(f)} (Muster)`);
      const text = JSON.stringify(b.vereinbarung);
      for (const wort of ["erfunden", "Ort, Datum", "Unterschrift Patientin", "Unterschrift der Praxis"]) expect(text, f).toContain(wort);
      expect(b.vereinbarung.saetze).toEqual([
        "Diese Leistung zahlt die Krankenkasse nicht oder nur zum Teil. Den genannten Betrag zahle ich selbst.",
        "Die Kassenleistung bekomme ich auch ohne diese Vereinbarung.",
        "Ich wünsche diese Leistung ausdrücklich.",
      ]);
    }
  });

  it("die Kosteninformation nennt Praxis, Patientin, Stand, Summe und den Hinweis", () => {
    const { b } = blaetter("hausarzt");
    expect(b.kosteninfo.titel).toBe("Kosteninformation");
    expect(b.kosteninfo.praxis).toMatch(/ am Markt$/);
    expect(b.kosteninfo.kopf).toBe("Patientin: Martina Weber · Stand: 02.11.2026");
    expect(b.kosteninfo.summe).toMatch(/^Ihr Eigenanteil nach Ihrer Auswahl: ca\. /);
    expect(b.kosteninfo.fuss).toBe("Alle Beträge sind Schätzungen. Das Blatt dokumentiert die Kosteninformation in Textform. Es ersetzt nicht das Gespräch in der Praxis.");
    for (const befund of b.kosteninfo.befunde) for (const m of befund.moeglichkeiten) expect(m.text).toMatch(/^.+ \(.+\): Eigenanteil ca\. /);
  });

  // Die Vorschau hat einen festen Stand (November 2026): Ihre Beträge dürfen am 1.1.2027 nicht wechseln.
  it("Zuzahlung: Regel und Betrag ab 1.1.2027 stehen dabei, die Beträge hängen nicht vom Tag ab", () => {
    for (const heute of ["2026-12-29T10:00:00Z", "2027-01-05T10:00:00Z", "2027-07-05T10:00:00Z"]) {
      vi.useFakeTimers({ toFake: ["Date"], now: new Date(heute) });
      try {
        // Zweiter Anlass ohne hinterlegten Preis (Hausbesuch, Schlucken, Nagelspange): Seine Zuzahlung kommt zu beiden Summen dazu.
        const plus = " zuzüglich gesetzlicher Zuzahlung";
        for (const [fach, alt, neu, zusatz] of [["physio", 28, 33, ""], ["ergo", 55, 60, plus], ["logo", 60, 65, plus], ["podo", 34, 39, plus]] as const) {
          const { b } = blaetter(fach);
          expect(b.kosteninfo.summe, fach).toBe(`Ihr Eigenanteil nach Ihrer Auswahl: ca. ${alt} €${zusatz}`);
          expect(b.kosteninfo.zuzahlung?.spaeter, fach).toBe(`Erste Behandlung ab 1.1.2027: ca. ${neu} €${zusatz}`);
          expect(b.kosteninfo.zuzahlung?.regel, fach).toContain("Die Beträge hier gelten für eine erste Behandlung bis 31.12.2026.");
        }
        // Fächer ohne Leistung auf Verordnung: kein Hinweis
        for (const fach of ["zahn", "hausarzt", "haut"]) expect(blaetter(fach).b.kosteninfo.zuzahlung, fach).toBeNull();
      } finally {
        vi.useRealTimers();
      }
    }
  });

  it("„von der Patientin gewählt“ erst nach dem Senden, und nur bei der gewählten Möglichkeit", () => {
    const vorher = blaetter("haut", { waehlen: true });
    expect(vorher.b.kosteninfo.befunde.flatMap((x) => x.moeglichkeiten).some((m) => m.gewaehlt)).toBe(false);
    const nachher = blaetter("haut", { waehlen: true, gesendet: true });
    nachher.items.forEach((it, n) => {
      const wahl = chosenOption(it, nachher.choices);
      const gewaehlt = nachher.b.kosteninfo.befunde[n].moeglichkeiten.filter((m) => m.gewaehlt);
      expect(gewaehlt).toHaveLength(wahl ? 1 : 0);
      if (wahl) expect(gewaehlt[0].text.startsWith(wahl.name)).toBe(true);
    });
  });

  it("die Vereinbarung listet nur gewählte Leistungen außerhalb der Kasse; ohne Auswahl steht der Hinweis", () => {
    const ohne = blaetter("zahn");
    expect(ohne.b.vereinbarung.leistungen).toEqual([]);
    expect(ohne.b.vereinbarung.ohneAuswahl).toBe("Noch keine Selbstzahlerleistung gewählt. Tippen Sie im Handy eine Option an, die nicht die Kassenleistung ist.");
    const mit = blaetter("zahn", { waehlen: true });
    expect(mit.b.vereinbarung.ohneAuswahl).toBeNull();
    expect(mit.b.vereinbarung.leistungen.length).toBeGreaterThan(0);
    for (const l of mit.b.vereinbarung.leistungen) expect(l).toMatch(/ · ca\. /);
  });

  it("Zahn-Beispiel: Lücke an 36 und große Karies an 16, jede Möglichkeit mit der Aufpreis-Zeile", () => {
    expect(vorschauInput("zahn").teeth).toEqual({ "36": "fehlt", "16": "karies_gross" });
    const { items, b } = blaetter("zahn");
    const t16 = items.find((it) => it.key === "t16")!;
    expect(t16.options.map((o) => o.id)).toEqual(["fk", "komp", "inlay", "goldinlay"]);
    const zeilen = vorschauAufpreise("zahn", items);
    expect(zeilen.t16).toEqual({
      komp: "Aufpreis: ca. 155 € mehr als die Kassenfüllung.",
      inlay: "Aufpreis: ca. 805 € mehr als die Kassenfüllung.",
      goldinlay: "Aufpreis: ca. 865 € mehr als die Kassenfüllung.",
    });
    const fuellung = b.kosteninfo.befunde.find((x) => x.wo === "Zahn 16")!;
    expect(fuellung.moeglichkeiten[0].text).toBe("Kassenfüllung (selbstadhäsiv) (Kassenleistung): Eigenanteil ca. 0 €");
    expect(fuellung.moeglichkeiten[1].text).toBe("Mehrschicht-Komposit, adhäsiv (Mehrkostenvereinbarung): Eigenanteil ca. 155 €. Aufpreis: ca. 155 € mehr als die Kassenfüllung.");
  });

  it("in jedem Fach hat jede Möglichkeit außer der Kassenleistung die Aufpreis-Zeile auf dem Blatt", () => {
    for (const f of alleFaecher) {
      const { items, b } = blaetter(f);
      const zeilen = vorschauAufpreise(f, items);
      items.forEach((it, n) => {
        it.options.forEach((o, k) => {
          const text = b.kosteninfo.befunde[n].moeglichkeiten[k].text;
          if (zeilen[it.key][o.id]) expect(text, `${f}/${o.id}`).toContain(`. ${zeilen[it.key][o.id]}`);
          else expect(text, `${f}/${o.id}`).not.toMatch(/Aufpreis:|Kassenanteil:|Zusätzlich/);
        });
      });
    }
    // Die Komponente zeigt die Zeile in der Liste der Praxis und im Handy-Bild.
    const k = readFileSync("components/VorschauDemo.tsx", "utf8");
    expect(k).toContain('data-testid="vorschau-aufpreis"');
    expect(k).toContain('data-testid="vorschau-handy-aufpreis"');
    const html = renderToStaticMarkup(createElement(VorschauDemo, { startFach: "zahn" }));
    expect(html).toContain("Aufpreis: ca. 155 € mehr als die Kassenfüllung.");
    expect(html).toContain("jede weitere Möglichkeit mit Eigenanteil und Aufpreis");
  });

  it("der Vermerk „selbst danach gefragt“ steht nur mit dem Schalter da", () => {
    expect(blaetter("haut").b.vereinbarung.vermerk).toBeNull();
    expect(blaetter("haut", { patientFragt: true }).b.vereinbarung.vermerk).toBe("Vermerk der Praxis: Die Patientin hat selbst danach gefragt (02.11.2026).");
  });

  it("die festen Texte der Blätter vermeiden „automatisch“, „unterschrieben“ und „digital“", () => {
    for (const f of alleFaecher) {
      for (const o of [{}, { waehlen: true, gesendet: true, patientFragt: true }]) {
        const { items, b } = blaetter(f, o);
        // Namen der Leistungen kommen aus dem Regelwerk des Fachs; geprüft wird alles andere.
        let text = JSON.stringify(b);
        for (const it of items) for (const s of [it.title, it.where, ...it.options.map((x) => x.name)]) text = text.split(s).join("");
        expect(text, f).not.toMatch(/automatisch|unterschrieben|digital/i);
      }
    }
  });

  it("die Komponente zeigt Schalter und Blätter in den Farben der Marke, ohne Salbei und ohne Grün", () => {
    const k = readFileSync("components/VorschauDemo.tsx", "utf8");
    expect(k).toContain('data-testid="vorschau-patient-fragt"');
    expect(k).toContain('role="switch"');
    expect(k).toContain('data-testid="vorschau-papier"');
    expect(k).toContain("aspect-[210/297]");
    // Auf dem Handy kein festes A4-Format: Sonst schneidet das Blatt Möglichkeiten ab (jede Option sichtbar).
    const blaetter = k.match(/<article className="[^"]*"[^>]*data-testid="vorschau-blatt-[a-z]+"/g) ?? [];
    expect(blaetter).toHaveLength(2);
    for (const b of blaetter) {
      expect(b).toContain("sm:aspect-[210/297]");
      expect(b).not.toMatch(/(^|[" ])(aspect-\[210\/297\]|overflow-hidden)/);
    }
    // Die Kosteninformation wird bei vielen Leistungen länger als A4, statt Leistungen abzuschneiden.
    const kosteninfo = k.slice(k.indexOf("Blatt A: Kosteninformation"), k.indexOf("Blatt B: Vereinbarung"));
    expect(kosteninfo).toContain('data-testid="vorschau-blatt-kosteninfo"');
    expect(kosteninfo).not.toContain("overflow-hidden");
    expect(k).not.toMatch(/emerald|salbei|automatisch/);
    expect(k).not.toMatch(/localStorage|sessionStorage/);
  });
});
