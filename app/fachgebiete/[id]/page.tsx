import type { Metadata } from "next";
import Link from "next/link";
import { PILOT_KURZ, PRICE_SHORT, pilotZiel } from "@/lib/pricing";
import { notFound } from "next/navigation";
import { SPECIALTIES, isTherapie } from "@/lib/specialties";
import { PublicShell } from "@/components/PublicShell";
import { Entlastung } from "@/components/Entlastung";
import { systemGruppe } from "@/lib/fachprofile";
import { PraxisFaq } from "@/components/PraxisFaq";
import { NutzenQuelleLink } from "@/components/NutzenQuelleLink";
import { quellenListe } from "@/lib/nutzenQuelle";
import { DENTAL_SHOWCASE } from "@/lib/dentalShowcase";
import { festzuschussRegelText, heilmittelPauschale, hilfsmittelZuzahlungText } from "@/lib/proposals";
import { bereicheFuerFach, katalogFuerAnlass, slugBereich } from "@/lib/leistungskatalog";
import { leistungenJeFach } from "@/lib/amtlich/zaehlung";
import { ratgeberFuerFach } from "@/lib/ratgeber";
import { gastzugangOffen } from "@/lib/vorschau";
import { Beispielblatt } from "@/components/website/Beispielblatt";
import { Begriffnotiz, Rand } from "@/components/website/Randnotiz";
import { Seitenkopf } from "@/components/website/Seitenkopf";
import { SoBeginnenSie } from "@/components/website/SoBeginnenSie";
import { Teil } from "@/components/website/Teil";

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
  // Titel höchstens 70 Zeichen, damit er in Suchergebnissen nicht abbricht (längstes Kurzwort: 27 Zeichen).
  return { title: `${s.kurz}: Kosteninformation, Kasse zuerst | Sorrida`, description: `${s.marketing.problem} ${s.marketing.beispiel}`, alternates: { canonical: `/fachgebiete/${params.id}` } };
}

// Geschütztes Leerzeichen vor €: Der Betrag bricht nicht vom Zeichen ab.
const euro = (n: number) => (n ? `${n.toLocaleString("de-DE")}\u00a0€` : "–");

export default async function SpecialtyPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const s = fach(params.id);
  if (!s) notFound();
  const amtlich = await leistungenJeFach(s.id);
  const therapie = isTherapie(s);
  const dental = s.id === "zahn";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: `Sorrida für ${s.name}`,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: "de-DE",
    description: s.marketing.headline,
  };
  const zz = new Set(s.anlaesse.flatMap((a) => a.options.map((o) => o.zuzahlung)).filter(Boolean));
  const zuzahlungText = zz.has("hilfsmittel")
    ? hilfsmittelZuzahlungText()
    : zz.size
      ? `10 % plus ${heilmittelPauschale()} € je Verordnung`
      : null;
  const anzahl = s.anlaesse.reduce((n, a) => n + a.options.length, 0);
  // Höchstens drei Anlässe mit voller Tabelle; die übrigen nur mit Namen. So bleibt die Seite kurz.
  const anlaesseVoll = s.anlaesse.slice(0, 3);
  const anlaesseWeitere = s.anlaesse.slice(3);
  // Die Regel „Nutzen nur mit Quelle“ steht nur, wenn im Fach wirklich eine Bewertung mit Quelle hinterlegt ist.
  const mitKasseWenn = s.anlaesse.some((a) => a.options.some((o) => !!o.kasseWenn));
  const mitQuelle = s.anlaesse.some((a) => a.options.some((o) => quellenListe(o.nutzenQuelle).length > 0));
  // Vorspann ohne doppelten Punkt: Manche Leitsätze enden schon mit einem Satzzeichen.
  const h = s.marketing.headline;
  const vorspann = /[.!?]$/.test(h) ? h : `${h}.`;
  // Ratgeber-Artikel, die zum Fach passen (lib/ratgeber.ts); Versorger gehören zu keiner Ratgeber-Gruppe. Höchstens zwei.
  const ratgeberLinks = ratgeberFuerFach(s.id, dental ? "zahn" : s.gruppe === "versorgung" ? null : therapie ? "therapie" : "arzt", 2);
  // Demo-Praxis nur, solange der Gastzugang offen ist; sonst die Vorschau mit demselben Fach (Spezifikation 8.1).
  const gast = gastzugangOffen();
  const nav: [string, string][] = [
    ["#beispiel", "So sieht es Ihr Patient"],
    ["#anlaesse", "Anlässe"],
    ["#regeln", "Regeln"],
    ["#entlastung", "Was Ihr Team abgibt"],
    ["#faq", "Fragen"],
    ["#start", "So beginnen Sie"],
  ];
  // Regeln in Ihrem Fach: Leitwort, Satz, Paragraf in Klammern. Höchstens fünf; „Kein Druck“ fällt als Erstes weg.
  const regeln: { id: string; inhalt: React.ReactNode; paragraf?: string }[] = [
    // Nur ein Teil der Leistungen hat den Hinweis, wann die Kasse doch zahlt (Feld kasseWenn): darum „wo bekannt“.
    { id: "kasse", inhalt: <><b>Kasse zuerst:</b> Gibt es eine Kassenleistung, steht sie oben.{mitKasseWenn ? " Wo bekannt, steht bei der Leistung, wann die Kasse doch zahlt." : ""}</> },
    ...(zuzahlungText
      ? [{ id: "zuzahlung", inhalt: <><b>Zuzahlung:</b> gesetzliche Zuzahlung für Erwachsene ({zuzahlungText}), Kinder sind befreit.</>, paragraf: "§ 61 SGB V" }]
      : []),
    ...(dental
      ? [
          { id: "mehrkosten", inhalt: <><b>Mehrkosten:</b> Bei Füllungen zahlt die Kasse den Anteil der Kassenfüllung, der Rest ist Mehrkostenvereinbarung.</>, paragraf: "§ 28 Abs. 2 SGB V" },
          { id: "festzuschuss", inhalt: <><b>Festzuschuss mit Bonus:</b> {festzuschussRegelText()}. Härtefall berücksichtigt. Maßgeblich ist das Datum der Bewilligung.</> },
        ]
      : therapie
        ? [{ id: "vereinbarung", inhalt: <><b>Schriftlich vereinbart:</b> Selbstzahlerleistungen nach Ihrer Preisliste, vor der Leistung vereinbart.</> }]
        : s.id === "psych"
          ? [{ id: "vereinbarung", inhalt: <><b>Schriftliche Vereinbarung:</b> vor jeder Selbstzahlerleistung, Kosten nach GOÄ, in der psychologischen Psychotherapie nach GOP.</>, paragraf: "§ 18 Abs. 8 BMV-Ä" }]
          : [{ id: "vereinbarung", inhalt: <><b>Schriftliche Vereinbarung:</b> vor jeder Selbstzahlerleistung, Kosten nach GOÄ.</>, paragraf: "§ 18 Abs. 8 BMV-Ä" }]),
    ...(mitQuelle
      ? [
          {
            id: "nutzen",
            inhalt: <><b>Nutzen nur mit Quelle:</b> Bei den Angeboten im Katalog, zu denen eine Bewertung des IGeL-Monitors des Medizinischen Dienstes hinterlegt ist, steht sie wörtlich mit Quelle beim Angebot.</>,
          },
        ]
      : []),
    { id: "druck", inhalt: <><b>Kein Druck:</b> Gibt es eine Kassenleistung, ist sie vorausgewählt. Was hervorgehoben wird, klickt die Praxis an. Sorrida lädt zur Bedenkzeit ein.</> },
  ].slice(0, 5);

  return (
    <PublicShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Seitenkopf
        titel={s.name}
        vorspann={vorspann}
        satz={s.marketing.problem}
        inhalt={nav}
        inhaltTestid="fach-aside"
        aktionen={
          <>
            <Link prefetch={false} href={`/vorschau?fach=${s.id}`} className="j-knopf j-knopf-voll">
              Vorschau für dieses Fach
            </Link>
            <Link prefetch={false} href={pilotZiel(s.id)} className="j-link d-k inline-flex min-h-[44px] items-center font-semibold text-brand-700">
              Pilotplatz anfragen
            </Link>
            <Link prefetch={false} href="/#fach" className="j-link d-k inline-flex min-h-[44px] items-center">
              Anderes Fach wählen
            </Link>
          </>
        }
      />

      <Teil id="beispiel" nr={1} titel="So sieht es Ihr Patient">
        <p className="d-g d-text">Nach dem Gespräch bekommt Ihr Patient eine Kosteninformation wie diese. Was die Kasse zahlt, steht oben.</p>
        <Beispielblatt fach={s.id} max={4} />
        <p className="d-k d-text mt-6">
          <Link prefetch={false} href={gast ? `/demo?fach=${s.id}` : `/vorschau?fach=${s.id}`} className="j-link inline-flex min-h-[44px] items-center">
            {gast ? "Demo-Praxis für dieses Fach öffnen" : "In der Vorschau selbst ausprobieren"}
          </Link>
        </p>
      </Teil>

      <Teil id="anlaesse" nr={2} titel="Anlässe in Ihrem Fach">
        <div className="d-text">
          <p className="d-g" data-testid="fach-leistungen">
            Für Ihr Fach sind {(amtlich ? amtlich.gesamt : anzahl).toLocaleString("de-DE")} Leistungen hinterlegt.
          </p>
          {amtlich && amtlich.gesamt > 0 && (
            <p className="d-f mt-2" data-testid="fach-leistungen-teile">
              Amtlich, bundesweit: {amtlich.teile.map((t) => `${t.name} ${t.anzahl.toLocaleString("de-DE")}`).join(" · ")}
              {amtlich.regional > 0 ? ", dazu die regionalen Ziffern Ihrer KV" : ""}. Für angemeldete Praxen in Sorrida auswählbar.
            </p>
          )}
          {dental ? (
            <p className="d-k mt-6">
              Auszug: Im Programm wählen Sie den Befund je Zahn am Zahnschema. Das Regelwerk deckt Füllung, Endo, Zahnersatz, Prophylaxe und PAR ab,
              mit Festzuschuss-Sätzen 2026 und 2027.
            </p>
          ) : (
            <p className="d-k mt-6 border-l-2 border-amber-700 pl-4 text-amber-800">
              Entwurf: Die Regeln für dieses Fach stammen aus öffentlichen Quellen. Pilotpraxen des Fachs lesen sie gegen. Bitte prüfen Sie die Angaben für Ihre Praxis.
            </p>
          )}
          {bereicheFuerFach(s.id).length > 0 && (
            // Am Handy mehr Zeilenabstand: viele kurze Links im Satz, so trifft der Finger nicht den Nachbarn.
            <p className="d-k mt-4 max-sm:leading-8" data-testid="katalog-link">
              Für Ihre Patientinnen und Patienten erklärt:{" "}
              {bereicheFuerFach(s.id).map((b, i) => (
                <span key={b}>
                  {i > 0 && ", "}
                  <Link prefetch={false} href={`/leistungen?bereich=${slugBereich(b)}`} className="j-link">
                    {b}
                  </Link>
                </span>
              ))}{" "}
              im Leistungskatalog A–Z.
            </p>
          )}
          {anlaesseVoll.map((a) => (
            <div key={a.id} className="mt-12">
              <h3 className="d-g font-semibold">
                {a.label}
                {/* Eigene Zeile unter dem Titel: So rückt sie nach einem Umbruch nicht ein. */}
                {a.nurAufWunsch && (
                  <>
                    {" "}
                    <span className="d-f block font-normal">nur auf Wunsch des Patienten</span>
                  </>
                )}
              </h3>
              <p className="d-f mt-1">{a.bereich}</p>
              {katalogFuerAnlass(s.id, a.id).length > 0 && (
                <p className="d-f mt-1 max-sm:leading-8">
                  Erklärt im Katalog:{" "}
                  {katalogFuerAnlass(s.id, a.id).map((l, i) => (
                    <span key={l.id}>
                      {i > 0 && ", "}
                      <Link prefetch={false} href={`/leistungen/${l.id}`} className="j-link">{l.name}</Link>
                    </span>
                  ))}
                </p>
              )}
              <table className="d-tabelle mt-4">
                <caption className="sr-only">{a.label}: Leistungen und wer sie zahlt</caption>
                <thead>
                  <tr>
                    <th scope="col">Leistung</th>
                    <th scope="col" className="betrag w-[13rem]">Wer zahlt</th>
                  </tr>
                </thead>
                <tbody>
                  {/* Kassenleistungen zuerst, sonst in der Reihenfolge des Katalogs. */}
                  {[...a.options.filter((o) => o.type === "kasse"), ...a.options.filter((o) => o.type !== "kasse")].map((o) => (
                    <tr key={o.id}>
                      <td className={o.type === "kasse" ? "d-kasse" : undefined}>
                        <span className="font-semibold">{o.name}</span>
                        {o.benefits.length > 0 && <span className="d-f mt-1 block">{o.benefits.join(" · ")}</span>}
                        {o.kasseWenn && <span className="d-f mt-1 block">Kasse zahlt: {o.kasseWenn}</span>}
                        {o.nutzen && (
                          <span className="d-f mt-1 block">
                            Zum Nutzen: {o.nutzen}
                            <NutzenQuelleLink quelle={o.nutzenQuelle} />
                          </span>
                        )}
                      </td>
                      <td data-kopf="Wer zahlt" className={`betrag !whitespace-normal ${o.type === "kasse" ? "text-salbei-600" : ""}`}>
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
                          : o.kasseAnteil != null
                            ? `Aufzahlung ca. ${euro(o.price - o.kasseAnteil)}`
                            : `${dental ? "Privat" : "Selbstzahler"} ca. ${euro(o.price)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {a.notes?.map((n) => (
                <p key={n} className="d-f mt-4">
                  {n}
                </p>
              ))}
            </div>
          ))}
          {anlaesseWeitere.length > 0 && (
            // Die Vorschau zeigt je Fach nur zwei Anlässe (lib/vorschauDemo.ts); darum führt der Link zum Leistungskatalog.
            <p className="d-k mt-12" data-testid="fach-weitere-anlaesse">
              Weitere Anlässe: {anlaesseWeitere.map((a) => a.label).join(", ")}.{" "}
              <Link prefetch={false} href="/leistungen" className="j-link inline-flex min-h-[44px] items-center">
                Leistungen von A bis Z
              </Link>
            </p>
          )}
        </div>
      </Teil>

      <Teil id="regeln" nr={3} titel="Regeln in Ihrem Fach">
        <ul className="d-g d-text space-y-4 [&_b]:font-semibold">
          {regeln.map((r) => (
            <li key={r.id}>
              {r.inhalt}
              {r.paragraf && <> <span className="d-f whitespace-nowrap">({r.paragraf})</span></>}
            </li>
          ))}
        </ul>
      </Teil>

      {/* Teil 4 mit dem Anker #entlastung steht im Baustein; hier keine zweite id. */}
      <Entlastung gruppe={dental ? "zahn" : therapie ? "therapie" : systemGruppe(s.id) === "arzt" ? "arzt" : "andere"} />

      <Teil id="faq" nr={5} titel="Fragen">
        <div className="d-text">
          <PraxisFaq therapie={therapie} dental={dental} max={3} />
        </div>
        <Rand>
          <Begriffnotiz wort="630c" />
        </Rand>
      </Teil>

      <Teil id="start" nr={6} titel="So beginnen Sie">
        <p className="d-k d-text mb-6">
          Geplanter Preis ab dem allgemeinen Start: {PRICE_SHORT}. {PILOT_KURZ}.{" "}
          <Link prefetch={false} href="/#preise" className="j-link">
            Preise im Überblick
          </Link>
        </p>
        <SoBeginnenSie fach={s.id} />
        {ratgeberLinks.length > 0 && (
          <div className="d-k d-text mt-12" data-testid="fach-ratgeber">
            <p>Mehr im Ratgeber:</p>
            {/* Haarlinie je Eintrag: Brechen die Titel am Handy um, sieht man, wo ein Link endet. */}
            <ul className="mt-2 border-t border-linie">
              {ratgeberLinks.map((r) => (
                <li key={r.slug} className="border-b border-linie py-1">
                  <Link prefetch={false} href={`/ratgeber/${r.slug}`} className="j-link inline-flex min-h-[44px] items-center">
                    {r.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Teil>
    </PublicShell>
  );
}
