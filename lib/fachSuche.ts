// Suche im Register der Fächer (components/FachWahl.tsx): Wörter, die Ärztinnen, Therapeuten und MFAs eintippen, die aber
// nicht im Namen der Praxis stehen. Schlüssel sind die Ids aus lib/specialties.ts (Zahnmedizin: DENTAL_ID „zahn“).
// Nur sichtbare Fächer: Für ausgeblendete Fächer (AUSGEBLENDETE_GRUPPEN) gibt es keine Wörter, sie stehen nicht im Register.
// Ohne Import von lib/specialties.ts: Die Datei geht in den Browser. Den Suchtext je Fach baut lib/fachRegister.ts.

export const FACH_SYNONYME: Record<string, string[]> = {
  haut: ["Dermatologie", "Hautarzt", "Hautärztin"],
  gyn: ["Gynäkologie", "Frauenarzt", "Frauenärztin"],
  ortho: ["Orthopäde", "Unfallchirurgie"],
  uro: ["Urologe"],
  kardio: ["Kardiologe"],
  kinder: ["Pädiatrie", "Kinderarzt", "Kinderärztin"],
  hausarzt: ["Allgemeinmedizin", "Innere Medizin", "Internist", "Internistin", "Hausärztin"],
  zahn: ["Zahnarzt", "Zahnärztin", "Zahnarztpraxis", "Zahnreinigung", "PZR"],
  psych: ["Psychotherapie", "Psychotherapeut", "Psychotherapeutin"],
  physio: ["Osteopathie", "Krankengymnastik"],
};

/** Kleinbuchstaben ohne Akzente: „Ärztin“ und „arztin“ finden dasselbe. */
export const ohneAkzent = (s: string) => s.toLocaleLowerCase("de-DE").normalize("NFD").replace(/[̀-ͯ]/g, "");


/** Für die Suche vorbereitet: sichtbarer Text (Name und Zeile darunter) und die weiteren Wörter, beide ohne Akzente. */
export type FachSuchtext = { sicht: string; woerter: string };

/** Einmal je Fach vorbereiten. Trenner (Bindestrich, Schrägstrich, Klammern, Komma) werden zu Leerzeichen. */
export function suchtextVorbereiten(name: string, teaser: string, suche = ""): FachSuchtext {
  return { sicht: ohneAkzent(`${name} ${teaser}`), woerter: ` ${ohneAkzent(suche).replace(/[-/(),.;:„“"]+/g, " ")}` };
}

/**
 * Findet die Suche das Fach? Im sichtbaren Text überall (wie bisher), in den weiteren Wörtern nur am Wortanfang:
 * So findet „Urologie“ nicht die Neurologie und „Pflege“ nicht die Fußpflege. Leere Suche findet alles.
 */
export function fachTrifft(t: FachSuchtext, q: string): boolean {
  const such = ohneAkzent(q.trim());
  return !such || t.sicht.includes(such) || t.woerter.includes(` ${such}`);
}
