import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { praxisFach } from "@/lib/katalogScope";
import { PatientNeuForm } from "@/components/PatientNeuForm";
import { istWeiter } from "@/lib/weiterZiel";
import { praxisModule } from "@/lib/moduleServer";

// Neu anlegen: das Formular spricht mit dem Personenwort des Fachs (Patient, Kunde, Klient, Frau).
// ?weiter=vorschlag|abschluss|empfang: Nach dem Anlegen geht es dorthin zurück (lib/weiterZiel.ts), sonst in die Akte.
export default async function NewPatientPage(props: { searchParams: Promise<{ weiter?: string }> }) {
  const session = await getServerSession(authOptions);
  const weiter = (await props.searchParams).weiter;
  const [fach, module] = await Promise.all([praxisFach(session!.user.practiceId), praxisModule(session!.user.practiceId)]);
  return <PatientNeuForm fach={fach} weiter={istWeiter(weiter) ? weiter : null} mitTerminen={module.has("termine")} mitRechnungen={module.has("rechnungen")} />;
}
