// Öffentliche Rechner der Website. Sie rechnen mit denselben Regeln wie die Vorschläge in der App.
// Alle Ergebnisse sind unverbindliche Orientierung; verbindlich sind Heil- und Kostenplan, Verordnung und Bescheid der Kasse.
import { FESTZUSCHUSS_2027, FESTZUSCHUSS_BEFUNDE, FESTZUSCHUSS_SAETZE, befundEuro } from "@/lib/proposals";
import { zuzahlungBetrag, zuzahlungRegel } from "@/lib/zuzahlung";
import { SPANNEN, WERKE, betragCent, pruefeFaktor, type GoaeGruppe } from "@/lib/gebuehren";

const cent = (n: number) => Math.round(n * 100) / 100;

export type ZuzahlungArt = "heilmittel" | "hilfsmittel" | "arznei";
/** `regel`: welcher Tag zählt und was in beiden Fällen gilt (lib/zuzahlung.ts, mit Quellen). `fall`: Beschriftung der beiden Beträge. */
export const ZUZAHLUNG_ARTEN: Record<ZuzahlungArt, { name: string; beispiel: string; regel: string; fall: { bis2026: string; ab2027: string } }> = {
  heilmittel: { name: "Heilmittel", beispiel: "z. B. Krankengymnastik, Ergotherapie, Logopädie", regel: zuzahlungRegel("heilmittel"), fall: { bis2026: "erste Behandlung bis 31.12.2026", ab2027: "erste Behandlung ab 1.1.2027" } },
  hilfsmittel: { name: "Hilfsmittel", beispiel: "z. B. Bandage, Einlagen, Gehhilfe", regel: zuzahlungRegel("hilfsmittel"), fall: { bis2026: "Abgabe bis 31.12.2026", ab2027: "Abgabe ab 1.1.2027" } },
  arznei: { name: "Arzneimittel auf Rezept", beispiel: "je Packung", regel: zuzahlungRegel("arzneimittel"), fall: { bis2026: "Rezept eingelöst bis 31.12.2026", ab2027: "Rezept eingelöst ab 1.1.2027" } },
};

/** Gesetzliche Zuzahlung bis 31.12.2026 und ab 1.1.2027 (§ 61 SGB V in alter und neuer Fassung). */
export function zuzahlungVergleich(art: ZuzahlungArt, kosten: number): { bis2026: number; ab2027: number; mehr: number } {
  const k = Number.isFinite(kosten) && kosten > 0 ? kosten : 0;
  const betrag = (jahr: 2026 | 2027) => (k ? cent(zuzahlungBetrag(art === "arznei" ? "arzneimittel" : art, k, jahr)) : 0);
  const [bis2026, ab2027] = [betrag(2026), betrag(2027)];
  return { bis2026, ab2027, mehr: cent(ab2027 - bis2026) };
}

/** Belastungsgrenze nach § 62 SGB V: 2 % der jährlichen Bruttoeinnahmen, 1 % bei schwerwiegender chronischer Erkrankung. Ohne Freibeträge für Angehörige. */
export function belastungsgrenze(jahresbrutto: number, chronisch: boolean): number {
  const b = Number.isFinite(jahresbrutto) && jahresbrutto > 0 ? jahresbrutto : 0;
  return cent(b * (chronisch ? 0.01 : 0.02));
}

export type Bonus = 0 | 5 | 10;
/** Befunde, die der Rechner anbietet (häufige Fälle). */
export const RECHNER_BEFUNDE = ["1.1", "1.2", "2.1", "2.2", "2.3"].filter((b) => b in FESTZUSCHUSS_BEFUNDE);

/**
 * Festzuschuss der Kasse für Zahnersatz bei Bewilligung bis 31.12.2026 und ab 1.1.2027.
 * Solange die Euro-Beträge je Befund für 2027 nicht eingelesen sind (data/festzuschuss-2027.json leer), wird mit den
 * Beträgen 2026 und den neuen Sätzen gerechnet; das Ergebnis für 2027 ist dann „voraussichtlich“ (vorlaeufig2027 = true).
 * Mit eingelesener Tabelle gelten für 2027 deren Beträge.
 */
export function festzuschussVergleich(befund: string, bonus: Bonus, haertefall: boolean, kosten?: number, tabelle2027: Record<string, number> | null = FESTZUSCHUSS_2027) {
  const basis = FESTZUSCHUSS_BEFUNDE[befund]?.euro ?? 0;
  const zuschuss = (jahr: 2026 | 2027) => cent(befundEuro(befund, jahr, tabelle2027) * (haertefall ? 1 : FESTZUSCHUSS_SAETZE[jahr][bonus]));
  const z26 = zuschuss(2026);
  const z27 = zuschuss(2027);
  // Ohne Angabe der Kosten: Regelversorgung, deren Durchschnittskosten dem 100-%-Betrag des jeweiligen Jahres entsprechen.
  const gesamt = (jahr: 2026 | 2027) => (Number.isFinite(kosten) && (kosten as number) > 0 ? (kosten as number) : befundEuro(befund, jahr, tabelle2027));
  const eigen = (jahr: 2026 | 2027, z: number) => cent(Math.max(0, gesamt(jahr) - z));
  const [e26, e27] = [eigen(2026, z26), eigen(2027, z27)];
  return { regelversorgung: basis, regelversorgung2027: befundEuro(befund, 2027, tabelle2027), gesamt: cent(gesamt(2026)), zuschuss2026: z26, zuschuss2027: z27, eigen2026: e26, eigen2027: e27, mehr: cent(e27 - e26), vorlaeufig2027: tabelle2027 === null, satz2026: haertefall ? 1 : FESTZUSCHUSS_SAETZE[2026][bonus], satz2027: haertefall ? 1 : FESTZUSCHUSS_SAETZE[2027][bonus] };
}

/** Betrag einer Rechnungsposition nach GOÄ oder GOZ mit Einordnung des Faktors. */
export function gebuehrPosition(werk: "GOAE" | "GOZ", punkte: number, faktor: number, gruppe: GoaeGruppe = "persoenlich") {
  const p = Number.isFinite(punkte) && punkte > 0 ? punkte : 0;
  const f = Number.isFinite(faktor) && faktor > 0 ? faktor : 0;
  const s = werk === "GOZ" ? SPANNEN.GOZ : SPANNEN[`GOAE_${gruppe}` as const];
  return {
    einfach: betragCent({ werk, punkte: p, faktor: 1 }) / 100,
    betrag: betragCent({ werk, punkte: p, faktor: f }) / 100,
    schwelle: s.schwelle,
    hoechst: s.hoechst,
    beiSchwelle: betragCent({ werk, punkte: p, faktor: s.schwelle }) / 100,
    pruefung: pruefeFaktor(werk, f, gruppe),
    punktwertCent: WERKE[werk].punktwertCent ?? 0,
  };
}
