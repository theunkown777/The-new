import Link from "next/link";
import { Pfeil } from "@/components/website/Pfeil";
import { PublicShell } from "@/components/PublicShell";
import { Teil } from "@/components/website/Teil";

export const RECHNER: { slug: string; titel: string; kurz: string; fuer: string }[] = [
  { slug: "zuzahlung-2027", titel: "Zuzahlung ab 2027", kurz: "Heilmittel, Hilfsmittel und Arzneimittel: Was Sie bis Ende 2026 zuzahlen und was ab dem 1. Januar 2027 gilt. Mit Belastungsgrenze.", fuer: "alle gesetzlich Versicherten" },
  { slug: "eigenanteil-zahnersatz", titel: "Eigenanteil bei Zahnersatz 2026 und 2027", kurz: "Krone, Teilkrone oder Brücke: Festzuschuss der Kasse und Ihr Eigenanteil, je nachdem, wann die Kasse den Plan bewilligt.", fuer: "gesetzlich Versicherte mit Heil- und Kostenplan" },
  { slug: "goae-rechnung", titel: "Rechnung nach GOÄ oder GOZ nachrechnen", kurz: "Punktzahl und Faktor eingeben: So entsteht der Betrag einer Position, und ab wann eine Begründung in der Rechnung stehen muss.", fuer: "Privatversicherte und Selbstzahler" },
];

/**
 * Rahmen für die öffentlichen Rechner im Satz „Das Blatt“: Titel, Rechner in der Textspalte, Quellen in der Randspalte,
 * klarer Hinweis, was der Rechner nicht ist, und für Praxen ein Textlink zur Vorschau.
 */
export function RechnerSeite({ slug, quellen, children }: { slug: string; quellen: [string, string][]; children: React.ReactNode }) {
  const r = RECHNER.find((x) => x.slug === slug)!;
  const jsonLd = { "@context": "https://schema.org", "@type": "WebApplication", name: r.titel, description: r.kurz, applicationCategory: "FinanceApplication", operatingSystem: "Web", inLanguage: "de-DE", offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" } };
  return (
    <PublicShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="d-satz pb-16 pt-12 lg:pt-16">
        <div className="d-text">
          <Link prefetch={false} href="/rechner" className="j-link d-k inline-flex min-h-[44px] items-center text-tinte-2">
            ← Alle Rechner
          </Link>
          <h1 className="d-t1 mt-6">{r.titel}</h1>
          <p className="d-f mt-2">Für {r.fuer} · Stand 15.11.2026</p>
          <p className="d-t3 mt-6">{r.kurz}</p>
        </div>
      </div>
      <section className="d-teil" aria-label="Rechner">
        <div className="d-satz">
          <div className="d-text">
            {children}
            <p className="d-k mt-12 border-l border-linie-stark pl-4 text-tinte-2" data-testid="rechner-hinweis">
              Unverbindliche Orientierung nach den gesetzlichen Regeln. Der Rechner kennt Ihren Fall nicht und ersetzt weder den Kostenplan Ihrer Praxis noch die Auskunft Ihrer Krankenkasse oder Versicherung.
              Ihre Eingaben bleiben in Ihrem Browser; es wird nichts gespeichert oder übertragen.
            </p>
          </div>
          <aside className="d-rand" aria-labelledby="quellen">
            <h2 id="quellen" className="d-k font-semibold">
              Quellen
            </h2>
            <ul className="d-k mt-2 border-t border-linie">
              {quellen.map(([t, u]) => (
                <li key={u} className="border-b border-linie">
                  <a href={u} rel="noopener noreferrer" target="_blank" className="j-link inline-flex min-h-[44px] items-center py-2 text-tinte-2">
                    {t}
                  </a>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </section>
      <Teil titel="Für Praxen">
        <div className="d-text">
          <p className="d-g">Sorrida stellt diese Beträge für jeden Patienten zusammen: Kassenleistung zuerst, daneben die weiteren Leistungen der Praxis mit Eigenanteil, zum Lesen zu Hause.</p>
          <p className="d-k mt-4">
            <Link prefetch={false} href="/vorschau" className="j-link inline-flex min-h-[44px] items-center font-semibold text-brand-700">
              So sieht es aus: Vorschau ansehen<Pfeil />
            </Link>
          </p>
        </div>
      </Teil>
    </PublicShell>
  );
}
