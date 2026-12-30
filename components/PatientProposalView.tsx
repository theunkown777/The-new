"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ABGEWAEHLT,
  aufpreisGegenBasis,
  eigenImAnderenFall,
  festzuschuss2027Amtlich,
  geringsteWahl,
  istFreiwillig,
  isZahnersatz,
  money,
  nurZuzahlung,
  patientAnteile,
  typeLabelOf,
  summarize,
  summeOhneZuzahlung,
  vergleicheJahre,
  zuzahlungLage,
  type PatientFactors,
  type ProposalItem,
} from "@/lib/proposals";
import { installmentOffer, type Installments } from "@/lib/installments";
import { PATIENT_LANGS, aufpreisAnzeige, datum, euro, kostenHinweis, langDir, langName, tr, uebersetzung, uiFuer, type PatientLang } from "@/lib/patientI18n";
import { einrichtungWoerter } from "@/lib/fachWoerter";
import { EINFACH_SCHALTER } from "@/lib/i18n/de-einfach";
import { vorleseTeile } from "@/lib/vorlesen";
import { ErinnernBlock, TeilenBlock, VorlesenKnopf, type LeseLinkZeile } from "@/components/PatientExtras";
import { ZweitmeinungVergleich, type ZweitmeinungProps } from "@/components/ZweitmeinungVergleich";
import { NutzenQuelleLink } from "@/components/NutzenQuelleLink";
import { hinweisNebenAufpreis } from "@/lib/aufpreisSatz";
import { istKasseImPunkt } from "@/lib/vorschlagStand";
import { patientBehandlungen, vorleseFolge } from "@/lib/patientBehandlungen";
import { zuzahlungArt } from "@/lib/zuzahlung";

/** Sprachen in lateinischer Schrift: Nur für sie ist die Serifenschrift der Überschriften geladen (app/layout.tsx). */
const SERIFE_SPRACHEN = new Set<string>(["de", "en", "tr", "pl"]);

type Props = {
  token: string;
  /** Abweichende Adresse für die Rückmeldung (Patientenportal). */
  postUrl?: string;
  /** Zurück-Link, z. B. ins Patientenportal. */
  backHref?: string;
  practiceName: string;
  firstName: string;
  items: ProposalItem[];
  patient: PatientFactors;
  initialChoices: Record<string, string>;
  /** Was die Praxis ausdrücklich vorgemerkt hat, je Position; erscheint erst auf Wunsch als Kontrolle. Leer, wenn nichts vorgemerkt ist. */
  empfehlung: Record<string, string>;
  alreadyResponded: string | null;
  showJahresvergleich: boolean;
  tageBisStichtag: number;
  expiresAt: string;
  installments: Installments;
  lang: PatientLang;
  /** "Ihrer Hautärztin oder Ihrem Hautarzt"; ohne Angabe nennt die Einleitung die Zahnärztin nur bei `dental`, sonst „Ihrer Praxis“. */
  arztDativ?: string;
  dental?: boolean;
  /** Therapiepraxis (Heilmittel): eigener Hinweistext statt GOÄ/IGeL. */
  therapie?: boolean;
  /** Fach des Vorschlags (input.fach): deutsche Texte in den Wörtern des Fachs, Hinweis der Klinik. Fehlt bei alten Zahn-Vorschlägen. */
  fach?: string | null;
  /** Sprachwahl ausblenden (false). Ohne Angabe wird sie gezeigt. */
  translatable?: boolean;
  /** Zweitmeinung zum Vergleich (Patienten-Link und Portal). */
  zweitmeinung?: ZweitmeinungProps;
  /** Adresse der Kostenübersicht als PDF; ohne Angabe gibt es den Knopf nicht. */
  pdfUrl?: string;
  /** Lese-Link für Vertrauenspersonen: Schnittstelle, aktive Links und Obergrenze. */
  share?: { apiUrl: string; links: LeseLinkZeile[]; max: number; neuErlaubt?: boolean };
  /** „Erinnern Sie mich“: Schnittstelle und der schon gewählte Tag. Nur bei offenen Vorschlägen übergeben. */
  remind?: { apiUrl: string; am: string | null };
  /**
   * Lese-Ansicht für eine Vertrauensperson: nur die Möglichkeiten und Beträge. Keine Auswahl, keine Antwort,
   * keine Zweitmeinung, kein PDF, kein Vorname, nichts von dem, was der Patient gewählt oder geschrieben hat.
   */
  readOnly?: boolean;
  /** Geprüfte Übersetzungen eigener Leistungen der Praxis (deutscher Text → Übersetzung), lib/eigeneLeistung.ts. */
  zusatz?: Record<string, string>;
};

/**
 * Regeltext in der gewählten Sprache. Was es nur auf Deutsch gibt, wird als Deutsch ausgezeichnet:
 * richtige Schreibrichtung in der arabischen Ansicht und richtige Aussprache in Vorleseprogrammen.
 */
function Rt({ text, lang, z }: { text: string; lang: PatientLang; z?: Record<string, string> }) {
  const u = uebersetzung(text, lang, z);
  return u.stand === "deutsch" ? (
    <span lang="de" dir="ltr">
      {u.text}
    </span>
  ) : (
    <>{u.text}</>
  );
}

export function PatientProposalView(props: Props) {
  const { items, patient, lang, zusatz } = props;
  const readOnly = !!props.readOnly;
  // „Einfache Sprache“ gibt es nur in der deutschen Ansicht; sie ersetzt die Rahmentexte, nicht die Namen der Leistungen.
  const [einfach, setEinfach] = useState(false);
  const t = useMemo(() => uiFuer(lang, einfach, props.fach), [lang, einfach, props.fach]);
  // Solange die Tabelle 2027 nicht eingelesen ist, heißen die Beträge für 2027 „voraussichtlich“ (wie im Editor und im Brief).
  const vorlaeufig2027 = !festzuschuss2027Amtlich();
  const dir = langDir(lang);
  const fmt = (n: number) => euro(n, lang);
  // Aufpreis gegenüber der Kassen- bzw. Basisleistung: dieselbe Regel wie im Schreiben und in der Praxisansicht.
  const aufpreisCtx = { zahn: props.dental === true, alle: items };
  // Liegt ein gezeigter Regeltext nicht (ganz) in der gewählten Sprache vor, sagt die Ansicht das dazu.
  const teilsDeutsch = useMemo(
    () =>
      lang !== "de" &&
      items.some((i) =>
        [
          i.title,
          i.where,
          ...i.notes.filter((n) => n.kind === "info").map((n) => n.text),
          ...i.options.flatMap((o) => [o.name, typeLabelOf(o, patient.insurance), ...o.benefits, ...(o.hinweis ? [o.hinweis] : []), ...(o.nutzen ? [o.nutzen] : []), ...(o.einordnung ? [o.einordnung] : []), ...(o.aufpreisFest ? [o.aufpreisFest] : [])]),
        ].some((x) => uebersetzung(x, lang, zusatz).stand !== "ganz"),
      ),
    [items, lang, patient.insurance, zusatz],
  );
  // Nichts ist vorausgewählt: Die Patientin oder der Patient entscheidet selbst.
  // Automatisch gesetzt ist nur, wo es ohnehin nur die Kassenleistung gibt. Eine einzelne
  // Selbstzahlerleistung ist freiwillig: nicht vorausgewählt und wieder abwählbar.
  const [choices, setChoices] = useState<Record<string, string>>(() => {
    const c: Record<string, string> = {};
    for (const i of items) {
      const own = props.initialChoices[i.key];
      if (own && i.options.some((o) => o.id === own)) c[i.key] = own;
      else if (i.options.length === 1 && !istFreiwillig(i)) c[i.key] = i.options[0].id;
    }
    return c;
  });
  const [recOpen, setRecOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (recOpen && !d.open) d.showModal?.();
    if (!recOpen && d.open) d.close();
  }, [recOpen]);
  const [note, setNote] = useState("");
  const [wantsInstallments, setWantsInstallments] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">(props.alreadyResponded ? "sent" : "idle");
  const [error, setError] = useState("");

  const gewaehlt = (item: ProposalItem) => item.options.find((o) => o.id === choices[item.key]) ?? null;
  const waehle = (key: string, id: string | null) => setChoices((c) => (id ? { ...c, [key]: id } : Object.fromEntries(Object.entries(c).filter(([k]) => k !== key))));
  // Ein Kasten je Behandlung, die Zusätze stehen darunter: sonst stünde derselbe Titel für jeden Zusatz noch einmal da.
  const behandlungen = useMemo(() => patientBehandlungen(items), [items]);
  const anzahlZusaetze = behandlungen.flatMap((b) => b.zusaetze).length;
  const chosenItems = useMemo(() => items.filter((i) => i.options.some((o) => o.id === choices[i.key])), [items, choices]);
  const offen = items.filter((i) => !choices[i.key] && !istFreiwillig(i));
  const sum = useMemo(() => summarize(chosenItems, choices, patient), [chosenItems, choices, patient]);
  // Es stehen Entscheidungen aus und noch keine Position ist gewählt: Die Kacheln oben zeigen dann keinen Betrag.
  const nochNichtsGewaehlt = offen.length > 0 && chosenItems.length === 0;
  const jahre = useMemo(() => vergleicheJahre(chosenItems, choices, patient), [chosenItems, choices, patient]);
  const zeigtJahre = props.showJahresvergleich && jahre.betroffen && jahre.mehrkosten > 0.5;
  // Gesetzliche Zuzahlung am Jahreswechsel (alle Fächer): welcher Tag zählt und wofür die Beträge hier gelten. Sind sie für
  // eine erste Behandlung bis 31.12.2026 gerechnet, steht der höhere Betrag ab 1.1.2027 je Option und unten bei der Summe.
  const zz = useMemo(() => zuzahlungLage(items, choices, patient), [items, choices, patient]);
  const zzSpaeter = zz?.fall.jahr === 2026;
  const zzSumme = useMemo(() => (zzSpaeter ? summarize(chosenItems, choices, { ...patient, zuzahlungJahr: 2027 }).eigen : 0), [zzSpaeter, chosenItems, choices, patient]);
  const zzHinweise = zz ? [...zz.arten.map((art) => t.zuzahlungRegel({ art })), ...(zz.mitBetrag ? [t.zuzahlungGilt(zz.fall)] : [])] : [];
  const zzZeile = zz && zzSumme - sum.eigen >= 0.5 ? { label: t.zuzahlungAnders(zz.anders), betrag: fmt(zzSumme) } : null;
  // Gewählte Kassenleistung ohne hinterlegten Preis: Ihre Zuzahlung fehlt in der Summe, das steht unter dem Betrag.
  const plusZuzahlung = summeOhneZuzahlung(chosenItems, choices, patient) ? `+ ${t.coPayment}` : "";
  // Für die Kachel oben: was die gesetzliche Kasse bei der aktuellen Auswahl voraussichtlich trägt (PKV: 0). Eine
  // geschätzte Erstattung von Tarif oder Zusatzversicherung steht nur als „falls“ dabei (F2).
  const anteile = useMemo(() => {
    const pa = patientAnteile(chosenItems, choices, patient);
    return { kasse: pa.kasse, zusatz: pa.erstattet };
  }, [chosenItems, choices, patient]);
  // Varianten für die Kontrolle: Empfehlung und geringster Eigenanteil je Position.
  // Freiwillige Positionen (Zusätze) bleiben dabei abgewählt (lib/proposals.ts geringsteWahl).
  const lowChoices = useMemo(() => geringsteWahl(items, patient), [items, patient]);
  // Hinweis "Bitte wählen Sie noch" verschwindet, sobald alles gewählt ist.
  useEffect(() => {
    if (state === "error" && offen.length === 0) {
      setError("");
      setState("idle");
    }
  }, [choices]); // eslint-disable-line react-hooks/exhaustive-deps
  const hatVormerkung = Object.values(props.empfehlung).some(Boolean);
  const recSum = useMemo(() => summarize(items, props.empfehlung, patient).eigen, [items, props.empfehlung, patient]);
  const lowSum = useMemo(() => summarize(items, lowChoices, patient).eigen, [items, lowChoices, patient]);
  const gkv = patient.insurance === "GKV";
  const offer = installmentOffer(sum.eigen, props.installments);
  const until = datum(props.expiresAt, lang);

  async function send(response: "INTERESSE" | "RUECKRUF") {
    if (response === "INTERESSE" && offen.length > 0) {
      setError(t.missing(offen.map((i) => tr(i.title, lang, zusatz)).join(", ")));
      setState("error");
      document.getElementById(`pos-${offen[0].key}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setState("sending");
    setError("");
    // Nicht angetippte freiwillige Leistungen gehen ausdrücklich als „nicht gewünscht“ an die Praxis.
    const chosen = Object.fromEntries(
      items.map((i) => [i.key, choices[i.key] ?? (response === "INTERESSE" && istFreiwillig(i) ? ABGEWAEHLT : "")]).filter(([, v]) => v),
    );
    const res = await fetch(props.postUrl ?? `/api/p/${props.token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ response, choices: chosen, note: note || undefined, wantsInstallments }),
    }).catch(() => null);
    if (res?.ok) {
      setState("sent");
      return;
    }
    const data = await res?.json().catch(() => null);
    setError(lang === "de" && data?.error ? data.error : t.sendFailed);
    setState("error");
  }

  const ueberschrift = readOnly ? t.readOnlyTitle : props.firstName && props.firstName !== "ohne Akte" ? t.hello(props.firstName) : t.pageTitle;

  return (
    <main className={`mx-auto max-w-2xl px-4 pt-8 sm:pt-12 ${readOnly ? "pb-12" : "pb-40"}`} lang={lang} dir={dir}>
      {props.backHref && (
        // Die gewählte Sprache geht mit zurück ins Portal (dort gilt sie, soweit das Portal sie anbietet).
        <a href={`${props.backHref}${props.backHref.includes("?") ? "&" : "?"}lang=${lang}`} className="mb-4 inline-block text-sm text-brand-700 underline" data-testid="zurueck-portal">
          {dir === "rtl" ? "→" : "←"} {t.back}
        </a>
      )}
      <header className="space-y-2">
        <p className="text-sm font-medium text-brand-700">
          <bdi>{props.practiceName}</bdi>
        </p>
        {props.translatable !== false && (
          // Sprachwahl: jede Sprache in eigener Schreibweise, als Reihe gut antippbarer Schalter, die auf dem Handy umbricht.
          <nav aria-label={lang === "en" ? "Language" : `${t.langLabel} / Language`} className="flex flex-wrap gap-1.5" data-testid="sprachwahl">
            {PATIENT_LANGS.map((l) => (
              <a
                key={l}
                href={`?lang=${l}`}
                hrefLang={l}
                lang={l}
                dir={langDir(l)}
                aria-current={l === lang ? "true" : undefined}
                className={`inline-flex min-h-[40px] items-center rounded-full border px-3.5 text-sm ${l === lang ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"}`}
              >
                {langName(l)}
              </a>
            ))}
          </nav>
        )}
        <div className="flex flex-wrap gap-1.5" data-testid="lesehilfen">
          <VorlesenKnopf
            t={t}
            lang={lang}
            teile={() =>
              vorleseTeile({
                ueberschrift,
                items: vorleseFolge(behandlungen, t.extras),
                patient,
                choices: readOnly ? {} : choices,
                summe: readOnly || nochNichtsGewaehlt ? null : sum.eigen,
                summeZusatz: plusZuzahlung,
                hinweise: zz ? [t.zuzahlungTitel, ...zzHinweise] : [],
                summeAnders: zzZeile ? `${zzZeile.label} ${zzZeile.betrag}${plusZuzahlung ? ` ${plusZuzahlung}` : ""}` : null,
                lang,
                t,
                zusatz: { ...zusatz, [t.extras]: t.extras },
                dental: props.dental === true,
              })
            }
          />
          {lang === "de" && (
            <button
              type="button"
              role="switch"
              aria-checked={einfach}
              onClick={() => setEinfach((x) => !x)}
              className={`inline-flex min-h-[40px] items-center rounded-full border px-3.5 text-sm ${einfach ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"}`}
              data-testid="einfache-sprache"
            >
              {EINFACH_SCHALTER}
            </button>
          )}
        </div>
        {/* Kopf im Ton der Startseite: Salbei-Bogen wie ein Lächeln, Begrüßung in der Serifenschrift. Die Serifenschrift
            ist nur für lateinische Schrift geladen; Kyrillisch und Arabisch bleiben in der Grundschrift. */}
        {/* Eigene Hülle mit pt-4: space-y-2 überschreibt ein mt am Bogen selbst, so steht er mit Luft unter der Sprachwahl. */}
        <div className="pt-4">
          <svg viewBox="0 0 40 10" className="block h-2.5 w-10" aria-hidden="true" data-testid="kopf-bogen">
            <path d="M2 2 Q20 12 38 2" fill="none" strokeWidth="2.4" strokeLinecap="round" className="stroke-salbei-500" />
          </svg>
        </div>
        <h1
          className={`text-slate-900 ${SERIFE_SPRACHEN.has(lang) ? "font-display text-3xl leading-tight sm:text-4xl" : "text-2xl font-semibold sm:text-3xl"}`}
          data-testid="ueberschrift"
        >
          {ueberschrift}
        </h1>
        {readOnly ? (
          <p className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-slate-800" role="note" data-testid="mitlesen-hinweis">
            {t.readOnlyNote}
          </p>
        ) : (
          <p className="text-slate-600" data-testid="einleitung">{t.intro(props.arztDativ, props.dental === true)}</p>
        )}
        {t.langNote && (
          // Rechtlicher Hinweis in jeder Fremdsprache: maßgeblich sind die deutsche Fassung und das Gespräch in der Praxis.
          <p className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-700" role="note" data-testid="sprachhinweis">
            {t.langNote}
            {teilsDeutsch && <> {t.contentNote}</>}
          </p>
        )}
      </header>

      {/* Drei ruhige Kacheln: was geplant ist, was Kasse bzw. Versicherung trägt, was selbst zu zahlen ist (folgt der Auswahl).
          Solange noch nichts gewählt ist, steht dort ein Strich statt „0 €“: Null wäre als Betrag zu lesen. */}
      <dl className={`mt-6 grid grid-cols-1 gap-2 ${readOnly ? "" : gkv || anteile.zusatz > 0.5 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`} data-testid="drei-schritte">
        <div className="flex items-baseline justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:block">
          <dt className="text-sm text-slate-500">{t.stepPlanned}</dt>
          <dd className="text-end font-semibold tabular-nums text-slate-900 sm:mt-1 sm:text-start sm:text-lg" data-testid="schritt-geplant">
            {t.stepItems(behandlungen.length)}
            {anzahlZusaetze > 0 && <span className="block text-xs font-normal text-slate-500">{t.extras}: {anzahlZusaetze}</span>}
          </dd>
        </div>
        {!readOnly && (
          <>
            {/* Kasse nur bei GKV. Bei PKV nur, wenn ein Erstattungssatz eingetragen ist, und dann als „falls“. */}
            {gkv ? (
              <div className="flex items-baseline justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:block">
                <dt className="text-sm text-slate-500">{t.stepInsurerGkv}</dt>
                <dd className="text-end font-semibold tabular-nums text-slate-900 sm:mt-1 sm:text-start sm:text-lg" data-testid="schritt-kasse">
                  {nochNichtsGewaehlt ? <><span aria-hidden="true">–</span><span className="sr-only">{t.open(offen.length)}</span></> : <span className="whitespace-nowrap">{fmt(anteile.kasse)}</span>}
                  {anteile.zusatz > 0.5 && <span className="block text-xs font-normal text-slate-500">{t.supplementary} <span className="whitespace-nowrap">{fmt(anteile.zusatz)}</span></span>}
                </dd>
              </div>
            ) : anteile.zusatz > 0.5 ? (
              <div className="flex items-baseline justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:block">
                <dt className="text-sm text-slate-500">{t.stepInsurerPkv}</dt>
                <dd className="text-end font-semibold tabular-nums text-slate-900 sm:mt-1 sm:text-start sm:text-lg" data-testid="schritt-kasse">
                  {nochNichtsGewaehlt ? <span aria-hidden="true">–</span> : <span className="whitespace-nowrap">{fmt(anteile.zusatz)}</span>}
                </dd>
              </div>
            ) : null}
            <div className="flex items-baseline justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:block">
              <dt className="text-sm text-slate-500">{t.stepSelf}</dt>
              <dd className="text-end font-semibold tabular-nums text-slate-900 sm:mt-1 sm:text-start sm:text-lg" data-testid="schritt-selbst">
                {nochNichtsGewaehlt ? <span aria-hidden="true">–</span> : <span className="whitespace-nowrap">{fmt(sum.eigen)}</span>}
                {plusZuzahlung && <span className="block text-xs font-normal text-slate-700">{plusZuzahlung}</span>}
                {/* Auf dem Handy steht der Hinweis unter dem Betrag, sonst bricht er mitten im Satz um. */}
                {offen.length > 0 && <span className="block text-xs font-normal text-brand-700">{t.open(offen.length)}</span>}
              </dd>
            </div>
          </>
        )}
      </dl>

      {!readOnly && zeigtJahre && (
        <div className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" role="note">
          <strong>{t.deadlineTitle}</strong> {t.deadline(props.tageBisStichtag)} <strong>{fmt(jahre.mehrkosten)}</strong>.
          {vorlaeufig2027 && <> <span data-testid="hinweis-2027-vorlaeufig">{t.prelim2027}</span></>}
        </div>
      )}

      {zz && (
        // Auch in der Lese-Ansicht: Dort stehen dieselben Beträge je Möglichkeit.
        <div className="mt-6 space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" role="note" data-testid="zuzahlung-hinweis">
          <p className="font-semibold">{t.zuzahlungTitel}</p>
          {zzHinweise.map((s) => (
            <p key={s}>{s}</p>
          ))}
        </div>
      )}

      <div className="mt-8 space-y-6">
        {behandlungen.map(({ haupt, zusaetze }) => (
          <section key={haupt.key} id={`pos-${haupt.key}`} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="font-semibold text-slate-900">
              <Rt text={haupt.title} lang={lang} z={zusatz} />
            </h2>
            <p className="text-sm text-slate-500">
              <Rt text={haupt.where} lang={lang} z={zusatz} />
            </p>
            {/* Bei einer freiwilligen Leistung bleibt der Satz stehen: Er sagt auch, wie man sie wieder abwählt. */}
            {!readOnly && (istFreiwillig(haupt) || !gewaehlt(haupt)) && <p className="mt-1 text-xs text-brand-700">{istFreiwillig(haupt) ? t.optional : t.pick}</p>}
            {[[haupt], zusaetze].filter((teil) => teil.length > 0).map((teil) => (
              <fieldset key={teil[0].key} className={`min-w-0 space-y-3 ${teil === zusaetze ? "mt-5 border-t border-slate-200 pt-2" : "mt-4"}`} data-testid={teil === zusaetze ? "zusaetze" : undefined}>
                <legend className="sr-only">{teil === zusaetze ? `${t.extras}: ${tr(haupt.title, lang, zusatz)}` : t.optionsFor(tr(haupt.title, lang, zusatz))}</legend>
                {teil === zusaetze && (
                  <div>
                    <h3 className="font-semibold text-slate-900">{t.extras}</h3>
                    {!readOnly && <p className="mt-1 text-xs text-brand-700">{t.optional}</p>}
                  </div>
                )}
                {teil.flatMap((item) => item.options.map((o) => ({ item, o }))).map(({ item, o }) => {
                  const m = money(o, patient);
                  const selected = choices[item.key] === o.id;
                  // Kästchen, wo es nur um Ja oder Nein geht; sonst ein Punkt je Möglichkeit (eine davon).
                  const ankreuzen = istFreiwillig(item) && item.options.length === 1;
                  const aufpreis = aufpreisGegenBasis(item, o, patient, aufpreisCtx);
                  // Kassenleistung der Behandlung: Salbei mit Punkt, wie im Menü der Praxis (istKasseImPunkt, nur gesetzlich versichert).
                  const kasseHier = gkv && istKasseImPunkt(item, o, aufpreis);
                  const zzArt = zzSpaeter ? zuzahlungArt(o.zuzahlung) : null;
                  const zzAnders = zzArt ? eigenImAnderenFall(o, patient) : null;
                  return (
                    <label
                      key={`${item.key}-${o.id}`}
                      className={`relative block rounded-xl border p-4 transition ${readOnly ? "" : "cursor-pointer ps-12"} focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-700 ${
                        selected ? "border-salbei-600 bg-salbei-50 ring-1 ring-salbei-600" : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <input
                        type={ankreuzen ? "checkbox" : "radio"}
                        name={item.key}
                        value={o.id}
                        checked={selected}
                        disabled={readOnly}
                        onChange={(e) => waehle(item.key, e.target.checked ? o.id : null)}
                        onClick={() => {
                          // Freiwillige Leistung: zweites Antippen wählt sie wieder ab (ein Kästchen kann das von selbst).
                          if (!ankreuzen && selected && istFreiwillig(item)) waehle(item.key, null);
                        }}
                        onKeyDown={(e) => {
                          // Dasselbe mit der Leertaste: Einen gewählten Punkt schaltet der Browser selbst nie aus.
                          if (e.key !== " " || ankreuzen || !selected || !istFreiwillig(item)) return;
                          e.preventDefault();
                          waehle(item.key, null);
                        }}
                        className={readOnly ? "sr-only" : "absolute start-4 top-[1.1rem] h-5 w-5 accent-salbei-600 outline-none"}
                      />
                      {/* Am Handy steht der eigene Anteil in einer Zeile unter dem Namen, alle Zahlen am selben Rand; ab 640 px rechts oben. */}
                      <div className="sm:flex sm:items-start sm:justify-between sm:gap-4">
                        <div className="min-w-0">
                          {item.where !== haupt.where && (
                            <p className="text-xs text-slate-500">
                              <Rt text={item.where} lang={lang} z={zusatz} />
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-slate-900">
                              <Rt text={o.name} lang={lang} z={zusatz} />
                            </span>
                          </div>
                          <span className={`flex items-center gap-1.5 text-xs ${kasseHier ? "font-semibold text-salbei-700" : "text-slate-500"}`} data-testid={kasseHier ? "art-kasse" : undefined}>
                            {kasseHier && <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-salbei-500" />}
                            <span><Rt text={typeLabelOf(o, patient.insurance)} lang={lang} z={zusatz} /></span>
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-row-reverse items-baseline justify-between gap-3 text-end sm:mt-0 sm:block sm:shrink-0">
                          {nurZuzahlung(o, patient) ? (
                            // Kassenleistung auf Verordnung ohne hinterlegten Preis: Die Zuzahlung hängt von der Verordnung ab.
                            <div className="text-sm font-medium text-slate-900 sm:max-w-[9rem]">{t.coPayment}</div>
                          ) : (
                            <div className="text-lg font-semibold tabular-nums text-slate-900">{fmt(m.eigen)}</div>
                          )}
                          <div className="text-start text-sm text-slate-600 sm:text-end sm:text-xs sm:text-slate-500">{t.yourShare}</div>
                        </div>
                      </div>
                      {aufpreis && (
                        // Was diese Möglichkeit gegenüber der Kassen- bzw. Basisleistung kostet; neutrale Angabe, keine Wertung.
                        <p className="mt-1 text-sm text-slate-800" data-testid="aufpreis">
                          {aufpreis.art === "fest" ? <Rt text={aufpreis.text} lang={lang} z={zusatz} /> : aufpreisAnzeige(aufpreis, lang, t, zusatz)}
                        </p>
                      )}
                      {o.benefits.length > 0 && (
                        <ul className="mt-2 list-disc space-y-0.5 ps-5 text-sm text-slate-700">
                          {o.benefits.map((b) => (
                            <li key={b}>
                              <Rt text={b} lang={lang} z={zusatz} />
                            </li>
                          ))}
                        </ul>
                      )}
                      {o.einordnung && (
                        <p className="mt-1 text-sm text-slate-600" data-testid="einordnung">
                          <Rt text={o.einordnung} lang={lang} z={zusatz} />
                        </p>
                      )}
                      {/* Der Tarif-Satz steht nicht noch einmal unter einer Aufpreis-Zeile, die den Tarif schon nennt. */}
                      {hinweisNebenAufpreis(o.hinweis, aufpreis) && (
                        <p className="mt-2 text-xs text-salbei-800">
                          {patient.insurance !== "PKV" && <>{t.kasseWenn} </>}<Rt text={o.hinweis!} lang={lang} z={zusatz} />
                        </p>
                      )}
                      {o.nutzen && (
                        <p className="mt-1 text-xs text-amber-800">
                          {o.nutzenVonPraxis ? t.hinweisPraxis : t.nutzen} <Rt text={o.nutzen} lang={lang} z={zusatz} />
                          <NutzenQuelleLink quelle={o.nutzenQuelle} label={t.quelle} abgerufen={t.abgerufen} />
                        </p>
                      )}
                      <p className={`mt-2 text-xs text-slate-500 ${o.total === 0 ? "hidden" : ""}`}>
                        {t.total} {fmt(m.total)}
                        {m.kasse > 0 && (
                          <>
                            {" "}
                            · {gkv ? t.insurerGkv : t.insurerPkv} {fmt(m.kasse)}
                          </>
                        )}
                        {m.erstattet > 0 && (
                          <>
                            {" "}
                            · {gkv ? t.supplementary : t.insurerPkv} {fmt(m.erstattet)}
                          </>
                        )}
                        {props.showJahresvergleich && gkv && isZahnersatz(o) && !patient.haertefall && (
                          <>
                            {" "}
                            · {vorlaeufig2027 ? t.from2027Prelim : t.from2027} {fmt(money(o, patient, 2027).eigen)}
                          </>
                        )}
                        {zzArt && zzAnders !== null && (
                          <span data-testid="zuzahlung-anders">
                            {" "}
                            · {t.zuzahlungAnders({ art: zzArt, jahr: 2027 })} {fmt(zzAnders)}
                          </span>
                        )}
                      </p>
                    </label>
                  );
                })}
                {/* Wie im Patientenschreiben nur "info"-Hinweise; "warn" richtet sich an die Praxis. */}
                {teil.some((item) => item.notes.some((n) => n.kind === "info")) && (
                  <ul className="space-y-1 text-sm text-slate-600">
                    {teil.flatMap((item) => item.notes.filter((n) => n.kind === "info")).map((n) => (
                      <li key={n.text}>
                        <Rt text={n.text} lang={lang} z={zusatz} />
                      </li>
                    ))}
                  </ul>
                )}
              </fieldset>
            ))}
          </section>
        ))}
      </div>

      {!readOnly && <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" aria-labelledby="antwort">
        <h2 id="antwort" className="font-semibold text-slate-900">
          {t.nextTitle}
        </h2>
        {state === "sent" ? (
          <p className="mt-2 text-slate-700" role="status">
            {t.thanks}
            <button type="button" className="ms-1 text-brand-700 underline" onClick={() => setState("idle")}>
              {t.change}
            </button>
          </p>
        ) : (
          <>
            <label className="label mt-3" htmlFor="note">
              {t.noteLabel}
            </label>
            <textarea
              id="note"
              className="input min-h-[80px]"
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.notePlaceholder}
            />
            {offer.kind !== "none" && (
              <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={wantsInstallments} onChange={(e) => setWantsInstallments(e.target.checked)} />
                {t.installmentsInterest}
              </label>
            )}
            {hatVormerkung && <button
              type="button"
              className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 text-sm text-brand-800 hover:bg-brand-100"
              onClick={() => setRecOpen(true)}
              data-testid="empfehlung-oeffnen"
            >
              <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true"><path d="M2 9c2 3 10 3 12 0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
              {t.seeRec}
            </button>}
            <button type="button" className="btn btn-primary mt-4 w-full py-3" disabled={state === "sending"} onClick={() => send("INTERESSE")}>
              {t.discuss}
            </button>
            {error && (
              <p className="mt-2 text-sm text-red-700" role="alert">
                {error}
              </p>
            )}
            <p className="mt-5 border-t border-slate-100 pt-4 text-center text-sm text-slate-500" data-testid="rueckruf">
              {t.callMeLead}{" "}
              <button type="button" className="text-brand-700 underline underline-offset-2" disabled={state === "sending"} onClick={() => send("RUECKRUF")}>
                {t.callMe}
              </button>
            </p>
            {props.remind && <ErinnernBlock apiUrl={props.remind.apiUrl} anfang={props.remind.am} lang={lang} t={t} />}
          </>
        )}
      </section>}

      {!readOnly && props.pdfUrl && (
        // Kostenübersicht zum Aufbewahren. Eigene Schnittstelle, kein fremder Dienst; das PDF gibt es auf Deutsch.
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" data-testid="pdf">
          <a href={props.pdfUrl} download="kostenuebersicht.pdf" rel="nofollow" className="btn btn-secondary w-full py-2.5 sm:w-auto" data-testid="pdf-speichern">
            {t.pdfSave}
          </a>
          <p className="mt-2 text-xs text-slate-500" data-testid="pdf-hinweis">{t.pdfNote}</p>
        </section>
      )}

      {!readOnly && props.share && <TeilenBlock apiUrl={props.share.apiUrl} anfang={props.share.links} max={props.share.max} neuErlaubt={props.share.neuErlaubt ?? true} lang={lang} t={t} />}

      {!readOnly && props.zweitmeinung && (
        // Der Abschnitt „Zweitmeinung vergleichen“ (eigene Komponente) liegt nur auf Deutsch vor: in jeder
        // Fremdsprache steht ein kurzer Hinweis davor, der Abschnitt selbst ist als Deutsch ausgezeichnet.
        <>
          {t.germanOnlyNote && (
            <p className="mt-8 text-sm text-slate-600" role="note" data-testid="zweitmeinung-sprachhinweis">
              {t.germanOnlyNote}
            </p>
          )}
          <div lang="de" dir="ltr" className={t.germanOnlyNote ? "-mt-5" : undefined}>
            <ZweitmeinungVergleich
              {...props.zweitmeinung}
              fach={props.fach}
              hier={[
                { label: "Ihre Auswahl", cent: offen.length ? null : Math.round(sum.eigen * 100) },
                ...(hatVormerkung ? [{ label: `wie von ${einrichtungWoerter(props.fach).derDat} vorgemerkt`, cent: Math.round(recSum * 100) }] : []),
                { label: "geringster Eigenanteil", cent: Math.round(lowSum * 100) },
              ]}
            />
          </div>
        </>
      )}

      <p className="mt-6 text-xs leading-relaxed text-slate-500">
        {kostenHinweis(t, { dental: props.dental === true, therapie: !!props.therapie, fach: props.fach, gkv, until, einfach: einfach && lang === "de" })}
        {offer.kind === "rate" && t.installmentsFine(props.installments.provider)}
        {t.langNote && <> {t.langNote}</>}
      </p>

      {!readOnly && <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-4 py-3">
          <div>
            <div className="text-xs text-slate-500">{t.barLabel}</div>
            <div className="text-xl font-semibold tabular-nums text-slate-900" aria-live="polite">
              {nochNichtsGewaehlt ? <span aria-hidden="true">–</span> : <span className="whitespace-nowrap">{fmt(sum.eigen)}</span>}
            </div>
            {plusZuzahlung && <div className="text-xs text-slate-700" data-testid="plus-zuzahlung">{plusZuzahlung}</div>}
            {offen.length > 0 && <div className="text-xs text-brand-700">{t.open(offen.length)}</div>}
            {offer.kind === "rate" && (
              <div className="text-xs text-brand-700" data-testid="installment-rate">
                {t.rate(offer.months, fmt(offer.monthly))}
              </div>
            )}
            {offer.kind === "ask" && <div className="text-xs text-brand-700">{t.ask}</div>}
          </div>
          {zeigtJahre ? (
            <div className="text-end text-xs text-amber-800">
              {vorlaeufig2027 ? t.bar2027Prelim : t.bar2027}
              <br />
              <span className="font-semibold tabular-nums">{fmt(jahre.netto2027)}</span>
            </div>
          ) : zzZeile ? (
            <div className="text-end text-xs text-amber-800" data-testid="zuzahlung-summe">
              {zzZeile.label}
              <br />
              <span className="font-semibold tabular-nums">{zzZeile.betrag}</span>
              {plusZuzahlung && <> {plusZuzahlung}</>}
            </div>
          ) : null}
        </div>
      </div>}

      {!readOnly && <dialog
        ref={dialogRef}
        onClose={() => setRecOpen(false)}
        onClick={(e) => e.target === dialogRef.current && setRecOpen(false)}
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl p-0 shadow-xl backdrop:bg-slate-900/40"
        aria-labelledby="empfehlung-titel"
        data-testid="empfehlung-dialog"
      >
        {recOpen && (
          <div className="max-h-[85vh] overflow-y-auto p-5">
            <h2 id="empfehlung-titel" className="font-display text-2xl text-slate-900">{t.recTitle}</h2>
            <p className="mt-1 text-sm text-slate-600">{t.recIntro}</p>
            <ul className="mt-4 space-y-3">
              {/* Ein Zusatz ohne Wahl fehlt hier: Er stünde nur als leerer Eintrag mit demselben Titel da. */}
              {items.filter((i) => !i.zusatz || choices[i.key]).map((item) => {
                const mine = gewaehlt(item);
                const rec = item.options.find((o) => o.id === props.empfehlung[item.key]) ?? null;
                const gleich = !!mine && mine.id === rec?.id;
                return (
                  <li key={item.key} className="rounded-xl border border-slate-200 p-3">
                    <p className="font-medium text-slate-900">
                      <Rt text={item.title} lang={lang} z={zusatz} />
                      {item.zusatz && <span className="block text-xs font-normal text-slate-500">{t.extras}</span>}
                    </p>
                    <dl className="mt-1 grid grid-cols-[auto_1fr_auto] gap-x-3 gap-y-0.5 text-sm">
                      <dt className="text-slate-500">{t.yourChoice}</dt>
                      <dd className={mine ? "text-slate-900" : "text-brand-700"}>{mine ? <Rt text={mine.name} lang={lang} z={zusatz} /> : t.notChosen}</dd>
                      <dd className="text-end tabular-nums text-slate-700">{mine ? fmt(money(mine, patient).eigen) : ""}</dd>
                      {rec && (
                        <>
                          <dt className="text-salbei-700">{t.ourRec}</dt>
                          <dd className="text-slate-900">
                            <Rt text={rec.name} lang={lang} z={zusatz} />
                          </dd>
                          <dd className="text-end tabular-nums text-slate-700">{fmt(money(rec, patient).eigen)}</dd>
                        </>
                      )}
                    </dl>
                    {gleich ? (
                      <p className="mt-1 text-xs text-salbei-700">✓ {t.same}</p>
                    ) : (
                      rec?.benefits[0] && (
                        <p className="mt-1 text-xs text-slate-600">
                          {t.why} <Rt text={rec.benefits[0]} lang={lang} z={zusatz} />
                        </p>
                      )
                    )}
                  </li>
                );
              })}
            </ul>
            <h3 className="mt-5 text-sm font-medium text-slate-700">{t.variants}</h3>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center" data-testid="varianten">
              {[
                { label: t.vYours, value: offen.length ? null : sum.eigen, cls: "border-brand-200 bg-brand-50" },
                { label: t.vRec, value: recSum, cls: "border-salbei-200 bg-salbei-50" },
                { label: t.vLow, value: lowSum, cls: "border-slate-200 bg-slate-50" },
              ].map((v) => (
                <div key={v.label} className={`rounded-xl border p-2 ${v.cls}`}>
                  <div className="text-[11px] leading-tight text-slate-600">{v.label}</div>
                  <div className="mt-0.5 font-semibold tabular-nums text-slate-900">{v.value == null ? "–" : fmt(v.value)}</div>
                </div>
              ))}
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                className="btn btn-secondary py-2.5"
                onClick={() => {
                  setChoices((c) => ({ ...c, ...Object.fromEntries(Object.entries(props.empfehlung).filter(([, v]) => v)) }));
                  setRecOpen(false);
                }}
              >
                {t.takeRec}
              </button>
              <button type="button" className="btn btn-primary py-2.5" onClick={() => setRecOpen(false)}>
                {offen.length ? t.close : t.keepMine}
              </button>
            </div>
          </div>
        )}
      </dialog>}
    </main>
  );
}
