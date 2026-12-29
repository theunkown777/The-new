import { PraxisFussLaden } from "@/components/PraxisFussLaden";
import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { mandatsReferenz, mandatsText } from "@/lib/sepa";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/tokens";
import { MODELLE, teilBezeichnung, type Modell } from "@/lib/modelle/markierung";
import { hauptModell } from "@/lib/modelle/fach";
import { epcPayload, formatIban, invoiceView, isOutstanding, paymentReference } from "@/lib/invoices";
import { fachText, mitFachWoertern } from "@/lib/fachText";
import { GERAET_UI, PORTAL_LANGS, PORTAL_LANG_NAMES, PORTAL_LOCALE, PORTAL_UI, pickPortalLang, portalDir, portalStatus, reminderLabel } from "@/lib/portalI18n";
import { PortalRueckmeldung } from "@/components/PortalRueckmeldung";
import { kurzPaket, kurzUebersetzer } from "@/lib/kurzcheckTexte";
import { fensterAb, offenerTermin } from "@/lib/rueckmeldung";
import { onlineZahlungStatus } from "@/lib/onlineZahlung";
import { PortalInvoice, type PortalInvoiceData, type PortalPruefungStand, type PortalText } from "@/components/PortalInvoice";
import { pruefLage } from "@/lib/portalPruefungServer";
import { Behandlungsweg, Laechelbogen } from "@/components/Behandlungsweg";
import { KassenSockel } from "@/components/KassenSockel";
import { moduleSet } from "@/lib/module";
import { PORTAL_SCHRITT, journey } from "@/lib/journey";
import { buildProposal, patientAnteile, resolvePrices, zuzahlungLage, type ZuzahlungLage } from "@/lib/proposals";
import { choicesSchema, vorschlagLesen } from "@/lib/proposalSchema";
import { praxisKennzeichen } from "@/lib/praxisKennung";
import { portalKennung, portalSymbole } from "@/lib/portalKopf";
import { darfAufGeraetMerken } from "@/lib/meinePraxenSchutz";
import { PraxisKennzeile, PraxisStreifen } from "@/components/PraxisKennung";
import { PraxisMerken } from "@/components/PraxisMerken";
import { PortalUngueltig } from "@/components/PortalUngueltig";
import { datumDE } from "@/lib/datum";
// Privat versichert: „Gesamt“ statt „Ihr Anteil“ (F2). Den Schlüssel gibt es schon übersetzt in der Patientenansicht.
import { UI, euro } from "@/lib/patientI18n";

export const dynamic = "force-dynamic";
// Tab-Titel, Titel der Web-App auf dem iPhone und Symbol tragen Praxisname und Gruppe (lib/praxisKennung.ts), damit
// Hausarzt und Zahnarzt auf einem Gerät nicht zweimal „Mein Portal“ heißen.
// Abwägung Diskretion, vollständig:
//   - Startbildschirm: Der kurze Praxisname steht sichtbar dort, aber nur, wenn der Patient das Portal selbst ablegt.
//     Auf dem iPhone kann er den Namen dabei ändern; im Installationsdialog von Chrome unter Android nicht immer.
//     Das Manifest (name) nennt Praxis und Fach; Android zeigt das beim Start der Web-App.
//   - Tab-Titel (auch auf den Unterseiten): Er erscheint bei jedem Besuch ohne Zutun des Patienten, im Verlauf, in der
//     Tab-Übersicht, im synchronisierten Verlauf (Google- oder Apple-Konto) und bei geteiltem Bildschirm.
//   - Dafür spricht: Ohne Namen sehen Portale verschiedener Praxen gleich aus, und Patienten öffnen leichter das falsche.
//     Der Link selbst steht ohnehin im Verlauf. Der Name des Patienten und Gesundheitsangaben stehen nie im Titel.
//   - Offene Rechtsfrage (Kanzlei): Ist der Praxisname im Titel ohne Wahl zulässig, gerade bei sensiblen Fächern?
//     Möglich wäre später, rein hinzufügend, ein neutraler Titel je Praxis (Einstellung der Praxis).
// Die Vorschau beim Teilen (openGraph) bleibt ohne Praxisnamen.
export async function generateMetadata(props: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const params = await props.params;
  const k = await portalKennung(params.token);
  return {
    title: k ? `${k.name} · ${fachText("Ihr Behandlungsweg", k.fach)}` : "Ihr Behandlungsweg",
    robots: { index: false, follow: false },
    referrer: "no-referrer",
    // Zahlungen nennt die Vorschau nur, wenn die Praxis das Modul „rechnungen“ eingeschaltet hat (F7).
    openGraph: { title: fachText("Ihr Behandlungsweg", k?.fach), description: k && !moduleSet(k).has("rechnungen") ? fachText("Ihr Behandlungsweg und Unterlagen Ihrer Praxis.", k.fach) : fachText("Ihr Behandlungsweg, Unterlagen und Zahlungen Ihrer Praxis.", k?.fach) },
    manifest: k ? `/portal/${params.token}/manifest.webmanifest` : undefined,
    appleWebApp: { capable: true, title: k?.kurzName ?? "Mein Portal", statusBarStyle: "default" },
    icons: k ? portalSymbole(k) : undefined,
  };
}

export async function generateViewport(props: { params: Promise<{ token: string }> }): Promise<Viewport> {
  const k = await portalKennung((await props.params).token);
  return k ? { themeColor: k.farbe } : {};
}

// Patientenportal: offene Rechnungen mit GiroCode, Vorschläge als Dokument.
// Gezeigt werden nur Vorname und Praxisname, keine Kassen- oder Geburtsdaten.
export default async function PortalPage(props: { params: Promise<{ token: string }>; searchParams: Promise<{ lang?: string; bezahlt?: string }> }) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  if (!/^[A-Za-z0-9_-]{20,128}$/.test(params.token)) return <PortalUngueltig token={params.token} lang={searchParams.lang} />;
  const now = new Date();
  const patient = await prisma.patient.findUnique({
    where: { portalTokenHash: hashToken(params.token) },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      birthDate: true,
      portalExpiresAt: true,
      portalViewedAt: true,
      practice: { select: { isDemo: true, name: true, specialty: true, stammdaten: true, buchungAktiv: true, accountHolder: true, iban: true, bic: true, proposalPrices: true, glaeubigerId: true, stripeAccountId: true, zusatzmodule: true } },
      invoices: { where: { status: { not: "STORNIERT" } }, orderBy: { dueDate: "asc" }, take: 50 },
      proposals: {
        where: { OR: [{ shareCreatedAt: { not: null } }, { status: { in: ["BESPROCHEN", "ANGENOMMEN"] } }] },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { id: true, createdAt: true, eigenanteilCent: true, status: true, patientResponse: true, patientRespondedAt: true, shareCreatedAt: true, patientViewedAt: true, agreedAt: true, baseTotalCent: true, planTotalCent: true, vereinbarungPapierAt: true, input: true, choices: true, patientChoices: true },
      },
      anamnesisForms: { where: { submittedAt: null, expiresAt: { gt: now } }, select: { id: true }, take: 1 },
      modellMarkierungen: { select: { modell: true, teil: true, notiz: true }, orderBy: { createdAt: "asc" } },
      appointments: { where: { start: { gte: now }, status: { in: ["GEPLANT", "BESTAETIGT"] } }, orderBy: { start: "asc" }, take: 1, select: { start: true, minutes: true } },
    },
  });
  if (!patient || !patient.portalExpiresAt || patient.portalExpiresAt < now) return <PortalUngueltig token={params.token} lang={searchParams.lang} />;
  if (!patient.portalViewedAt) await prisma.patient.update({ where: { id: patient.id }, data: { portalViewedAt: now } });

  const lang = pickPortalLang(searchParams.lang, (await headers()).get("accept-language"));
  // Deutsch in den Wörtern des Fachs („Ihre Apotheke“, „Ihr Beratungsvorschlag“); Übersetzungen bleiben, wie sie sind.
  const t = lang === "de" ? mitFachWoertern(PORTAL_UI.de, patient.practice.specialty) : PORTAL_UI[lang];
  const kt = kurzUebersetzer(kurzPaket(lang, { fach: patient.practice.specialty })).t;
  const locale = PORTAL_LOCALE[lang];
  const date = (d: Date) => datumDE(d, { day: "2-digit", month: "2-digit", year: "numeric" }, locale);
  const money = (c: number) => (c / 100).toLocaleString(locale, { style: "currency", currency: "EUR" });
  const { practice } = patient;
  const kennung = praxisKennzeichen(practice);
  // Pilot-Kern (F7): Behandlungsweg, Vorschlag, Wahl bestätigen, Anamnese und Dokumente sind immer da.
  // Rechnungen, Rückmeldung, Termin, Fragen vor dem Termin und „Gerät merken“ nur mit dem passenden Zusatzmodul (lib/module.ts).
  const m = moduleSet(practice);
  const mitRechnungen = m.has("rechnungen");
  const rechnungen = mitRechnungen ? patient.invoices : [];
  // „Diese Praxis auf diesem Gerät merken“ nur auf Geräten ohne Praxis-Sitzung und ohne Empfangsmodus (lib/meinePraxenSchutz.ts).
  // Dazu nur mit dem Modul „geraet“ (F7).
  const merkenErlaubt = darfAufGeraetMerken((await cookies()).getAll().map((c) => c.name)) && m.has("geraet");
  const geraet = lang === "de" ? mitFachWoertern(GERAET_UI.de, practice.specialty) : GERAET_UI[lang];
  const bank = practice.iban ? { name: practice.accountHolder || practice.name, iban: practice.iban, bic: practice.bic } : null;

  const onlineAktiv = onlineZahlungStatus().aktiv;
  // Geburtsdatum-Prüfung vor dem Lastschriftmandat (S5). Das Geburtsdatum selbst geht nicht an den Browser,
  // außer als Hinweis in Demo-Praxen (erfundene Patienten). Ohne hinterlegtes Geburtsdatum wird Lastschrift
  // nicht angeboten; Überweisung und Online-Zahlung bleiben.
  const pruefung: PortalPruefungStand = {
    status: (await pruefLage(params.token, patient)).status,
    lang,
    demoDatum: practice.isDemo && patient.birthDate ? patient.birthDate.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" }) : null,
  };
  const open = rechnungen.filter((i) => isOutstanding(i.status));
  const done = rechnungen.filter((i) => i.status === "BEZAHLT").slice(0, 10);
  const openInvoices: PortalInvoiceData[] = await Promise.all(
    open.map(async (i) => {
      const v = invoiceView(i, now);
      const reference = paymentReference(i.number, patient.lastName);
      const qr = bank
        ? await QRCode.toDataURL(epcPayload({ ...bank, amountCent: i.amountCent, reference }), { errorCorrectionLevel: "M", margin: 1, width: 220 })
        : null;
      return {
        id: i.id,
        title: i.title,
        number: i.number,
        amount: money(i.amountCent),
        amountPlain: (i.amountCent / 100).toFixed(2).replace(".", ","),
        status: (i.reminderLevel > 0 && i.status === "OFFEN" ? `${reminderLabel(i.reminderLevel, lang)} · ` : "") + portalStatus(v.key, v.days, lang),
        tone: v.tone,
        reported: i.status === "GEMELDET",
        wantsInstallments: i.wantsInstallments,
        reference,
        qr,
        due: [datumDE(i.dueDate, { day: "numeric" }, locale), datumDE(i.dueDate, { month: "short" }, locale)] as [string, string],
        sepa: !!i.sepaMandatAt,
        online: onlineAktiv && !!practice.stripeAccountId && i.amountCent > 0,
        mandat: practice.glaeubigerId && patient.birthDate && i.status === "OFFEN" && !i.sepaExportedAt ? mandatsText(practice.accountHolder || practice.name, practice.glaeubigerId, mandatsReferenz(i.number)) : null,
      };
    }),
  );
  // Nur Texte (keine Funktionen) an die Client-Komponente geben.
  const text = Object.fromEntries(Object.entries(t).filter(([, v]) => typeof v === "string")) as PortalText;
  const openCent = open.reduce((s, i) => s + i.amountCent, 0);
  const docs = patient.proposals.length + patient.anamnesisForms.length;

  // Behandlungsweg des aktuellen Vorschlags und die Aufteilung Kasse / Eigenanteil.
  const current = patient.proposals[0] ?? null;
  const weg = journey({ proposal: current, invoices: rechnungen, anamnesisSubmitted: false, rechnungenAn: mitRechnungen }, now);
  let split: { kasse: number; eigen: number } | null = null;
  let privat = false;
  // Gesetzliche Zuzahlung am Jahreswechsel: Regel und Fall stehen unter den Beträgen, wenn der Eigenanteil davon abhängt
  let zz: ZuzahlungLage | null = null;
  if (current) {
    const input = vorschlagLesen(current);
    // Angenommen: die vereinbarte Wahl. Sonst die Wahl des Patienten, wenn er schon geantwortet hat.
    const wahl = choicesSchema.safeParse(current.status === "ANGENOMMEN" ? current.choices : current.patientChoices ?? current.choices);
    if (input.success) {
      privat = input.data.patient.insurance === "PKV";
      const positionen = buildProposal(input.data, resolvePrices(practice.proposalPrices)).filter((i) => i.options.length);
      const gewaehlt = wahl.success ? wahl.data : {};
      split = patientAnteile(positionen, gewaehlt, input.data.patient);
      zz = zuzahlungLage(positionen, gewaehlt, input.data.patient, now);
    }
  }

  // Anatomie-Modell: Zahnarztpraxis zeigt das Gebiss, alle anderen den Körper
  const modellArt = hauptModell(practice.specialty);
  const modellMarken = patient.modellMarkierungen.filter((m): m is typeof m & { modell: Modell } => (MODELLE as readonly string[]).includes(m.modell));

  const naechsterTermin = patient.appointments[0] ?? null;
  // Eine Frage nach dem Termin: der jüngste erschienene Termin der letzten 14 Tage, zu dem noch keine Antwort vorliegt.
  // Nur mit dem Modul „rueckmeldung“ (braucht „termine“); sonst keine Abfrage.
  const besuch = m.has("rueckmeldung")
    ? offenerTermin(
        await prisma.appointment.findMany({ where: { patientId: patient.id, status: "ERSCHIENEN", start: { gte: fensterAb(now), lte: now }, rueckmeldung: null }, orderBy: { start: "desc" }, take: 3, select: { id: true, start: true, status: true } }),
        now,
      )
    : null;
  const dir = portalDir(lang);
  const pfeil = dir === "rtl" ? "←" : "→";

  // „Als Nächstes“: Text und Ziel kommen aus einer Quelle. Verlangt der Weg gerade nichts von der Person (ziel null),
  // zeigt die Karte den ersten anderen offenen Punkt: Rechnung, Vorschlag zur Wahl, Unterschrift, Fragebogen.
  const openProposal = patient.proposals.find((p) => (p.status === "ENTWURF" || p.status === "BESPROCHEN") && !p.patientResponse);
  const ohneUnterschrift = patient.proposals.find((p) => p.status !== "ABGELEHNT" && !p.agreedAt && (p.patientResponse || p.status === "ANGENOMMEN"));
  const fragebogen = patient.anamnesisForms[0] ?? null;
  // Die im Portal gewählte Sprache geht in den Vorschlag mit (sonst entscheidet dort wieder der Browser).
  const sprachZusatz = lang === "de" ? "" : `?lang=${lang}`;
  const vorschlagHref = (id: string) => `/portal/${params.token}/vorschlag/${id}${sprachZusatz}`;
  const naechster: { text: string; href: string | null } =
    weg.ziel === "vorschlag" && current
      ? { text: weg.patient, href: vorschlagHref(current.id) }
      : weg.ziel === "rechnungen" && open.length
        ? { text: weg.patient, href: "#rechnungen" }
        : open.length
          ? { text: PORTAL_SCHRITT.rechnung, href: "#rechnungen" }
          : openProposal
            ? { text: "Ihren Vorschlag ansehen und wählen.", href: vorschlagHref(openProposal.id) }
            : ohneUnterschrift
              ? { text: PORTAL_SCHRITT.unterschrift, href: `/portal/${params.token}/vereinbarung/${ohneUnterschrift.id}${sprachZusatz}` }
              : fragebogen
                ? { text: PORTAL_SCHRITT.fragebogen, href: `/portal/${params.token}/anamnese/${fragebogen.id}${sprachZusatz}` }
                : { text: weg.patient, href: null };

  return (
    <main className="min-h-screen bg-[#F5F2EE]" lang={lang} dir={dir} data-testid="portal">
      {/* Farbstreifen der Praxis-Gruppe (Zahn, Arzt, Therapie): Portale verschiedener Praxen sehen verschieden aus. */}
      <PraxisStreifen k={kennung} />
      <div className="mx-auto max-w-xl px-4 pb-16 pt-6 sm:pt-10">
        {/* Sorrida-Portal: mittig aufgebaut, der Behandlungsweg zuerst, dann die Begrüßung und der eine nächste Schritt */}
        <header className="flex flex-col items-center gap-1 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/sorrida-mark.webp" alt="" className="h-10 w-10" />
          <span className="text-sm font-medium text-slate-600" data-testid="portal-praxisname">{practice.name}</span>
          <PraxisKennzeile k={kennung} />
        </header>

        <section className="mt-5 rounded-[2rem] bg-brand-50 px-5 pb-5 pt-6 text-center" aria-labelledby="weg" data-testid="portal-weg">
          <h2 id="weg" className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">{t.wayTitle}</h2>
          <div className="mt-4">
            <Behandlungsweg erreicht={weg.erreicht} aktuell={weg.aktuell} abgelehnt={weg.abgelehnt} size="gross" labels={t.stations.split("|")} animate name={fachText("Ihr Behandlungsweg", patient.practice.specialty).replace(/^Ihre? /, "")} />
          </div>
          <h1 className="font-display mt-3 text-4xl leading-tight text-slate-900">{t.hello(patient.firstName)}</h1>
          {naechster.href ? (
            <a href={naechster.href} className="mt-4 flex items-center gap-3 rounded-2xl bg-white p-4 text-start shadow-[0_10px_30px_-22px_rgba(36,32,31,.6)]" data-testid="portal-summary">
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold uppercase tracking-wide text-brand-700">{t.next}</span>
                <span className="block text-lg leading-snug text-slate-900">{t.step(naechster.text)}</span>
              </span>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-600 text-white" aria-hidden="true">{pfeil}</span>
            </a>
          ) : (
            <div className="mt-4 rounded-2xl bg-white p-4 text-start shadow-[0_10px_30px_-22px_rgba(36,32,31,.6)]" data-testid="portal-summary">
              <span className="block text-lg leading-snug text-slate-900">{t.step(naechster.text)}</span>
            </div>
          )}
          {split && split.kasse + split.eigen > 0 && current?.status !== "ABGELEHNT" && (
            <>
              <KassenSockel className="mt-4 text-start" kasse={split.kasse} eigen={split.eigen} kasseZeigen={!privat} labels={{ kasse: t.kassePays, eigen: privat ? UI[lang].total : t.yourShare }} />
              {zz && zz.summe[2027] - zz.summe[2026] >= 0.5 && (
                <p className="mt-2 text-start text-xs leading-relaxed text-slate-600" role="note" data-testid="portal-zuzahlung">
                  {zz.arten.map((art) => UI[lang].zuzahlungRegel({ art })).join(" ")} {UI[lang].zuzahlungGilt(zz.fall)}
                  {zz.fall.jahr === 2026 && (
                    <>
                      {" "}
                      {UI[lang].zuzahlungAnders(zz.anders)} <b className="whitespace-nowrap tabular-nums text-slate-900">{euro(zz.summe[2027], lang)}</b>
                    </>
                  )}
                </p>
              )}
            </>
          )}
          {/* Offener Betrag, wenn es Rechnungen gibt. „Alles erledigt“ sagt die Karte darüber selbst, und nur, wenn nichts mehr aussteht. */}
          {mitRechnungen && open.length > 0 && (
            <p className="mt-3 text-sm text-slate-600" data-testid="portal-offen">
              {t.openTotal}: <b className="tabular-nums text-slate-900">{money(openCent)}</b> · {t.nextDue(date(open[0].dueDate))}
            </p>
          )}
        </section>

        {searchParams.bezahlt && mitRechnungen && (
          <p className="mb-4 rounded-xl bg-salbei-50 p-3 text-sm text-salbei-900" role="status" data-testid="online-danke">
            {t.paidOnlineThanks}
          </p>
        )}
        {m.has("rueckmeldung") && besuch && (
          <section className="mt-8" aria-labelledby="rueckmeldung-titel" data-testid="portal-rueckmeldung">
            <h2 id="rueckmeldung-titel" className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Laechelbogen className="h-2 w-8 text-brand-600" />{t.feedbackTitle}</h2>
            <PortalRueckmeldung
              token={params.token}
              appointmentId={besuch.id}
              t={{
                title: t.feedbackTitle,
                visit: t.feedbackVisit(besuch.start.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" })),
                scale: t.feedbackScale.split("|"),
                note: t.feedbackNote,
                privacy: t.feedbackPrivacy,
                send: t.feedbackSend,
                pick: t.feedbackPick,
                thanks: t.feedbackThanks,
                publicText: t.feedbackPublic,
                publicLink: t.feedbackPublicLink,
                failed: t.failed,
              }}
            />
          </section>
        )}
        {m.has("termine") && (practice.buchungAktiv || naechsterTermin) && (
          <section className="mt-8" aria-labelledby="termin" data-testid="portal-termin-hinweis" lang="de" dir="ltr">
            <h2 id="termin" className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Laechelbogen className="h-2 w-8 text-brand-600" />Ihr Termin</h2>
            <div className="mt-3 rounded-2xl bg-white p-4">
              {naechsterTermin
                ? <p className="text-sm text-slate-800">Nächster Termin: <b>{naechsterTermin.start.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Berlin" })}, {naechsterTermin.start.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" })} Uhr</b></p>
                : <p className="text-sm text-slate-600">Buchen Sie Ihren nächsten Termin selbst. Sie sehen nur Zeiten, die wirklich frei sind.</p>}
              {practice.buchungAktiv && <a href={`/portal/${params.token}/termin`} className="btn-primary mt-3 inline-block" data-testid="portal-termin-link">{naechsterTermin ? "Termine ansehen oder weiteren buchen" : "Termin buchen"}</a>}
            </div>
          </section>
        )}

        {m.has("kurzcheck") && (
        <section className="mt-8" aria-labelledby="fragen" data-testid="portal-fragen-hinweis">
          <h2 id="fragen" className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Laechelbogen className="h-2 w-8 text-brand-600" />{kt("vorTermin")}</h2>
          <a href={`/portal/${params.token}/fragen${lang === "de" ? "" : `?lang=${lang}`}`} className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-white p-4 hover:bg-brand-50" data-testid="portal-fragen-link">
            <span>
              <span className="block font-medium text-slate-900">{kt("fuenf")}</span>
              <span className="text-sm text-slate-600">{kt("fuenfText")}</span>
            </span>
            <span className="shrink-0 rounded-full bg-brand-600 px-3 py-1 text-sm font-medium text-white">{kt("starten")}</span>
          </a>
        </section>
        )}

        {/* Das Modell erscheint nur, wenn die Praxis dort etwas für diese Person markiert hat. */}
        {modellMarken.length > 0 && (
        <section className="mt-8" aria-labelledby="modell" data-testid="portal-modell-hinweis" lang="de" dir="ltr">
          <h2 id="modell" className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Laechelbogen className="h-2 w-8 text-brand-600" />{modellMarken.length ? fachText("Von Ihrer Praxis im Modell markiert", patient.practice.specialty) : modellArt === "gebiss" ? "Ihr Gebiss im Modell" : "Im Modell ansehen und verstehen"}</h2>
          <div className="mt-3 rounded-2xl bg-white p-4">
            {modellMarken.length > 0 ? (
              <>
                <p className="text-sm text-slate-700">{practice.name} hat für Sie markiert:</p>
                <ul className="mt-2 space-y-1.5">
                  {modellMarken.map((m) => (
                    <li key={`${m.modell}-${m.teil}`} className="flex gap-2 text-sm">
                      <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-600" aria-hidden="true" />
                      <span className="min-w-0"><span className="font-medium text-slate-900">{teilBezeichnung(m.modell, m.teil)}</span>{m.notiz && <span className="text-slate-600">: {m.notiz}</span>}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-sm text-slate-600">Sehen Sie im Modell, wo etwas sitzt und was dort gemacht wird, mit verständlicher Erklärung.</p>
            )}
            <a href={`/portal/${params.token}/modell${lang === "de" ? "" : `?lang=${lang}`}`} className="btn-primary mt-3 inline-block" data-testid="portal-modell-link">Im Modell ansehen</a>
          </div>
        </section>
        )}
        {mitRechnungen && openInvoices.length > 0 && (
          <section className="mt-8" aria-labelledby="rechnungen">
            <h2 id="rechnungen" className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Laechelbogen className="h-2 w-8 text-brand-600" />{t.invoices}</h2>
            {!bank && <p className="mt-3 rounded-2xl bg-white p-4 text-sm text-slate-600">{t.noBank}</p>}
            <ul className="mt-3 space-y-3">
              {openInvoices.map((i, idx) => (
                <li key={i.id}>
                  <PortalInvoice token={params.token} inv={i} bank={bank ? { name: bank.name, iban: formatIban(bank.iban) } : null} t={text} startOpen={idx === 0 && openInvoices.length === 1} mandat={i.mandat} pruefung={pruefung} fach={patient.practice.specialty} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {(docs > 0 || patient.anamnesisForms.length > 0) && (
          <section className="mt-8" aria-labelledby="dokumente">
            <h2 id="dokumente" className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Laechelbogen className="h-2 w-8 text-brand-600" />{t.documents}</h2>
            <ul className="mt-3 space-y-3">
              {patient.anamnesisForms.map((f) => (
                <li key={f.id}>
                  <a href={`/portal/${params.token}/anamnese/${f.id}${sprachZusatz}`} className="flex items-center justify-between gap-3 rounded-2xl bg-brand-50 p-4 hover:bg-brand-100" data-testid="portal-anamnese">
                    <span>
                      <span className="block font-medium text-slate-900">{t.anamnesisTitle}</span>
                      <span className="text-sm text-slate-600">{t.anamnesis}</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-brand-700 px-3 py-1 text-sm font-medium text-white">{t.fillIn}</span>
                  </a>
                </li>
              ))}
              {patient.proposals.map((p) => {
                const open = (p.status === "ENTWURF" || p.status === "BESPROCHEN") && !p.patientResponse;
                return (
                  <li key={p.id}>
                    <a href={`/portal/${params.token}/vorschlag/${p.id}${sprachZusatz}`} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 hover:bg-brand-50" data-testid="portal-vorschlag">
                      <span>
                        <span className="block font-medium text-slate-900">{t.proposalDoc(date(p.createdAt))}</span>
                        <span className="text-sm text-slate-500">
                          {t.eigen}: {money(p.eigenanteilCent)} · {p.status === "ABGELEHNT" ? t.declined : p.status === "ANGENOMMEN" ? t.accepted : p.patientResponse ? t.answered : t.waiting}
                        </span>
                      </span>
                      <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ${open ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-700"}`}>{open ? t.choose : t.show}</span>
                    </a>
                    {/* Unterschreiben erst, wenn der Patient gewählt hat oder die Praxis die Wahl festgehalten hat. */}
                    {p.status !== "ABGELEHNT" && (p.agreedAt || p.patientResponse || p.status === "ANGENOMMEN") && (
                      p.agreedAt ? (
                        <p className="mt-1 px-4 text-sm text-salbei-700">✓ {t.signed} · {date(p.agreedAt)}</p>
                      ) : (
                        <a href={`/portal/${params.token}/vereinbarung/${p.id}${sprachZusatz}`} className="mt-1 block px-4 py-2 text-sm font-medium text-brand-700 underline" data-testid="portal-unterschreiben">
                          {t.sign} {pfeil}
                        </a>
                      )
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {mitRechnungen && done.length > 0 && (
          <section className="mt-8" aria-labelledby="erledigt">
            <h2 id="erledigt" className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Laechelbogen className="h-2 w-8 text-brand-600" />{t.history}</h2>
            <ul className="mt-3 divide-y divide-slate-200 rounded-2xl bg-white">
              {done.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate text-slate-800">{i.title}</span>
                    <span className="text-xs text-slate-500">{t.invoiceNo} {i.number}</span>
                  </span>
                  <span className="text-end">
                    <span className="block tabular-nums text-slate-900">{money(i.amountCent)}</span>
                    <span className="text-xs font-medium text-salbei-700">✓ {t.paid}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="mt-10 space-y-1 text-center text-xs text-slate-500">
          <nav className="mb-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-sm" aria-label="Sprache" data-testid="portal-sprachen">
            {PORTAL_LANGS.map((l) => (
              <a key={l} href={`?lang=${l}`} lang={l} aria-current={l === lang ? "true" : undefined} className={`ziel min-h-[44px] ${l === lang ? "font-semibold text-brand-700 underline" : "text-slate-600 hover:text-brand-700"}`}>
                {PORTAL_LANG_NAMES[l]}
              </a>
            ))}
          </nav>
          <p>{mitRechnungen ? t.privacy : t.privacyOhneZahlung}</p>
          {m.has("geraet") && <p data-testid="startbildschirm">{t.homescreen}</p>}
          <p>{t.valid(date(patient.portalExpiresAt))}</p>
          {merkenErlaubt && (
            <PraxisMerken
              eintrag={{ token: params.token, vorname: patient.firstName, praxisName: practice.name, fachKurz: kennung.fachKurz, gruppe: kennung.gruppe, ort: kennung.ort, gueltigBis: patient.portalExpiresAt.toISOString() }}
              t={{
                merken: geraet.merken,
                merkenHinweis: geraet.merkenHinweis,
                gemerkt: geraet.gemerkt,
                voll: geraet.voll,
                nichtMoeglich: geraet.nichtMoeglich,
                nichtGemerkt: geraet.nichtGemerkt,
                liste: geraet.liste,
                aehnlichFrage: geraet.aehnlichFrage,
                aehnlichErsetzen: geraet.aehnlichErsetzen,
                aehnlichBeide: geraet.aehnlichBeide,
              }}
              listeHref={lang === "de" ? "/meine-praxen" : `/meine-praxen?lang=${lang}`}
            />
          )}
          {/* Anbieter gegenüber dem Patienten ist die Praxis: ihre Angaben und der Hinweis auf Sorrida als technischen Dienst */}
          <PraxisFussLaden patientId={patient.id} className="!mt-4 border-t border-slate-200 pt-4" />
        </footer>
      </div>
    </main>
  );
}
