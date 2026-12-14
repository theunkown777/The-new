import type { Metadata } from "next";
import Link from "next/link";
import { Pfeil } from "@/components/website/Pfeil";
import { PublicShell } from "@/components/PublicShell";
import { RECHNER } from "@/components/rechner/RechnerSeite";
import { ZeitRechner } from "@/components/ZeitRechner";
import { Seitenkopf } from "@/components/website/Seitenkopf";
import { Teil } from "@/components/website/Teil";

export const metadata: Metadata = {
  title: "Rechner: Zuzahlung, Zahnersatz, GOÄ – Sorrida",
  description: "Drei kostenlose Rechner ohne Anmeldung: gesetzliche Zuzahlung ab 2027, Eigenanteil bei Zahnersatz 2026 und 2027, Rechnung nach GOÄ oder GOZ nachrechnen.",
  alternates: { canonical: "/rechner" },
};

// Liste der Rechner (Spezifikation 7.3): Zeilen mit Haarlinie, Titel, darunter für wen und worum es geht.
// Darunter der Zeitrechner für Praxen (stand bis zum Umbau „Das Blatt“ auf der Startseite).
export default function RechnerUebersicht() {
  return (
    <PublicShell>
      <Seitenkopf
        titel="Rechner"
        vorspann="Drei Rechner nach den gesetzlichen Regeln. Sie zeigen, wie ein Betrag entsteht, und ersetzen nicht den Kostenplan Ihrer Praxis."
        satz="Ohne Anmeldung. Ihre Eingaben bleiben in Ihrem Browser."
      />
      <section className="pb-16" aria-label="Alle Rechner">
        <div className="d-satz">
          <ul className="d-text border-t border-tinte" data-testid="rechner-liste">
            {RECHNER.map((r) => (
              <li key={r.slug} className="border-b border-linie">
                <Link prefetch={false} href={`/rechner/${r.slug}`} className="group block py-6">
                  <span className="d-g block font-semibold text-tinte group-hover:text-brand-700">{r.titel}</span>
                  <span className="d-f block">für {r.fuer}</span>
                  <span className="d-k mt-2 block text-tinte-2">{r.kurz}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Zeitrechner für Praxen: stand bis zum Umbau „Das Blatt“ auf der Startseite (Spezifikation 7.3). */}
      <Teil id="zeit" titel="Für Praxen: Zeit für Rückfragen schätzen">
        <ZeitRechner />
        <p className="d-k d-text mt-12">
          Wie Sorrida die Beträge für jeden Patienten zusammenstellt, zeigt die{" "}
          <Link prefetch={false} href="/vorschau" className="j-link font-semibold text-brand-700">
            Vorschau<Pfeil />
          </Link>
        </p>
      </Teil>
    </PublicShell>
  );
}
