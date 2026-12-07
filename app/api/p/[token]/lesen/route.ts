import { modulFehltOeffentlich } from "@/lib/moduleServer";
import { leseLinkAntwort, zugangLink } from "@/lib/patientAktionen";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ token: string }> };
// Lese-Link für eine Vertrauensperson über den Patienten-Link (lib/leseLink.ts).
export const GET = async (req: Request, props: P) => leseLinkAntwort(req, await zugangLink((await props.params).token));
// Modul „leselink“ aus: keine neuen Lese-Links. Ansehen und Widerrufen (GET, DELETE) bleiben.
export const POST = async (req: Request, props: P) => {
  const zugang = await zugangLink((await props.params).token);
  const modulAus = zugang && (await modulFehltOeffentlich(zugang.practiceId, "leselink"));
  return modulAus || leseLinkAntwort(req, zugang);
};
export const DELETE = async (req: Request, props: P) => leseLinkAntwort(req, await zugangLink((await props.params).token));
