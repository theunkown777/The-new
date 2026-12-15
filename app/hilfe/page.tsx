import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/PublicShell";
import { SupportForm } from "@/components/SupportForm";
import { PilotProgram } from "@/components/PilotProgram";
import { PraxisFaq } from "@/components/PraxisFaq";
import { Zweckbestimmung } from "@/components/Zweckbestimmung";
import { OffeneFragen } from "@/components/website/OffeneFragen";
import { Rand } from "@/components/website/Randnotiz";
import { Seitenkopf } from "@/components/website/Seitenkopf";
import { SoBeginnenSie } from "@/components/website/SoBeginnenSie";
import { OhneUmbruch } from "@/components/website/OhneUmbruch";
import { Teil } from "@/components/website/Teil";
import { BEGRIFFE } from "@/lib/begriffe";
import { DENTAL_SHOWCASE } from "@/lib/dentalShowcase";
import { PILOT_BEDINGUNGEN, PILOT_KERNFRAGEN } from "@/lib/einstieg";
import { pilotZiel } from "@/lib/pricing";
import { fachArt, pilotFaecher } from "@/lib/fachRegister";
import type { PilotFachArt } from "@/lib/leadFelder";
import { DENTAL_ID, SPECIALTIES } from "@/lib/specialties";
import { ZWECK_TITEL } from "@/lib/zweckbestimmung";

// /hilfe hat zwei Ansichten (Spezifikation 8.2):
// - Hilfe (Standard): kurze Antworten, Nachricht an uns, Hinweis auf den Pilotplatz, Wörter kurz erklärt, Zweckbestimmung.
// - Pilot (?anliegen=pilot, Ziel von PILOT_ZIEL und pilotZiel()): der eine Ort für die Pilot-Anfrage, Fach aus ?fach= vorausgewählt.
// /hilfe ist Informationsseite und bleibt auch unter der Vorschau-Sperre erreichbar (lib/vorschau.ts).
type Suche = { fach?: string | string[]; anliegen?: string | string[] };
const eins = (w: string | string[] | undefined) => (Array.isArray(w) ? w[0] : w);
const istPilot = (s: Suche) => eins(s.anliegen) === "pilot";

export async function generateMetadata(props: { searchParams: Promise<Suche> }): Promise<Metadata> {
  const suche = await props.searchParams;
  return istPilot(suche)
    ? { title: "Pilotplatz anfragen | Sorrida", description: "Sorrida ist neu. Fragen Sie einen Pilotplatz für Ihre Praxis an. Für Pilotpraxen drei Monate kostenlos." }
    : { title: "Hilfe und Kontakt | Sorrida", description: "Fragen zu Sorrida, Ihr Fach fehlt oder Sie möchten einen Pilotplatz: Schreiben Sie uns." };
}

const WEGE = [
  ["Sie schreiben uns", "Fachrichtung und kurz, was Sie anbieten. Zwei Minuten."],
  ["Wir melden uns", "In der Regel innerhalb von zwei Werktagen, per Telefon oder E-Mail, wie Sie möchten."],
  ["Wir richten es ein", "Ihre Leistungen, Preise und Hinweise zur Kasse legen wir gemeinsam an."],
];

/** Fach aus der Adresse, aufgelöst wie auf /register: nur bekannte Fächer, Zahnmedizin eigens. */
function fachAus(roh: string | undefined) {
  const s = SPECIALTIES.find((x) => x.id === roh);
  const dental = roh === DENTAL_ID;
  return {
    id: dental ? DENTAL_ID : s?.id,
    name: dental ? DENTAL_SHOWCASE.name : s?.name,
    kurz: dental ? "Zahnarztpraxis" : s?.kurz ?? "Ihre Praxis",
    art: (dental ? "zahn" : s ? fachArt(s) : "arzt") as PilotFachArt,
  };
}

export default async function HilfePage(props: { searchParams: Promise<Suche> }) {
  const suche = await props.searchParams;
  const roh = eins(suche.fach)?.slice(0, 120);
  const fach = fachAus(roh);
  return istPilot(suche) ? <PilotAnsicht fach={fach} /> : <HilfeAnsicht fach={fach} roh={roh} />;
}

function HilfeAnsicht({ fach, roh }: { fach: ReturnType<typeof fachAus>; roh?: string }) {
  return (
    <PublicShell zweck={false}>
      <Seitenkopf
        titel="Hilfe und Kontakt"
        vorspann="Sie haben eine Frage zu Sorrida oder finden Ihr Fach nicht? Schreiben Sie uns. Wir antworten in der Regel innerhalb von zwei Werktagen."
        inhalt={[
          ["#faq", "Kurz beantwortet"],
          ["#kontakt", "Nachricht an uns"],
          ["#pilot", "Pilotplatz"],
          ["#begriffe", "Wörter kurz erklärt"],
        ]}
      />

      <Teil id="faq" nr={1} titel="Kurz beantwortet">
        <div className="d-text">
          <PraxisFaq alle />
        </div>
      </Teil>

      <Teil id="kontakt" nr={2} titel="Nachricht an uns">
        <div className="d-text">
          <ol className="d-g space-y-4">
            {WEGE.map(([t, d], i) => (
              <li key={t} className="flex items-baseline">
                <span className="d-nr shrink-0">{i + 1}</span>
                <span>
                  <span className="font-semibold">{t}.</span> <span className="text-tinte-2"><OhneUmbruch text={d} /></span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-12">
            <SupportForm defaultFach={fach.name ?? roh} />
          </div>
          <p className="d-k mt-12">
            Ihr Fach fehlt?{" "}
            <Link href="/fachgebiete/andere" className="j-link">
              So funktioniert Sorrida mit eigenen Leistungen
            </Link>
            .
          </p>
        </div>
      </Teil>

      <Teil id="pilot" nr={3} titel="Pilotplatz">
        <div className="d-text">
          <p className="d-g">Sie möchten Sorrida in Ihrer Praxis nutzen? Wir nehmen zurzeit Pilotpraxen auf.</p>
          <p className="d-k mt-4">
            <Link href={pilotZiel(fach.id)} className="j-link inline-flex min-h-[44px] items-center font-semibold text-brand-700">
              Pilotplatz anfragen
            </Link>
          </p>
        </div>
      </Teil>

      <Teil id="begriffe" nr={4} titel="Wörter kurz erklärt">
        <dl className="d-text border-t border-linie">
          {Object.entries(BEGRIFFE).map(([schluessel, b]) => (
            <div key={schluessel} id={`wort-${schluessel}`} className="grid gap-1 border-b border-linie py-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6">
              <dt className="d-k font-semibold">{b.wort}</dt>
              <dd className="d-k text-tinte-2">{b.erklaerung}</dd>
            </div>
          ))}
        </dl>
      </Teil>

      <Teil id="zweck" titel={ZWECK_TITEL} testid="hilfe-zweck">
        <div className="d-text d-k text-tinte-2">
          <Zweckbestimmung ohneTitel />
        </div>
      </Teil>
    </PublicShell>
  );
}

function PilotAnsicht({ fach }: { fach: ReturnType<typeof fachAus> }) {
  return (
    <PublicShell>
      <Seitenkopf
        titel="Pilotplatz anfragen"
        vorspann="Sorrida ist neu. Bevor wir es breit anbieten, prüfen wir es mit wenigen Pilotpraxen."
        link={{ href: "#anfrage", text: "Direkt zum Formular" }}
        inhalt={[
          ["#weiter", "So geht es weiter"],
          ["#bedingungen", "Bedingungen"],
          ["#anfrage", "Ihre Anfrage"],
        ]}
      />

      <Teil id="weiter" nr={1} titel="So geht es weiter">
        <SoBeginnenSie fach={fach.id} knopf={false} />
      </Teil>

      <Teil id="bedingungen" nr={2} titel="Bedingungen">
        <ul className="d-g d-text border-t border-linie">
          {PILOT_BEDINGUNGEN.map((b) => (
            <li key={b} className="border-b border-linie py-4">
              {b}
            </li>
          ))}
        </ul>
      </Teil>

      {/* Der Anker #pilot liegt am Formular (components/PilotProgram.tsx); der Teil selbst heißt #anfrage. */}
      <Teil id="anfrage" nr={3} titel="Ihre Anfrage">
        <div className="d-text">
          {/* Ohne Fach in der Adresse (oder mit „andere“) wählt die Praxis ihr Fach im Formular. */}
          <PilotProgram
            fach={fach.id ?? "andere"}
            kurz={fach.kurz}
            name={fach.name}
            art={fach.art}
            faecher={fach.id ? undefined : pilotFaecher()}
          />
          <p className="d-k mt-12">
            Sie haben eine andere Frage?{" "}
            <Link href="/hilfe" className="j-link">
              Hilfe und Kontakt
            </Link>
          </p>
        </div>
        <Rand>
          <OffeneFragen fragen={PILOT_KERNFRAGEN} spalten={1} />
        </Rand>
      </Teil>
    </PublicShell>
  );
}
