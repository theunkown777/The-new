"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Haken } from "@/components/Haken";
import { chosenOption, formatEuro, money, summarize } from "@/lib/proposals";
import { buildNextSteps } from "@/lib/nextSteps";
import { pilotZiel } from "@/lib/pricing";
import { DENTAL_ID, specialty } from "@/lib/specialties";
import { Begriffnotiz } from "@/components/website/Randnotiz";
import { Teil } from "@/components/website/Teil";
import { HANDGRIFF_SCHRITTE } from "@/lib/handgriffe";
import { VORSCHAU_HEUTE, VORSCHAU_PATIENT, VORSCHAU_PATIENTIN, artKurz, vorschauAuswahl, vorschauBlaetter, vorschauInput, vorschauItems, vorschauPraxis } from "@/lib/vorschauDemo";

// Interaktive Vorschau ohne Anmeldung: rechnet mit dem echten Regelwerk, speichert nichts (auch nicht im Browser).
// Fach umschalten, Option antippen, Ergebnis sehen. Am Ende stehen Kosteninformation und Vereinbarung als
// Muster-Blätter in HTML (lib/vorschauDemo.ts). Alle Namen und Daten sind erfunden.
// Satz „Das Blatt“ (Spezifikation 7.1): Fachwahl als Textlinks, die vier Bereiche als Teile mit Haarlinie, kein Gerät:
// Die Ansicht des Patienten ist eine schmale Spalte auf Papier, am PC neben der Praxis.

const PATIENT = VORSCHAU_PATIENT;
const istKasse = (type: string) => type === "kasse" || type === "regel";

export function VorschauDemo({ startFach, gastzugang = false }: { startFach?: string | null; gastzugang?: boolean }) {
  const auswahl = useMemo(() => vorschauAuswahl(startFach ?? null), [startFach]);
  const [fach, setFach] = useState(startFach ?? "hausarzt");
  const [patientFragt, setPatientFragt] = useState(false);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const [recOpen, setRecOpen] = useState(false);
  const input = useMemo(() => vorschauInput(fach, patientFragt), [fach, patientFragt]);
  const items = useMemo(() => vorschauItems(input), [input]);
  const sum = summarize(items, choices, PATIENT);
  const steps = buildNextSteps({ items, choices, patient: PATIENT, reportFinal: true, hasProposal: true, today: VORSCHAU_HEUTE, fach: fach === DENTAL_ID ? undefined : fach });
  const name = vorschauPraxis(fach);
  const blaetter = vorschauBlaetter({ fach, items, choices, gesendet: sent, patientFragt });
  const vorname = VORSCHAU_PATIENTIN.split(" ")[0];
  // Zusatzleistungen sind eigene Positionen mit demselben Anlass als Titel. Für Einsteiger stehen sie unter einem Anlass,
  // damit nicht dreimal hintereinander derselbe Titel steht.
  const anlaesse = items.reduce<{ key: string; where: string; title: string; items: typeof items }[]>((liste, it) => {
    const key = it.hauptKey ?? it.key;
    const da = liste.find((g) => g.key === key);
    if (da) da.items.push(it);
    else liste.push({ key, where: it.where, title: it.title, items: [it] });
    return liste;
  }, []);

  const switchFach = (f: string) => {
    setFach(f);
    setChoices({});
    setSent(false);
  };
  const umschalten = (an: boolean) => {
    setPatientFragt(an);
    setChoices({});
    setSent(false);
  };

  return (
    <>
      {/* Fach und Ablauf wählen, darunter Praxis (1) und Patient (2) nebeneinander, am Handy untereinander. */}
      {/* Im Druck fallen Fachwahl und Schalter weg (docs/GESTALTUNG.md, Druck); dafür steht dort ein Satz zum Beispiel. */}
      <section id="vorschau-fach" className="scroll-mt-6 pb-16 print:pb-6" aria-label="Beispiel einstellen">
        <p className="d-k hidden print:block">
          Beispiel: {fach === DENTAL_ID ? "Zahnmedizin" : specialty(fach)?.kurz}
          {patientFragt ? ", Patient fragt danach" : ""}
        </p>
        <div className="druck-weg max-w-[40rem]">
          <p className="d-k font-semibold" id="vorschau-fach-titel">
            Fach
          </p>
          {/* Einfache Umschalter (aria-pressed) statt Reitern: Sie lassen sich so bedienen, wie Vorleseprogramme sie ankündigen. */}
          <div className="mt-1 flex flex-wrap gap-x-6" role="group" aria-labelledby="vorschau-fach-titel">
            {auswahl.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={fach === f}
                onClick={() => switchFach(f)}
                className={`j-link d-k inline-flex min-h-[44px] items-center ${fach === f ? "font-semibold text-brand-700 decoration-brand-700" : "text-tinte decoration-transparent"}`}
              >
                {f === DENTAL_ID ? "Zahnmedizin" : specialty(f)?.kurz}
              </button>
            ))}
          </div>

          {/* Ablauf „Patient fragt danach“: Die Patientin fragt selbst nach einer Leistung, die Praxis vermerkt das. */}
          <div className="mt-4 border-t border-linie pt-4">
            <label className="d-k inline-flex min-h-[44px] cursor-pointer items-center gap-3 font-semibold text-tinte">
              <input
                type="checkbox"
                role="switch"
                checked={patientFragt}
                aria-checked={patientFragt}
                aria-describedby="vorschau-patient-fragt-hilfe"
                onChange={(e) => umschalten(e.target.checked)}
                className="h-5 w-5 accent-brand-700"
                data-testid="vorschau-patient-fragt"
              />
              Patient fragt danach
            </label>
            <p id="vorschau-patient-fragt-hilfe" className="d-k text-tinte-2">
              Aus: Die Praxis wählt den Anlass. An: Die Patientin fragt selbst nach einer Leistung.
            </p>
          </div>
        </div>
      </section>

      <section className="d-teil" aria-label="Praxis und Patient">
        <div className="grid gap-16 lg:grid-cols-[minmax(0,1fr)_22rem]">
          {/* 1. Praxis */}
          <section aria-labelledby="v1" className="min-w-0 max-w-[40rem]">
            <h2 id="v1" className="d-t2">
              <span className="d-nr">1</span>
              {patientFragt ? "Die Praxis wählt die gefragte Leistung" : "Die Praxis wählt"}
            </h2>
            <p className="d-g mt-4">
              {patientFragt
                ? "Die Praxis vermerkt „Patient fragt danach“. Die Kassenleistung steht trotzdem zuerst."
                : "Nach dem Gespräch wählt die Praxis Befund oder Anlass. Sorrida zeigt die Kassenleistung zuerst und die weiteren Möglichkeiten mit Eigenanteil."}
            </p>
            <ul className="mt-6 border-t border-tinte">
              {anlaesse.map((g) => (
                <li key={g.key} className="border-b border-linie py-4">
                  <p className="d-f">{g.where}</p>
                  <p className="d-g font-semibold">{g.title}</p>
                  <p className="d-k mt-1 text-tinte-2">
                    {g.items
                      .flatMap((it) => it.options)
                      .map((o) => `${o.name} (${artKurz(o, "GKV")})`)
                      .join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
            <div className="mt-6">
              <Begriffnotiz wort="selbstzahler" />
            </div>
          </section>

          {/* 2. Patient: eine schmale Spalte auf Papier, kein Gerät */}
          <section aria-labelledby="v2" className="min-w-0 border-t border-linie pt-16 lg:border-t-0 lg:pt-0">
            <h2 id="v2" className="d-t2">
              <span className="d-nr">2</span>
              Was der Patient liest
            </h2>
            <p className="d-g mt-4">Ihr Patient liest zu Hause, über seinen Patienten-Link.</p>
            <div className="mt-6 max-w-[22rem] border border-linie bg-papier p-4">
              <p className="d-f">{name} am Markt</p>
              <p className="d-g mt-1 font-semibold">Hallo {vorname}, hier ist Ihr Vorschlag</p>
              <div className="mt-4 space-y-6">
                {anlaesse.map((g) => (
                  <div key={g.key}>
                    <p className="d-k font-semibold">{g.title}</p>
                    {g.items.map((it) => {
                      const cur = chosenOption(it, choices);
                      return (
                        <div key={it.key} className="mt-2 border-t border-linie">
                          {it.options.map((o) => {
                            const an = cur?.id === o.id;
                            return (
                              <button
                                key={o.id}
                                type="button"
                                onClick={() => setChoices({ ...choices, [it.key]: o.id })}
                                aria-pressed={an}
                                className={`d-k flex min-h-[44px] w-full items-start justify-between gap-3 border-b py-2 text-left transition-colors ${an ? "border-brand-700 font-semibold text-brand-700" : "border-linie text-tinte hover:text-brand-700"}`}
                              >
                                <span className={istKasse(o.type) ? "d-kasse" : undefined}>
                                  {an && <Haken className="!text-current" />}
                                  {o.name}
                                </span>
                                <span className="shrink-0 tabular-nums">{formatEuro(money(o, PATIENT).netto)}</span>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => setRecOpen(!recOpen)} aria-expanded={recOpen} className="j-link d-k mt-4 inline-flex min-h-[44px] items-center text-tinte">
                Was zahlt die Kasse ganz?
              </button>
              {recOpen && (
                <div className="d-k space-y-1 border-l border-brand-700 pl-4" data-testid="vorschau-empfehlung">
                  {items.map((it) => {
                    // Vorauswahl ist immer die Kassen- bzw. Regelleistung.
                    const rec = it.options.find((o) => o.id === it.recommended);
                    const mine = chosenOption(it, choices);
                    return (
                      <p key={it.key}>
                        {it.title}: <b>{rec?.name ?? "–"}</b>
                        {mine?.id === rec?.id && <span className="ml-1"><Haken className="!text-current" />wie gewählt</span>}
                      </p>
                    );
                  })}
                </div>
              )}
              <button type="button" onClick={() => setSent(true)} className="j-knopf j-knopf-linie mt-4 w-full">
                {sent ? <><Haken />Gesendet</> : "Diese Auswahl besprechen"}
              </button>
              <p className="d-k mt-4 flex items-baseline justify-between gap-3 border-t border-tinte pt-2">
                Ihr Eigenanteil
                <b className="tabular-nums" data-testid="vorschau-summe">
                  {formatEuro(sum.netto)}
                </b>
              </p>
            </div>
            <p className="d-f mt-2">Tippen Sie eine Option an. Was in der Praxis ankommt, steht in Teil 3.</p>
            <div className="mt-6">
              <Begriffnotiz wort="patienten-link" />
            </div>
          </section>
        </div>
      </section>

      {/* 3. Praxis: Rückmeldung und die Aufgaben fürs Team (Schritte aus lib/nextSteps.ts, Rezeption zuerst) */}
      <Teil nr={3} titel="Die Praxis sieht die Antwort und die Aufgaben fürs Team">
        <div className="d-text">
          <div className={`d-k border-l pl-4 ${sent ? "border-brand-700 text-tinte" : "border-linie text-tinte-2"}`} data-testid="vorschau-rueckmeldung">
            {sent ? (
              <>
                <b>{VORSCHAU_PATIENTIN} möchte besprechen</b>
                <ul className="mt-1 list-disc pl-5">
                  {items.map((it) => (
                    <li key={it.key}>
                      {it.title}: {chosenOption(it, choices)?.name}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              "Hier erscheint die Rückmeldung, sobald die Patientin auf „Diese Auswahl besprechen“ tippt."
            )}
          </div>
          {[
            { titel: "Für Ihr Team", liste: steps.filter((st) => st.owner === "Rezeption") },
            { titel: "Für die Behandlung", liste: steps.filter((st) => st.owner !== "Rezeption") },
          ]
            .filter((g) => g.liste.length > 0)
            .map((g) => (
              <div key={g.titel}>
                <h3 className="d-g mt-12 font-semibold">{g.titel}</h3>
                <ul className="mt-2 border-t border-linie">
                  {g.liste.map((st) => (
                    <li key={st.id} className="border-b border-linie py-4">
                      {st.urgent && <p className="d-f font-semibold text-amber-800">mit Frist</p>}
                      <p className="d-k">{st.text}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          <p className="d-k mt-6">
            {HANDGRIFF_SCHRITTE[3]}: Ihr Team druckt sie und vermerkt die Unterschrift. {HANDGRIFF_SCHRITTE[4]}: Die Prüfung zeigt, wo ein Vermerk fehlt.
          </p>
        </div>
      </Teil>

      {/* 4. Auf Papier: Kosteninformation und Vereinbarung zum Unterschreiben als Muster-Blätter, nur erfundene Daten. Das A4-Format
          erst ab 1024 px, wenn beide nebeneinander stehen; darunter so hoch wie ihr Inhalt, sonst wären sie großenteils leer. */}
      <section className="d-teil scroll-mt-6" aria-labelledby="v4" data-testid="vorschau-papier">
        <div className="d-satz">
          <div className="d-text">
            <h2 id="v4" className="d-t2">
              <span className="d-nr">4</span>
              Auf Papier
            </h2>
            <p className="d-g mt-4">So sehen die Kosteninformation und die Vereinbarung zum Unterschreiben aus, die die Praxis druckt. Muster mit erfundenen Daten.</p>
          </div>
          <div className="d-tisch d-breit mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Blatt A: Kosteninformation */}
            <article className="flex min-w-0 flex-col border border-linie bg-papier p-6 text-tinte sm:p-8 lg:aspect-[210/297]" aria-label="Muster: Kosteninformation" data-testid="vorschau-blatt-kosteninfo">
              <p className="d-k font-semibold text-brand-700">{blaetter.kosteninfo.praxis}</p>
              <h3 className="d-t2 mt-2">{blaetter.kosteninfo.titel}</h3>
              <p className="d-f mt-1">{blaetter.kosteninfo.kopf}</p>
              <div className="d-k mt-4 flex-1 space-y-3 border-t border-tinte pt-4">
                {blaetter.kosteninfo.befunde.map((b, n, alle) => (
                  <div key={n}>
                    {/* Zusatzleistungen sind eigene Positionen mit demselben Anlass: der Kopf steht je Anlass nur einmal. */}
                    {(n === 0 || alle[n - 1].titel !== b.titel || alle[n - 1].wo !== b.wo) && (
                      <p className="font-semibold">
                        {b.titel}
                        {b.wo && b.wo !== b.titel ? <span className="font-normal text-tinte-2"> · {b.wo}</span> : null}
                      </p>
                    )}
                    <ul className="mt-1 space-y-1">
                      {b.moeglichkeiten.map((m, k) => (
                        <li key={k}>
                          {m.text}
                          {m.gewaehlt && <b className="text-brand-700"> · von der Patientin gewählt</b>}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <p className="d-k mt-4 border-t border-linie pt-2 font-semibold">{blaetter.kosteninfo.summe}</p>
              <p className="d-f mt-2">{blaetter.kosteninfo.fuss}</p>
            </article>

            {/* Blatt B: Vereinbarung zum Unterschreiben */}
            <article className="flex min-w-0 flex-col border border-linie bg-papier p-6 text-tinte sm:p-8 lg:aspect-[210/297]" aria-label="Muster: Vereinbarung zum Unterschreiben" data-testid="vorschau-blatt-vereinbarung">
              <p className="d-k font-semibold text-brand-700">{blaetter.vereinbarung.praxis}</p>
              <h3 className="d-t2 mt-2">{blaetter.vereinbarung.titel}</h3>
              <p className="d-f mt-1">{blaetter.vereinbarung.kopf}</p>
              <div className="d-k mt-4 flex-1 space-y-2 border-t border-tinte pt-4">
                {blaetter.vereinbarung.ohneAuswahl ? (
                  <p className="border-l border-linie pl-4 text-tinte-2" data-testid="vorschau-ohne-auswahl">
                    {blaetter.vereinbarung.ohneAuswahl}
                  </p>
                ) : (
                  <ul className="list-disc space-y-1 pl-5 font-semibold">
                    {blaetter.vereinbarung.leistungen.map((l, n) => (
                      <li key={n}>{l}</li>
                    ))}
                  </ul>
                )}
                {blaetter.vereinbarung.saetze.map((t, n) => (
                  <p key={n}>{t}</p>
                ))}
                {blaetter.vereinbarung.vermerk && (
                  <p className="text-tinte-2" data-testid="vorschau-vermerk">
                    {blaetter.vereinbarung.vermerk}
                  </p>
                )}
              </div>
              <div className="mt-6 space-y-6">
                {blaetter.vereinbarung.linien.map((zeile, n) => (
                  <div key={n} className="flex gap-6">
                    {zeile.map((l) => (
                      <p key={l} className="d-f flex-1 border-t border-tinte pt-1">
                        {l}
                      </p>
                    ))}
                  </div>
                ))}
              </div>
              <p className="d-f mt-4">{blaetter.vereinbarung.fuss}</p>
            </article>
          </div>
        </div>
      </section>

      {/* Schluss: ein Hauptknopf zur Pilot-Anfrage. Die Demo-Praxis nur, solange der Gastzugang offen ist. */}
      <Teil titel="Passt das zu Ihrer Praxis?">
        <div className="d-text">
          <p className="d-g">Fragen Sie einen Pilotplatz an. Wir richten Sorrida mit Ihnen ein.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4">
            <Link href={pilotZiel(fach)} className="j-knopf j-knopf-voll">
              Pilotplatz anfragen
            </Link>
            {gastzugang && (
              <Link href={gastzugang ? `/demo?fach=${fach}` : `/vorschau?fach=${fach}`} className="j-link d-k inline-flex min-h-[44px] items-center">
                Demo-Praxis mit diesem Fach öffnen
              </Link>
            )}
            <a href="#vorschau-fach" className="j-link d-k inline-flex min-h-[44px] items-center">
              Anderes Fach wählen
            </a>
          </div>
        </div>
      </Teil>
    </>
  );
}
