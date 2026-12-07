import type { HilfeAnker } from "@/lib/hilfeAnker";
import type { MenueRechte } from "@/lib/rollen";
import type { Zusatzmodul } from "@/lib/module";

// „Frag Sorrida“: Form eines Eintrags der Wissenssammlung. Wer hier etwas ergänzt: kurze Sätze, Sie-Form,
// nichts versprechen, was nicht gebaut ist. Keine Abrechnungs-, Rechts- oder Medizinauskunft.

export type HilfeArt = "bedienung" | "fehler" | "praxismanager" | "website";

/** Was es nicht in jeder Praxis gibt. gebuehrenrechner: nur in Fächern mit Gebührenordnung (lib/abrechnungsarten.ts, gebuehrenwerkeFuer). */
export type HilfeMerkmal = "gebuehrenrechner";

export interface HilfeEintrag {
  id: string;
  frage: string;
  /** Zwei bis vier kurze Sätze. Platzhalter: {P} = Wort für Patienten im Fach, {A} = Behandlung bzw. Wort des Fachs. */
  antwort: string;
  /** Menüpfad, wie er in der App steht (Platzhalter wie oben). */
  pfad: string;
  /** Seite in der App (bzw. auf der Website). */
  href: string;
  stichwoerter: string[];
  /** Nur für Zahnarztpraxen bzw. nur für die übrigen Fächer; ohne Angabe für alle. */
  nur?: "zahn" | "andere";
  /** Bedienelement für „Zeig mir wo“ (lib/hilfeAnker.ts). Ohne Angabe zeigt Sorrida den Menüpunkt der Seite. */
  anker?: HilfeAnker;
  /** Nur sichtbar, wenn das Konto dieses Recht hat (wie lib/suche.ts). */
  recht?: keyof MenueRechte;
  /** Nur sichtbar, wenn die Praxis das hat (HilfeKontext.merkmale in lib/hilfeSuche.ts). */
  nurMit?: HilfeMerkmal;
  /**
   * Nur sichtbar, wenn dieses Zusatzmodul an ist (lib/module.ts). Für Einträge, die an einer Kern-Seite hängen,
   * aber ein Zusatzmodul erklären. Einträge an einer Modul-Seite filtert schon ihre href.
   */
  modul?: Zusatzmodul;
  /** Seiten, auf denen die Frage naheliegt („Fragen zu dieser Seite“), z. B. "/patients/[id]". */
  seiten?: string[];
  /** Ohne Angabe: bedienung. */
  art?: HilfeArt;
  /** Meldungen der App, wörtlich wie im Code (lib/hilfeSuche.test.ts prüft das). */
  meldungen?: string[];
}

/**
 * Art der Praxis für den festen Hinweis in der App. Wer zur Abrechnung berät, hängt vom Fach ab: die KZV nur bei
 * Zahnmedizin, die KV nur bei ärztlichen Fächern (auch Psychotherapie). Therapiepraxen und „andere“ lesen
 * neutrale Stellen. Bestimmt wird die Art auf dem Server (hinweisArt in lib/praxisKennung.ts).
 */
export type HinweisArt = "zahn" | "arzt" | "therapie" | "andere";

const BERATUNG: Record<HinweisArt, string> = {
  zahn: "Kammer, KZV",
  arzt: "Kammer, KV",
  therapie: "Berufsverband",
  andere: "Kammer, Berufsverband",
};

/** Fester Hinweis unter „Frag Sorrida“ in der App, passend zum Fach der Praxis. */
export function hilfeHinweis(art: HinweisArt): string {
  return `Frag Sorrida erklärt die Bedienung der Software. Es gibt keine Auskunft zu Abrechnung im Einzelfall, Recht oder Medizin und ersetzt nicht die Beratung durch ${BERATUNG[art]}, Steuerberatung oder Kanzlei.`;
}

export const WEBSITE_HINWEIS =
  "Frag Sorrida beantwortet Fragen zu Sorrida aus festen Texten dieser Website. Es gibt keine Auskunft zu Abrechnung im Einzelfall, Recht oder Medizin. Bitte keine Patientendaten eingeben.";
