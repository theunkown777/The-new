// Register der Fächer, wie es die Startseite zeigt (Teil „Ihr Fach“, components/FachWahl.tsx): ärztliche Fächer mit
// Zahnmedizin als einem Fach unter vielen, dann Therapie und Gesundheitsberufe. Nur sichtbare Fächer, ohne
// ausgeblendete Gruppen. Die Pilot-Anfrage (app/hilfe/page.tsx) baut ihre Fachwahl aus derselben Liste.
// Nur auf dem Server benutzen: lib/specialties.ts gehört nicht in den Browser.
import type { FachKachel } from "@/components/FachWahl";
import type { PilotFachGruppe } from "@/lib/leadFelder";
import { DENTAL_ID, SPECIALTIES } from "@/lib/specialties";
import { FACH_SYNONYME } from "@/lib/fachSuche";

/** Id der psychotherapeutischen Praxis. Sie hat eine eigene Art: Die meisten dieser Praxen führen Psychologische
 * Psychotherapeutinnen und Psychotherapeuten, nicht Ärzte. Im Register steht sie unter „Ärztlich“ und „Therapie“. */
export const PSYCH_ID = "psych";

/** Art eines Fachs für Register und Pilot-Anfrage: ärztlich, Therapie oder Psychotherapie. */
export function fachArt(x: Pick<(typeof SPECIALTIES)[number], "id" | "beruf">): "arzt" | "therapie" | "psych" {
  return x.id === PSYCH_ID ? "psych" : x.beruf === "therapie" ? "therapie" : "arzt";
}

const kachel = (x: (typeof SPECIALTIES)[number]): FachKachel => ({ id: x.id, name: x.kurz, href: `/fachgebiete/${x.id}`, teaser: x.teaser ?? x.name, art: fachArt(x) });

/** Die Gruppen des Registers der Startseite, in seiner Reihenfolge. */
export function fachRegister(): { titel: string; kacheln: FachKachel[] }[] {
  // Reihenfolge wie im Verzeichnis der Fächer; Zahnmedizin steht als ein Fach unter vielen dazwischen.
  const aerztlich = SPECIALTIES.filter((x) => x.beruf !== "therapie").map(kachel);
  const zahn: FachKachel = { id: "zahn", name: "Zahnmedizin", href: "/fachgebiete/zahn", teaser: "Zahnschema, Festzuschuss, Mehrkostenvereinbarung", art: "zahn" };
  return [
    { titel: "Ärztliche, zahnärztliche und psychotherapeutische Praxen", kacheln: [...aerztlich.slice(0, 3), zahn, ...aerztlich.slice(3)] },
    { titel: "Therapie und Gesundheitsberufe", kacheln: SPECIALTIES.filter((x) => x.beruf === "therapie" && !x.gruppe).map(kachel) },
  ];
}

/**
 * Suchtext eines Fachs für die Fachsuche der Startseite: offizielle Bezeichnung, Kurzname, die Zeile darunter, die Namen
 * der Anlässe und die Wörter aus lib/fachSuche.ts. Dazu „IGeL“ für ärztliche Fächer mit Selbstzahlerleistungen und
 * „Selbstzahler“ für jedes Fach mit Selbstzahlerleistungen, beides aus den Daten (Option vom Typ „igel“).
 */
export function fachSuchtext(id: string): string {
  const syn = FACH_SYNONYME[id] ?? [];
  if (id === DENTAL_ID) return ["Zahnmedizin", "Zahnärztliche Praxis", "Selbstzahler", ...syn].join(" ");
  const x = SPECIALTIES.find((s) => s.id === id);
  if (!x) return syn.join(" ");
  const selbst = x.anlaesse.some((a) => a.options.some((o) => o.type === "igel"));
  const extra = selbst ? (x.beruf === "therapie" ? ["Selbstzahler"] : ["IGeL", "Selbstzahler"]) : [];
  return [x.name, x.kurz, x.teaser ?? "", ...x.anlaesse.map((a) => a.label), ...extra, ...syn].filter(Boolean).join(" ");
}

/** Das Register der Startseite mit Suchtext je Fach (nur auf dem Server, die Suche läuft im Browser). */
export function fachRegisterMitSuche(): { titel: string; kacheln: FachKachel[] }[] {
  return fachRegister().map((g) => ({ titel: g.titel, kacheln: g.kacheln.map((k) => ({ ...k, suche: fachSuchtext(k.id) })) }));
}

/** Fachwahl der Pilot-Anfrage: das Register, zuletzt „Anderes Fach“ (Id „andere“). */
export function pilotFaecher(): PilotFachGruppe[] {
  return [
    ...fachRegister().map((g) => ({ gruppe: g.titel, eintraege: g.kacheln.map((k) => ({ id: k.id, name: k.name, art: k.art ?? "arzt" })) })),
    { gruppe: "Anderes", eintraege: [{ id: "andere", name: "Anderes Fach", art: "andere" as const }] },
  ];
}
