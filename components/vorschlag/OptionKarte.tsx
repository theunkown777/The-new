"use client";

import { useId, useState } from "react";
import { NutzenQuelleLink } from "@/components/NutzenQuelleLink";
import { nutzenKurz } from "@/lib/nutzenQuelle";
import { useAppText } from "@/components/FachKontext";
import { ANGETIPPT, ANGETIPPT_AN } from "@/components/vorschlag/BefundWahl";
import {
  aufpreisText,
  eigenSpaeter,
  formatEuro,
  isZahnersatz,
  money,
  nurZuzahlung,
  typeLabelOf,
  type Aufpreis,
  type PatientFactors,
  type ProposalOption,
  type ZuschussJahr,
} from "@/lib/proposals";
import { artImGespraech } from "@/lib/vorschlagStand";
import { aufpreisInDerPraxis, type AufpreisPraxis } from "@/lib/aufpreisSatz";
import { nameFuerScreenreader } from "@/lib/klareNamen";

/** Fokus der Karte: der vorhandene 2-px-Ring in Bordeaux, um die ganze Karte (nur bei Tastatur). */
const FOKUS = "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600";
/** Gesperrt (angenommener oder abgelehnter Vorschlag). */
const GESPERRT = "has-[:disabled]:cursor-default has-[:disabled]:bg-slate-50 has-[:disabled]:text-slate-500";

const euro = (n: number) => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });

/** „Festzuschuss Befund 1.1 + 2× 2.7“: gleiche Befunde zusammengefasst (die MFA kennt die Befundnummer). */
function befundText(befunde: string[]): string {
  return befunde
    .filter((b, i, a) => a.indexOf(b) === i)
    .map((b) => {
      const n = befunde.filter((x) => x === b).length;
      return n > 1 ? `${n}× ${b}` : b;
    })
    .join(" + ");
}

/**
 * Nutzen-Kasten: Text wörtlich, samt Quelle. Eigener Text der Praxis heißt „Hinweis der Praxis“. Gibt der Satz nur die
 * Bewertung des IGeL-Monitors wieder, steht zuerst die Kurzfassung mit der Bewertung (nutzenKurz); der ganze Satz und die
 * Quelle stehen hinter „Mehr lesen“. Der Knopf steht im label der Karte: Er wählt die Karte nicht (preventDefault).
 */
function NutzenKasten({ o, id }: { o: ProposalOption; id?: string }) {
  const ft = useAppText();
  const kurz = nutzenKurz(o);
  const [auf, setAuf] = useState(false);
  const langId = useId();
  if (!o.nutzen) return null;
  const kopf = <b className="font-semibold text-slate-800">{o.nutzenVonPraxis ? ft("Hinweis der Praxis") : "Nutzen"}:</b>;
  if (!kurz) {
    return (
      <span id={id} className="block rounded-lg bg-slate-50 px-2.5 py-2 text-[12.5px] leading-relaxed text-slate-700">
        {kopf} {o.nutzen}
        <NutzenQuelleLink quelle={o.nutzenQuelle} link={false} />
      </span>
    );
  }
  return (
    <span className="block rounded-lg bg-slate-50 px-2.5 py-2 text-[12.5px] leading-relaxed text-slate-700" data-testid="nutzen-kasten" data-auf={auf ? "ja" : "nein"}>
      {/* Beschreibung des Auswahlfelds (aria-describedby): Text und Quelle, ohne den Knopf. Zugeklappt steht die Quelle
          für Screenreader trotzdem dabei. */}
      <span id={id}>
        {kopf} {auf ? <span id={langId}>{o.nutzen}<NutzenQuelleLink quelle={o.nutzenQuelle} link={false} /></span> : (
          <>{kurz}<span className="sr-only"><NutzenQuelleLink quelle={o.nutzenQuelle} link={false} /></span></>
        )}
      </span>
      {/* 32 px hoch, die Tippfläche ist mit ::after 44 px hoch (je 6 px darüber und darunter). */}
      <button
        type="button"
        className="relative -mx-1 mt-0.5 flex min-h-[32px] items-center rounded px-1 font-medium text-brand-700 underline underline-offset-2 after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] hover:text-brand-800"
        aria-expanded={auf}
        aria-controls={auf ? langId : undefined}
        onClick={(e) => {
          // Im label der Karte: Der Klick wählt die Möglichkeit nicht.
          e.preventDefault();
          setAuf(!auf);
        }}
        data-testid="nutzen-mehr"
      >
        {auf ? "Weniger" : "Mehr lesen"}
      </button>
    </span>
  );
}

/**
 * „Kasse: …“ (wann die Kasse doch zahlt) und die neutrale Einordnung, beide in slate-600. `hinweis` ist o.hinweis ohne den
 * Tarif-Satz, wenn die Aufpreis-Zeile oder der Satz unter dem Betrag den Tarif schon nennt (aufpreisInDerPraxis).
 */
function KasseUndEinordnung({ o, hinweis, privat, ids }: { o: ProposalOption; hinweis: string | undefined; privat: boolean; ids?: { hinweis: string; einordnung: string } }) {
  return (
    <>
      {hinweis && <span id={ids?.hinweis} className="block text-[12.5px] leading-snug text-slate-600">{privat ? "" : "Kasse: "}{hinweis}</span>}
      {o.einordnung && <span id={ids?.einordnung} className="block text-[12.5px] leading-snug text-slate-600" data-testid="einordnung">{o.einordnung}</span>}
    </>
  );
}

/** Art der Leistung im Gespräch in Patientensprache, sonst wie in der Praxis üblich. */
const artText = (o: ProposalOption, privat: boolean, gespraech: boolean, kasse: boolean) =>
  gespraech ? artImGespraech(o, privat, kasse) : typeLabelOf(o, privat ? "PKV" : "GKV");

/** Betrag für den Patienten. Kassenleistung ohne hinterlegten Preis: die gesetzliche Zuzahlung in Worten statt „0 €“. */
const eigenText = (o: ProposalOption, factors: PatientFactors, eigen: number) => (nurZuzahlung(o, factors) ? "gesetzliche Zuzahlung" : formatEuro(eigen));

/** ids der Zeilen, die das Auswahlfeld beschreiben (aria-describedby); nur die, die es gibt. */
function beschreibung(basis: string, teile: { aufpreis: boolean; hinweis: boolean; einordnung: boolean; nutzen: boolean }) {
  const ids = { aufpreis: `${basis}-aufpreis`, hinweis: `${basis}-kasse`, einordnung: `${basis}-einordnung`, nutzen: `${basis}-nutzen` };
  const liste = (Object.keys(ids) as (keyof typeof ids)[]).filter((k) => teile[k]).map((k) => ids[k]);
  return { ids, describedBy: liste.length ? liste.join(" ") : undefined };
}

/**
 * Art der Leistung in normaler Schreibweise. Salbei mit Punkt nur für die Kassenleistung des Punkts (nur GKV,
 * `kasse` aus istKasseImPunkt()); eine weitere Regel-Option mit Aufpreis steht in slate-600.
 */
export function ArtZeile({ o, privat, kasse, gespraech = false }: { o: ProposalOption; privat: boolean; kasse: boolean; gespraech?: boolean }) {
  const salbei = !privat && kasse;
  return (
    <span className={`flex min-w-0 items-baseline gap-1.5 text-[12.5px] font-semibold leading-snug ${salbei ? "text-salbei-700" : "text-slate-600"}`}>
      {salbei && <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 self-center rounded-full bg-salbei-500" />}
      <span className="min-w-0">{artText(o, privat, gespraech, kasse)}</span>
    </span>
  );
}

/**
 * Name der Möglichkeit. Mit verständlichem Namen (o.klar, lib/klareNamen.ts): groß der verständliche Name, darunter klein
 * „Fachbegriff:“ und der bisherige Name, in dieser Reihenfolge auch für Screenreader. Das Auswahlfeld nennt beide
 * (nameFuerScreenreader). `nurKlar`: Der bisherige Name steht schon im Kopf des Punkts.
 */
function OptionName({ o, gross, nurKlar = false }: { o: ProposalOption; gross: string; nurKlar?: boolean }) {
  if (!o.klar) return <span className={`block leading-snug text-slate-900 ${gross}`}>{o.name}</span>;
  return (
    <span className="block" data-testid="klarer-name">
      <span className={`block leading-snug text-slate-900 ${gross}`}>{o.klar}</span>
      {!nurKlar && <span className="mt-0.5 block text-[12.5px] leading-snug text-slate-600" data-testid="fachbegriff">Fachbegriff: {o.name}</span>}
    </span>
  );
}

/**
 * Aufpreis-Zeile unter dem Betrag. Nennt sie bei Privatversicherten dieselbe Zahl wie der Betrag, fällt sie weg; was sie sonst sagt (z. B. der
 * Tarif-Hinweis), steht dann allein da (aufpreisInDerPraxis).
 */
function AufpreisZeile({ zeile, id }: { zeile: AufpreisPraxis; id: string }) {
  const text = zeile.aufpreis ? aufpreisText(zeile.aufpreis) : zeile.satz;
  if (!text) return null;
  return <span id={id} className="block text-[13px] leading-snug text-slate-700" data-testid={zeile.aufpreis ? "aufpreis" : "aufpreis-satz"}>{text}</span>;
}

/**
 * Eine Möglichkeit als Karte: echtes Auswahlfeld (Radio) in einem label. Von oben nach unten: Art und Auswahlpunkt, Name und
 * Vorteile, „Kasse:“-Hinweis und Einordnung, Nutzen, dann das Geld mit der Aufpreis-Zeile direkt unter dem Betrag (privat nur,
 * wenn sie eine andere Zahl nennt als der Betrag).
 * Gewählt: 2 px Bordeaux, keine Fläche, das Wort „Gewählt“.
 */
export function OptionKarte({
  o,
  name,
  kasse,
  ohneName = false,
  breit = false,
  gewaehlt,
  onWahl,
  gesperrt,
  factors,
  aufpreis,
  person,
  gespraech,
  jahr,
  zeigeVergleich,
}: {
  o: ProposalOption;
  /** Name der Radio-Gruppe (je Punkt). */
  name: string;
  /** Kassen- bzw. Basisleistung des Punkts (istKasseImPunkt). */
  kasse: boolean;
  /** Name gleich dem Titel des Punkts: steht schon im Kopf, in der Karte nicht noch einmal. */
  ohneName?: boolean;
  /** Einzige Möglichkeit des Punkts: über beide Spalten. */
  breit?: boolean;
  gewaehlt: boolean;
  onWahl: () => void;
  gesperrt: boolean;
  factors: PatientFactors;
  /** aufpreisGegenBasis(); null: keine Zeile. Steht nie in der Summe. Privat doppelt zum Betrag: fällt weg (aufpreisInDerPraxis). */
  aufpreis: Aufpreis | null;
  /** „Patient“, „Klientin“ … (fachWoerter). */
  person: string;
  gespraech: boolean;
  /** Gewähltes Bewilligungsjahr (Festzuschuss). */
  jahr: ZuschussJahr;
  /** GKV ohne Härtefall: Zahnersatz zeigt den Betrag im anderen Bewilligungsjahr. */
  zeigeVergleich: boolean;
}) {
  const privat = factors.insurance === "PKV";
  const m = money(o, factors);
  const ohnePreis = nurZuzahlung(o, factors);
  // Gesetzliche Zuzahlung, für 2026 gerechnet: der höhere Betrag bei erster Behandlung ab 1.1.2027
  const spaeter = eigenSpaeter(o, factors);
  const geldWort = privat ? "Gesamtbetrag" : gespraech ? "Ihr Eigenanteil" : `${person} zahlt selbst`;
  const andererJahr: ZuschussJahr = jahr === 2026 ? 2027 : 2026;
  const zeile = aufpreisInDerPraxis(aufpreis, m.eigen, o.hinweis);
  const hinweis = zeile.hinweis;
  // „Gesamt“ nur, wenn es etwas anderes sagt als der Betrag darüber (bei Privat und ohne Kassenanteil dieselbe Zahl).
  const gesamtAnders = Math.abs(m.total - m.eigen) >= 0.5;
  const { ids, describedBy } = beschreibung(useId(), {
    aufpreis: !!(zeile.aufpreis || zeile.satz),
    hinweis: !!hinweis,
    einordnung: !!o.einordnung,
    nutzen: !gespraech && !!o.nutzen,
  });
  return (
    <label
      className={`flex min-w-0 cursor-pointer flex-col gap-2 rounded-xl p-3.5 text-left text-sm ${breit ? "sm:col-span-2" : ""} ${gewaehlt ? ANGETIPPT_AN : ANGETIPPT} ${FOKUS} ${GESPERRT}`}
      data-option={o.id}
    >
      <span className="flex min-h-6 items-center justify-between gap-2">
        <ArtZeile o={o} privat={privat} kasse={kasse} gespraech={gespraech} />
        <span className="flex shrink-0 items-center gap-2">
          {gewaehlt && <span className="text-[13px] font-semibold text-brand-700">Gewählt</span>}
          <input
            type="radio"
            name={name}
            value={o.id}
            checked={gewaehlt}
            disabled={gesperrt}
            onChange={onWahl}
            className="!h-6 !w-6"
            aria-label={`${nameFuerScreenreader(o)}, ${artText(o, privat, gespraech, kasse)}, ${geldWort} ${eigenText(o, factors, m.eigen)}`}
            aria-describedby={describedBy}
          />
        </span>
      </span>
      {(!ohneName || o.klar) && <OptionName o={o} gross="text-[15px] font-semibold" nurKlar={ohneName} />}
      {o.benefits.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-4 text-[13px] leading-snug text-slate-600">
          {o.benefits.map((b) => <li key={b}>{b}</li>)}
        </ul>
      )}
      <KasseUndEinordnung o={o} hinweis={hinweis} privat={privat} ids={ids} />
      {!gespraech && <NutzenKasten o={o} id={ids.nutzen} />}
      <span className="mt-auto block space-y-1 border-t border-slate-200 pt-2.5">
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-[13px] text-slate-700">{geldWort}</span>
          <b className={ohnePreis ? "text-right text-sm font-bold text-slate-900" : "text-lg font-bold tabular-nums text-slate-900"}>{eigenText(o, factors, m.eigen)}</b>
        </span>
        <AufpreisZeile zeile={zeile} id={ids.aufpreis} />
        {!gespraech && o.befunde && !privat && (
          <span className="block text-[12.5px] text-slate-600" data-testid="festzuschuss-befund">
            Festzuschuss Befund {befundText(o.befunde)}: {euro(m.kasse)}
          </span>
        )}
        {!gespraech && gesamtAnders && (
          <span className="flex justify-between gap-3 text-[12.5px] text-slate-600">
            Gesamt <span className="tabular-nums">{formatEuro(m.total)}</span>
          </span>
        )}
        {zeigeVergleich && isZahnersatz(o) && (
          <span className="flex justify-between gap-3 text-[12.5px] text-slate-600">
            {jahr === 2026 ? "Eigenanteil, wenn erst 2027 bewilligt" : "Eigenanteil, wenn bis 31.12.2026 bewilligt"}
            <span className="tabular-nums">{formatEuro(money(o, factors, andererJahr).eigen)}</span>
          </span>
        )}
        {spaeter && (
          <span className="flex justify-between gap-3 text-[12.5px] text-slate-600" data-testid="zuzahlung-spaeter">
            Eigenanteil {spaeter.bei}
            <span className="shrink-0 whitespace-nowrap tabular-nums">{formatEuro(spaeter.eigen)}</span>
          </span>
        )}
      </span>
    </label>
  );
}

/** Letzte Karte bei freiwilligen Punkten: kleiner, ohne Betrag. Setzt ABGEWAEHLT. */
export function NichtGewuenscht({ name, gewaehlt, onWahl, gesperrt, unter }: { name: string; gewaehlt: boolean; onWahl: () => void; gesperrt: boolean; unter: string }) {
  return (
    <label className={`flex min-h-[56px] min-w-0 cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm sm:col-span-2 ${gewaehlt ? ANGETIPPT_AN : ANGETIPPT} ${FOKUS} ${GESPERRT}`}>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-slate-900">Nicht gewünscht</span>
        <span className="block text-[12.5px] text-slate-600">{unter}</span>
      </span>
      {gewaehlt && <span className="text-[13px] font-semibold text-brand-700">Gewählt</span>}
      <input type="radio" name={name} value="-" checked={gewaehlt} disabled={gesperrt} onChange={onWahl} className="!h-6 !w-6" aria-label={`Nicht gewünscht. ${unter}`} />
    </label>
  );
}

/**
 * Eine Zusatzleistung als Zeile mit echtem Kästchen: Name, Aufpreis-Zeile (privat nur mit anderer Zahl als der Betrag), „Kasse: …“,
 * Nutzen, Betrag rechts.
 * data-testid="zusatz-hinweis" sitzt an jeder Zeile, damit es je Zusatz einmal zählt.
 */
export function ZusatzZeile({
  o,
  an,
  onChange,
  gesperrt,
  factors,
  aufpreis,
  gespraech,
}: {
  o: ProposalOption;
  an: boolean;
  onChange: (an: boolean) => void;
  gesperrt: boolean;
  factors: PatientFactors;
  aufpreis: Aufpreis | null;
  gespraech: boolean;
}) {
  const privat = factors.insurance === "PKV";
  const m = money(o, factors);
  const ohnePreis = nurZuzahlung(o, factors);
  const spaeter = eigenSpaeter(o, factors);
  const zeile = aufpreisInDerPraxis(aufpreis, m.eigen, o.hinweis);
  const hinweis = zeile.hinweis;
  const { ids, describedBy } = beschreibung(useId(), {
    aufpreis: !!(zeile.aufpreis || zeile.satz),
    hinweis: !!hinweis,
    einordnung: !!o.einordnung,
    nutzen: !gespraech && !!o.nutzen,
  });
  return (
    <label
      className={`flex min-h-[56px] cursor-pointer items-start gap-3 rounded-lg px-3.5 py-3 text-sm ${an ? "ring-2 ring-inset ring-brand-600" : ""} ${FOKUS} ${GESPERRT}`}
      data-testid="zusatz-hinweis"
    >
      <input
        type="checkbox"
        className="mt-0.5 !h-[22px] !w-[22px]"
        checked={an}
        disabled={gesperrt}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={`${nameFuerScreenreader(o)}, zusätzlich, ${eigenText(o, factors, m.eigen)}`}
        aria-describedby={describedBy}
      />
      <span className="grid min-w-0 flex-1 gap-1">
        <OptionName o={o} gross={an ? "font-semibold" : "font-medium"} />
        {o.benefits.length > 0 && <span className="block text-[12.5px] leading-snug text-slate-600">{o.benefits.join(" · ")}</span>}
        <AufpreisZeile zeile={zeile} id={ids.aufpreis} />
        {spaeter && <span className="block text-[12.5px] leading-snug text-slate-600" data-testid="zuzahlung-spaeter">Eigenanteil {spaeter.bei}: {formatEuro(spaeter.eigen)}</span>}
        <KasseUndEinordnung o={o} hinweis={hinweis} privat={privat} ids={ids} />
        {!gespraech && <NutzenKasten o={o} id={ids.nutzen} />}
      </span>
      <b className={ohnePreis ? "max-w-[7rem] text-right text-[13px] text-slate-900" : "shrink-0 whitespace-nowrap tabular-nums text-slate-900"}>{eigenText(o, factors, m.eigen)}</b>
    </label>
  );
}
