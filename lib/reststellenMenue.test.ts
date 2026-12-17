import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { IGEL_MONITOR, igelMonitor, nutzenKurz, quellenListe } from "@/lib/nutzenQuelle";
import { basisHinweis, istKasseImPunkt } from "@/lib/vorschlagStand";
import { BEFUND_KNOPF, mitTrennstellen } from "@/lib/dentalFindings";
import { aufpreisGegenBasis, buildProposal, DEFAULT_PRICES, type PatientFactors, type ProposalItem } from "@/lib/proposals";
import { ALLE_SPECIALTIES } from "@/lib/specialties";

const lies = (d: string) => readFileSync(d, "utf8");
const patient = (insurance: "GKV" | "PKV"): PatientFactors => ({ age: 58, insurance, bonusYears: 0, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026 });
const punkt = (fach: string, anlass: string, insurance: "GKV" | "PKV") =>
  buildProposal({ teeth: {}, globals: {}, patient: patient(insurance), fach, anlaesse: [anlass] }, DEFAULT_PRICES).find((i) => i.key === `a_${anlass}`)!;
const kasseJe = (item: ProposalItem, p: PatientFactors) => (o: ProposalItem["options"][number]) => istKasseImPunkt(item, o, aufpreisGegenBasis(item, o, p, { zahn: false }));

// B: Der Kasten „Nutzen“ im Editor ist kurz. Die Bewertung des IGeL-Monitors bleibt sichtbar, Satz und Quelle hinter „Mehr lesen“.
describe("Kurzfassung des Kastens „Nutzen“", () => {
  const q = (stufe: "unklar" | "tendenziell negativ") => igelMonitor("Titel", "titel", "17.11.2026", stufe);
  it("eine Bewertung, zwei verschiedene, zwei gleiche", () => {
    expect(nutzenKurz({ nutzen: "Der IGeL-Monitor … mit „unklar“.", nutzenQuelle: q("unklar") })).toBe("IGeL-Monitor bewertet mit „unklar“.");
    expect(nutzenKurz({ nutzen: "… mit „unklar“ und … mit „tendenziell negativ“.", nutzenQuelle: [q("unklar"), q("tendenziell negativ")] })).toBe(
      "IGeL-Monitor bewertet 2 IGeL mit „unklar“ und „tendenziell negativ“.",
    );
    expect(nutzenKurz({ nutzen: "… jeweils mit „tendenziell negativ“.", nutzenQuelle: [q("tendenziell negativ"), q("tendenziell negativ")] })).toBe(
      "IGeL-Monitor bewertet 2 IGeL jeweils mit „tendenziell negativ“.",
    );
  });
  it("verschiedene Bewertungen: mit dem Stichwort jeder IGeL, wenn jede eines hat und es in ihrem Titel steht", () => {
    const a = { ...igelMonitor("Test zu Alpha", "a", "17.11.2026", "unklar"), stichwort: "Alpha" };
    const b = { ...igelMonitor("Test zu Beta", "b", "17.11.2026", "tendenziell negativ"), stichwort: "Beta" };
    const nutzen = "… „Test zu Alpha“ … mit „unklar“ und … „Test zu Beta“ … mit „tendenziell negativ“.";
    expect(nutzenKurz({ nutzen, nutzenQuelle: [a, b] })).toBe("IGeL-Monitor bewertet mit „unklar“ (Alpha) und „tendenziell negativ“ (Beta).");
    // Ein Stichwort fehlt oder steht nicht im Titel: ohne Stichwörter
    expect(nutzenKurz({ nutzen, nutzenQuelle: [a, { ...b, stichwort: undefined }] })).toBe("IGeL-Monitor bewertet 2 IGeL mit „unklar“ und „tendenziell negativ“.");
    expect(nutzenKurz({ nutzen, nutzenQuelle: [a, { ...b, stichwort: "Gamma" }] })).toBe("IGeL-Monitor bewertet 2 IGeL mit „unklar“ und „tendenziell negativ“.");
  });
  it("ganzer Text bleibt: Text der Praxis, Gesetz als Quelle, ohne Quelle, ohne Bewertung, Bewertung nicht im Satz", () => {
    expect(nutzenKurz({ nutzen: "Text der Praxis mit „unklar“", nutzenQuelle: q("unklar"), nutzenVonPraxis: true })).toBeNull();
    expect(nutzenKurz({ nutzen: "§ 17 KHEntgG …", nutzenQuelle: { name: "§ 17 Abs. 1 Satz 1 KHEntgG", url: "https://www.gesetze-im-internet.de/khentgg/__17.html", stand: "17.11.2026" } })).toBeNull();
    expect(nutzenKurz({ nutzen: "Fragen Sie in der Praxis …" })).toBeNull();
    expect(nutzenKurz({ nutzen: "… mit „unklar“.", nutzenQuelle: { name: IGEL_MONITOR, url: "https://igel-monitor.de/x.html", stand: "17.11.2026" } })).toBeNull();
    expect(nutzenKurz({ nutzen: "… mit „negativ“.", nutzenQuelle: q("unklar") })).toBeNull();
  });
  it("im ganzen Katalog: jede Bewertung jeder Quelle steht in der Kurzfassung, nie eine andere", () => {
    let n = 0;
    for (const s of ALLE_SPECIALTIES) for (const a of s.anlaesse) for (const o of a.options) {
      const kurz = nutzenKurz(o);
      const igel = quellenListe(o.nutzenQuelle).filter((x) => x.name === IGEL_MONITOR);
      if (!kurz) continue;
      n++;
      expect(igel.length, o.id).toBe(quellenListe(o.nutzenQuelle).length);
      for (const x of igel) expect(kurz, o.id).toContain(`„${x.bewertung}“`);
      expect([...kurz.matchAll(/„([^“]+)“/g)].every((m) => igel.some((x) => x.bewertung === m[1])), o.id).toBe(true);
      // Verschiedene Bewertungen: Jede steht mit dem Stichwort ihrer IGeL da, und das Stichwort steht in deren Titel.
      if (new Set(igel.map((x) => x.bewertung)).size > 1) {
        for (const x of igel) {
          expect(x.titel, o.id).toContain(x.stichwort);
          expect(kurz, o.id).toContain(`„${x.bewertung}“ (${x.stichwort})`);
        }
      }
    }
    expect(n).toBeGreaterThan(15);
    const labor = ALLE_SPECIALTIES.find((s) => s.id === "hausarzt")!.anlaesse.flatMap((a) => a.options).find((o) => o.id === "labor_plus")!;
    const osteo = ALLE_SPECIALTIES.find((s) => s.id === "physio")!.anlaesse.flatMap((a) => a.options).find((o) => o.id === "osteopathie")!;
    expect(nutzenKurz(labor)).toBe("IGeL-Monitor bewertet mit „unklar“ (Vitamin-D-Mangel) und „tendenziell negativ“ (Schilddrüse).");
    expect(nutzenKurz(osteo)).toBe("IGeL-Monitor bewertet mit „unklar“.");
  });
  it("der Kasten zeigt die Kurzfassung mit „Mehr lesen“; Satz und Quelle stehen aufgeklappt da", () => {
    const karte = lies("components/vorschlag/OptionKarte.tsx");
    expect(karte).toContain("const kurz = nutzenKurz(o);");
    expect(karte).toMatch(/auf \? <span id=\{langId\}>\{o\.nutzen\}<NutzenQuelleLink quelle=\{o\.nutzenQuelle\} link=\{false\} \/><\/span> : \(/);
    // Zugeklappt: Kurzfassung, die Quelle für Screenreader; die Beschreibung (id) umfasst nicht den Knopf.
    expect(karte).toContain('<>{kurz}<span className="sr-only"><NutzenQuelleLink quelle={o.nutzenQuelle} link={false} /></span></>');
    expect(karte.indexOf("<span id={id}>")).toBeLessThan(karte.indexOf('data-testid="nutzen-mehr"'));
    expect(karte).toContain('{auf ? "Weniger" : "Mehr lesen"}');
    expect(karte).toContain("aria-expanded={auf}");
  });
});

// C: Privat versichert, Physio „Rücken“: Krankengymnastik, Manuelle Therapie, Krankengymnastik am Gerät, Massage und Gruppe heißen
// alle „Basisleistung“ (alle auf Verordnung, alle Kassenleistung bei gesetzlich Versicherten, keine kostet einen Aufpreis
// gegen die andere).
describe("mehrere Basisleistungen in einem Punkt", () => {
  it("privat: ein Satz, warum es mehrere sind", () => {
    const it = punkt("physio", "ruecken", "PKV");
    expect(it.options.filter(kasseJe(it, patient("PKV"))).map((o) => o.id)).toEqual(["kg_rezept", "mt_rezept", "kgg_rezept", "kmt_rezept", "kg_gruppe_rezept"]);
    expect(basisHinweis(it, true, kasseJe(it, patient("PKV")))).toBe("Fünf Basisleistungen zur Wahl. Keine davon ist eine Wahlleistung.");
  });
  it("gesetzlich: kein Satz, nichts ändert sich", () => {
    const it = punkt("physio", "ruecken", "GKV");
    expect(basisHinweis(it, false, kasseJe(it, patient("GKV")))).toBeNull();
  });
  it("privat mit nur einer Basis (Zahn: Regelversorgung neben Goldkrone) und Zusatz-Punkte: kein Satz", () => {
    const p = patient("PKV");
    const zahn = buildProposal({ teeth: { "36": "zerstoert" }, globals: {}, patient: p }, DEFAULT_PRICES).find((i) => i.options.some((o) => o.type === "regel"))!;
    const kasse = (o: ProposalItem["options"][number]) => istKasseImPunkt(zahn, o, aufpreisGegenBasis(zahn, o, p, { zahn: true }));
    expect(basisHinweis(zahn, true, kasse)).toBeNull();
    expect(basisHinweis({ ...punkt("physio", "ruecken", "PKV"), zusatz: true }, true, () => true)).toBeNull();
  });
  it("drei Basisleistungen: „Drei“", () => {
    const it = punkt("uro", "inkontinenz", "PKV");
    expect(basisHinweis(it, true, kasseJe(it, patient("PKV")))).toBe("Drei Basisleistungen zur Wahl. Keine davon ist eine Wahlleistung.");
  });
  it("der Punkt zeigt den Satz über den Karten", () => {
    expect(lies("components/vorschlag/Punkt.tsx")).toContain('data-testid="mehrere-basis">{mehrereBasis}</p>');
  });
});

// D: „Wurzelbehandelt“ trennt an der Wortfuge, nicht „Wurzelbehan-delt“.
describe("Trennstellen auf den Befund-Knöpfen", () => {
  it("weiche Trennstelle nur an der Wortfuge; ohne sie bleibt der Wortlaut", () => {
    expect(mitTrennstellen("Wurzelbehandelt")).toBe("Wurzel­behandelt");
    for (const b of BEFUND_KNOPF) expect(mitTrennstellen(b.knopf).replace(/­/g, "")).toBe(b.knopf);
    expect(BEFUND_KNOPF.filter((b) => mitTrennstellen(b.knopf) !== b.knopf).map((b) => b.code)).toEqual(["stift"]);
    // Der zugängliche Name bleibt ohne Trennzeichen.
    expect(lies("components/vorschlag/BefundWahl.tsx")).toContain("aria-label={b.klein ? `${b.knopf}, ${b.klein}` : b.knopf}");
  });
});

// A: Frag Sorrida schwebt im Editor nicht über dem Inhalt, sondern steht in der Leiste neben „Vorschlag speichern“.
describe("Frag Sorrida in der Leiste des Editors", () => {
  it("Knopf in der Leiste öffnet den Chat über ein Ereignis; der schwebende Knopf ist dort weg", () => {
    const leiste = lies("components/vorschlag/SummenLeiste.tsx");
    const frag = lies("components/FragSorrida.tsx");
    const css = lies("app/globals.css");
    expect(leiste).toContain('data-testid="frag-sorrida-leiste"');
    expect(leiste).toContain("new CustomEvent(FRAG_OEFFNEN, { detail: e.currentTarget })");
    expect(frag).toContain("window.addEventListener(FRAG_OEFFNEN, auf)");
    expect(css).toContain('html:has(.summen-leiste .frag-leiste) [data-frag-sorrida="app"] .frag-druck.fixed { display: none; }');
    // Ohne Chat auf der Seite (z. B. im Fenster der Praxissoftware) gibt es auch den Knopf in der Leiste nicht.
    expect(css).toContain('html:not(:has([data-frag-sorrida="app"])) .frag-leiste { display: none; }');
    // Im Gespräch „Patient schaut mit“ ist er weg wie der schwebende Knopf.
    expect(leiste).toMatch(/className="frag-leiste nicht-im-gespraech /);
    // Die Höhe der Leiste brauchte nur der schwebende Knopf.
    expect(leiste + css).not.toContain("--summen-leiste-hoehe");
  });
  it("der Speicher-Knopf behält seinen zugänglichen Namen, auch wenn er unter 380 px kurz „Speichern“ zeigt", () => {
    const leiste = lies("components/vorschlag/SummenLeiste.tsx");
    expect(leiste).toContain('<span className="min-[380px]:hidden" aria-hidden="true">Speichern</span>');
    expect(leiste).toContain('<span className="max-[379px]:sr-only">{knopf.text}</span>');
  });
  it("die Leiste richtet sich nach ihrer eigenen Breite: Sprung in zweiter Zeile, Wort und langes Schild nur, wenn sie passen", () => {
    const leiste = lies("components/vorschlag/SummenLeiste.tsx");
    const css = lies("app/globals.css");
    expect(css).toContain(".summen-leiste { container: leiste / inline-size; }");
    expect(leiste).toContain('className="leiste-zeile flex flex-wrap');
    // Keine feste Zeile mehr ab 640 px (lief bei 640 bis 800 px über) und keine Regel nach der Fensterbreite für den Sprung.
    expect(leiste).not.toContain("sm:flex-nowrap");
    expect(leiste).not.toContain("max-sm:order-last");
    expect(leiste).toContain('<span className="frag-wort">Frag Sorrida</span>');
    expect(leiste).toContain('<span className="betrag-kurz">Gesamtbetrag</span>');
    expect(css).toMatch(/\.summen-leiste \.leiste-sprung::before \{ content: ""; position: absolute; inset: -4px 0; \}/);
  });
  it("„Zeig mir wo“ ohne Treffer gibt den Fokus dem Frag-Knopf, der zu sehen ist (im Editor: in der Leiste)", () => {
    const zeiger = lies("components/HilfeZeiger.tsx");
    expect(zeiger).toContain('const FRAG_KNOEPFE = \'[data-testid="frag-sorrida-knopf"], [data-testid="frag-sorrida-leiste"]\';');
    expect(zeiger).toContain("Array.from(document.querySelectorAll<HTMLElement>(FRAG_KNOEPFE)).find((k) => k.getClientRects().length > 0)?.focus();");
  });
});
