import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { praxisFach } from "@/lib/katalogScope";
import { PatientNeuForm } from "@/components/PatientNeuForm";
import { istWeiter } from "@/lib/weiterZiel";

// Neu anlegen: das Formular spricht mit dem Personenwort des Fachs (Patient, Kunde, Klient, Frau).
// ?weiter=vorschlag|abschluss|empfang: Nach dem Anlegen geht es dorthin zurück (lib/weiterZiel.ts), sonst in die Akte.
export default async function NewPatientPage(props: { searchParams: Promise<{ weiter?: string }> }) {
  const session = await getServerSession(authOptions);
  const weiter = (await props.searchParams).weiter;
  return <PatientNeuForm fach={await praxisFach(session!.user.practiceId)} weiter={istWeiter(weiter) ? weiter : null} />;
}
