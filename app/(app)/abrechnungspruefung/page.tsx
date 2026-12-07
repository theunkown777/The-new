import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { loadBillingCheckMitErledigt, terminDokuGeprueft } from "@/lib/billingCheckLoad";
import { abrechnungsStelle } from "@/lib/abrechnungsarten";
import { prisma } from "@/lib/prisma";
import { artHinweis, artTitel, type BefundArt, type Befund } from "@/lib/billingCheck";
import { formatCent } from "@/lib/invoices";
import { VorschlagVermerk } from "@/components/VorschlagVermerk";
import { PruefungAbhaken } from "@/components/PruefungAbhaken";

import { praxisText } from "@/lib/praxisFach";
export const dynamic = "force-dynamic";
export const metadata = { title: "Abrechnungsprüfung" };

const REIHENFOLGE: BefundArt[] = ["ohne_vereinbarung", "ohne_rechnung", "ohne_doku", "faktor", "ausschluss", "frequenz"];
const GRENZE = 50;

/** Kennung des Vorschlags aus „ohne_rechnung:<id>“ bzw. „ohne_vereinbarung:<id>“. */
const vorschlagId = (b: Befund) => b.schluessel.split(":")[1];

export default async function AbrechnungsPruefungPage() {
  const ft = await praxisText();
  const session = await getServerSession(authOptions);
  const practiceId = session!.user.practiceId;
  const [{ offen, erledigt, ueberPvs }, practice] = await Promise.all([
    loadBillingCheckMitErledigt(practiceId),
    prisma.practice.findUnique({ where: { id: practiceId }, select: { specialty: true } }),
  ]);
  const fach = practice?.specialty;
  const stelle = abrechnungsStelle(fach);
  const terminDoku = terminDokuGeprueft(fach);
  const isAdmin = session!.user.role === "admin";
  // Geld nur aus offenen „angenommen, nicht abgerechnet“-Hinweisen.
  const offenCent = offen.filter((b) => b.art === "ohne_rechnung").reduce((a, b) => a + (b.betragCent ?? 0), 0);
  const ohneVereinbarung = offen.filter((b) => b.art === "ohne_vereinbarung").length;
  const spalten = terminDoku ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3";

  return (
    <div className="mx-auto max-w-4xl space-y-6" data-testid="abrechnungspruefung">
      <div>
        <h1 className="font-display text-3xl text-slate-900">Abrechnungsprüfung</h1>
        <p className="mt-1 text-sm text-slate-600">
          {ft("Was in den letzten zwölf Monaten in Sorrida offen oder unvollständig erfasst ist. Grundlage sind Termine, Berichte, Vorschläge und Rechnungen in Sorrida sowie die Regeln Ihres Leistungskatalogs. Die Prüfung ersetzt nicht die Prüfung durch Ihre Praxissoftware")}{stelle ? ` oder ${stelle.ueber}` : ""}, fängt aber typische Lücken vorher ab.
        </p>
        <p className="mt-2 text-sm text-slate-700" data-testid="pruefung-abrechnungsweg">
          {ueberPvs
            ? "Ihre Praxis rechnet über die Praxissoftware ab. Ein angenommener Vorschlag gilt hier als erledigt, sobald jemand im Vorschlag den Haken „In der Praxissoftware abgerechnet“ setzt."
            : "Ihre Praxis stellt Eigenanteile in Sorrida in Rechnung. Ein angenommener Vorschlag gilt als erledigt, sobald es eine Rechnung oder den Haken gibt."}
          {isAdmin && (
            <>
              {" "}
              <Link href="/settings/connector#abrechnung" className="underline" data-testid="pruefung-abrechnungsweg-aendern">
                Ändern
              </Link>
            </>
          )}
        </p>
      </div>
      <div className={`grid gap-4 ${spalten}`}>
        <div className="card">
          <p className="text-sm text-slate-500">Offene Hinweise</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums" data-testid="pruefung-zahl-offen">{offen.length}</p>
        </div>
        <div className="card">
          <p className="text-sm text-slate-500">Vereinbarung nicht vermerkt</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums" data-testid="pruefung-zahl-vereinbarung">{ohneVereinbarung}</p>
          <p className="mt-1 text-xs text-slate-500">Vorschläge ohne vermerktes Papier</p>
        </div>
        <div className="card">
          <p className="text-sm text-slate-500">{ueberPvs ? "Noch nicht als abgerechnet vermerkt" : "Nicht in Rechnung gestellt"}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{formatCent(offenCent)}</p>
          <p className="mt-1 text-xs text-slate-500">aus angenommenen Vorschlägen</p>
        </div>
        {terminDoku && (
          <div className="card">
            <p className="text-sm text-slate-500">Termine ohne Dokumentation</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{offen.filter((b) => b.art === "ohne_doku").length}</p>
          </div>
        )}
      </div>
      {offen.length === 0 && <p className="card text-sm text-slate-600">Keine offenen Hinweise.</p>}
      {REIHENFOLGE.map((art) => {
        const list = offen.filter((b) => b.art === art);
        if (!list.length) return null;
        const hinweis = artHinweis(art, ueberPvs);
        return (
          <section key={art} id={art} className="scroll-mt-6 space-y-2" data-testid={`pruefung-${art}`}>
            <div>
              <h2 className="font-semibold text-slate-900">
                {artTitel(art, ueberPvs)} <span className="text-sm font-normal text-slate-500">({list.length})</span>
              </h2>
              {hinweis && <p className="mt-0.5 text-sm text-slate-600">{hinweis}</p>}
            </div>
            <div className="card divide-y divide-slate-100 p-0">
              {list.slice(0, GRENZE).map((b) => (
                <div key={b.schluessel} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm" data-testid="pruefung-zeile">
                  <p className="min-w-0 flex-1 basis-full text-slate-800 sm:basis-0">
                    <span className={`mr-2 inline-block h-2 w-2 rounded-full ${b.schwere === "hoch" ? "bg-red-600" : "bg-amber-500"}`} aria-hidden="true" />
                    {b.text}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {art === "ohne_rechnung" && <VorschlagVermerk proposalId={vorschlagId(b)} vermerk="pvs" am={null} von={null} kompakt />}
                    {art === "ohne_vereinbarung" && <VorschlagVermerk proposalId={vorschlagId(b)} vermerk="papier" am={null} von={null} kompakt />}
                    {art !== "ohne_rechnung" && <PruefungAbhaken schluessel={b.schluessel} am={null} von={null} />}
                    <Link href={b.href} className="btn-secondary whitespace-nowrap !py-1 text-xs">Prüfen</Link>
                  </div>
                </div>
              ))}
            </div>
            {list.length > GRENZE && (
              <p className="text-sm text-slate-600" data-testid={`pruefung-${art}-mehr`}>
                {GRENZE} von {list.length} gezeigt. Haken Sie erledigte Hinweise ab, dann rücken die übrigen nach.
              </p>
            )}
          </section>
        );
      })}
      {erledigt.length > 0 && (
        <details className="card" data-testid="pruefung-erledigt">
          <summary className="cursor-pointer font-semibold text-slate-900">Abgehakt ({erledigt.length})</summary>
          <ul className="mt-3 divide-y divide-slate-100">
            {erledigt.map((b) => (
              <li key={b.schluessel} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <p className="min-w-0 flex-1 basis-full text-slate-700 sm:basis-0">
                  <span className="block text-xs text-slate-500">{artTitel(b.art, ueberPvs)}</span>
                  {b.text}
                </p>
                <PruefungAbhaken schluessel={b.schluessel} am={b.erledigt.am.toISOString()} von={b.erledigt.von} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
