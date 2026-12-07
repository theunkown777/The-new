// Zusatzmodule je Praxis (F4). Der Kern ist immer an; alles andere ist ein Zusatzmodul, das nur das Sorrida-Team
// einschaltet (Feld Practice.zusatzmodule, scripts/praxis-schalter.ts). Im Pilot ist die Liste leer: nur Kern.
//
// Reine Datei ohne prisma, damit sie auch im Browser läuft (Menü, Suche, Hilfe, Rundgang).
// Der Server prüft mit lib/moduleServer.ts (Seiten, Sitzungs-Routen, Token-Routen).
//
// ROUTEN ordnet jede Seite (app/**/page.tsx) und jede Route (app/**/route.ts) einem Modul zu.
// lib/module.test.ts liest app/ von der Platte und schlägt fehl, sobald eine Datei hier fehlt
// („neue Route keinem Modul zugeordnet“). Neue Seiten und Routen sind Kern, wenn nichts anderes gilt.

/** Zusatzmodule: Anzeigename, was dazugehört, und ggf. das Modul, ohne das es nicht geht. */
export const ZUSATZMODULE = {
  termine: { name: "Termine", umfasst: "Termine, Online-Buchung, Warteliste, Online-Anfragen neuer Patienten, Kalender-Abo, Standorte" },
  rueckmeldung: { name: "Rückmeldung nach dem Termin", umfasst: "Kurze Rückmeldung der Patienten nach einem Termin", braucht: "termine" },
  rechnungen: { name: "Rechnungen und Zahlungen", umfasst: "Rechnungen, GiroCode, Lastschrift, Online-Zahlung, Bankabgleich, DATEV, Bankverbindung, Raten" },
  vorsorge: { name: "Vorsorge fällig", umfasst: "Liste fälliger Vorsorge und Erinnerung" },
  analyse: { name: "Analyse", umfasst: "Auswertungen der Praxis (der Wirkungsbericht gehört zum Kern)" },
  abrechnung: { name: "Abrechnung (Abrechnungsarten und Gebührenrechner)", umfasst: "Seite Abrechnung mit Abrechnungsarten und Gebührenrechner" },
  praxismanager: { name: "Praxismanager", umfasst: "Fragen an den Praxismanager" },
  meinBereich: { name: "Mein Bereich", umfasst: "Eigener Bereich für Behandelnde" },
  kurzcheck: { name: "Fragen vor dem Termin (Portal)", umfasst: "Kurze Fragen an Patienten im Portal vor dem Termin" },
  zweitmeinung: { name: "Zweitmeinung vergleichen (Patient)", umfasst: "Patienten legen eine Zweitmeinung neben den Vorschlag" },
  leselink: { name: "Lese-Link für Vertrauenspersonen", umfasst: "Patienten erzeugen einen Link nur zum Lesen" },
  geraet: { name: "Portal auf dem Gerät merken und Startbildschirm-Tipp", umfasst: "Meine Praxen auf diesem Gerät, Tipp für den Startbildschirm" },
} as const satisfies Record<string, { name: string; umfasst: string; braucht?: string }>;

export type Zusatzmodul = keyof typeof ZUSATZMODULE;
export type Modul = "kern" | Zusatzmodul;
/** Zuordnung einer Seite oder Route: ein Modul oder ein Bereich außerhalb der Praxis-Module. */
export type Bereich = Modul | "oeffentlich" | "betreiber" | "partner";

/** Pilot heißt: nur Kern. */
export const PILOT_STANDARD: Zusatzmodul[] = [];
/** Alle Zusatzmodule (für Tests und Test-Praxen). */
export const ALLE_ZUSATZMODULE = Object.keys(ZUSATZMODULE) as Zusatzmodul[];

export const istZusatzmodul = (w: unknown): w is Zusatzmodul => typeof w === "string" && Object.hasOwn(ZUSATZMODULE, w);

/** Was modulAn lesen kann: die Praxis (Feld zusatzmodule) oder eine schon gebildete Menge. */
export type ModulQuelle = { zusatzmodule?: readonly string[] | null } | ReadonlySet<Modul> | readonly Modul[] | null | undefined;

function eingeschaltet(q: ModulQuelle): ReadonlySet<string> {
  if (!q) return new Set();
  if (q instanceof Set) return q as ReadonlySet<string>;
  if (Array.isArray(q)) return new Set(q as readonly string[]);
  return new Set((q as { zusatzmodule?: readonly string[] | null }).zusatzmodule ?? []);
}

/**
 * Ist das Modul an? „kern“ ist immer an. Ein Zusatzmodul ist an, wenn es eingeschaltet ist UND sein braucht-Modul an ist.
 * Unbekannte Werte in zusatzmodule zählen nicht; null/undefined heißt nur Kern.
 * Bereiche außerhalb der Module („oeffentlich“, „betreiber“, „partner“) und null (kein Eintrag) sperrt modulAn nicht;
 * dafür gelten andere Regeln (Team, Partner-Schlüssel). Ein unbekannter Modulname ist aus.
 */
export function modulAn(q: ModulQuelle, modul: Bereich | null | undefined): boolean {
  if (modul == null || modul === "kern" || modul === "oeffentlich" || modul === "betreiber" || modul === "partner") return true;
  if (!istZusatzmodul(modul)) return false;
  const an = eingeschaltet(q);
  let m: Zusatzmodul | undefined = modul;
  // Kette der Abhängigkeiten abgehen (heute höchstens eine Stufe); jede Stufe muss eingeschaltet sein.
  for (let i = 0; m && i < 5; i++) {
    if (!an.has(m)) return false;
    const braucht: string | undefined = (ZUSATZMODULE as Record<string, { braucht?: string }>)[m].braucht;
    m = istZusatzmodul(braucht) ? braucht : undefined;
  }
  return true;
}

/** Alle Module, die an sind (immer mit „kern“). */
export function moduleSet(q: ModulQuelle): Set<Modul> {
  const s = new Set<Modul>(["kern"]);
  for (const m of ALLE_ZUSATZMODULE) if (modulAn(q, m)) s.add(m);
  return s;
}

/** Ist die Seite hinter diesem Link an? (Kurzform für modulAn(q, modulFuerPfad(href))) */
export const pfadAn = (q: ModulQuelle, href: string): boolean => modulAn(q, modulFuerPfad(href));

export interface RoutenEintrag {
  /** Pfad relativ zu app/, z. B. "(app)/termine/page.tsx" oder "api/invoices/route.ts" */
  datei: string;
  modul: Bereich;
  /** Grund, warum die Datei selbst das Modul nicht prüft (oder nur teilweise) */
  ausnahme?: string;
}

/** Jede Seite und Route mit ihrem Modul. Sortiert nach Datei. */
export const ROUTEN: readonly RoutenEintrag[] = [
  { datei: "(app)/abrechnung/page.tsx", modul: "abrechnung" },
  { datei: "(app)/abrechnungspruefung/page.tsx", modul: "kern" },
  { datei: "(app)/abschluss/[reportId]/page.tsx", modul: "kern" },
  { datei: "(app)/abschluss/new/page.tsx", modul: "kern" },
  { datei: "(app)/analyse/page.tsx", modul: "analyse" },
  { datei: "(app)/analyse/wirkung/page.tsx", modul: "kern" },
  { datei: "(app)/anfragen/page.tsx", modul: "betreiber" },
  { datei: "(app)/betrieb/page.tsx", modul: "betreiber" },
  { datei: "(app)/dashboard/page.tsx", modul: "kern" },
  { datei: "(app)/eingang/page.tsx", modul: "kern" },
  { datei: "(app)/empfang/page.tsx", modul: "kern" },
  { datei: "(app)/hilfe-praxis/page.tsx", modul: "kern" },
  { datei: "(app)/leistungsverzeichnis/page.tsx", modul: "kern" },
  { datei: "(app)/mein-bereich/page.tsx", modul: "meinBereich" },
  { datei: "(app)/modelle/page.tsx", modul: "kern" },
  { datei: "(app)/patients/[id]/page.tsx", modul: "kern" },
  { datei: "(app)/patients/import/page.tsx", modul: "kern" },
  { datei: "(app)/patients/new/page.tsx", modul: "kern" },
  { datei: "(app)/patients/page.tsx", modul: "kern" },
  { datei: "(app)/praxismanager/page.tsx", modul: "praxismanager" },
  { datei: "(app)/proposals/[id]/page.tsx", modul: "kern" },
  { datei: "(app)/proposals/nachfassen/page.tsx", modul: "kern" },
  { datei: "(app)/proposals/new/page.tsx", modul: "kern" },
  { datei: "(app)/proposals/page.tsx", modul: "kern" },
  { datei: "(app)/proposals/schnell/page.tsx", modul: "kern" },
  { datei: "(app)/reports/[id]/page.tsx", modul: "kern" },
  { datei: "(app)/reports/new/page.tsx", modul: "kern" },
  { datei: "(app)/reports/page.tsx", modul: "kern" },
  { datei: "(app)/settings/billing/page.tsx", modul: "kern" },
  { datei: "(app)/settings/catalog/page.tsx", modul: "kern" },
  { datei: "(app)/settings/connector/page.tsx", modul: "kern" },
  { datei: "(app)/settings/empfang/page.tsx", modul: "kern" },
  { datei: "(app)/settings/fachgebiet/page.tsx", modul: "kern" },
  { datei: "(app)/settings/fachgebiet/preisliste/page.tsx", modul: "kern" },
  { datei: "(app)/settings/lexikon/page.tsx", modul: "kern" },
  { datei: "(app)/settings/page.tsx", modul: "kern" },
  { datei: "(app)/settings/praxis/page.tsx", modul: "kern" },
  { datei: "(app)/settings/proposals/page.tsx", modul: "kern" },
  { datei: "(app)/settings/protokoll/page.tsx", modul: "kern" },
  { datei: "(app)/settings/rueckmeldung/page.tsx", modul: "rueckmeldung" },
  { datei: "(app)/settings/security/page.tsx", modul: "kern" },
  { datei: "(app)/settings/standorte/page.tsx", modul: "termine" },
  { datei: "(app)/settings/team/page.tsx", modul: "kern" },
  { datei: "(app)/settings/templates/[id]/page.tsx", modul: "kern" },
  { datei: "(app)/settings/templates/page.tsx", modul: "kern" },
  { datei: "(app)/settings/termine/page.tsx", modul: "termine" },
  { datei: "(app)/termine/page.tsx", modul: "termine" },
  { datei: "(app)/vorsorge/page.tsx", modul: "vorsorge" },
  { datei: "(app)/zahlungen/page.tsx", modul: "rechnungen" },
  { datei: "a/[token]/page.tsx", modul: "kern" },
  { datei: "accept-invite/page.tsx", modul: "oeffentlich" },
  { datei: "anatomie/[modell]/page.tsx", modul: "oeffentlich" },
  { datei: "anatomie/gebiss/page.tsx", modul: "oeffentlich" },
  { datei: "anatomie/koerper/page.tsx", modul: "oeffentlich" },
  { datei: "anatomie/page.tsx", modul: "oeffentlich" },
  { datei: "api/a/[token]/route.ts", modul: "kern" },
  { datei: "api/abrechnungspruefung/route.ts", modul: "kern" },
  { datei: "api/amtliche-leistungen/fach/route.ts", modul: "kern" },
  { datei: "api/amtliche-leistungen/fuer-sitzung/route.ts", modul: "kern" },
  { datei: "api/amtliche-leistungen/uebernehmen/route.ts", modul: "kern" },
  { datei: "api/appointments/[id]/route.ts", modul: "termine" },
  { datei: "api/appointments/route.ts", modul: "termine" },
  { datei: "api/auth/[...nextauth]/route.ts", modul: "oeffentlich" },
  { datei: "api/auth/accept-invite/route.ts", modul: "oeffentlich" },
  { datei: "api/auth/forgot-password/route.ts", modul: "oeffentlich" },
  { datei: "api/auth/resend-verification/route.ts", modul: "oeffentlich" },
  { datei: "api/auth/reset-password/route.ts", modul: "oeffentlich" },
  { datei: "api/auth/verify-email/route.ts", modul: "oeffentlich" },
  { datei: "api/bankabgleich/buchen/route.ts", modul: "rechnungen" },
  { datei: "api/bankabgleich/route.ts", modul: "rechnungen" },
  { datei: "api/catalog-items/[id]/route.ts", modul: "kern" },
  { datei: "api/catalog-items/import/route.ts", modul: "kern" },
  { datei: "api/catalog-items/route.ts", modul: "kern" },
  { datei: "api/catalog-items/schnell/route.ts", modul: "kern" },
  { datei: "api/connector/ergebnisse/route.ts", modul: "kern" },
  { datei: "api/connector/launch/route.ts", modul: "kern" },
  { datei: "api/connector/ping/route.ts", modul: "kern" },
  { datei: "api/cron/aufraeumen/route.ts", modul: "kern" },
  { datei: "api/cron/morgenmail/route.ts", modul: "kern" },
  { datei: "api/datev/route.ts", modul: "rechnungen" },
  { datei: "api/demo/patientenansicht/route.ts", modul: "oeffentlich" },
  { datei: "api/demo/route.ts", modul: "oeffentlich" },
  { datei: "api/demo/wechsel/route.ts", modul: "oeffentlich" },
  { datei: "api/documents/[id]/route.ts", modul: "kern" },
  { datei: "api/eingang/[id]/antwort/route.ts", modul: "kern" },
  { datei: "api/eingang/route.ts", modul: "kern" },
  { datei: "api/empfang/entsperren/route.ts", modul: "kern" },
  { datei: "api/empfang/patient/anamnese/[id]/route.ts", modul: "kern" },
  { datei: "api/empfang/patient/fertig/route.ts", modul: "kern" },
  { datei: "api/empfang/patient/kontakt/route.ts", modul: "kern" },
  { datei: "api/empfang/patient/vereinbarung/[id]/route.ts", modul: "kern" },
  { datei: "api/empfang/uebergabe/route.ts", modul: "kern" },
  { datei: "api/fehler/[id]/route.ts", modul: "betreiber" },
  { datei: "api/fehler/route.ts", modul: "oeffentlich" },
  { datei: "api/gdt/route.ts", modul: "kern" },
  { datei: "api/invoices/[id]/erstattungsbrief/route.ts", modul: "rechnungen" },
  { datei: "api/invoices/[id]/route.ts", modul: "rechnungen" },
  { datei: "api/invoices/route.ts", modul: "rechnungen" },
  { datei: "api/kalender/[token]/route.ts", modul: "termine" },
  { datei: "api/ki/anlass/route.ts", modul: "kern" },
  { datei: "api/ki/hilfe/route.ts", modul: "kern" },
  { datei: "api/ki/preisliste/route.ts", modul: "kern" },
  { datei: "api/ki/uebersetzung/route.ts", modul: "kern" },
  { datei: "api/leads/[id]/route.ts", modul: "betreiber" },
  { datei: "api/leads/route.ts", modul: "oeffentlich" },
  { datei: "api/locations/[id]/route.ts", modul: "termine" },
  { datei: "api/locations/route.ts", modul: "termine" },
  { datei: "api/mein-bereich/route.ts", modul: "meinBereich" },
  { datei: "api/nachrichten/route.ts", modul: "kern", ausnahme: "prüft je Nachrichtenart termine bzw. rechnungen" },
  { datei: "api/p/[token]/erinnern/route.ts", modul: "kern" },
  { datei: "api/p/[token]/lesen/route.ts", modul: "leselink", ausnahme: "Gesperrt wird nur POST (neuer Lese-Link); GET und DELETE bleiben, damit Patienten alte Links sehen und widerrufen können." },
  { datei: "api/p/[token]/pdf/route.ts", modul: "kern" },
  { datei: "api/p/[token]/route.ts", modul: "kern" },
  { datei: "api/p/[token]/zweitmeinung/[zid]/route.ts", modul: "zweitmeinung" },
  { datei: "api/p/[token]/zweitmeinung/route.ts", modul: "zweitmeinung" },
  { datei: "api/patients/[id]/akte/route.ts", modul: "kern" },
  { datei: "api/patients/[id]/anamnesis/route.ts", modul: "kern" },
  { datei: "api/patients/[id]/behandler/route.ts", modul: "kern" },
  { datei: "api/patients/[id]/briefing/route.ts", modul: "kern" },
  { datei: "api/patients/[id]/documents/route.ts", modul: "kern" },
  { datei: "api/patients/[id]/entries/[entryId]/route.ts", modul: "kern" },
  { datei: "api/patients/[id]/entries/route.ts", modul: "kern" },
  { datei: "api/patients/[id]/export/route.ts", modul: "kern" },
  { datei: "api/patients/[id]/fhir/route.ts", modul: "kern" },
  { datei: "api/patients/[id]/kontakt/route.ts", modul: "kern" },
  { datei: "api/patients/[id]/modell/route.ts", modul: "kern" },
  { datei: "api/patients/[id]/portal/route.ts", modul: "kern" },
  { datei: "api/patients/[id]/recall/route.ts", modul: "vorsorge" },
  { datei: "api/patients/[id]/route.ts", modul: "kern" },
  { datei: "api/patients/import/route.ts", modul: "kern" },
  { datei: "api/patients/route.ts", modul: "kern" },
  { datei: "api/portal/[token]/anamnese/[id]/route.ts", modul: "kern" },
  { datei: "api/portal/[token]/kurzcheck/route.ts", modul: "kurzcheck" },
  { datei: "api/portal/[token]/pruefung/route.ts", modul: "kern" },
  { datei: "api/portal/[token]/rechnung/[id]/online/route.ts", modul: "rechnungen" },
  { datei: "api/portal/[token]/route.ts", modul: "rechnungen" },
  { datei: "api/portal/[token]/rueckmeldung/route.ts", modul: "rueckmeldung" },
  { datei: "api/portal/[token]/termin/route.ts", modul: "termine" },
  { datei: "api/portal/[token]/vereinbarung/[id]/route.ts", modul: "kern" },
  { datei: "api/portal/[token]/vorschlag/[id]/erinnern/route.ts", modul: "kern" },
  { datei: "api/portal/[token]/vorschlag/[id]/lesen/route.ts", modul: "leselink", ausnahme: "Gesperrt wird nur POST (neuer Lese-Link); GET und DELETE bleiben, damit Patienten alte Links sehen und widerrufen können." },
  { datei: "api/portal/[token]/vorschlag/[id]/pdf/route.ts", modul: "kern" },
  { datei: "api/portal/[token]/vorschlag/[id]/route.ts", modul: "kern" },
  { datei: "api/portal/[token]/vorschlag/[id]/zweitmeinung/[zid]/route.ts", modul: "zweitmeinung" },
  { datei: "api/portal/[token]/vorschlag/[id]/zweitmeinung/route.ts", modul: "zweitmeinung" },
  { datei: "api/praxis/abrechnungsweg/route.ts", modul: "kern" },
  { datei: "api/praxis/ausgangswert/route.ts", modul: "kern" },
  { datei: "api/praxis/diktat/route.ts", modul: "kern" },
  { datei: "api/praxis/ki-hilfen/route.ts", modul: "kern" },
  { datei: "api/praxis/kv-bezirk/route.ts", modul: "kern" },
  { datei: "api/praxis/morgenmail/route.ts", modul: "kern" },
  { datei: "api/praxis/rueckmeldung/route.ts", modul: "rueckmeldung" },
  { datei: "api/praxis/stammdaten/route.ts", modul: "kern" },
  { datei: "api/praxis/vorschlag-favoriten/route.ts", modul: "kern" },
  { datei: "api/proposals/[id]/einverstaendnis/route.ts", modul: "kern" },
  { datei: "api/proposals/[id]/nachfassen/route.ts", modul: "kern" },
  { datei: "api/proposals/[id]/nachweis/route.ts", modul: "kern" },
  { datei: "api/proposals/[id]/route.ts", modul: "kern" },
  { datei: "api/proposals/[id]/vermerk/route.ts", modul: "kern" },
  { datei: "api/proposals/[id]/share/route.ts", modul: "kern" },
  { datei: "api/proposals/route.ts", modul: "kern" },
  { datei: "api/register/route.ts", modul: "oeffentlich" },
  { datei: "api/reports/[id]/pdf/route.ts", modul: "kern" },
  { datei: "api/reports/[id]/regenerate/route.ts", modul: "kern" },
  { datei: "api/reports/[id]/revisions/route.ts", modul: "kern" },
  { datei: "api/reports/[id]/route.ts", modul: "kern" },
  { datei: "api/reports/route.ts", modul: "kern" },
  { datei: "api/sepa/route.ts", modul: "rechnungen" },
  { datei: "api/service-templates/[id]/items/[itemId]/route.ts", modul: "kern" },
  { datei: "api/service-templates/[id]/items/route.ts", modul: "kern" },
  { datei: "api/service-templates/[id]/route.ts", modul: "kern" },
  { datei: "api/service-templates/route.ts", modul: "kern" },
  { datei: "api/settings/2fa/backup-codes/route.ts", modul: "kern" },
  { datei: "api/settings/2fa/disable/route.ts", modul: "kern" },
  { datei: "api/settings/2fa/enable/route.ts", modul: "kern" },
  { datei: "api/settings/2fa/setup/route.ts", modul: "kern" },
  { datei: "api/settings/bank/route.ts", modul: "rechnungen" },
  { datei: "api/settings/billing/route.ts", modul: "kern" },
  { datei: "api/settings/buchung/datei/route.ts", modul: "termine" },
  { datei: "api/settings/buchung/neupatienten/route.ts", modul: "termine" },
  { datei: "api/settings/buchung/route.ts", modul: "termine" },
  { datei: "api/settings/connector-keys/[id]/route.ts", modul: "kern" },
  { datei: "api/settings/connector-keys/route.ts", modul: "kern" },
  { datei: "api/settings/empfang/route.ts", modul: "kern" },
  { datei: "api/settings/export/route.ts", modul: "kern" },
  { datei: "api/settings/installments/route.ts", modul: "rechnungen" },
  { datei: "api/settings/proposal-prices/route.ts", modul: "kern" },
  { datei: "api/settings/specialty/route.ts", modul: "kern" },
  { datei: "api/settings/team/[userId]/route.ts", modul: "kern" },
  { datei: "api/settings/team/route.ts", modul: "kern" },
  { datei: "api/settings/zwei-faktor/route.ts", modul: "kern" },
  { datei: "api/status/route.ts", modul: "oeffentlich" },
  { datei: "api/stripe/callback/route.ts", modul: "rechnungen" },
  { datei: "api/stripe/trennen/route.ts", modul: "rechnungen" },
  { datei: "api/stripe/verbinden/route.ts", modul: "rechnungen" },
  { datei: "api/stripe/webhook/route.ts", modul: "rechnungen", ausnahme: "Bereits begonnene Zahlungen müssen auch nach dem Ausblenden ankommen." },
  { datei: "api/suche/route.ts", modul: "kern" },
  { datei: "api/support/route.ts", modul: "oeffentlich" },
  { datei: "api/t/[kennung]/route.ts", modul: "termine" },
  { datei: "api/terminanfragen/[id]/route.ts", modul: "termine" },
  { datei: "api/v1/catalog/route.ts", modul: "partner" },
  { datei: "api/v1/reports/generate/route.ts", modul: "partner" },
  { datei: "api/v1/validate/route.ts", modul: "partner" },
  { datei: "api/vorschau/route.ts", modul: "oeffentlich" },
  { datei: "api/warteliste/[id]/angebot/route.ts", modul: "termine" },
  { datei: "api/warteliste/[id]/route.ts", modul: "termine" },
  { datei: "api/warteliste/route.ts", modul: "termine" },
  { datei: "avv/page.tsx", modul: "oeffentlich" },
  { datei: "datenschutz/page.tsx", modul: "oeffentlich" },
  { datei: "demnaechst/page.tsx", modul: "oeffentlich" },
  { datei: "demo/page.tsx", modul: "oeffentlich" },
  { datei: "embed/abschluss/[reportId]/page.tsx", modul: "kern" },
  { datei: "embed/launch/page.tsx", modul: "kern" },
  { datei: "embed/patient/[id]/page.tsx", modul: "kern" },
  { datei: "embed/proposal/[id]/page.tsx", modul: "kern" },
  { datei: "embed/report/[id]/page.tsx", modul: "kern" },
  { datei: "fachgebiete/[id]/page.tsx", modul: "oeffentlich" },
  { datei: "fachgebiete/andere/page.tsx", modul: "oeffentlich" },
  { datei: "fachgebiete/page.tsx", modul: "oeffentlich" },
  { datei: "forgot-password/page.tsx", modul: "oeffentlich" },
  { datei: "hilfe/page.tsx", modul: "oeffentlich" },
  { datei: "impressum/page.tsx", modul: "oeffentlich" },
  { datei: "leistungen/[id]/page.tsx", modul: "oeffentlich" },
  { datei: "leistungen/page.tsx", modul: "oeffentlich" },
  { datei: "lizenzen/page.tsx", modul: "oeffentlich" },
  { datei: "login/page.tsx", modul: "oeffentlich" },
  { datei: "meine-praxen/manifest.webmanifest/route.ts", modul: "geraet", ausnahme: "Enthält keine Daten der Praxis, auch für den Tab-Titel; bleibt deshalb erreichbar." },
  { datei: "meine-praxen/page.tsx", modul: "geraet", ausnahme: "Die Liste liegt nur im Browser des Patienten; die Seite kennt keine Praxis und zeigt keine Daten." },
  { datei: "neu/page.tsx", modul: "oeffentlich" },
  { datei: "p/[token]/lesen/page.tsx", modul: "leselink", ausnahme: "Alte Lese-Links bleiben bis zu ihrem Ablauf lesbar, auch wenn das Modul aus ist." },
  { datei: "p/[token]/page.tsx", modul: "kern" },
  { datei: "page.tsx", modul: "oeffentlich" },
  { datei: "portal/[token]/anamnese/[id]/page.tsx", modul: "kern" },
  { datei: "portal/[token]/fragen/page.tsx", modul: "kurzcheck" },
  { datei: "portal/[token]/manifest.webmanifest/route.ts", modul: "geraet", ausnahme: "Enthält keine Daten der Praxis, auch für den Tab-Titel; bleibt deshalb erreichbar." },
  { datei: "portal/[token]/modell/page.tsx", modul: "kern" },
  { datei: "portal/[token]/page.tsx", modul: "kern" },
  { datei: "portal/[token]/termin/page.tsx", modul: "termine" },
  { datei: "portal/[token]/vereinbarung/[id]/page.tsx", modul: "kern" },
  { datei: "portal/[token]/vorschlag/[id]/page.tsx", modul: "kern" },
  { datei: "ratgeber/ausfallhonorar-versaeumter-termin/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/bonusheft/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/festzuschuss-2027/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/goae-rechnung-erklaeren/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/haertefall-zahnersatz/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/heil-und-kostenplan-verstehen/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/heilmittel-zuzahlung/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/hilfsmittel-zuzahlung-mehrkosten/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/igel-vereinbarung/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/kostenerstattung-psychotherapie/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/mehrkostenvereinbarung/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/privatpatienten-beihilfe-erstattung/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/professionelle-zahnreinigung/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/selbstzahler-physiotherapie/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/vorsorge-kassenleistung-oder-igel/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/wirtschaftliche-aufklaerung-630c-bgb/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/zuzahlungen-2027/page.tsx", modul: "oeffentlich" },
  { datei: "ratgeber/zuzahlungsbefreiung-belastungsgrenze/page.tsx", modul: "oeffentlich" },
  { datei: "rechner/eigenanteil-zahnersatz/page.tsx", modul: "oeffentlich" },
  { datei: "rechner/goae-rechnung/page.tsx", modul: "oeffentlich" },
  { datei: "rechner/page.tsx", modul: "oeffentlich" },
  { datei: "rechner/zuzahlung-2027/page.tsx", modul: "oeffentlich" },
  { datei: "register/page.tsx", modul: "oeffentlich" },
  { datei: "reset-password/page.tsx", modul: "oeffentlich" },
  { datei: "status/page.tsx", modul: "oeffentlich" },
  { datei: "t/[kennung]/page.tsx", modul: "termine" },
  { datei: "uebergabe/anamnese/page.tsx", modul: "kern" },
  { datei: "uebergabe/page.tsx", modul: "kern" },
  { datei: "uebergabe/unterschrift/[id]/page.tsx", modul: "kern" },
  { datei: "verify-email/page.tsx", modul: "oeffentlich" },
  { datei: "vertrauen/page.tsx", modul: "oeffentlich" },
  { datei: "vorschau/page.tsx", modul: "oeffentlich" },
  { datei: "website/route.ts", modul: "oeffentlich" },
  { datei: "zahnmedizin/page.tsx", modul: "oeffentlich" },
];

/** URL-Muster einer Datei: Gruppen wie (app) fallen weg, page.tsx und route.ts auch. */
export function dateiZuPfad(datei: string): string {
  const teile = datei.split("/").filter((t) => !/^\(.+\)$/.test(t));
  teile.pop();
  return `/${teile.join("/")}`;
}

const MUSTER = ROUTEN.map((r) => ({ teile: dateiZuPfad(r.datei).split("/").filter(Boolean), modul: r.modul }));
const dynamisch = (t: string) => /^\[.+\]$/.test(t);
const rest = (t: string) => /^\[\.\.\..+\]$/.test(t);

/**
 * Modul der Seite oder Route hinter einem Link. Query und #Anker werden abgeschnitten.
 * „/zahlungen#konto“ → rechnungen, „/analyse/wirkung“ → kern. Feste Teile gehen vor ([id]).
 * null: Pfad gibt es nicht.
 */
export function modulFuerPfad(href: string): Bereich | null {
  const pfad = href.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  const teile = pfad.split("/").filter(Boolean);
  let best: { modul: Bereich; fest: number } | null = null;
  for (const m of MUSTER) {
    const letzter = m.teile[m.teile.length - 1];
    const mitRest = letzter !== undefined && rest(letzter);
    if (mitRest ? teile.length < m.teile.length : teile.length !== m.teile.length) continue;
    let ok = true;
    let fest = 0;
    for (let i = 0; i < m.teile.length && ok; i++) {
      if (dynamisch(m.teile[i])) ok = teile[i].length > 0;
      else if (m.teile[i] === teile[i]) fest++;
      else ok = false;
    }
    if (ok && (!best || fest > best.fest)) best = { modul: m.modul, fest };
  }
  return best?.modul ?? null;
}
