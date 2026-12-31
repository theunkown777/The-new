import type { Metadata } from "next";
import Link from "next/link";
import { PILOT_KURZ, PRICE_SHORT } from "@/lib/pricing";
import { notFound } from "next/navigation";
import { SPECIALTIES, bietetKasse, isTherapie, specialty } from "@/lib/specialties";
import { PublicShell } from "@/components/PublicShell";
import { SpecialtyIcon } from "@/components/SpecialtyIcon";
import { FachHandy } from "@/components/start/FachHandy";
import { PapierVergleich } from "@/components/start/PapierVergleich";
import { personFuer } from "@/lib/fachWoerter";
import { PilotProgram } from "@/components/PilotProgram";
import { Entlastung } from "@/components/Entlastung";
import { systemGruppe } from "@/lib/fachprofile";
import { PraxisFaq } from "@/components/PraxisFaq";
import { NutzenQuelleLink } from "@/components/NutzenQuelleLink";
import { DENTAL_SHOWCASE, DENTAL_SHOWCASE_AUFPREIS, DENTAL_SHOWCASE_EINORDNUNG } from "@/lib/dentalShowcase";
import { websiteAufpreise } from "@/lib/medicalProposals";
import { festzuschussRegelText } from "@/lib/proposals";
import { ZUZAHLUNG_NAME, zuzahlungArten, zuzahlungKurz } from "@/lib/zuzahlung";
import { bereicheFuerFach, katalogFuerAnlass, slugBereich } from "@/lib/leistungskatalog";
import { leistungenJeFach } from "@/lib/amtlich/zaehlung";
import { ratgeberFuerFach } from "@/lib/ratgeber";
import { gastzugangOffen } from "@/lib/vorschau";
import { websiteBasis } from "@/lib/betreiber";

// Zahl der amtlichen Leistungen kommt aus der Datenbank; einmal täglich neu berechnet.
export const revalidate = 86400;

// Zahnmedizin hat dieselbe Seite wie alle anderen Fächer (/fachgebiete/zahn).
// Ausgeblendete Fächer (Versorgung) haben vorerst keine eigene Seite.
const fach = (id: string) => (id === "zahn" ? DENTAL_SHOWCASE : SPECIALTIES.find((s) => s.id === id) ?? null);

export function generateStaticParams() {
  return [{ id: "zahn" }, ...SPECIALTIES.map((s) => ({ id: s.id }))];
}

export async function generateMetadata(props: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const params = await props.params;
  const s = fach(params.id);
  if (!s) return {};
  return { title: `Sorrida für die ${s.kurz} – ${s.marketing.headline}`, description: `${s.marketing.problem} ${s.marketing.beispiel}`, alternates: { canonical: `/fachgebiete/${params.id}` } };
}

const euro = (n: number) => (n ? `${n.toLocaleString("de-DE")} €` : "–");

export default async function SpecialtyPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const s = fach(params.id);
  if (!s) notFound();
  const amtlich = await leistungenJeFach(s.id);
  const therapie = isTherapie(s);
  const dental = s.id === "zahn";
  // Ist die Demo-Praxis offen? Sonst führen die Demo-Links zur Vorschau statt auf „Demnächst“.
  const gast = gastzugangOffen();
  const zweiterWeg = gast ? { href: `/demo?fach=${s.id}`, text: "Demo-Praxis ansehen" } : { href: `/vorschau?fach=${s.id}`, text: "Vorschau ansehen" };
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: `Sorrida für ${s.name}`,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: "de-DE",
    description: s.marketing.headline,
  };
  // Zuzahlungen des Fachs. Rund um den 1.1.2027 stehen beide Fälle da: Es zählt der Tag der ersten Behandlung (Hilfsmittel:
  // Abgabe, Arzneimittel: Einlösung), nicht der Tag, an dem jemand diese Seite liest (lib/zuzahlung.ts).
  const zuzahlungen = zuzahlungArten(s.anlaesse.flatMap((a) => a.options.map((o) => o.zuzahlung)));
  const anzahl = s.anlaesse.reduce((n, a) => n + a.options.length, 0);
  // Ratgeber-Artikel, die zum Fach passen (lib/ratgeber.ts); Versorger gehören zu keiner Ratgeber-Gruppe.
  const ratgeberLinks = ratgeberFuerFach(s.id, dental ? "zahn" : s.gruppe === "versorgung" ? null : therapie ? "therapie" : "arzt", 6);
  // Handy-Bild des Fachs: der erste Anlass mit einer Kassenleistung und einer weiteren Möglichkeit, so wie der Patient
  // ihn im persönlichen Link sieht. Der Aufpreis-Satz kommt fertig aus derselben Quelle wie die Karten darunter.
  const handyAnlass = s.anlaesse.find((a) => a.options.some((o) => o.type === "kasse" && !o.zusatz) && a.options.some((o) => o.type !== "kasse")) ?? s.anlaesse[0];
  const handyKasse = handyAnlass?.options.find((o) => o.type === "kasse" && !o.zusatz) ?? null;
  const handyWahl = handyAnlass?.options.find((o) => o.type !== "kasse") ?? null;
  const handySatz: Record<string, string> = handyAnlass ? (dental ? DENTAL_SHOWCASE_AUFPREIS[handyAnlass.id] ?? {} : websiteAufpreise(s.id, handyAnlass.id)) : {};
  const nav: [string, string][] = [
    ["#beispiel", "So sieht es Ihr Patient"],
    ["#automatisch", "Was nach dem Gespräch entsteht"],
    ["#entlastung", "Was Sorrida abnimmt"],
    ["#pilot", "Pilotprogramm"],
    ["#faq", "Häufige Fragen"],
  ];

  return (
    <PublicShell full>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-x-12">
        {/* Kopf des Fachs: am Handy zuerst, am Desktop rechts neben der Seitenleiste */}
        <div className="mb-8 min-w-0 lg:col-start-2 lg:row-start-1 lg:mb-0" data-testid="fach-kopf">
          <p className="text-sm font-semibold text-brand-700">Sorrida für die {s.kurz}</p>
          <h1 className="font-display mt-2 max-w-4xl text-3xl leading-tight text-slate-900 sm:text-4xl">{s.marketing.headline}</h1>
          <p className="mt-4 max-w-3xl text-lg text-slate-600">{s.marketing.problem}</p>
        </div>
        {/* Seitenleiste: auf dem Desktop fest, auf dem Handy unter dem Kopf */}
        <aside className="lg:sticky lg:top-6 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-start" data-testid="fach-aside">
          <div className="rounded-3xl bg-white p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-600 text-white">
                <SpecialtyIcon id={s.id} />
              </span>
              <div>
                <p className="font-semibold leading-tight text-slate-900">{s.kurz}</p>
                <p className="text-xs text-slate-500">{s.name}</p>
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-[#F5F2EE] p-2">
                <dt className="text-[11px] text-slate-500">{dental ? "Beispiele" : "Anlässe"}</dt>
                <dd className="text-lg font-semibold tabular-nums text-slate-900">{s.anlaesse.length}</dd>
              </div>
              <div className="rounded-xl bg-[#F5F2EE] p-2" data-testid="fach-leistungen">
                <dt className="text-[11px] text-slate-500">Leistungen</dt>
                <dd className="text-lg font-semibold tabular-nums text-slate-900">{amtlich ? amtlich.gesamt.toLocaleString("de-DE") : anzahl}</dd>
              </div>
            </dl>
            {amtlich && amtlich.gesamt > 0 && (
              <p className="mt-2 text-[11px] leading-snug text-slate-500" data-testid="fach-leistungen-teile">
                Amtlich, bundesweit: {amtlich.teile.map((t) => `${t.name} ${t.anzahl.toLocaleString("de-DE")}`).join(" · ")}
                {amtlich.regional > 0 ? ", dazu die regionalen Ziffern Ihrer KV" : ""}. Für angemeldete Praxen in Sorrida auswählbar.
              </p>
            )}
            <div className="mt-4 grid gap-2">
              <a href="#pilot" className="btn-primary text-center">
                Pilotplatz anfragen
              </a>
              <Link prefetch={false} href={zweiterWeg.href} className="btn-secondary text-center">
                {zweiterWeg.text}
              </Link>
            </div>
            <nav className="mt-5 hidden border-t border-slate-100 pt-4 text-sm lg:block" aria-label="Inhalt">
              <ul className="space-y-1.5">
                {nav.map(([href, label]) => (
                  <li key={href}>
                    <a href={href} className="text-slate-600 hover:text-brand-700">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <Link prefetch={false} href="/#fach" className="mt-3 flex min-h-[36px] items-center text-xs text-slate-500 underline lg:min-h-[24px]">
              Fach wechseln
            </Link>
          </div>
        </aside>

        <div className="min-w-0 lg:col-start-2 lg:row-start-2">
          <section id="beispiel" className="mt-12 scroll-mt-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-4xl text-slate-900">So sieht es Ihr Patient</h2>
                <p className="mt-1 max-w-3xl text-slate-600">{s.marketing.beispiel} Beispielpreise, in den Einstellungen anpassbar.</p>
              </div>
              <Link prefetch={false} href={`/vorschau?fach=${s.id}`} className="inline-flex min-h-[36px] items-center text-sm text-brand-700 underline lg:min-h-[24px]">
                Interaktive Vorschau öffnen
              </Link>
            </div>
            {handyAnlass && (handyKasse || handyWahl) && (
              <div className="mt-8 grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_300px]" data-testid="fach-handy-bereich">
                <div className="max-w-xl">
                  <p className="font-hand -rotate-2 text-2xl text-brand-700">Auf dem Handy Ihres Patienten <span className="md:hidden">↓</span><span className="hidden md:inline">→</span></p>
                  <p className="mt-3 text-slate-700">
                    {handyAnlass.label}: Die {dental ? "Leistung der Kasse" : "Kassenleistung"} steht oben und ist gewählt. Jede weitere Möglichkeit steht darunter, mit einem Satz, was sie mehr kostet. Ihr Patient sieht das auf dem eigenen Handy, in Ruhe zu Hause.
                  </p>
                </div>
                <FachHandy
                  praxis={`${s.kurz} am Markt`}
                  anlass={handyAnlass.label}
                  kasse={handyKasse ? { name: handyKasse.name, art: "Kassenleistung", hinweis: handyKasse.benefits[0] ?? null } : null}
                  wahl={handyWahl ? { name: handyWahl.name, art: dental ? "Privatleistung" : "Selbstzahlerleistung", aufpreis: handySatz[handyWahl.id] ?? null, hinweis: handyWahl.kasseWenn ?? null } : null}
                />
              </div>
            )}
            {dental ? (
              <p className="mt-3 rounded-lg bg-[#F5F2EE] px-3 py-2 text-sm text-slate-700">
                Auszug: Im Programm wählen Sie den Befund je Zahn am Zahnschema. Das Regelwerk deckt Füllung, Endo, Zahnersatz, Prophylaxe und PAR ab,
                mit Festzuschuss-Sätzen 2026 und 2027.
              </p>
            ) : (
              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Entwurf: Die Regeln für dieses Fach sind nach öffentlichen Quellen zusammengestellt und werden im Pilotprogramm mit Praxen des
                Fachs gegengelesen. Bitte prüfen Sie die Angaben für Ihre Praxis.{" "}
                <a href="#pilot" className="font-medium underline" data-testid="entwurf-pilot">
                  Im Pilotprogramm
                </a>{" "}
                gehen wir die Regeln Ihres Fachs gemeinsam mit Ihnen durch.
              </p>
            )}
            {bereicheFuerFach(s.id).length > 0 && (
              <p className="mt-3 text-sm text-slate-600" data-testid="katalog-link">
                Für Ihre Patientinnen und Patienten erklärt:{" "}
                {bereicheFuerFach(s.id).map((b, i) => (
                  <span key={b}>
                    {i > 0 && ", "}
                    <Link prefetch={false} href={`/leistungen?bereich=${slugBereich(b)}`} className="text-brand-700 underline">
                      {b}
                    </Link>
                  </span>
                ))}{" "}
                im Leistungskatalog A–Z.
              </p>
            )}
            <div className="mt-6 grid gap-5 xl:grid-cols-2">
              {s.anlaesse.map((a) => {
                // Aufpreis je Option wie im Vorschlag (lib/proposals.ts aufpreisGegenBasis): gegenüber der Kassenleistung
                // bzw. „ganz selbst“, wo die Kasse nichts trägt. Die Kassenleistung selbst hat keine Zeile.
                const aufpreis = dental ? DENTAL_SHOWCASE_AUFPREIS[a.id] ?? {} : websiteAufpreise(s.id, a.id);
                // Neutraler Satz zur Einordnung (Zahn), z. B. „Nur wenn die Kasse die Wurzelbehandlung … nicht übernimmt.“
                const einordnung: Record<string, string> = dental ? DENTAL_SHOWCASE_EINORDNUNG[a.id] ?? {} : {};
                return (
                <div key={a.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <p className="text-xs uppercase tracking-wide text-slate-500">{a.bereich}</p>
                  <h3 className="font-semibold text-slate-900">
                    {a.label}
                    {a.nurAufWunsch && <span className="ml-2 text-xs font-normal text-slate-500">nur auf Wunsch des Patienten</span>}
                  </h3>
                  {katalogFuerAnlass(s.id, a.id).length > 0 && (
                    <p className="mt-1 text-xs text-slate-500">
                      Erklärt im Katalog:{" "}
                      {katalogFuerAnlass(s.id, a.id).map((l, i) => (
                        <span key={l.id}>
                          {i > 0 && ", "}
                          <Link prefetch={false} href={`/leistungen/${l.id}`} className="text-brand-700 hover:underline">{l.name}</Link>
                        </span>
                      ))}
                    </p>
                  )}
                  {/* Hauptoptionen, Kassenleistungen zuerst, sonst in Katalog-Reihenfolge. Zusätze, auch Kassenleistungen mit Bedingung, stehen
                      wie im Vorschlag als eigener Block darunter, darin Kassenleistungen zuerst. */}
                  {[false, true].map((z) => { const l = a.options.filter((o) => !!o.zusatz === z); return [...l.filter((o) => o.type === "kasse"), ...l.filter((o) => o.type !== "kasse")]; }).map((liste, bi) =>
                    liste.length === 0 ? null : (
                  <div key={bi}>
                  {bi === 1 && <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500" data-testid="zusatz-block">Zusätzlich möglich</p>}
                  <ul className="mt-3 space-y-3">
                    {liste.map((o) => (
                      <li key={o.id} className={`rounded-xl border p-3 ${o.type === "kasse" ? "border-salbei-300 bg-salbei-50" : "border-slate-200"}`}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-medium text-slate-900">{o.name}</span>
                          <span className="text-sm tabular-nums text-slate-700">
                            {o.type === "kasse" && dental && o.kasseAnteil == null && /Regelversorgung/.test(o.name)
                              ? `ca. ${euro(o.price)}, Kasse zahlt Festzuschuss`
                              : o.kostentraeger === "bg"
                              ? "Zahlt die Berufsgenossenschaft"
                              : o.type === "kasse"
                              ? o.kasseAbAlter
                                ? `Kasse ab ${o.kasseAbAlter} Jahren`
                                : o.zuzahlung
                                  ? "Kasse, mit Zuzahlung"
                                  : "Kassenleistung"
                              : o.ohneBetrag && o.price < 0.5
                                ? "Selbstzahler, Preis nennt die Praxis"
                              : o.kasseAnteil != null
                                ? `${dental ? "Eigenanteil" : "Aufzahlung"} ca. ${euro(o.price - o.kasseAnteil)}`
                                : `${dental ? "Privat" : "Selbstzahler"} ca. ${euro(o.price)}`}
                          </span>
                        </div>
                        {aufpreis[o.id] && (
                          <p className="mt-1 text-sm font-medium text-slate-800" data-testid="aufpreis">
                            {aufpreis[o.id]}
                          </p>
                        )}
                        {einordnung[o.id] && (
                          <p className="mt-1 text-sm text-slate-600" data-testid="einordnung">
                            {einordnung[o.id]}
                          </p>
                        )}
                        {o.benefits.length > 0 && <p className="mt-1 text-sm text-slate-600">{o.benefits.join(" · ")}</p>}
                        {o.kasseWenn && <p className="mt-1 text-sm text-salbei-800">Kasse zahlt: {o.kasseWenn}</p>}
                        {o.nutzen && (
                          <p className="mt-1 text-sm text-amber-800">
                            Zum Nutzen: {o.nutzen}
                            <NutzenQuelleLink quelle={o.nutzenQuelle} />
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                  </div>
                    ))}
                  {a.notes?.map((n) => (
                    <p key={n} className="mt-3 text-sm text-slate-600">
                      {n}
                    </p>
                  ))}
                </div>
                );
              })}
            </div>
          </section>

          <section id="automatisch" className="mt-14 grid scroll-mt-6 gap-5 lg:grid-cols-3">
            <div className="rounded-2xl bg-white p-5">
              <h2 className="font-display text-2xl text-slate-900">Was nach dem Gespräch entsteht</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                {dental && <li>Befund- und Behandlungsbericht mit erfassten Leistungen (BEMA/GOZ)</li>}
                <li>Patienteninformation mit Kosten je Option, zum Ausdrucken oder Mitgeben (Unterstützung für § 630c Abs. 3 BGB)</li>
                <li>Patienten-Link mit QR-Code, Rückmeldung an die Praxis</li>
                <li>
                  To-do:{" "}
                  {dental ? "Mehrkostenvereinbarung bzw. Heil- und Kostenplan vor der Behandlung" : therapie ? "Privatvereinbarung vor der Behandlung" : "schriftliche IGeL-Vereinbarung vor der Leistung"}
                </li>
                <li>Rechnung für den Eigenanteil auf dem Behandlungsweg des Patienten, Zahlung per GiroCode (Zusatzmodul, im Pilot noch aus)</li>
                {zuzahlungen.length > 0 && <li>To-do: gesetzliche Zuzahlung kassieren oder Befreiung prüfen</li>}
                <li>Digitaler Anamnesebogen, Warnhinweise beim Gespräch</li>
                <li>Gemessene Annahmequote statt Bauchgefühl (Zusatzmodul, im Pilot noch aus)</li>
                <li>
                  {dental
                    ? "Nutzt die Standardschnittstelle VDDS-media: Praxisprogramme, die sie anbieten, können Sorrida mit dem aktuellen Patienten öffnen. Getestet wird das im Pilot."
                    : therapie
                      ? "Läuft im Browser neben Ihrer Software, ohne Installation"
                      : "Nutzt die Standardschnittstelle GDT: Praxisprogramme, die sie anbieten, können Sorrida mit dem aktuellen Patienten öffnen. Getestet wird das im Pilot."}
                </li>
              </ul>
            </div>
            <div className="rounded-2xl bg-white p-5">
              <h2 className="font-display text-2xl text-slate-900">Regeln, an die Sorrida sich hält</h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                {zuzahlungen.length > 0 && (
                  <li data-testid="fach-zuzahlung">
                    <b>Zuzahlung nach § 61 SGB V:</b> gesetzliche Zuzahlung für Erwachsene, Kinder sind befreit.
                    {zuzahlungen.map((a) => (
                      <span key={a} className="mt-1 block">
                        {ZUZAHLUNG_NAME[a]}: {zuzahlungKurz(a)}.
                      </span>
                    ))}
                  </li>
                )}
                {dental ? (
                  <>
                    <li>
                      <b>Mehrkosten nach § 28 Abs. 2 SGB V:</b> Bei Füllungen zahlt die Kasse den Anteil der Kassenfüllung, der Rest ist Mehrkostenvereinbarung.
                    </li>
                    <li>
                      <b>Festzuschuss mit Bonus:</b> {festzuschussRegelText()}. Härtefall berücksichtigt. Maßgeblich ist das Datum der Bewilligung.
                    </li>
                  </>
                ) : therapie ? (
                  <li>
                    <b>Schriftlich vereinbart:</b> Selbstzahlerleistungen nach Ihrer Preisliste, vor der Leistung vereinbart.
                  </li>
                ) : (
                  <li>
                    <b>Schriftliche Vereinbarung</b> vor jeder Selbstzahlerleistung (§ 18 Abs. 8 BMV-Ä), Kosten nach GOÄ.
                  </li>
                )}
                <li>
                  <b>Kein Druck:</b> Gibt es eine Kassenleistung, ist sie vorausgewählt. Was hervorgehoben wird, klickt die Praxis an. Sorrida lädt zur Bedenkzeit ein.
                </li>
                <li>
                  <b>Nutzen nur mit Quelle:</b> Bei den Angeboten im Katalog, zu denen eine Bewertung des IGeL-Monitors des Medizinischen Dienstes hinterlegt ist, steht sie wörtlich mit Quelle beim Angebot.
                </li>
                <li>
                  <b>Kasse zuerst:</b> Wann die Kasse zahlt, steht bei der Leistung, wo es bekannt ist.
                </li>
              </ul>
            </div>
            <div className="flex flex-col rounded-2xl bg-brand-700 p-5 text-white">
              <h2 className="font-display text-2xl">Ein Preis, alles enthalten</h2>
              <p className="mt-2 text-sm text-white/85">
                {PRICE_SHORT}. Mit Behandlungsweg für Patienten, dazu Zahlungen und Analyse (Zusatzmodule, im Pilot noch aus). Ohne Zähler. {PILOT_KURZ}. Geplante Preise ab dem allgemeinen Start; zurzeit nehmen wir nur Pilotpraxen auf.
              </p>
              <a href="#pilot" className="mt-auto inline-block rounded-full bg-white px-4 py-2 text-center text-sm font-medium text-brand-700 hover:bg-brand-50" data-testid="preis-karte-pilot">
                Pilotplatz anfragen
              </a>
              <p className="mt-3 text-sm text-white/85">
                <Link prefetch={false} href={zweiterWeg.href} className="underline">
                  {zweiterWeg.text}
                </Link>
                {" · "}
                <Link prefetch={false} href="/#preise" className="underline">
                  Preise im Einzelnen
                </Link>
              </p>
            </div>
          </section>

          {/* Derselbe Weg zweimal, wie auf der Startseite, mit dem Personenwort des Fachs (Idee I-010, Stufe 3). */}
          <PapierVergleich person={personFuer(s.id).sg} />

          {/* Ziel des Inhaltsverzeichnisses ist die Überschrift im Baustein (id="entlastung"); hier keine zweite id. */}
          <Entlastung gruppe={dental ? "zahn" : therapie ? "therapie" : systemGruppe(s.id) === "arzt" ? "arzt" : "andere"} />

          <PilotProgram
            fach={s.id}
            kurz={s.kurz}
            therapie={therapie}
            dental={dental}
            gastzugang={gastzugangOffen()}
            teilenAdresse={`${websiteBasis()}/fachgebiete/${s.id}`}
          />

          <PraxisFaq therapie={therapie} dental={dental} />

          {ratgeberLinks.length > 0 && (
            <section className="mt-14" data-testid="fach-ratgeber">
              <h2 className="font-display mb-3 text-lg text-slate-900">Ratgeber für Ihr Team</h2>
              <ul className="grid gap-2 sm:grid-cols-2">
                {ratgeberLinks.map((r) => (
                  <li key={r.slug}>
                    <Link prefetch={false} href={`/ratgeber/${r.slug}`} className="block h-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 hover:border-brand-600 hover:text-brand-700">
                      {r.title}
                    </Link>
                  </li>
                ))}
              </ul>
              {(dental || bietetKasse(s.id)) && (
                <p className="mt-4 text-sm text-slate-700" data-testid="fach-aushang">
                  Zum Ausdrucken für Empfang und Wartezimmer:{" "}
                  <Link prefetch={false} href={dental ? "/ratgeber/festzuschuss-2027#aushang" : `/ratgeber/zuzahlungen-2027${therapie ? "" : "?aushang=arzt"}#aushang`} className="inline-flex min-h-[36px] items-center text-brand-700 underline">
                    Aushang „{dental ? "Festzuschuss" : "Zuzahlung"} ab 2027“ in sieben Sprachen
                  </Link>
                </p>
              )}
              <Link prefetch={false} href="/ratgeber" className="mt-3 inline-flex min-h-[36px] items-center text-sm text-brand-700 underline">
                Alle Ratgeber
              </Link>
            </section>
          )}

          <section className="mt-14">
            <h2 className="font-display mb-3 text-lg text-slate-900">Weitere Fachgebiete</h2>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {[...SPECIALTIES.slice(0, 3), DENTAL_SHOWCASE, ...SPECIALTIES.slice(3)].filter((x) => x.id !== s.id).map((x) => ({ id: x.id, kurz: x.kurz, href: `/fachgebiete/${x.id}` })).map((x) => (
                <li key={x.id}>
                  <Link prefetch={false} href={x.href} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 hover:border-brand-600 hover:text-brand-700">
                    <SpecialtyIcon id={x.id} className="h-4 w-4" />
                    {x.kurz}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <p className="mt-10 text-slate-700" data-testid="fach-schluss">
            Passt Sorrida zu Ihrer Praxis?{" "}
            <a href="#pilot" className="font-medium text-brand-700 underline">
              Pilotplatz anfragen
            </a>
            {" · "}
            <Link prefetch={false} href={zweiterWeg.href} className="font-medium text-brand-700 underline">
              {zweiterWeg.text}
            </Link>
          </p>
        </div>
      </div>
    </PublicShell>
  );
}
