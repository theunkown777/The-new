// Register der Fächer, wie es die Startseite zeigt (Teil „Ihr Fach“, components/FachWahl.tsx): ärztliche Fächer mit
// Zahnmedizin als einem Fach unter vielen, dann Therapie und Gesundheitsberufe. Nur sichtbare Fächer, ohne
// ausgeblendete Gruppen. Die Pilot-Anfrage (app/hilfe/page.tsx) baut ihre Fachwahl aus derselben Liste.
// Nur auf dem Server benutzen: lib/specialties.ts gehört nicht in den Browser.
import type { FachKachel } from "@/components/FachWahl";
import type { PilotFachGruppe } from "@/lib/leadFelder";
import { SPECIALTIES } from "@/lib/specialties";

const kachel = (x: (typeof SPECIALTIES)[number]): FachKachel => ({ id: x.id, name: x.kurz, href: `/fachgebiete/${x.id}`, teaser: x.teaser ?? x.name, art: x.beruf === "therapie" ? "therapie" : "arzt" });

/** Die Gruppen des Registers der Startseite, in seiner Reihenfolge. */
export function fachRegister(): { titel: string; kacheln: FachKachel[] }[] {
  // Reihenfolge wie im Verzeichnis der Fächer; Zahnmedizin steht als ein Fach unter vielen dazwischen.
  const aerztlich = SPECIALTIES.filter((x) => x.beruf !== "therapie").map(kachel);
  const zahn: FachKachel = { id: "zahn", name: "Zahnmedizin", href: "/fachgebiete/zahn", teaser: "Zahnschema, Festzuschuss, Mehrkostenvereinbarung", art: "zahn" };
  return [
    { titel: "Ärztliche und zahnärztliche Praxen", kacheln: [...aerztlich.slice(0, 3), zahn, ...aerztlich.slice(3)] },
    { titel: "Therapie und Gesundheitsberufe", kacheln: SPECIALTIES.filter((x) => x.beruf === "therapie" && !x.gruppe).map(kachel) },
  ];
}

/** Fachwahl der Pilot-Anfrage: das Register, zuletzt „Anderes Fach“ (Id „andere“). */
export function pilotFaecher(): PilotFachGruppe[] {
  return [
    ...fachRegister().map((g) => ({ gruppe: g.titel, eintraege: g.kacheln.map((k) => ({ id: k.id, name: k.name, art: k.art ?? "arzt" })) })),
    { gruppe: "Anderes", eintraege: [{ id: "andere", name: "Anderes Fach", art: "andere" as const }] },
  ];
}
