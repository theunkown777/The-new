import type { Metadata } from "next";
import { NeupatientTermin } from "@/components/NeupatientTermin";
import { stempel } from "@/lib/terminanfrage";
import { oeffentlicheLage, praxisZurKennung } from "@/lib/terminanfrageLoad";
import { PraxisFuss } from "@/components/PraxisFuss";
import { leseStammdaten } from "@/lib/praxisStammdaten";
import { praxisKennzeichen } from "@/lib/praxisKennung";
import { PraxisKennzeile, PraxisStreifen } from "@/components/PraxisKennung";
import { einrichtungWoerter, fuerNeue } from "@/lib/fachWoerter";
import { fachText } from "@/lib/fachText";
import { modulAn } from "@/lib/module";

export const dynamic = "force-dynamic";
// Nicht in Suchmaschinen: Die Seite gehört auf die Website der Praxis, nicht in Trefferlisten.
export const metadata: Metadata = { title: "Termin online anfragen", robots: { index: false, follow: false }, referrer: "no-referrer" };

// Öffentliche Terminbuchung für neue Patienten. Darf als Rahmen (iframe) auf der Website der Praxis
// laufen (next.config.js). Die Kennung im Pfad ist zufällig; ohne sie ist keine Praxis auffindbar.
export default async function NeupatientSeite(props: { params: Promise<{ kennung: string }> }) {
  const params = await props.params;
  // Modul „termine“ aus: wie eine unbekannte Kennung.
  const gefunden = await praxisZurKennung(params.kennung);
  const praxis = gefunden && modulAn(gefunden, "termine") ? gefunden : null;
  const l = praxis ? await oeffentlicheLage(praxis.id) : null;
  if (!praxis || !l) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center text-sm text-slate-600" data-testid="neutermin-aus">
        <h1 className="text-base font-semibold text-slate-900">Online-Termine sind hier nicht verfügbar</h1>
        <p className="mt-2">{fachText("Diese Buchungsseite gibt es nicht oder sie ist ausgeschaltet. Bitte rufen Sie in der Praxis an.", praxis?.specialty)}</p>
      </main>
    );
  }
  const kennung = praxisKennzeichen(praxis);
  // Wörter des Fachs: „neue Kundinnen und Kunden“, „das Fachgeschäft bestätigt“ (lib/fachprofile.ts)
  const fuerWen = fuerNeue(praxis.specialty);
  // Demo-Praxis oder Pilot mit erfundenen Daten (F3): Hinweis „Beispiel“, die Anfrage wird als Beispiel gespeichert.
  const beispiel = praxis.isDemo || praxis.nurTestdaten;
  return (
    <main className="min-h-screen bg-[#F5F2EE]">
      <PraxisStreifen k={kennung} />
      <div className="mx-auto max-w-xl px-4 pb-12 pt-6 sm:pt-10">
        <p className="text-sm font-medium text-brand-700">{praxis.name}</p>
        <PraxisKennzeile k={kennung} className="mt-0.5" />
        <h1 className="mt-1 font-display text-2xl text-slate-900 sm:text-3xl">Termin online anfragen</h1>
        <p className="mt-1 text-sm text-slate-600">{fuerWen}. Wählen Sie eine freie Zeit; {einrichtungWoerter(praxis.specialty).dieNom} bestätigt Ihre Anfrage.</p>
        {beispiel && (
          <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="neutermin-beispiel">
            <b>Beispiel:</b> Dies ist ein Beispiel zum Ausprobieren. Ihre Anfrage wird als Beispiel gespeichert und mit den Beispieldaten gelöscht. Bitte keine echten Daten eintragen.
          </p>
        )}
        <div className="mt-5">
          <NeupatientTermin kennung={params.kennung} praxis={praxis.name} aktiv={l.aktiv} minuten={l.minuten} tage={l.aktiv ? l.tage : []} anlaesse={praxis.anlaesse} stempel={stempel(params.kennung)} beispiel={beispiel} datenschutzUrl={leseStammdaten(praxis.stammdaten).datenschutzUrl || null} fach={praxis.specialty} />
        </div>
        {/* Wer die Praxis ist (Anschrift, Kontakt, Impressum, Datenschutzhinweise) und wer die Seite technisch bereitstellt. */}
        <PraxisFuss name={praxis.name} stammdaten={praxis.stammdaten} fach={praxis.specialty} className="mt-8 border-t border-slate-200 pt-4" />
      </div>
    </main>
  );
}
