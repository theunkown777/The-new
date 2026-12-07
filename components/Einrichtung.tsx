import Link from "next/link";
import { Haken } from "@/components/Haken";
import { isDental } from "@/lib/specialties";
import { fachWoerter } from "@/lib/fachprofile";
import { praxisText } from "@/lib/praxisFach";
import type { EinrichtungSchritt, EinrichtungStand } from "@/lib/einrichtung";

// Erste Schritte für eine neue Praxis: steht oben auf der Übersicht, bis alles erledigt ist.
// Nur für die Praxisleitung (Rolle admin), nie in Demo- und Gastpraxen; den Stand rechnet lib/einrichtung.ts.
// Drei Kernschritte, nummeriert. Nur der erste offene ist ein Knopf, die anderen sind Textzeilen mit Link.
// Darunter „Später“: kleinere Zeilen ohne Zählung. Erledigtes trägt den Salbei-Haken.
export async function Einrichtung({ stand }: { stand: EinrichtungStand | null }) {
  if (!stand || !stand.offen) return null;
  const ft = await praxisText();
  const dental = isDental(stand.specialty);
  const w = fachWoerter(stand.specialty);

  const texte: Record<EinrichtungSchritt, { text: string; hilfe: string; href: string }> = {
    // Pilot mit erfundenen Daten (F3): Der erste Patient ist ein erfundener Testpatient.
    patient: stand.nurTestdaten
      ? { text: ft("Erfundenen Testpatienten anlegen"), hilfe: ft("Bitte keine echten Patientendaten. Der Pilot läuft mit erfundenen Daten."), href: "/patients/new" }
      : { text: `${w.erstePerson} anlegen`, hilfe: ft("Oder über die Praxissoftware übernehmen."), href: "/patients/new" },
    abschluss: { text: `${w.ersterAbschluss} abschließen`, hilfe: "Daraus entstehen Bericht, Vorschlag, Patienten-Link und die nächsten Aufgaben.", href: "/abschluss/new" },
    preise: {
      text: dental ? ft("Eigene Preise für Behandlungsvorschläge eintragen") : "Eigene Preise und Leistungen eintragen",
      hilfe: "Sonst rechnen Vorschläge mit Beispielwerten.",
      href: dental ? "/settings/proposals" : "/settings/fachgebiet",
    },
    team: { text: "Team einladen", hilfe: "Empfang und Behandelnde mit eigenem Zugang.", href: "/settings/team" },
    pvs: { text: ft("Praxissoftware anbinden"), hilfe: "Sorrida öffnet sich dann mit der Akte, die Sie dort gewählt haben.", href: "/settings/connector" },
    ausgang: { text: "Drei Zahlen zu heute schätzen", hilfe: "Damit Sie später vergleichen können, was sich verändert hat.", href: "/analyse/wirkung" },
    bank: { text: "Bankverbindung hinterlegen", hilfe: `Für Zahlungen per QR-Code: ${w.personen} zahlen direkt auf Ihr Konto.`, href: "/zahlungen#konto" },
  };

  return (
    <section className="card mb-8" data-testid="einrichtung" data-hilfe="einrichtung">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-semibold text-slate-900">{ft("Ihre ersten Schritte")}</h2>
        <span className="text-sm text-slate-600" data-testid="einrichtung-zaehler">
          {stand.kernErledigt} von {stand.kern.length} erledigt
        </span>
      </div>

      {stand.kernOffen ? (
        <ol className="mt-4 divide-y divide-slate-200 border-t border-slate-200">
          {stand.kern.map((s) => {
            const t = texte[s.id];
            const knopf = s.id === stand.ersterOffen;
            return (
              <li key={s.id} className="flex gap-4 py-3.5">
                <span aria-hidden="true" className={`w-5 shrink-0 text-right text-sm tabular-nums ${s.fertig ? "pt-0.5" : knopf ? "pt-2 font-semibold text-brand-700" : "pt-0.5 text-slate-500"}`}>
                  {s.fertig ? <Haken className="!mr-0" /> : `${s.nr}.`}
                </span>
                <div className="min-w-0 flex-1">
                  {knopf ? (
                    <>
                      <Link href={t.href} className="btn btn-primary" data-testid={`einrichtung-${s.id}`} data-fertig="nein">
                        {t.text}
                      </Link>
                      <p className="mt-2 text-sm text-slate-600">{t.hilfe}</p>
                    </>
                  ) : (
                    <>
                      <Link
                        href={t.href}
                        className={`ziel text-sm underline-offset-4 hover:text-brand-700 hover:underline ${s.fertig ? "text-slate-600" : "font-medium text-slate-900"}`}
                        data-testid={`einrichtung-${s.id}`}
                        data-fertig={s.fertig ? "ja" : "nein"}
                      >
                        {s.fertig && <span className="sr-only">Erledigt: </span>}
                        {t.text}
                      </Link>
                      {!s.fertig && <p className="text-sm text-slate-600">{t.hilfe}</p>}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="mt-3 text-sm text-slate-600">
          <Haken />
          Die drei ersten Schritte sind erledigt.
        </p>
      )}

      {stand.spaeter.some((s) => !s.fertig) && (
        <div className="mt-2 border-t border-slate-200 pt-4">
          <h3 className="text-sm font-semibold text-slate-700">Später</h3>
          <ul className="mt-1.5 space-y-1 text-sm">
            {stand.spaeter.map((s) => {
              const t = texte[s.id];
              return (
                <li key={s.id} className="flex flex-wrap items-baseline gap-x-2">
                  <Link
                    href={t.href}
                    className={`ziel underline-offset-4 hover:text-brand-700 hover:underline ${s.fertig ? "text-slate-600" : "text-slate-800"}`}
                    data-testid={`einrichtung-${s.id}`}
                    data-fertig={s.fertig ? "ja" : "nein"}
                  >
                    {s.fertig && <Haken />}
                    {s.fertig && <span className="sr-only">Erledigt: </span>}
                    {t.text}
                  </Link>
                  {/* Die Erklärung auch am Handy, dort in eigener Zeile. */}
                  {!s.fertig && <span className="basis-full text-slate-500 sm:basis-auto">{t.hilfe}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
