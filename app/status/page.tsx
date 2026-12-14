import type { Metadata } from "next";
import Link from "next/link";
import { Haken } from "@/components/Haken";
import { JournalRahmen } from "@/components/start/JournalKopf";
import { kernStatus } from "@/lib/betriebsStatus";
import { prisma } from "@/lib/prisma";
import { datumDe, dauerText, keineStoerungSatz, stoerungenSortiert } from "@/lib/stoerungen";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Status – Sorrida",
  description: "Sind Website, Anmeldung und Datenbank von Sorrida erreichbar? Dazu die Liste der Störungen.",
};

// Öffentliche Seite: drei Ja/Nein-Angaben ohne Einzelheiten (lib/betriebsStatus.ts) und die von Hand gepflegte Liste der
// Störungen (lib/stoerungen.ts). Die Seite prüft nicht, unter welchem Hostnamen sie geöffnet ist; das macht nur /api/status.
/** Kleines Kreuz für „nicht erreichbar“, so groß wie der Haken. Rein schmückend; der Text daneben sagt es. */
function Kreuz() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="mr-[0.3em] inline-block h-[1.05em] w-[1.05em] align-[-0.16em]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
      <path d="M5.5 5.5l9 9M14.5 5.5l-9 9" />
    </svg>
  );
}

export default async function StatusPage() {
  const status = await kernStatus(() => prisma.$queryRaw`SELECT 1`);
  const punkte: [string, string, boolean][] = [
    ["website", "Website", status.website],
    ["anmeldung", "Anmeldung", status.anmeldung],
    ["datenbank", "Datenbank", status.datenbank],
  ];
  const alles = punkte.every(([, , ok]) => ok);
  const stoerungen = stoerungenSortiert();
  const jetzt = new Date().toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

  return (
    <JournalRahmen>
      <main className="d-rahmen pb-16" data-testid="status-seite">
        <div className="d-satz pb-16 pt-12 lg:pt-16">
          <div className="d-text">
            <h1 className="d-t1">Status und Störungen</h1>
            <p className="d-t3 mt-6" data-testid="status-gesamt" role="status">
              {alles ? "Website, Anmeldung und Datenbank sind erreichbar." : "Im Moment ist nicht alles erreichbar. Wir arbeiten daran."}
            </p>
            <p className="d-f mt-4">Geprüft beim Öffnen dieser Seite: {jetzt} Uhr</p>
          </div>
        </div>

        <section className="d-teil" aria-labelledby="status-jetzt">
          <div className="d-satz">
            <div className="d-text">
              <h2 id="status-jetzt" className="d-t2">
                <span className="d-nr">1</span>Jetzt
              </h2>
              <ul className="mt-6 border-t border-tinte">
                {punkte.map(([id, name, ok]) => (
                  <li key={id} className="flex items-baseline justify-between gap-4 border-b border-linie py-4" data-testid={`status-${id}`} data-ok={ok ? "ja" : "nein"}>
                    <span className="d-g">{name}</span>
                    <span className={`d-k font-semibold ${ok ? "text-salbei-600" : "text-red-700"}`}>
                      {ok ? <Haken /> : <Kreuz />}
                      erreichbar: {ok ? "ja" : "nein"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="d-teil" aria-labelledby="status-stoerungen" data-testid="status-stoerungen">
          <div className="d-satz">
            <div className="d-text">
              <h2 id="status-stoerungen" className="d-t2">
                <span className="d-nr">2</span>Störungen
              </h2>
              {stoerungen.length === 0 ? (
                <p className="d-k mt-6 border-y border-linie py-4 text-tinte-2" data-testid="status-keine-stoerung">
                  {keineStoerungSatz()}
                </p>
              ) : (
                <ol className="mt-6 border-t border-tinte">
                  {stoerungen.map((s) => (
                    <li key={`${s.datum}-${s.beginn ?? ""}-${s.was}`} className="d-k border-b border-linie py-4" data-testid="status-stoerung">
                      <p className="font-semibold text-tinte">
                        {datumDe(s.datum)}
                        {s.beginn ? `, ${s.beginn} Uhr` : ""} · Dauer: {dauerText(s.dauerMinuten)}
                        {!s.behoben && <span className="ml-2 font-semibold text-amber-800">· noch nicht behoben</span>}
                      </p>
                      <p className="mt-1 text-tinte-2">{s.was}</p>
                      {s.ursache && <p className="text-tinte-2">Ursache: {s.ursache}</p>}
                    </li>
                  ))}
                </ol>
              )}
              <p className="d-k mt-12 text-tinte-2">
                Die Liste wird von Hand geführt. Wie Sorrida mit Daten umgeht, steht unter{" "}
                <Link href="/vertrauen" prefetch={false} className="j-link font-semibold text-brand-700">
                  So geht Sorrida mit Daten um
                </Link>
                .
              </p>
            </div>
          </div>
        </section>
      </main>
    </JournalRahmen>
  );
}
