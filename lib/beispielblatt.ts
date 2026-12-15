// Das Beispielblatt der Website („Das Blatt“, components/website/Beispielblatt.tsx): eine Kosteninformation, wie sie ein
// Patient nach dem Gespräch bekommt. Nichts hier ist abgeschrieben oder erfunden: Positionen, Arten und Beträge kommen aus
// der Vorschau (lib/vorschauDemo.ts), die Hinweise „Wann zahlt die Kasse?“ und „Zum Nutzen“ aus dem Katalog
// (lib/specialties.ts), der Satz zur Unterschrift aus lib/agreement.ts. Prüfung: lib/beispielblatt.test.ts.

import { UNTERSCHRIFT_VORAB } from "@/lib/agreement";
import type { NutzenQuellen } from "@/lib/nutzenQuelle";
import { formatEuro, money, summarize, typeLabelOf, type ProposalItem, type ProposalOption } from "@/lib/proposals";
import { DENTAL_ID, specialty, type MedOption } from "@/lib/specialties";
import { VORSCHAU_PATIENT, VORSCHAU_PATIENTIN, vorschauInput, vorschauItems, vorschauPraxis } from "@/lib/vorschauDemo";

/** Fach des Blatts auf der Startseite: Hautarztpraxis (Hautkrebs-Screening auf Kasse, Auflichtmikroskopie mit Preis). */
export const BEISPIEL_FACH = "haut";

export interface BlattZeile {
  id: string;
  name: string;
  /** Art der Leistung, wie die Vorschau sie nennt („Kassenleistung“, „Selbstzahlerleistung (IGeL)“ …). */
  art: string;
  kasse: boolean;
  /** Eigenanteil der Beispielpatientin, bei Zahn mit „ca.“ */
  betrag: string;
  /** Erster Vorteil, nur bei Kassenzeilen (z. B. „Kassenleistung ab 35 alle zwei Jahre“). */
  hinweis?: string;
  /** Wann die Kasse eine Selbstzahlerleistung doch zahlt (Katalog). */
  kasseWenn?: string;
  /** Text „Zum Nutzen“ mit Quelle (Katalog). */
  nutzen?: string;
  nutzenQuelle?: NutzenQuellen;
}

export interface Blatt {
  praxis: string;
  patientin: string;
  anlass: string;
  zeilen: BlattZeile[];
  /**
   * Summenzeile mit der ersten Leistung, die nicht die Kasse zahlt; ohne sie keine Summenzeile. Der Betrag ist die
   * Summe, die die Patientenansicht bei dieser Wahl zeigt (summarize, also money je Position). `zuzahlung`: Eine
   * Kassenzeile mit Betrag über 0 € (gesetzliche Zuzahlung) zählt mit.
   */
  eigenanteil: { mit: string; betrag: string; zuzahlung: boolean } | null;
  unterschrift: string;
  fussnote: string;
}

const istKasse = (type: string) => type === "kasse" || type === "regel";

/** Option aus dem Katalog des Fachs (für kasseWenn und Nutzen). Zahn hat keinen Katalog dieser Art. */
function katalogOption(fach: string, id: string): MedOption | undefined {
  return specialty(fach)?.anlaesse.flatMap((a) => a.options).find((o) => o.id === id);
}

/**
 * Das Blatt für ein Fach: erster Anlass der Vorschau (bei Zahn die erste Position), Kassenleistung zuerst, höchstens
 * `max` Zeilen. Wirft nicht, auch nicht für Fächer ohne Anlass (dann ohne Zeilen).
 */
export function beispielBlatt(fach: string, max = 2): Blatt {
  const input = vorschauInput(fach);
  const items = vorschauItems(input);
  const zahn = fach === DENTAL_ID;
  const erster = input.anlaesse?.[0];
  const positionen = zahn
    ? items.slice(0, 1)
    : erster
      ? items.filter((it) => it.key === `a_${erster}` || it.key.startsWith(`a_${erster}__`))
      : [];
  const paare: { it: ProposalItem; o: ProposalOption }[] = positionen.flatMap((it) => it.options.map((o) => ({ it, o })));
  const sortiertPaare = [...paare.filter((x) => istKasse(x.o.type)), ...paare.filter((x) => !istKasse(x.o.type))].slice(0, Math.max(0, max));
  const sortiert = sortiertPaare.map((x) => x.o);
  const zeilen: BlattZeile[] = sortiert.map((o) => {
    const kasse = istKasse(o.type);
    const euro = formatEuro(money(o, VORSCHAU_PATIENT).eigen);
    const k = zahn ? undefined : katalogOption(fach, o.id);
    const z: BlattZeile = { id: o.id, name: o.name, art: typeLabelOf(o, VORSCHAU_PATIENT.insurance), kasse, betrag: zahn ? `ca. ${euro}` : euro };
    if (kasse && o.benefits[0]) z.hinweis = o.benefits[0];
    if (k?.kasseWenn) z.kasseWenn = k.kasseWenn;
    if (k?.nutzen) {
      z.nutzen = k.nutzen;
      if (k.nutzenQuelle) z.nutzenQuelle = k.nutzenQuelle;
    }
    return z;
  });
  const eigen = zeilen.find((z) => !z.kasse);
  // Summe wie in der Patientenansicht: Der Patient wählt die erste Selbstzahlerleistung; die übrigen Positionen des Blatts
  // behalten ihre Vorauswahl (Kassenleistung), Zusatzleistungen ohne Wahl zählen nicht. Gerechnet über summarize/money.
  const eigenPaar = sortiertPaare.find((x) => !istKasse(x.o.type));
  const gezeigt = [...new Set(sortiertPaare.map((x) => x.it))];
  const wahl: Record<string, string> = eigenPaar ? { [eigenPaar.it.key]: eigenPaar.o.id } : {};
  const summe = summarize(gezeigt, wahl, VORSCHAU_PATIENT).eigen;
  const mitZuzahlung = sortiertPaare.some((x) => istKasse(x.o.type) && x.it !== eigenPaar?.it && money(x.o, VORSCHAU_PATIENT).eigen > 0);
  return {
    praxis: `${vorschauPraxis(fach)} am Markt`,
    patientin: `Patientin: ${VORSCHAU_PATIENTIN}`,
    anlass: positionen[0]?.title ?? "",
    zeilen,
    eigenanteil: eigen ? { mit: eigen.name, betrag: zahn ? `ca. ${formatEuro(summe)}` : formatEuro(summe), zuzahlung: mitZuzahlung } : null,
    unterschrift: UNTERSCHRIFT_VORAB,
    fussnote: "Beispiel mit erfundener Patientin. Den Preis legt jede Praxis selbst fest.",
  };
}

export type NotizBezug = "kopf" | "kasse" | "kassewenn" | "nutzen" | "eigen" | "unterschrift";

/** Randnotizen am Blatt. Gezeigt werden nur die, deren Bezug im Blatt vorkommt (blattNotizen). */
export const BLATT_NOTIZEN: { nr: number; leitwort: string; text: string; wo: NotizBezug }[] = [
  { nr: 1, leitwort: "Für Ihren Patienten.", text: "Er bekommt das Blatt nach dem Gespräch, gedruckt oder als Link. Ohne App und ohne Konto.", wo: "kopf" },
  { nr: 2, leitwort: "Kasse zuerst.", text: "Was die Kasse zahlt, steht immer in der ersten Zeile.", wo: "kasse" },
  { nr: 3, leitwort: "Wann zahlt die Kasse?", text: "Das steht direkt bei der Leistung, nicht im Kleingedruckten.", wo: "kassewenn" },
  { nr: 4, leitwort: "Nutzen nur mit Quelle.", text: "Sorrida bewertet nicht selbst. Es zitiert den IGeL-Monitor wörtlich, mit Quelle.", wo: "nutzen" },
  { nr: 5, leitwort: "Ihr Preis.", text: "Den Betrag legt Ihre Praxis fest. Hier steht ein Beispielpreis.", wo: "eigen" },
  { nr: 6, leitwort: "Unterschrift in der Praxis.", text: "Bis dahin kann Ihr Patient seine Wahl ändern.", wo: "unterschrift" },
];

/** Die Notizen, die zu diesem Blatt gehören, fortlaufend neu nummeriert (1, 2, 3 …). */
export function blattNotizen(b: Blatt): { nr: number; leitwort: string; text: string; wo: NotizBezug }[] {
  const da: Record<NotizBezug, boolean> = {
    kopf: true,
    kasse: b.zeilen.some((z) => z.kasse),
    kassewenn: b.zeilen.some((z) => !!z.kasseWenn),
    nutzen: b.zeilen.some((z) => !!z.nutzen),
    eigen: !!b.eigenanteil,
    unterschrift: true,
  };
  return BLATT_NOTIZEN.filter((n) => da[n.wo]).map((n, i) => ({ ...n, nr: i + 1 }));
}
