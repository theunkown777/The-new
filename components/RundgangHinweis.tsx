import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { sichtRechteVon } from "@/lib/permissions";
import { Hinweis } from "@/components/Hinweis";
import { APP_RUNDGANG_START, appStationen, rundgangHinweisZeigen } from "@/lib/rundgang";

/**
 * Übersicht: Angebot eines Rundgangs für neue Praxen (Konto der Praxis jünger als 30 Tage, keine Demo-Praxis). Es zählt
 * das Alter der Praxis, nicht das der Person: Neue Mitarbeitende einer älteren Praxis starten den Rundgang unter
 * „Frag Sorrida“ oder über den Kürzel-Dialog der Suche. Über den Hinweis zuklappbar; zugeklappt merkt ihn
 * HinweisMerker wie jeden anderen Erklärtext. Der Titel nennt die Zahl der Stationen, die dieses Konto sieht (nach Rechten).
 * Immer nur eine Führung: Die Übersicht zeigt den Hinweis erst, wenn die drei ersten Schritte erledigt sind
 * (lib/einrichtung.ts). In Demo-Praxen führt stattdessen components/DemoFuehrung.tsx, dort erscheint er nie.
 */
export async function RundgangHinweis({ userId, practiceId }: { userId: string; practiceId: string }) {
  // Rechte mit Testdaten-Sperre und Module wie im Layout: Die Zahl passt zum Rundgang, den das Konto wirklich sieht.
  const [praxis, { rechte, module }] = await Promise.all([
    prisma.practice.findUnique({ where: { id: practiceId }, select: { isDemo: true, createdAt: true } }),
    sichtRechteVon(userId, practiceId),
  ]);
  if (!rundgangHinweisZeigen(praxis?.createdAt, praxis?.isDemo ?? true)) return null;
  const anzahl = appStationen({ rechte, module, personPl: "", abschluss: "" }).length;
  return (
    <Hinweis id="rundgang" titel={`Sorrida in ${anzahl} Stationen`} className="mb-6" testid="rundgang-hinweis">
      <p className="text-sm text-slate-700">
        Ein kurzer Rundgang durch die Hauptseiten: was es dort gibt und wofür. Er ändert nichts an Ihren Daten. Sie können ihn jederzeit
        beenden und unter „Frag Sorrida“ neu starten.
      </p>
      <Link href={APP_RUNDGANG_START} className="btn btn-secondary mt-3" data-testid="rundgang-hinweis-start">
        Rundgang starten
      </Link>
    </Hinweis>
  );
}
