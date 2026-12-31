"use client";

import { AnzahlZeile } from "@/components/vorschlag/AnzahlZeile";
import { NichtGewuenscht, OptionKarte, ZusatzZeile } from "@/components/vorschlag/OptionKarte";
import {
  ABGEWAEHLT,
  aufpreisGegenBasis,
  chosenOption,
  istFreiwillig,
  zahltZu,
  type PatientFactors,
  type ProposalItem,
  type ZuschussJahr,
} from "@/lib/proposals";
import { basisHinweis, istKasseImPunkt } from "@/lib/vorschlagStand";

/** Gleicher Name wie der Titel des Punkts (ohne Groß-/Kleinschreibung und Leerzeichen am Rand)? */
const gleicherName = (a: string, b: string) => a.trim().toLocaleLowerCase("de-DE") === b.trim().toLocaleLowerCase("de-DE");

export type PunktWoerter = {
  /** „Patient“ */
  person: string;
  /** „mit dem Patienten“ */
  mitPerson: string;
  /** „für den Patienten“ */
  fuerPerson: string;
};

/** Kasten „Auf Wunsch zusätzlich …“ mit einer Zeile je Zusatzleistung (echte Kästchen). */
function ZusatzKasten({
  zusaetze,
  alle,
  choices,
  onWahl,
  gesperrt,
  factors,
  gespraech,
  zahn,
}: {
  zahn: boolean;
  zusaetze: ProposalItem[];
  alle: ProposalItem[];
  choices: Record<string, string>;
  onWahl: (key: string, wert: string) => void;
  gesperrt: boolean;
  factors: PatientFactors;
  gespraech: boolean;
}) {
  if (!zusaetze.length) return null;
  const privat = factors.insurance === "PKV";
  const kopf = gespraech ? "Auf Wunsch zusätzlich, kostet extra" : privat ? "Auf Wunsch zusätzlich zur Basisleistung" : "Auf Wunsch zusätzlich, nur wenn besprochen";
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white" role="group" aria-label={kopf}>
      <p className="border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-[13px] font-semibold text-slate-700" aria-hidden="true">{kopf}</p>
      <div className="divide-y divide-slate-100 p-1">
        {zusaetze.flatMap((z) => {
          const gewaehlt = chosenOption(z, choices);
          return z.options.map((o) => (
            <ZusatzZeile
              key={`${z.key}-${o.id}`}
              o={o}
              an={gewaehlt?.id === o.id}
              onChange={(an) => onWahl(z.key, an ? o.id : ABGEWAEHLT)}
              gesperrt={gesperrt}
              factors={factors}
              aufpreis={aufpreisGegenBasis(z, o, factors, { zahn, alle })}
              gespraech={gespraech}
            />
          ));
        })}
      </div>
    </div>
  );
}

/**
 * Ein Punkt in Schritt 3: Kopf mit Ort und Titel, darunter die Möglichkeiten als echte Radios (Pfeiltasten wählen nativ).
 * Freiwilliger Punkt ohne Wahl: „Noch nicht entschieden“, nichts vorgewählt, als letzte Karte „Nicht gewünscht“.
 * Zusatzleistungen stehen direkt darunter in einem Kasten. Ein Zusatz ohne Hauptposition kommt als eigener Punkt (nur Kasten).
 * Therapie-Fächer: Das Feld für die Zahl der Behandlungen steht über den Karten. Gilt nur der Preis einer Zusatzleistung für eine
 * Zahl (Handtherapie auf Verordnung neben Selbstzahlerangeboten), steht es unter dem Kasten, sobald sie angekreuzt ist.
 */
export function Punkt({
  item,
  zusaetze = [],
  alle,
  choices,
  onWahl,
  gesperrt,
  factors,
  zahn,
  gespraech,
  jahr,
  zeigeVergleich,
  woerter,
  fach,
  onAnzahl,
}: {
  item: ProposalItem;
  /** Zusatzleistungen mit hauptKey = item.key. */
  zusaetze?: ProposalItem[];
  /** Alle Punkte (für die Aufpreis-Regel der Zusätze). */
  alle: ProposalItem[];
  choices: Record<string, string>;
  onWahl: (key: string, wert: string) => void;
  gesperrt: boolean;
  factors: PatientFactors;
  zahn: boolean;
  gespraech: boolean;
  jahr: ZuschussJahr;
  zeigeVergleich: boolean;
  woerter: PunktWoerter;
  fach?: string;
  /** Therapie-Fächer: neue Zahl der Behandlungen auf der Verordnung für einen Anlass; ohne die Funktion kein Feld. */
  onAnzahl?: (anlass: string, anzahl: number) => void;
}) {
  const privat = factors.insurance === "PKV";
  const titel = `${item.where}: ${item.title}`;
  const name = `wahl-${item.key}`;
  const nurZusatz = !!item.zusatz;
  const chosen = chosenOption(item, choices);
  const abgewaehlt = choices[item.key] === ABGEWAEHLT;
  const freiwillig = !nurZusatz && istFreiwillig(item);
  const offen = freiwillig && !chosen && !abgewaehlt;
  const ctx = { zahn, alle };
  const aufpreise = new Map(item.options.map((o) => [o.id, aufpreisGegenBasis(item, o, factors, ctx)]));
  const kasseJe = (o: (typeof item.options)[number]) => istKasseImPunkt(item, o, aufpreise.get(o.id) ?? null);
  // Privat: Mehrere Karten heißen „Basisleistung“. Der Satz sagt, dass sie gleichrangig sind (basisHinweis).
  const mehrereBasis = nurZusatz ? null : basisHinweis(item, privat, kasseJe);
  const mengeOben = nurZusatz ? undefined : item.menge;
  const mengeUnten = mengeOben ? undefined : (nurZusatz ? [item] : zusaetze).find((z) => z.menge && chosenOption(z, choices))?.menge;
  const menge = mengeOben ?? mengeUnten;
  // Gesperrt und im Gespräch ohne Feld: Die Zahl steht im Namen der Leistung.
  const anzahlZeile = menge && onAnzahl && !gesperrt && !gespraech && (
    <AnzahlZeile menge={menge} titel={titel} fach={fach} privat={privat} mitZuzahlung={zahltZu(factors)} onAnzahl={(n) => onAnzahl(menge.anlass, n)} />
  );
  return (
    <div className="min-w-0 space-y-3 border-t border-slate-200 pt-4 first:border-t-0 first:pt-0" data-punkt={item.key}>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[12.5px] font-semibold text-slate-700">{item.where}</span>
        <h3 className="min-w-0 text-base font-semibold leading-snug text-slate-900">{item.title}</h3>
        {offen && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[12.5px] font-medium text-slate-700">Noch nicht entschieden</span>}
      </div>
      {offen && !gespraech && (
        <p className="text-[13px] text-slate-700">
          Dafür gibt es keine {privat ? "Basisleistung" : "Kassenleistung"}. Nichts ist vorgewählt. Bitte {woerter.mitPerson} wählen.
        </p>
      )}
      {mehrereBasis && <p className="text-[13px] text-slate-700" data-testid="mehrere-basis">{mehrereBasis}</p>}
      {mengeOben && anzahlZeile}

      {nurZusatz ? (
        <ZusatzKasten zusaetze={[item]} alle={alle} choices={choices} onWahl={onWahl} gesperrt={gesperrt} factors={factors} gespraech={gespraech} zahn={zahn} />
      ) : (
        item.options.length > 0 && (
          <fieldset className="min-w-0">
            <legend className="sr-only">{titel}</legend>
            {/* Jede Karte so hoch wie ihr Inhalt: keine leere Fläche in einer kurzen Karte neben einer langen. */}
            <div className="grid items-start gap-3 sm:grid-cols-2">
              {item.options.map((o) => {
                const aufpreis = aufpreise.get(o.id) ?? null;
                const einzige = item.options.length === 1;
                return (
                  <OptionKarte
                    key={o.id}
                    o={o}
                    name={name}
                    kasse={istKasseImPunkt(item, o, aufpreis)}
                    ohneName={einzige && gleicherName(o.name, item.title)}
                    breit={einzige}
                    gewaehlt={chosen?.id === o.id}
                    onWahl={() => onWahl(item.key, o.id)}
                    gesperrt={gesperrt}
                    factors={factors}
                    aufpreis={aufpreis}
                    person={woerter.person}
                    gespraech={gespraech}
                    jahr={jahr}
                    zeigeVergleich={zeigeVergleich}
                  />
                );
              })}
              {(freiwillig || abgewaehlt) && (
                <NichtGewuenscht
                  name={name}
                  gewaehlt={abgewaehlt}
                  onWahl={() => onWahl(item.key, ABGEWAEHLT)}
                  gesperrt={gesperrt}
                  unter={`Kommt nicht in den Vorschlag ${woerter.fuerPerson}.`}
                />
              )}
            </div>
          </fieldset>
        )
      )}

      {!nurZusatz && <ZusatzKasten zusaetze={zusaetze} alle={alle} choices={choices} onWahl={onWahl} gesperrt={gesperrt} factors={factors} gespraech={gespraech} zahn={zahn} />}
      {mengeUnten && anzahlZeile}

      {!gespraech && (item.notes.length > 0 || item.excluded.length > 0) && (
        <ul className="space-y-1.5 text-[13px] leading-snug">
          {item.notes.map((n) =>
            n.kind === "warn" ? (
              <li key={n.text} className="flex gap-2 text-amber-800">
                <span aria-hidden="true" className="shrink-0">⚠</span>
                <span><span className="sr-only">Achtung: </span>{n.text}</span>
              </li>
            ) : (
              <li key={n.text} className="flex gap-2 text-slate-700">
                <span aria-hidden="true" className="mt-px inline-grid h-4 w-4 shrink-0 place-items-center rounded-full border border-slate-700 text-[10px] font-bold leading-none">i</span>
                <span>{n.text}</span>
              </li>
            ),
          )}
          {item.excluded.map((x) => (
            <li key={x} className="text-slate-600">○ Ohne Möglichkeit mit Preis: {x}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
