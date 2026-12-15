import type { Metadata } from "next";
import Link from "next/link";
import { JournalRahmen } from "@/components/start/JournalKopf";
import { Grundsaetze } from "@/components/Grundsaetze";
import { Seitenkopf } from "@/components/website/Seitenkopf";
import { Teil } from "@/components/website/Teil";
import { DIENSTE } from "@/lib/dienstleister";
import { LOESCHFRISTEN, NICHT_AUTOMATISCH } from "@/lib/loeschfristen";
import { KI_ERSETZT, KI_GEHT, KI_HINWEISE, KURZ_GESAGT, NOCH_NICHT, ORT, SCHUTZ, VERTRAUEN_STAND } from "@/lib/vertrauen";
import { OffeneFragen } from "@/components/website/OffeneFragen";
import { Begriffnotiz } from "@/components/website/Randnotiz";

export const metadata: Metadata = {
  title: "So geht Sorrida mit Daten um – Sorrida",
  description:
    "Wo die Daten liegen, welche Dienstleister beteiligt sind, was an den KI-Dienst geht und was vorher ersetzt wird, wann Daten gelöscht werden und was es bei Sorrida noch nicht gibt.",
};

// Öffentliche Seite. Nur Tatsachen aus dem Code, dem AVV-Muster und der Datenschutzerklärung
// (Texte und Belege in lib/vertrauen.ts, Dienstleister in lib/dienstleister.ts, Fristen in lib/loeschfristen.ts).
// Keine Siegel, keine Zusagen.
export default function VertrauenPage() {
  const abschnitte: [string, string][] = [
    ["kurz", "Kurz gesagt"],
    ["grundsaetze", "Fünf Grundsätze"],
    ["ort", "Wo die Daten liegen"],
    ["dienstleister", "Dienstleister"],
    ["ki", "KI"],
    ["loeschen", "Löschfristen"],
    ["schutz", "Schutzmaßnahmen"],
    ["noch-nicht", "Was es noch nicht gibt"],
  ];
  const nr = (id: string) => abschnitte.findIndex(([a]) => a === id) + 1;
  return (
    <JournalRahmen>
      <main className="d-rahmen pb-16" data-testid="vertrauen">
        <Seitenkopf
          titel="So geht Sorrida mit Daten um"
          vorspann="Auf dieser Seite steht, was die Software tatsächlich tut. Jede Angabe lässt sich im Vertrag zur Auftragsverarbeitung oder in der Datenschutzerklärung nachlesen. Am Ende steht, was es noch nicht gibt."
          satz={<span className="d-f block">Stand: {VERTRAUEN_STAND}</span>}
          inhalt={abschnitte.map(([id, titel]) => [`#${id}`, titel])}
        />

        {/* Dieselben fünf Punkte wie auf der Startseite im Teil „Daten, Recht, Praxissoftware“ (lib/vertrauen.ts). */}
        <Teil id="kurz" nr={nr("kurz")} titel="Kurz gesagt" testid="vertrauen-kurz">
          <div className="d-breit">
            {/* Die Notiz zu § 393 füllt ab 1024 px die freie Zelle; „Kein Zertifikat“ unten nimmt sie wieder auf. */}
            <OffeneFragen
              fragen={KURZ_GESAGT.map((p) => [p.titel, p.text])}
              spalten={2}
              zusatz={{ titel: "Begriff zu Punkt 1", inhalt: <Begriffnotiz wort="393-sgb-v" /> }}
            />
          </div>
        </Teil>

        {/* Die Grundsätze standen bis zum Umbau „Das Blatt“ auf der Startseite (Spezifikation 7.6). */}
        <Teil id="grundsaetze" nr={nr("grundsaetze")} titel="Fünf Grundsätze, nach denen Sorrida arbeitet">
          <div className="d-text">
            <p className="d-g text-tinte-2">An diese Regeln hält sich jede Ansicht, in der Praxis und beim Patienten.</p>
            <div className="mt-6">
              <Grundsaetze />
            </div>
          </div>
        </Teil>

        <Teil id="ort" nr={nr("ort")} titel="Wo die Daten liegen" testid="vertrauen-ort">
          <dl className={LISTE}>
            {ORT.map((p) => (
              <div key={p.titel} className="border-b border-linie py-4">
                <dt className="d-g font-semibold">{p.titel}</dt>
                <dd className="d-k mt-1 text-tinte-2">{p.text}</dd>
              </div>
            ))}
          </dl>
        </Teil>

        <Teil id="dienstleister" nr={nr("dienstleister")} titel="Dienstleister und wozu" testid="vertrauen-dienstleister">
          <div className="d-text">
            <p className="d-g text-tinte-2">
              Dieselbe Liste steht im <Link href="/avv" prefetch={false} className="j-link text-brand-700">Muster des Vertrags zur Auftragsverarbeitung</Link>, Anlage 2.
            </p>
            <ul className="mt-6 border-t border-tinte">
              {DIENSTE.map((d) => (
                <li key={d.dienst} className="d-k border-b border-linie py-4">
                  <p className="d-g font-semibold">{d.dienst}</p>
                  <p className="mt-1 text-tinte-2"><span className="text-tinte">Wozu:</span> {d.zweck}</p>
                  <p className="text-tinte-2"><span className="text-tinte">Welche Daten:</span> {d.daten}</p>
                  <p className="text-tinte-2"><span className="text-tinte">Ort:</span> {d.ort}</p>
                </li>
              ))}
            </ul>
          </div>
        </Teil>

        <Teil id="ki" nr={nr("ki")} titel="Was an den KI-Dienst geht und was vorher ersetzt wird" testid="vertrauen-ki">
          <div className="d-text">
            <h3 className="d-g font-semibold">Das geht an den KI-Dienst</h3>
            <ul className="d-k mt-2 list-disc space-y-2 border-t border-linie pl-5 pt-4 text-tinte-2">
              {KI_GEHT.map((t) => <li key={t}>{t}</li>)}
            </ul>
            <h3 className="d-g mt-12 font-semibold">Das ersetzt Sorrida vor dem Versand durch Platzhalter</h3>
            <ul className="d-k mt-2 list-disc space-y-2 border-t border-linie pl-5 pt-4 text-tinte-2" data-testid="vertrauen-ki-ersetzt">
              {KI_ERSETZT.map((t) => <li key={t}>{t}</li>)}
            </ul>
            <ul className="d-k mt-12 space-y-2 border-l border-brand-700 pl-4 text-tinte-2">
              {KI_HINWEISE.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </div>
        </Teil>

        <Teil id="loeschen" nr={nr("loeschen")} titel="Löschfristen" testid="vertrauen-loeschfristen">
          <div className="d-text">
            <p className="d-g text-tinte-2">Diese Daten löscht Sorrida von selbst. Der Lauf kommt einmal in der Nacht.</p>
            <ul className="mt-6 border-t border-tinte">
              {LOESCHFRISTEN.map((f) => (
                <li key={f.id} className="d-k grid gap-1 border-b border-linie py-4 sm:grid-cols-[minmax(0,1fr)_12rem] sm:gap-6">
                  <span className="text-tinte">{f.daten}</span>
                  <span className="text-tinte-2">{f.frist}</span>
                </li>
              ))}
            </ul>
            <h3 className="d-g mt-12 font-semibold">Das löscht Sorrida nicht von selbst</h3>
            <ul className="d-k mt-2 list-disc space-y-2 border-t border-linie pl-5 pt-4 text-tinte-2">
              {NICHT_AUTOMATISCH.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </div>
        </Teil>

        <Teil id="schutz" nr={nr("schutz")} titel="Schutzmaßnahmen" testid="vertrauen-schutz">
          <dl className={LISTE}>
            {SCHUTZ.map((p) => (
              <div key={p.titel} className="border-b border-linie py-4">
                <dt className="d-g font-semibold">{p.titel}</dt>
                <dd className="d-k mt-1 text-tinte-2">{p.text}</dd>
              </div>
            ))}
          </dl>
        </Teil>

        <Teil id="noch-nicht" nr={nr("noch-nicht")} titel="Was es noch nicht gibt" testid="vertrauen-noch-nicht">
          <dl className={LISTE}>
            {NOCH_NICHT.map((p) => (
              <div key={p.titel} className="border-b border-linie py-4">
                <dt className="d-g font-semibold">{p.titel}</dt>
                <dd className="d-k mt-1 text-tinte-2">{p.text}</dd>
              </div>
            ))}
          </dl>
          <p className="d-k d-text mt-12 text-tinte-2">
            Mehr dazu: <Link href="/datenschutz" prefetch={false} className="j-link text-brand-700">Datenschutzerklärung</Link>,{" "}
            <Link href="/avv" prefetch={false} className="j-link text-brand-700">AVV-Muster</Link>,{" "}
            <Link href="/status" prefetch={false} className="j-link text-brand-700">Status und Störungen</Link>.
          </p>
        </Teil>
      </main>
    </JournalRahmen>
  );
}

/** Begriffe mit Erklärung: Tabellenlinie oben, Haarlinie zwischen den Einträgen, in der Textspalte. */
const LISTE = "d-text border-t border-tinte";
