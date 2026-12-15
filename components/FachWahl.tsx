"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { fachTrifft, suchtextVorbereiten } from "@/lib/fachSuche";

/** psych: psychotherapeutische Praxis. Sie erscheint unter den Filtern „Ärztlich“ und „Therapie“ (lib/fachRegister.ts). */
export type FachArt = "arzt" | "zahn" | "therapie" | "psych";
type FilterId = "alle" | "arzt" | "zahn" | "therapie";
/** `suche`: weitere Wörter für die Suche (offizielle Bezeichnung, Anlässe, Synonyme), auf dem Server gebaut (lib/fachRegister.ts). */
export type FachKachel = { id: string; name: string; href: string; teaser: string; art?: FachArt; suche?: string };

const FILTER: { id: FilterId; name: string }[] = [
  { id: "alle", name: "Alle" },
  { id: "arzt", name: "Ärztlich" },
  { id: "zahn", name: "Zahnärztlich" },
  { id: "therapie", name: "Therapie" },
];

// Fachauswahl als Register („Das Blatt“, Spezifikation 4.3): ein Suchfeld, die Filter als Textlinks, darunter die Fächer
// als Liste mit Haarlinien, Name und eine Zeile dazu. Keine Symbole, keine Flächen, nichts bewegt sich. Keins ist
// hervorgehoben. Ohne Filter und Suche stehen die Fächer in ihren Gruppen, sonst als einfache Liste.
// Die Wahl wird nicht im Browser gespeichert: Das wäre bequem, aber nicht erforderlich (§ 25 TDDDG), und bräuchte eine Einwilligung.
export function FachWahl({ gruppen }: { gruppen: { titel: string; kacheln: FachKachel[] }[] }) {
  // Suchtext je Fach einmal vorbereitet (ohne Akzente), damit das Tippen nicht bei jedem Zeichen neu umwandelt.
  const mitArt = useMemo(
    () => gruppen.map((g) => ({ titel: g.titel, kacheln: g.kacheln.map((k) => ({ ...k, art: k.art ?? ("arzt" as FachArt), text: suchtextVorbereiten(k.name, k.teaser, k.suche) })) })),
    [gruppen],
  );
  const kacheln = useMemo(() => mitArt.flatMap((g) => g.kacheln), [mitArt]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<FilterId>("alle");
  // Ob schon jemand gesucht oder gefiltert hat: Erst dann sagt die Ansage etwas.
  const [benutzt, setBenutzt] = useState(false);
  const feld = useRef<HTMLInputElement>(null);

  const such = q.trim();
  const sichtbar = kacheln.filter((k) => (filter === "alle" || k.art === filter || (k.art === "psych" && (filter === "arzt" || filter === "therapie"))) && fachTrifft(k.text, such));
  const gruppiert = filter === "alle" && !such;
  const bloecke: { titel?: string; eintraege: typeof kacheln }[] = gruppiert ? mitArt.map((g) => ({ titel: g.titel, eintraege: g.kacheln })) : [{ eintraege: sichtbar }];
  // Für Vorleseprogramme: nur die Zahl der Treffer, nicht die ganze Liste. Vor der ersten Eingabe bleibt die Ansage leer.
  const ansage = !benutzt ? "" : sichtbar.length === 0 ? "Kein Fach gefunden" : sichtbar.length === 1 ? "1 Fach gefunden" : `${sichtbar.length} Fächer gefunden`;

  // Raster wie die Seite (.d-satz): Suchfeld und Filter in der Textspalte, damit ihre rechte Kante mit dem Absatz darüber
  // abschließt; die Liste der Fächer über die volle Breite.
  return (
    <div className="d-satz">
      <div className="d-text">
        {/* druck-weg: Suchfeld und Filter fallen im Druck weg (app/globals.css). */}
        <label className="druck-weg relative block">
          <span className="sr-only">Fach suchen</span>
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-tinte-2" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4 4" />
          </svg>
          <input
            ref={feld}
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setBenutzt(true);
            }}
            placeholder="Fach oder Leistung suchen"
            className="input min-h-[48px] !pl-10"
            data-testid="fach-suche"
          />
        </label>
        <div className="druck-weg d-k mt-2 flex flex-wrap gap-x-6" role="group" aria-label="Art der Praxis">
          {FILTER.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => {
                setFilter(f.id);
                setBenutzt(true);
              }}
              className={`inline-flex min-h-[44px] min-w-[44px] items-center underline-offset-4 ${
                filter === f.id ? "font-semibold text-brand-700 underline decoration-brand-700 decoration-1" : "text-tinte-2 hover:text-brand-700"
              }`}
              data-testid={`fach-filter-${f.id}`}
            >
              {f.name}
            </button>
          ))}
        </div>
        <p className="sr-only" role="status" data-testid="fach-ansage">
          {ansage}
        </p>
      </div>

      <div className="d-breit mt-12 space-y-12" data-testid="fach-kacheln">
        {bloecke.map((b, bi) =>
          b.eintraege.length === 0 ? null : (
            <div key={b.titel ?? bi}>
              {b.titel && (
                <h3 className="d-g border-b border-linie pb-2 font-semibold" data-testid="fach-gruppe">
                  {b.titel}
                </h3>
              )}
              {/* Am Handy ohne Suche zwei Spalten nur mit dem Fachnamen: So bleibt das Register kurz. Die Zeile dazu ab 640 px
                  und bei Treffern einer Suche, weil die Suche auch in dieser Zeile findet. */}
              <ul className={`grid gap-x-6 sm:grid-cols-2 sm:gap-x-12 lg:grid-cols-3 ${gruppiert ? "grid-cols-2" : "grid-cols-1"} ${b.titel ? "" : "border-t border-linie"}`}>
                {b.eintraege.map((k) => (
                  <li key={k.id} className="border-b border-linie">
                    <Link prefetch={false} href={k.href} className="group block py-3 sm:py-4" data-testid="fach-kachel">
                      <span className="d-g block hyphens-auto break-words font-semibold text-tinte group-hover:text-brand-700 max-sm:text-[0.9375rem] max-sm:leading-snug">{k.name}</span>
                      <span className={`d-f mt-1 sm:block ${gruppiert ? "hidden" : "block"}`}>{k.teaser}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ),
        )}
        {sichtbar.length === 0 && (
          <div className="d-g max-w-[40rem] border-t border-linie pt-4 text-tinte-2" data-testid="fach-keins">
            <p>Kein Fach gefunden für „{q}“.</p>
            <button
              type="button"
              onClick={() => {
                setQ("");
                feld.current?.focus();
              }}
              className="j-link mt-1 inline-flex min-h-[44px] items-center font-semibold text-brand-700"
              data-testid="fach-suche-leeren"
            >
              Suche leeren
            </button>
          </div>
        )}
      </div>

      <p className="d-text d-k mt-6 text-tinte-2">
        Ihr Fach ist nicht dabei? Wir richten Sorrida mit Ihnen ein.{" "}
        <Link prefetch={false} href="/hilfe" className="j-link font-semibold text-brand-700" data-testid="fach-hilfe">
          Schreiben Sie uns
        </Link>
      </p>
    </div>
  );
}
