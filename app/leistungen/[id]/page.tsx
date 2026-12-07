import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { PublicShell } from "@/components/PublicShell";
import { RATGEBER_LINK, rechnerFuer } from "@/lib/leistungRechner";
import { INV_LABEL, KT_LABEL, LEISTUNGEN, kostenHinweis, leistung, slugBereich, vorherNachherErlaubt } from "@/lib/leistungskatalog";

export async function generateMetadata(props: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const params = await props.params;
  const l = leistung(params.id);
  if (!l) return {};
  return { title: `${l.name} (${l.fachbegriff}) – Sorrida`, description: `${l.beschreibung} ${kostenHinweis(l)}` };
}

const HWG_TEXT = {
  ja: "Vorher-Nachher-Bilder dürfen für diese Leistung nicht gezeigt werden (§ 11 HWG, BGH I ZR 170/24). Sorrida blendet sie aus.",
  prüfen: "Vorher-Nachher-Bilder nur nach Prüfung und Freigabe durch einen Admin der Praxis.",
  nein: "Keine Einschränkung für Vorher-Nachher-Bilder aus dem Katalog.",
} as const;

export default async function LeistungPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const l = leistung(params.id);
  if (!l) notFound();
  // Gebührenordnung und HWG-Status nur für angemeldete Admins, nicht für Endkunden.
  const session = await getServerSession(authOptions).catch(() => null);
  const admin = session?.user.role === "admin";
  const verwandt = LEISTUNGEN.filter((x) => x.kategorie === l.kategorie && x.bereich === l.bereich && x.id !== l.id).slice(0, 6);
  const angaben: [string, string][] = [
    ["Wer behandelt", l.behandler],
    ["Wer bezahlt", `${kostenHinweis(l)}`],
    ["Eingriff", INV_LABEL[l.invasivitaet]],
    ["Ausfallzeit", l.ausfallzeit === "keine" ? "keine" : `${l.ausfallzeit} (grobe Orientierung, im Einzelfall verschieden)`],
  ];

  return (
    <PublicShell>
      <article data-testid="leistung-detail">
        <div className="d-satz pb-16 pt-12 lg:pt-16">
          <div className="d-text">
            <nav className="d-f" aria-label="Brotkrumen">
              <Link href="/leistungen" className="j-link">Leistungen</Link> →{" "}
              <Link href={`/leistungen?bereich=${slugBereich(l.bereich)}`} className="j-link">{l.bereich}</Link> → {l.kategorie}
            </nav>
            <h1 className="d-t1 mt-6">{l.name}</h1>
            <p className="d-f mt-2">{l.fachbegriff}</p>
            <p className="d-t3 mt-6">{l.beschreibung}</p>
          </div>
          <aside className="d-rand space-y-4">
            <p className="d-notiz">
              <b>Kostenträger.</b> {KT_LABEL[l.kostentraeger_code]}. {l.kostentraeger}
            </p>
          </aside>
        </div>

        <section className="d-teil" aria-labelledby="angaben">
          <div className="d-satz">
            <div className="d-text">
              <h2 id="angaben" className="d-t2 mb-4">Auf einen Blick</h2>
              <dl className="border-t border-tinte">
                {angaben.map(([k, v]) => (
                  <div key={k} className="grid gap-1 border-b border-linie py-4 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6">
                    <dt className="d-k text-tinte-2">{k}</dt>
                    <dd className="d-k" data-testid={k === "Wer bezahlt" ? "kosten" : undefined}>{v}</dd>
                  </div>
                ))}
              </dl>
              {l.hinweis && <p className="d-k mt-6 border-l border-brand-700 pl-4">Hinweis: {l.hinweis}</p>}
              {l.synonyme.length > 0 && <p className="d-f mt-6">Auch gesucht als: {l.synonyme.join(", ")}</p>}
              {admin && (
                <div className="d-k mt-6 space-y-1 border-l border-brand-700 pl-4" data-testid="nur-admin">
                  <p className="font-semibold text-brand-700">Nur für Admins sichtbar</p>
                  <p>Gebührenordnung: {l.gebuehrenordnung}</p>
                  <p>{HWG_TEXT[l.hwg_vorher_nachher]}</p>
                  <p className="text-tinte-2">Galerie erlaubt ohne Freigabe: {vorherNachherErlaubt(l) ? "ja" : "nein"}</p>
                </div>
              )}
              <p className="d-f mt-6">
                Allgemeine Information, ersetzt keine Beratung. Ob und wie behandelt wird und was es kostet, klärt Ihre Praxis mit Ihnen. Sorrida
                behandelt nicht und vermittelt keine Behandlungen. Die Texte beschreiben Leistungen allgemein und versprechen keinen
                Behandlungserfolg.
              </p>
            </div>
          </div>
        </section>
      </article>

      {/* Selbst nachrechnen: nur Links zu den Rechnern und zum Ratgeber, keine Preisangaben auf dieser Seite. */}
      <section className="d-teil" aria-labelledby="nachrechnen" data-testid="selbst-nachrechnen">
        <div className="d-satz">
          <div className="d-text">
            <h2 id="nachrechnen" className="d-t2 mb-4">Selbst nachrechnen</h2>
            <p className="d-g">Die Rechner arbeiten mit Ihren eigenen Zahlen im Browser. Was eine Behandlung bei Ihnen kostet, sagt Ihnen Ihre Praxis.</p>
            <ul className="mt-6 border-t border-tinte">
              {[...rechnerFuer(l), RATGEBER_LINK].map((r) => (
                <li key={r.href} className="border-b border-linie">
                  <Link href={r.href} className="group block py-4" data-testid={`nachrechnen-${r.href.split("/").pop()}`}>
                    <span className="d-g block font-semibold text-tinte group-hover:text-brand-700">{r.titel}</span>
                    <span className="d-f block">{r.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {verwandt.length > 0 && (
        <section className="d-teil" aria-labelledby="verwandt">
          <div className="d-satz">
            <div className="d-text">
              <h2 id="verwandt" className="d-t2 mb-4">Ebenfalls unter „{l.kategorie}“</h2>
              <ul className="d-k border-t border-linie">
                {verwandt.map((v) => (
                  <li key={v.id} className="border-b border-linie">
                    <Link href={`/leistungen/${v.id}`} className="j-link inline-flex min-h-[44px] items-center">
                      {v.name}
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="d-k mt-6">
                <Link href="/leistungen" className="j-link font-semibold text-brand-700">
                  Alle Leistungen von A bis Z
                </Link>
              </p>
            </div>
          </div>
        </section>
      )}
    </PublicShell>
  );
}
