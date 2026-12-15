import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/PublicShell";
import { SupportForm } from "@/components/SupportForm";
import { PilotProgram, type PilotFach } from "@/components/PilotProgram";
import { Zweckbestimmung } from "@/components/Zweckbestimmung";
import { ZWECK_TITEL } from "@/lib/zweckbestimmung";
import { FACH_ZAHL } from "@/lib/fachZahl";
import { DENTAL_ID, NEU_WAEHLBARE_IDS, SPECIALTY_LABELS, isTherapie, specialty } from "@/lib/specialties";
import { BETREIBER, websiteBasis } from "@/lib/betreiber";
import { gastzugangOffen } from "@/lib/vorschau";

type Suche = { fach?: string | string[]; anliegen?: string | string[]; behandler?: string | string[] };
const eins = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const BESCHREIBUNG = "Fragen zu Sorrida, Pilotplatz anfragen oder Fachrichtung nicht gefunden: Schreiben Sie uns.";

// Mit ?anliegen=pilot (Ziel jedes Knopfs „Pilotplatz anfragen“, lib/pricing.ts pilotZiel) eröffnet die Pilot-Karte die Seite.
// Ohne Parameter bleibt /hilfe, wie es war: Hilfe oben, Pilot-Karte darunter.
export async function generateMetadata(props: { searchParams: Promise<Suche> }): Promise<Metadata> {
  const pilot = eins((await props.searchParams).anliegen) === "pilot";
  if (pilot) return { title: "Pilotplatz anfragen | Sorrida", description: BESCHREIBUNG, alternates: { canonical: "/hilfe" } };
  return { title: "Hilfe – Fachrichtung nicht gefunden | Sorrida", description: BESCHREIBUNG };
}

/** Auswahl für „Ihr Fach“ im Pilot-Formular: nur Fächer, mit denen eine neue Praxis entstehen darf. */
const PILOT_FAECHER: PilotFach[] = NEU_WAEHLBARE_IDS.map((id) => ({
  id,
  name: SPECIALTY_LABELS[id] ?? id,
  art: id === DENTAL_ID ? "zahn" : id === "andere" ? "andere" : isTherapie(specialty(id)) ? "therapie" : "arzt",
}));
const istPilotFach = (id: string | undefined): id is string => !!id && (NEU_WAEHLBARE_IDS as readonly string[]).includes(id);

const WEGE = [
  ["Sie schreiben uns", "Fachrichtung und kurz, was Sie anbieten. Zwei Minuten."],
  ["Wir melden uns", "In der Regel innerhalb von zwei Werktagen, per Telefon oder E-Mail, wie Sie möchten."],
  ["Wir richten es ein", "Ihre Leistungen, Preise und Hinweise zur Kasse legen wir gemeinsam an."],
];

export default async function HilfePage(props: { searchParams: Promise<Suche> }) {
  const searchParams = await props.searchParams;
  const pilot = eins(searchParams.anliegen) === "pilot";
  const fach = eins(searchParams.fach);
  const HilfeTitel = pilot ? "h2" : "h1";
  const karte = (
    <PilotProgram
      fach="andere"
      kurz="Ihre Praxis"
      als={pilot ? "h1" : "h2"}
      faecher={PILOT_FAECHER}
      fachVorwahl={istPilotFach(fach) ? fach : undefined}
      gross={eins(searchParams.behandler) === "6plus"}
      kontaktEmail={BETREIBER.email || undefined}
      gastzugang={gastzugangOffen()}
      teilenAdresse={websiteBasis()}
    />
  );
  return (
    <PublicShell full zweck={false}>
      {pilot && karte}
      <div className={`${pilot ? "mt-14 " : ""}grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`}>
        <div>
          <p className="text-sm font-semibold text-brand-700">{pilot ? "Andere Frage?" : "Support"}</p>
          <HilfeTitel className="font-display mt-2 text-3xl leading-tight text-slate-900 sm:text-4xl">Sie finden Ihre Fachrichtung nicht? Hier ist Hilfe.</HilfeTitel>
          <p className="mt-4 text-lg text-slate-600">
            Sorrida bringt für {FACH_ZAHL} Fachrichtungen fertige Anlässe mit. Für alle anderen richten wir es mit Ihnen ein: Kassenleistung zuerst,
            Patienten-Link, Behandlungsweg mit Zahlung und Analyse funktionieren in jedem Fach gleich.
          </p>
          <ol className="mt-8 space-y-4">
            {WEGE.map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-600 font-semibold text-white">{i + 1}</span>
                <span>
                  <span className="block font-semibold text-slate-900">{t}</span>
                  <span className="text-slate-600">{d}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-8 rounded-2xl bg-white p-5 text-sm text-slate-600">
            <p className="font-semibold text-slate-800">Lieber selbst ausprobieren?</p>
            <p className="mt-1">
              Legen Sie Ihre Leistungen selbst an:{" "}
              <Link href="/fachgebiete/andere" className="font-medium text-brand-700 underline">So funktioniert Sorrida mit eigenen Leistungen</Link>.
            </p>
          </div>
        </div>
        <SupportForm defaultFach={pilot ? undefined : fach?.slice(0, 120)} />
      </div>
      {!pilot && karte}
      <section className="mt-14 max-w-3xl text-[15px] leading-relaxed text-slate-700" aria-labelledby="zweck" data-testid="hilfe-zweck">
        <h2 id="zweck" className="font-display mb-3 text-2xl text-slate-900">{ZWECK_TITEL}</h2>
        <Zweckbestimmung ohneTitel />
      </section>
    </PublicShell>
  );
}
