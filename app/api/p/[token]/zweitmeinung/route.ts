import { modulFehltOeffentlich } from "@/lib/moduleServer";
import { anlegen, vorschlagUeberLink } from "@/lib/zweitmeinungApi";

export async function POST(req: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const v = await vorschlagUeberLink(params.token);
  const modulAus = v && (await modulFehltOeffentlich(v.practiceId, "zweitmeinung"));
  if (modulAus) return modulAus;
  return anlegen(req, v);
}
