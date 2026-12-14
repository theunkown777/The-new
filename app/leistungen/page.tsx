import type { Metadata } from "next";
import Link from "next/link";
import { Pfeil } from "@/components/website/Pfeil";
import { redirect } from "next/navigation";
import { PublicShell } from "@/components/PublicShell";
import { Seitenkopf } from "@/components/website/Seitenkopf";
import { leistungssucheOhneHandelsnamen } from "@/lib/handelsnamen";
import {
  AUSFALLZEITEN,
  BEREICHE,
  INV_LABEL,
  KATALOG,
  KT_LABEL,
  bereichAusSlug,
  filtern,
  navigation,
  slugBereich,
  suchen,
  type KostentraegerCode,
  type Leistung,
  LEISTUNGEN,
} from "@/lib/leistungskatalog";

type SP = { q?: string; bereich?: string; kt?: string; inv?: string; ausfall?: string; ws?: string };

// Suchergebnisse und Filter gehören nicht in Suchmaschinen: Eine Suche nach einem Handelsnamen wäre sonst eine eigene Seite
// mit dem Handelsnamen über der Ergebnisliste (§ 10 Abs. 1 HWG). Die Seite selbst und die Bereiche bleiben auffindbar.
export async function generateMetadata(props: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await props.searchParams;
  const suche = !!(sp.q || sp.kt || sp.inv || sp.ausfall);
  return {
    title: "Leistungen von A bis Z – Sorrida",
    description: "Behandlungen und Untersuchungen in Laiensprache: was dahinter steckt, wer sie macht und wer sie bezahlt.",
    ...(suche
      ? { robots: { index: false, follow: true } }
      : { alternates: { canonical: sp.bereich && bereichAusSlug(sp.bereich) ? `/leistungen?bereich=${slugBereich(bereichAusSlug(sp.bereich)!)}` : "/leistungen" } }),
  };
}

// Ein Eintrag im Register: Name, Fachbegriff, darunter in Schriftstufe F, wer bezahlt, wie groß der Eingriff ist und die Ausfallzeit.
// Haarlinie darunter, keine Karte, keine Farbe (Salbei steht nur an Kassenzeilen im Blatt).
function Karte({ l }: { l: Leistung }) {
  return (
    <li className="border-b border-linie">
      <Link href={`/leistungen/${l.id}`} className="group block py-4" data-testid="leistung-karte">
        <span className="d-g block font-semibold text-tinte group-hover:text-brand-700">{l.name}</span>
        <span className="d-f block">{l.fachbegriff}</span>
        <span className="d-f mt-1 block">
          {KT_LABEL[l.kostentraeger_code]} · {INV_LABEL[l.invasivitaet]}
          {l.ausfallzeit !== "keine" && ` · Ausfall ${l.ausfallzeit}`}
        </span>
      </Link>
    </li>
  );
}

/** Liste von Einträgen: ab 640 px zwei, ab 1024 px drei Spalten, Tabellenlinie oben. */
const LISTE = "grid border-t border-tinte sm:grid-cols-2 sm:gap-x-12 lg:grid-cols-3";

export default async function LeistungenPage(props: { searchParams: Promise<SP> }) {
  const searchParams = await props.searchParams;
  const q = (searchParams.q ?? "").slice(0, 80);
  // Handelsname eines verschreibungspflichtigen Arzneimittels: Suche mit dem Wirkstoff, auch in der Adresse. Die Weiterleitung
  // macht schon proxy.ts; hier nur zur Sicherheit, falls die Seite ohne Proxy aufgerufen wird.
  const ohne = leistungssucheOhneHandelsnamen(new URLSearchParams(Object.entries(searchParams).filter((e): e is [string, string] => typeof e[1] === "string")));
  if (ohne) redirect(`/leistungen?${ohne}`);
  const bereich = searchParams.bereich ? bereichAusSlug(searchParams.bereich) : null;
  const kt = (Object.keys(KT_LABEL) as KostentraegerCode[]).find((k) => k === searchParams.kt) ?? null;
  const inv = (Object.keys(INV_LABEL) as Leistung["invasivitaet"][]).find((k) => k === searchParams.inv) ?? null;
  const ausfall = AUSFALLZEITEN.find((a) => a === searchParams.ausfall) ?? null;
  const filter = { bereich, kt, inv, ausfall };
  const aktiv = !!(q || kt || inv || ausfall);
  const treffer = q ? suchen(q, filter, 100) : filtern(LEISTUNGEN, filter);
  const bereiche = navigation();

  return (
    <PublicShell>
      <Seitenkopf
        titel="Leistungen von A bis Z"
        vorspann={`${KATALOG.meta.anzahl} Behandlungen und Untersuchungen in ${BEREICHE.length} Bereichen, von der Hausarztmedizin über Fachärzte, Zahnmedizin und Therapie bis zur Pflege, in einfachen Worten: was dahinter steckt, wer sie macht und wer sie bezahlt.`}
        satz="Kosten und Kassenleistung richten sich nach dem Einzelfall. Sorrida behandelt nicht und vermittelt keine Behandlungen. Die Texte beschreiben Leistungen allgemein und versprechen keinen Behandlungserfolg."
      />

      <section className="pb-16" aria-label="Suchen und filtern">
        <form action="/leistungen" className="max-w-[40rem]" role="search" data-testid="leistung-suche">
          <label className="label" htmlFor="leistung-q">
            Leistung suchen
          </label>
          <div className="flex flex-col gap-4 sm:flex-row">
            <input id="leistung-q" name="q" defaultValue={q} placeholder="z. B. Hautkrebs-Screening, Kreuzbandriss, Krankengymnastik" className="input flex-1" />
            <button className="j-knopf j-knopf-linie">Suchen</button>
          </div>
          <div className="mt-6 grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="leistung-bereich">
                Bereich
              </label>
              <select id="leistung-bereich" name="bereich" defaultValue={searchParams.bereich ?? ""} className="input">
                <option value="">Alle Bereiche</option>
                {BEREICHE.map((b) => (
                  <option key={b} value={slugBereich(b)}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="leistung-kt">
                Wer bezahlt
              </label>
              <select id="leistung-kt" name="kt" defaultValue={kt ?? ""} className="input">
                <option value="">alle</option>
                {(Object.keys(KT_LABEL) as KostentraegerCode[]).map((k) => (
                  <option key={k} value={k}>
                    {KT_LABEL[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="leistung-inv">
                Eingriff
              </label>
              <select id="leistung-inv" name="inv" defaultValue={inv ?? ""} className="input">
                <option value="">alle</option>
                {(Object.keys(INV_LABEL) as Leistung["invasivitaet"][]).map((k) => (
                  <option key={k} value={k}>
                    {INV_LABEL[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="leistung-ausfall">
                Ausfallzeit
              </label>
              <select id="leistung-ausfall" name="ausfall" defaultValue={ausfall ?? ""} className="input">
                <option value="">alle</option>
                {AUSFALLZEITEN.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {(aktiv || bereich) && (
            <p className="d-k mt-4">
              <Link href="/leistungen" className="j-link inline-flex min-h-[44px] items-center">
                Suche und Filter zurücksetzen
              </Link>
            </p>
          )}
        </form>
      </section>

      {aktiv ? (
        <section className="d-teil" aria-live="polite">
          <h2 className="d-t2" data-testid="trefferzahl">
            {treffer.length === 0 ? "Keine passende Leistung gefunden." : `${treffer.length} ${treffer.length === 1 ? "Leistung" : "Leistungen"}`}
            {q && ` zu „${q}“`}
            {bereich && ` in ${bereich}`}
          </h2>
          {q && searchParams.ws === "1" && (
            <p className="d-f mt-2" data-testid="suche-wirkstoff">
              Gesucht wird mit dem Wirkstoff, nicht mit dem Handelsnamen.
            </p>
          )}
          {treffer.length === 0 && <p className="d-g mt-4">Tipp: ein anderes Wort versuchen, etwa den Körperteil oder die Beschwerde.</p>}
          {treffer.length > 0 && (
            <ul className={`mt-6 ${LISTE}`}>
              {treffer.map((l) => (
                <Karte key={l.id} l={l} />
              ))}
            </ul>
          )}
        </section>
      ) : bereich ? (
        <section className="d-teil" data-testid="bereich-ansicht" aria-labelledby="bereich-titel">
          <p className="d-k">
            <Link href="/leistungen" className="j-link">
              Alle Bereiche
            </Link>{" "}
            <span className="text-tinte-2">› {bereich}</span>
          </p>
          <h2 id="bereich-titel" className="d-t2 mt-4">
            {bereich}
          </h2>
          {bereiche
            .find((b) => b.bereich === bereich)!
            .kategorien.map((k) => (
              <div key={k.kategorie} className="mt-12">
                <h3 className="d-g font-semibold">{k.kategorie}</h3>
                <ul className={`mt-2 ${LISTE}`}>
                  {k.leistungen.map((l) => (
                    <Karte key={l.id} l={l} />
                  ))}
                </ul>
              </div>
            ))}
        </section>
      ) : (
        <section className="d-teil" aria-labelledby="bereiche">
          <h2 id="bereiche" className="d-t2">
            Nach Bereich
          </h2>
          <ul className={`mt-6 ${LISTE}`} data-testid="bereiche">
            {bereiche.map((b) => (
              <li key={b.bereich} className="border-b border-linie">
                <Link href={`/leistungen?bereich=${slugBereich(b.bereich)}`} className="group block py-4">
                  <span className="d-g block font-semibold text-tinte group-hover:text-brand-700">{b.bereich}</span>
                  <span className="d-f mt-1 block">
                    {b.kategorien.reduce((n, k) => n + k.leistungen.length, 0)} Leistungen · {b.kategorien.map((k) => k.kategorie).join(", ")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="d-teil" aria-label="Nächster Schritt">
        <p className="d-k max-w-[40rem]">
          Für Praxen: Wie Sorrida die Kosten für Ihre Patienten zusammenstellt, zeigt die{" "}
          <Link href="/vorschau" className="j-link font-semibold text-brand-700">
            Vorschau<Pfeil />
          </Link>
        </p>
      </section>
    </PublicShell>
  );
}
