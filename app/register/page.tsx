import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/PublicShell";
import { RegisterForm } from "@/components/RegisterForm";
import { Seitenkopf } from "@/components/website/Seitenkopf";
import { Begriffnotiz, Rand } from "@/components/website/Randnotiz";
import { SoBeginnenSie } from "@/components/website/SoBeginnenSie";
import { Teil } from "@/components/website/Teil";
import { registrierungOffen } from "@/lib/registrierung";
import { pilotZiel } from "@/lib/pricing";
import { DENTAL_ID, SPECIALTIES } from "@/lib/specialties";
import { gastzugangOffen } from "@/lib/vorschau";

export const metadata: Metadata = { title: "Praxis registrieren – Sorrida", robots: { index: false, follow: false } };
// Der Schalter REGISTRIERUNG_OFFEN wird bei jedem Aufruf gelesen, nicht beim Bauen.
export const dynamic = "force-dynamic";

// Registrierung. Standard: geschlossen (lib/registrierung.ts). Dann steht hier ein kurzer Brief: wie man zu Sorrida kommt,
// der Knopf zur Pilot-Anfrage (der eine Ort: /hilfe?anliegen=pilot) und ein Link zum Ansehen. Nur mit REGISTRIERUNG_OFFEN=1
// erscheint das Formular mit den Pflicht-Bestätigungen.
export default async function RegisterPage(props: { searchParams: Promise<{ fach?: string }> }) {
  if (registrierungOffen())
    return (
      <PublicShell>
        <RegisterForm />
      </PublicShell>
    );

  const { fach } = await props.searchParams;
  const s = SPECIALTIES.find((x) => x.id === fach);
  const dental = fach === DENTAL_ID;
  // Nur ein bekanntes Fach wird weitergegeben.
  const f = dental ? DENTAL_ID : s?.id;
  // Demo-Praxis nur, solange der Gastzugang offen ist; sonst die Vorschau (Spezifikation 8.1).
  const gast = gastzugangOffen();
  const ansehen = f ? `?fach=${f}` : "";
  return (
    <PublicShell>
      <div data-testid="register-geschlossen">
        <Seitenkopf
          titel="Sorrida startet mit Pilotpraxen"
          vorspann="Ein eigenes Konto können Sie zurzeit noch nicht selbst anlegen. Wir nehmen Praxen einzeln auf, mit Vertrag und persönlicher Einrichtung. Fragen Sie einen Pilotplatz an, wir melden uns bei Ihnen."
        />
        <Teil titel="So kommen Sie zu Sorrida">
          <SoBeginnenSie fach={f} knopf={false} begriff={false} />
          <div className="d-text mt-12">
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
              <Link href={pilotZiel(f)} className="j-knopf j-knopf-voll" data-testid="register-pilot">
                Pilotplatz anfragen
              </Link>
              <Link href={gast ? `/demo${ansehen}` : `/vorschau${ansehen}`} className="j-link d-k inline-flex min-h-[44px] items-center" data-testid="register-demo">
                {gast ? "Demo ansehen" : "Vorschau ansehen"}
              </Link>
            </div>
            <p className="d-k mt-6">
              Sie haben schon ein Konto?{" "}
              <Link href="/login" className="j-link">
                Anmelden
              </Link>
            </p>
          </div>
          {/* Die Erklärung steht hier nach dem Knopf, damit er am Handy direkt unter den Schritten folgt. */}
          <Rand className="lg:row-start-2">
            <Begriffnotiz wort="zwei-faktor" />
          </Rand>
        </Teil>
      </div>
    </PublicShell>
  );
}
