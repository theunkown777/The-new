import { modulFehltOeffentlich } from "@/lib/moduleServer";
import { aendern, loeschen, vorschlagUeberLink } from "@/lib/zweitmeinungApi";

export async function PATCH(req: Request, props: { params: Promise<{ token: string; zid: string }> }) {
  const params = await props.params;
  const v = await vorschlagUeberLink(params.token);
  const modulAus = v && (await modulFehltOeffentlich(v.practiceId, "zweitmeinung"));
  if (modulAus) return modulAus;
  return aendern(req, v, params.zid);
}
export async function DELETE(req: Request, props: { params: Promise<{ token: string; zid: string }> }) {
  const params = await props.params;
  const v = await vorschlagUeberLink(params.token);
  const modulAus = v && (await modulFehltOeffentlich(v.practiceId, "zweitmeinung"));
  if (modulAus) return modulAus;
  return loeschen(req, v, params.zid);
}
