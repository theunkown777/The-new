import Link from "next/link";
import { DemoPatientButton } from "@/components/DemoPatientButton";
import { DemoRoleSwitch } from "@/components/DemoRoleSwitch";
import { FuehrungWiederKnopf } from "@/components/FuehrungWiederKnopf";
import { HINWEIS_LINK, Hinweiszeile } from "@/components/Hinweiszeile";
import { registrierungOffen } from "@/lib/registrierung";
import { PILOT_ZIEL } from "@/lib/pricing";
import { rollenLabel } from "@/lib/rollen";

// Hinweis im Gastzugang: Beispieldaten, automatische Löschung, Weg zur eigenen Praxis.
// Eine ruhige Zeile auf Papier (components/Hinweiszeile.tsx); die Einzelheiten stehen hinter dem Textlink „Mehr“
// (details/summary, ohne JavaScript bedienbar). Die Schritte zum Ausprobieren zeigt components/DemoFuehrung.tsx direkt darunter.
export function DemoBanner({ expiresAt, role, userName, personPl = "Patienten" }: { expiresAt: Date; role: string; userName?: string | null; personPl?: string }) {
  // Solange die Registrierung geschlossen ist (Standard), führt der Weg zur eigenen Praxis über die Pilot-Anfrage (PILOT_ZIEL).
  const eigenePraxis = registrierungOffen() ? { href: "/register", text: "Eigene Praxis registrieren" } : { href: PILOT_ZIEL, text: "Pilotplatz anfragen" };
  const geloescht = expiresAt.toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" });
  return (
    <>
      {/* Handy: eine Zeile, der Rest aufklappbar, damit der Hinweis nicht ein Viertel des Bildschirms belegt */}
      <details className="hinweiszeile border-b border-linie bg-papier px-4 py-2 text-sm text-tinte sm:hidden" data-testid="demo-banner-handy">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 truncate"><b className="font-semibold">Gastzugang</b> · {rollenLabel(role)} · Beispieldaten</span>
          <span className={`${HINWEIS_LINK} shrink-0`}>Mehr</span>
        </summary>
        <p className="mt-2 text-slate-700">Erfundene Beispieldaten. Bitte keine echten personenbezogenen Daten eingeben. Wird am {geloescht} gelöscht.</p>
        <div className="mt-2 flex flex-col items-start gap-1 pb-1 text-brand-700 [&>*]:min-h-[2.25rem] [&>*]:text-left">
          <DemoRoleSwitch role={role} />
          <DemoPatientButton personPl={personPl} />
          <FuehrungWiederKnopf />
          <Link href={eigenePraxis.href} className="flex items-center font-medium underline">{eigenePraxis.text}</Link>
        </div>
      </details>
      {/* Ab Tablet: eine Zeile mit Rolle und Rollenwechsel; Löschzeitpunkt und weitere Wege hinter „Mehr“ */}
      <Hinweiszeile
        className="hidden sm:block"
        testid="demo-banner"
        aktionen={
          <>
            <span className="text-brand-700"><DemoRoleSwitch role={role} /></span>
            <details className="relative" data-testid="demo-banner-mehr">
              <summary className={`${HINWEIS_LINK} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>Mehr</summary>
              <div className="ein-dialog absolute right-0 top-full z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700 shadow-lg">
                <p>Bitte keine echten personenbezogenen Daten eingeben. Wird am {geloescht} gelöscht.</p>
                <div className="mt-3 flex flex-col items-start gap-2 border-t border-slate-200 pt-3 text-brand-700">
                  <DemoPatientButton personPl={personPl} />
                  <FuehrungWiederKnopf />
                  <Link href={eigenePraxis.href} className="font-medium underline" data-testid="demo-eigene-praxis">{eigenePraxis.text}</Link>
                </div>
              </div>
            </details>
          </>
        }
      >
        <b className="font-semibold">Gastzugang</b> · angemeldet als <b className="font-semibold" data-testid="demo-rolle-aktiv">{role === "admin" ? rollenLabel(role) : `${rollenLabel(role)} · ${userName ?? "Rezeption"}`}</b> · erfundene Beispieldaten.
        <span className="hidden 2xl:inline"> Bitte keine echten personenbezogenen Daten eingeben.</span>
      </Hinweiszeile>
    </>
  );
}
