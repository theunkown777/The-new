// Eine Menüliste für alle vier Navigationen der App (F4): Seitenleiste (components/SidebarNav.tsx),
// Kopfzeile am Tablet (app/(app)/layout.tsx), Menü am Handy (components/MobileNav.tsx) und untere Leiste
// (components/UntereLeiste.tsx). Gleiche Namen, eigene Symbole, gefiltert nach Modul (lib/module.ts) und Recht.
// Reine Datei ohne Abhängigkeiten zum Server.
//
// Nicht im Menü (Seiten und Code bleiben): „{A} abschließen“ (Knopf auf der Übersicht), „Berichte“,
// „Leistungsverzeichnis“ (in den Einstellungen), „Fachauswahl und Website“.

import { modulAn, type Modul, type ModulQuelle } from "@/lib/module";
import type { MenueRechte } from "@/lib/rollen";

/** Pfade der Symbole (viewBox 0 0 24 24, Linie). Jeder Menüpunkt hat sein eigenes Symbol. */
export const NAV_ICONS: Record<string, string> = {
  dashboard: "M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  patients: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM22 19v-1a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8",
  proposals: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5",
  wrapup: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8 12l3 3 5-6",
  reports: "M5 4h14v16H5zM8 8h8M8 12h8M8 16h5",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z",
  start: "M4 6h16M4 12h16M4 18h10",
  vorsorge: "M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10ZM9 12h6M12 9v6",
  anfragen: "M4 4h16v12H8l-4 4zM8 9h8M8 12h5",
  zahlungen: "M3 6h18v12H3zM3 10h18M7 15h3",
  manager: "M4 5h16v10H9l-5 4zM8 9h8M8 12h4",
  abrechnung: "M7 3h10v18l-5-3-5 3zM9 8h6M9 12h6",
  termine: "M4 5h16v15H4zM4 10h16M8 3v4M16 3v4",
  pruefung: "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9",
  analyse: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  modelle: "M12 3c-3 0-5 2-5 5 0 2 1 3 1 5s-.5 3 0 5c.4 1.6 1.6 3 2.4 3 1 0 1-3 1.6-3s.6 3 1.6 3c.8 0 2-1.4 2.4-3 .5-2 0-3 0-5s1-3 1-5c0-3-2-5-5-5Z",
  eingang: "M3 13l3-8h12l3 8v6H3zM3 13h5l1.5 3h5L16 13h5",
  empfang: "M6 3h12v18H6zM10 18h4M9 7h6",
  mein: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1",
  hilfe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.6 9.3a2.5 2.5 0 0 1 4.8.8c0 1.7-2.4 2.2-2.4 3.9M12 17h.01",
  betrieb: "M3 12h4l2-6 4 12 2-6h6",
};

/** Wo ein Punkt erscheint: Seitenleiste, Kopfzeile am Tablet, Menü am Handy, untere Leiste. */
export type MenueOrt = "seite" | "kopf" | "handy" | "leiste";
export type MenueGruppeName = "Heute" | "Abrechnung" | "Praxis";

export interface MenuePunkt {
  href: string;
  /** Anzeigename; „{P}“ wird durch die Personen des Fachs ersetzt (z. B. Patienten, Klienten). */
  name: string;
  /** Schlüssel in NAV_ICONS */
  symbol: string;
  /** Modul, ohne das der Punkt fehlt; „betreiber“ nur für das Sorrida-Team */
  modul: Modul | "betreiber";
  /** Recht, ohne das der Punkt fehlt (lib/rollen.ts menueRechte) */
  recht?: keyof MenueRechte;
  gruppe: MenueGruppeName;
  orte: MenueOrt[];
  /** Kurzer Name in der unteren Leiste */
  leisteName?: string;
  /** data-testid in der unteren Leiste (bleibt wie bisher) */
  leisteTestid?: string;
  /** Platz in der unteren Leiste (dort: Übersicht, {P}, Eingang, dann „Mehr“) */
  leistePlatz?: number;
}

const ALLE: MenueOrt[] = ["seite", "kopf", "handy", "leiste"];

/** Alle Menüpunkte in fester Reihenfolge. */
export const MENUE: readonly MenuePunkt[] = [
  // Heute
  { href: "/dashboard", name: "Übersicht", symbol: "dashboard", modul: "kern", gruppe: "Heute", orte: ALLE, leisteTestid: "leiste-heute", leistePlatz: 1 },
  { href: "/eingang", name: "Eingang", symbol: "eingang", modul: "kern", gruppe: "Heute", orte: ALLE, leisteTestid: "leiste-eingang", leistePlatz: 3 },
  { href: "/patients", name: "{P}", symbol: "patients", modul: "kern", gruppe: "Heute", orte: ALLE, leisteTestid: "leiste-patienten", leistePlatz: 2 },
  { href: "/proposals", name: "Vorschläge", symbol: "proposals", modul: "kern", gruppe: "Heute", orte: ["seite", "kopf", "handy"] },
  { href: "/empfang", name: "Empfang", symbol: "empfang", modul: "kern", gruppe: "Heute", orte: ["seite", "handy"] },
  { href: "/termine", name: "Termine", symbol: "termine", modul: "termine", gruppe: "Heute", orte: ["seite", "handy"] },
  { href: "/vorsorge", name: "Vorsorge fällig", symbol: "vorsorge", modul: "vorsorge", gruppe: "Heute", orte: ["seite", "handy"] },
  { href: "/praxismanager", name: "Praxismanager", symbol: "manager", modul: "praxismanager", gruppe: "Heute", orte: ["seite", "handy"] },
  { href: "/mein-bereich", name: "Mein Bereich", symbol: "mein", modul: "meinBereich", gruppe: "Heute", orte: ["seite", "handy"] },
  // Abrechnung
  { href: "/abrechnungspruefung", name: "Abrechnungsprüfung", symbol: "pruefung", modul: "kern", gruppe: "Abrechnung", orte: ["seite", "handy"] },
  { href: "/zahlungen", name: "Zahlungen", symbol: "zahlungen", modul: "rechnungen", recht: "zahlungen", gruppe: "Abrechnung", orte: ["seite", "kopf", "handy"] },
  { href: "/abrechnung", name: "Abrechnung", symbol: "abrechnung", modul: "abrechnung", gruppe: "Abrechnung", orte: ["seite", "handy"] },
  { href: "/analyse", name: "Analyse", symbol: "analyse", modul: "analyse", recht: "analyse", gruppe: "Abrechnung", orte: ["seite", "kopf", "handy"] },
  // Praxis
  { href: "/settings", name: "Einstellungen", symbol: "settings", modul: "kern", gruppe: "Praxis", orte: ["seite", "kopf", "handy"] },
  { href: "/hilfe-praxis", name: "Frag Sorrida", symbol: "hilfe", modul: "kern", gruppe: "Praxis", orte: ["seite", "handy"] },
  { href: "/anfragen", name: "Anfragen (Team)", symbol: "anfragen", modul: "betreiber", gruppe: "Praxis", orte: ["seite", "handy"] },
  { href: "/betrieb", name: "Betrieb (Team)", symbol: "betrieb", modul: "betreiber", gruppe: "Praxis", orte: ["seite", "handy"] },
];

/** Fertiger Punkt für die Anzeige: Name ersetzt, nur was das Konto sehen darf. */
export interface FertigerPunkt {
  href: string;
  name: string;
  symbol: string;
  orte: MenueOrt[];
  leisteName: string;
  leisteTestid?: string;
  leistePlatz?: number;
}
export interface MenueGruppe {
  titel: MenueGruppeName;
  punkte: FertigerPunkt[];
}

export interface MenueKontext {
  /** Eingeschaltete Module (lib/module.ts moduleSet) oder die Praxis selbst */
  module: ModulQuelle;
  rechte: MenueRechte;
  /** Sorrida-Team (lib/supportTeam.ts) */
  team?: boolean;
  /** Personen des Fachs in der Mehrzahl, z. B. „Patienten“ */
  personPl?: string;
}

/** Ist der Punkt für dieses Konto sichtbar? */
export function punktSichtbar(p: MenuePunkt, k: MenueKontext): boolean {
  if (p.modul === "betreiber") return !!k.team;
  if (!modulAn(k.module, p.modul)) return false;
  return !p.recht || !!k.rechte[p.recht];
}

/** Menü in Gruppen, gefiltert nach Modul, Recht und Team. Leere Gruppen fallen weg. */
export function menuePunkte(k: MenueKontext): MenueGruppe[] {
  const personPl = k.personPl ?? "Patienten";
  const gruppen: MenueGruppe[] = [];
  for (const p of MENUE) {
    if (!punktSichtbar(p, k)) continue;
    // Ohne Recht auf die Einstellungen der Praxis bleibt das eigene Konto (Passwort, Zwei-Faktor-Anmeldung).
    const name = p.href === "/settings" && !k.rechte.einstellungen ? "Mein Konto" : p.name.replace("{P}", personPl);
    const punkt: FertigerPunkt = { href: p.href, name, symbol: p.symbol, orte: p.orte, leisteName: p.leisteName ?? name, leisteTestid: p.leisteTestid, leistePlatz: p.leistePlatz };
    const g = gruppen.find((x) => x.titel === p.gruppe);
    if (g) g.punkte.push(punkt);
    else gruppen.push({ titel: p.gruppe, punkte: [punkt] });
  }
  return gruppen;
}

/** Alle Punkte eines Ortes in Menü-Reihenfolge (untere Leiste: nach leistePlatz). */
export function punkteFuer(gruppen: MenueGruppe[], ort: MenueOrt): FertigerPunkt[] {
  const punkte = gruppen.flatMap((g) => g.punkte).filter((p) => p.orte.includes(ort));
  return ort === "leiste" ? punkte.sort((a, b) => (a.leistePlatz ?? 99) - (b.leistePlatz ?? 99)) : punkte;
}

/** Aktiver Menüpunkt: gleiche Seite oder Unterseite (die Übersicht nur genau). */
export const menueAktiv = (pfad: string, href: string): boolean => pfad === href || (href !== "/dashboard" && pfad.startsWith(`${href}/`));
