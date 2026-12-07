import { nurMitModul } from "@/lib/moduleServer";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { loadAnalysis } from "@/lib/analyticsLoad";
import { prisma } from "@/lib/prisma";
import { formatCent, invoiceTotals } from "@/lib/invoices";
import { MIN_GROUP, veraenderung, vergleichSatz, zeitraumDavor, type Risk } from "@/lib/analytics";
import { verlaufText } from "@/lib/verlauf";
import { Verlauf } from "@/components/Verlauf";
import { AnalyseExplorer } from "@/components/AnalyseExplorer";
import { canSeeAnalytics } from "@/lib/permissions";
import { AUSWERTUNG_TAGE, auswertung } from "@/lib/rueckmeldung";

import { praxisText } from "@/lib/praxisFach";
export const dynamic = "force-dynamic";
export const metadata = { title: "Analyse" };

const ZEITRAUM = [
  [30, "30 Tage"],
  [90, "90 Tage"],
  [365, "12 Monate"],
] as const;

const eur = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;

const STUFE: Record<Risk["stufe"], { label: string; cls: string; dot: string }> = {
  hoch: { label: "Dringend", cls: "border-red-200 bg-red-50", dot: "bg-red-600" },
  mittel: { label: "Beachten", cls: "border-amber-200 bg-amber-50", dot: "bg-amber-500" },
  info: { label: "Hinweis", cls: "border-slate-200 bg-white", dot: "bg-slate-400" },
};





export default async function AnalysePage(props: { searchParams: Promise<{ tage?: string }> }) {
  await nurMitModul("analyse");
  const ft = await praxisText();
  const searchParams = await props.searchParams;
  const session = await getServerSession(authOptions);
  // Umsätze und Risiken sind Sache der Geschäftsführung: Mitarbeitende sehen
  // die Analyse nur mit Freigabe (Einstellungen → Team). Ohne Freigabe werden
  // keine Zahlen geladen.
  if (!(await canSeeAnalytics(session?.user.id))) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center" data-testid="analyse-gesperrt">
        <h1 className="font-display text-3xl text-slate-900">Analyse nur für die Geschäftsführung</h1>
        <p className="mt-3 text-slate-600">
          {ft("Umsätze, Annahmequoten und Risiken der Praxis sieht die Geschäftsführung. Wenn Sie die Analyse brauchen, bitten Sie sie, Ihnen die Freigabe unter Einstellungen → Team zu erteilen.")}
        </p>
        <Link href="/dashboard" className="btn-primary mt-6 inline-block">Zur Übersicht</Link>
      </div>
    );
  }
  const practiceId = session!.user.practiceId;
  const tage = ZEITRAUM.find(([t]) => String(t) === searchParams.tage)?.[0] ?? 90;
  const [a, invoices] = await Promise.all([
    loadAnalysis(practiceId, tage),
    prisma.invoice.findMany({ where: { practiceId }, select: { status: true, dueDate: true, amountCent: true, paidAt: true } }),
  ]);
  const inv = invoiceTotals(invoices);
  // Vergleich mit dem gleich langen Zeitraum davor: nur Zahl und Richtung, keine Wertung.
  const davor = a.vergleich.davor;
  const gegenueber = zeitraumDavor(tage);
  const umsatzVergleich =
    davor.entschieden === 0 && davor.umsatz === 0
      ? "Kein Vergleich: davor keine entschiedenen Vorschläge"
      : vergleichSatz(veraenderung(a.umsatz, davor.umsatz), "€", gegenueber);
  // Quoten werden erst ab MIN_GROUP entschiedenen Fällen je Zeitraum verglichen, damit Zufall nicht wie ein Muster aussieht.
  const quoteVergleich =
    a.entschieden >= MIN_GROUP && davor.entschieden >= MIN_GROUP
      ? vergleichSatz(veraenderung(a.quote, davor.quote), "Punkte", gegenueber)
      : `Vergleich ab ${MIN_GROUP} entschiedenen Vorschlägen je Zeitraum`;
  // Rückmeldungen nach dem Termin: nur gesammelt, ohne Namen und ohne Bezug zum Termin (lib/rueckmeldung.ts).
  const jetzt = new Date();
  const rueck = auswertung(
    await prisma.terminRueckmeldung.findMany({ where: { practiceId, createdAt: { gte: new Date(jetzt.getTime() - AUSWERTUNG_TAGE * 864e5) } }, select: { stufe: true, text: true, createdAt: true } }),
    jetzt,
  );
  const STUFEN_TEXT = ["Gar nicht zufrieden", "Wenig zufrieden", "Teils, teils", "Zufrieden", "Sehr zufrieden"];

  return (
    <div className="space-y-6" data-testid="analyse">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-slate-900">Analyse</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Umsatz, Annahmequoten und Hinweise aus Ihren Vorschlägen und Rechnungen, keine Schätzungen von außen. Die Zahlen zeigen, was war; über die Gründe sagen sie nichts.
          </p>
          <p className="mt-2 text-sm">
            <Link href="/analyse/wirkung" className="font-medium text-brand-700 underline" data-testid="link-wirkung" data-hilfe="analyse-wirkung-link">Wirkungsbericht: vorher und heute im Vergleich →</Link>
          </p>
        </div>
        <nav className="flex rounded-full bg-white p-1 text-sm shadow-sm ring-1 ring-slate-200" aria-label="Zeitraum">
          {ZEITRAUM.map(([t, l]) => (
            <Link key={t} href={`/analyse?tage=${t}`} aria-current={t === tage ? "page" : undefined} className={`rounded-full px-3 py-1.5 ${t === tage ? "bg-brand-600 text-white" : "text-slate-600 hover:text-brand-700"}`}>
              {l}
            </Link>
          ))}
        </nav>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="card">
          <p className="text-sm text-slate-500">Umsatz aus angenommenen Vorschlägen</p>
          <div className="mt-1 flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
            <p className="text-2xl font-semibold tabular-nums text-slate-900" data-testid="kpi-umsatz">{eur(a.umsatz)}</p>
            <Verlauf werte={a.vergleich.verlauf.umsatz} beschreibung={verlaufText("Umsatz", a.vergleich.verlauf.umsatz, "€")} testid="verlauf-umsatz" />
          </div>
          <p className="mt-1 text-xs text-slate-500">{eur(a.privat)} selbst bezahlt · {eur(a.kasse)} Kasse</p>
          {umsatzVergleich && <p className="mt-1 text-xs text-slate-600" data-testid="vergleich-umsatz">{umsatzVergleich}</p>}
        </div>
        <div className="card">
          <p className="text-sm text-slate-500">Annahmequote</p>
          <div className="mt-1 flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
            <p className="text-2xl font-semibold tabular-nums text-slate-900">{a.quote == null ? "–" : `${a.quote} %`}</p>
            <Verlauf werte={a.vergleich.verlauf.quote} beschreibung={verlaufText("Annahmequote", a.vergleich.verlauf.quote, "%")} testid="verlauf-quote" />
          </div>
          <p className="mt-1 text-xs text-slate-500">{a.angenommen} von {a.entschieden} entschiedenen Vorschlägen</p>
          {quoteVergleich && <p className="mt-1 text-xs text-slate-600" data-testid="vergleich-quote">{quoteVergleich}</p>}
        </div>
        <div className="card">
          <p className="text-sm text-slate-500">Noch offen in Vorschlägen</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{eur(a.offenPotenzial)}</p>
          <p className="mt-1 text-xs text-slate-500">Selbstzahleranteil, noch nicht entschieden</p>
        </div>
        <Link href="/zahlungen" className="card hover:bg-slate-50">
          <p className="text-sm text-slate-500">Offene Rechnungen</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{formatCent(inv.offenCent)}</p>
          <p className={`mt-1 text-xs ${inv.ueberfaellig ? "text-red-700" : "text-slate-500"}`}>
            {inv.ueberfaellig ? `${inv.ueberfaellig} überfällig (${formatCent(inv.ueberfaelligCent)})` : "nichts überfällig"}
          </p>
        </Link>
      </div>

      <AnalyseExplorer leistungen={a.leistungen} themen={a.themen} arten={a.arten} monate={a.monate} />

      <div className="grid gap-6">
        <section className="space-y-3" data-testid="risiken">
          <h2 className="font-semibold text-slate-900">Hinweise</h2>
          {a.risiken.length === 0 && <p className="card text-sm text-slate-600">Gerade keine Hinweise. Sobald es welche gibt, stehen sie hier mit ihrer Grundlage.</p>}
          {a.risiken.map((r) => {
            const s = STUFE[r.stufe];
            return (
              <details key={r.id} className={`group rounded-2xl border p-4 ${s.cls}`} open={r.stufe === "hoch"}>
                <summary className="flex cursor-pointer list-none items-start gap-3">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${s.dot}`} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">{s.label}</span>
                    <span className="block font-medium text-slate-900">{r.titel}</span>
                  </span>
                  <span className="text-slate-400 transition group-open:rotate-90" aria-hidden="true">›</span>
                </summary>
                <dl className="mt-3 space-y-2 pl-5 text-sm">
                  {/* Ein reiner Zahlenhinweis (ohne „tun“) nennt seine Grundlage und legt nichts nahe. */}
                  <div><dt className="font-semibold text-slate-700">{r.tun ? "Warum das wichtig ist" : "Grundlage der Zahl"}</dt><dd className="text-slate-600">{ft(r.warum)}</dd></div>
                  {r.tun && <div><dt className="font-semibold text-slate-700">Was Sie tun können</dt><dd className="text-slate-600">{ft(r.tun)}</dd></div>}
                </dl>
              </details>
            );
          })}
          {a.staerken.length > 0 && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
              <p className="font-semibold text-emerald-900">Was gut läuft</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-emerald-900">
                {a.staerken.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </div>
          )}
        </section>
      </div>

      <section className="card" data-testid="faktoren">
        <h2 className="font-semibold text-slate-900">Zusagen im Vergleich</h2>
        <p className="mt-1 text-sm text-slate-600">Annahmequote je Gruppe. Verglichen wird erst ab {5} entschiedenen Fällen pro Gruppe, damit Zufall nicht wie ein Muster aussieht.</p>
        <div className="mt-5 grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {a.faktoren.map((f) => (
            <div key={f.frage} className="rounded-2xl bg-[#FBFAF8] p-4">
              <p className="font-medium text-slate-900">{ft(f.frage)}</p>
              {[f.a, f.b].map((g) => (
                <div key={g.label} className="mt-3">
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>{g.label} <span className="text-slate-500">({g.n})</span></span>
                    <b className="tabular-nums text-slate-900">{g.quote == null ? "–" : `${g.quote} %`}</b>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-slate-200">
                    <div className="h-2 rounded-full bg-brand-600" style={{ width: `${g.quote ?? 0}%` }} />
                  </div>
                </div>
              ))}
              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                {f.punkte != null && (
                  <b className="text-slate-800">{f.punkte === 0 ? "Kein Unterschied. " : `${Math.abs(f.punkte)} Punkte ${f.punkte > 0 ? "mehr" : "weniger"} bei „${f.a.label}“. `}</b>
                )}
                {f.erklaerung}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="card" id="rueckmeldungen" data-testid="rueckmeldungen">
        <h2 className="font-semibold text-slate-900">Rückmeldungen nach dem Termin</h2>
        <p className="mt-1 text-sm text-slate-600">
          {ft("„Wie zufrieden waren Sie mit Ihrem Besuch?“ aus dem Patientenportal, letzte ")}{rueck.tage} Tage. Ohne Namen; gezeigt wird erst ab {rueck.mindestens} Antworten.{" "}
          <Link href="/settings/rueckmeldung" className="text-brand-700 underline">Einstellungen</Link>
        </p>
        {rueck.genug ? (
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            <div>
              <p className="text-sm text-slate-500">Durchschnitt aus {rueck.anzahl} Antworten</p>
              <p className="font-display text-4xl tabular-nums text-slate-900" data-testid="rueckmeldungen-durchschnitt">{rueck.durchschnitt.toLocaleString("de-DE", { minimumFractionDigits: 1 })} <span className="text-base text-slate-500">von 5</span></p>
              <ul className="mt-3 space-y-2" data-testid="rueckmeldungen-verteilung">
                {rueck.verteilung.map((n, i) => (
                  <li key={i}>
                    <div className="flex justify-between text-xs text-slate-600">
                      <span>{i + 1} · {STUFEN_TEXT[i]}</span>
                      <b className="tabular-nums text-slate-900">{n}</b>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-slate-200">
                      <div className="h-2 rounded-full bg-brand-600" style={{ width: `${Math.round((n / rueck.anzahl) * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-sm text-slate-500">{ft("Was Patienten dazu geschrieben haben")}</p>
              {rueck.texte.length ? (
                <ul className="mt-2 max-h-80 space-y-2 overflow-y-auto" data-testid="rueckmeldungen-texte">
                  {rueck.texte.map((x, i) => (
                    <li key={i} className="rounded-xl bg-[#FBFAF8] p-3 text-sm text-slate-800">
                      <span className="block text-xs text-slate-500">{x.datum}</span>
                      {x.text}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-slate-600">Bisher hat niemand einen Satz dazugeschrieben.</p>
              )}
            </div>
          </div>
        ) : (
          <p className="mt-3 rounded-xl bg-[#FBFAF8] p-3 text-sm text-slate-600" data-testid="rueckmeldungen-zu-wenig">
            Bisher {rueck.anzahl === 1 ? "liegt 1 Antwort" : `liegen ${rueck.anzahl} Antworten`} vor. Durchschnitt, Verteilung und Texte erscheinen ab {rueck.mindestens} Antworten.
          </p>
        )}
      </section>

      <p className="text-xs text-slate-500">
        {ft("Umsatz = Preise der gewählten Optionen in angenommenen Vorschlägen, nach Ihren hinterlegten Preisen. Abgerechnet wird weiter über Ihre Praxissoftware; die Zahlen zeigen Muster, keine Buchhaltung.")}
      </p>
    </div>
  );
}
