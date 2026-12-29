import { aufpreisGegenBasis, money, nurZuzahlung, typeLabelOf, type PatientFactors, type ProposalItem } from "@/lib/proposals";
import { aufpreisAnzeige, euro, uebersetzung, type PatientLang, type Ui } from "@/lib/patientI18n";

// Vorlesen in der Patientenansicht: Der Text entsteht hier als reine Funktion, gesprochen wird im Browser mit
// window.speechSynthesis. Verwendet werden nur Stimmen, die der Browser als „auf dem Gerät“ meldet
// (localService, siehe lokaleStimme): Manche Browser bieten daneben Online-Stimmen an, bei denen der Text an den
// Anbieter des Browsers ginge. Gibt es für die Sprache keine Stimme auf dem Gerät, erscheint der Knopf nicht.
// Vorgelesen werden Überschrift, der Hinweis zur gesetzlichen Zuzahlung am Jahreswechsel, je Position Titel und
// Möglichkeiten mit Eigenanteil und Aufpreis gegenüber der Kassen- bzw. Basisleistung (dieselbe Zeile wie in der
// Ansicht), und am Ende die Summe der aktuellen Auswahl.

/** Sprachkennung für die Stimme des Browsers. */
export const SPRECH_SPRACHE: Record<PatientLang, string> = { de: "de-DE", en: "en-GB", tr: "tr-TR", uk: "uk-UA", ru: "ru-RU", pl: "pl-PL", ar: "ar-SA" };

export type VorleseTeil = { text: string; lang: PatientLang };

/** Was der Browser zu einer Stimme meldet (SpeechSynthesisVoice), soweit hier gebraucht. */
export interface StimmeAngabe { lang: string; localService: boolean; default?: boolean }

/**
 * Stimme für eine Sprache, die auf dem Gerät läuft. Online-Stimmen (localService false) kommen nie in Frage:
 * Dort ginge der vorgelesene Text an den Anbieter des Browsers. Zuerst die genaue Sprachkennung (de-DE),
 * dann dieselbe Sprache mit anderem Land (de-AT). Null, wenn es keine gibt.
 */
export function lokaleStimme<T extends StimmeAngabe>(stimmen: readonly T[], sprache: string): T | null {
  const norm = (l: string) => l.replace(/_/g, "-").toLowerCase();
  const ziel = norm(sprache), kurz = ziel.split("-")[0];
  const lokal = stimmen.filter((s) => s.localService === true);
  const genau = lokal.filter((s) => norm(s.lang) === ziel);
  const gleicheSprache = lokal.filter((s) => norm(s.lang).split("-")[0] === kurz);
  const wahl = genau.length ? genau : gleicheSprache;
  return wahl.find((s) => s.default) ?? wahl[0] ?? null;
}

/** Unsichtbare Zeichen für die Schreibrichtung stören manche Stimmen. */
const sauber = (s: string) => s.replace(/[⁦-⁩‎‏]/g, "").replace(/\s+/g, " ").trim();
const satz = (s: string) => (/[.!?:]$/.test(s) ? s : `${s}.`);

export function vorleseTeile(a: {
  ueberschrift: string;
  items: ProposalItem[];
  patient: PatientFactors;
  /** Aktuelle Auswahl in der Ansicht (Position → Option). */
  choices: Record<string, string>;
  /** Summe der aktuellen Auswahl; null in der Lese-Ansicht für Vertrauenspersonen (dort gibt es keine Auswahl). */
  summe: number | null;
  /** Zusatz hinter der Summe, wenn darin die Zuzahlung einer Leistung ohne hinterlegten Preis fehlt („+ gesetzliche Zuzahlung“). */
  summeZusatz?: string;
  /** Hinweise, die in der Ansicht über den Möglichkeiten stehen (Zuzahlung am Jahreswechsel), in der Sprache der Ansicht. */
  hinweise?: string[];
  /** Die Summe im anderen Fall der Zuzahlung, fertig als Satz („Erste Behandlung ab 1.1.2027: 33 €“). */
  summeAnders?: string | null;
  lang: PatientLang;
  t: Pick<Ui, "yourShare" | "yourChoice" | "coPayment" | "barLabel" | "aufpreis">;
  /** Geprüfte Übersetzungen eigener Leistungen der Praxis (deutscher Text → Übersetzung). */
  zusatz?: Record<string, string>;
  /** Zahnärztlicher Vorschlag (für den Vergleich mit der Basisleistung bei PKV, lib/proposals.ts aufpreisGegenBasis). */
  dental?: boolean;
}): VorleseTeil[] {
  const out: VorleseTeil[] = [];
  const sag = (text: string, lang: PatientLang) => {
    const s = sauber(text);
    if (s) out.push({ text: satz(s), lang });
  };
  // Was es nur auf Deutsch gibt, wird mit deutscher Stimme gelesen.
  const regel = (text: string) => {
    const u = uebersetzung(text, a.lang, a.zusatz);
    sag(u.text, u.stand === "deutsch" ? "de" : a.lang);
  };
  sag(a.ueberschrift, a.lang);
  for (const h of a.hinweise ?? []) sag(h, a.lang);
  const ctx = { zahn: a.dental === true, alle: a.items };
  for (const item of a.items) {
    if (!item.options.length) continue;
    regel(item.title);
    for (const o of item.options) {
      regel(o.name);
      regel(typeLabelOf(o, a.patient.insurance));
      sag(nurZuzahlung(o, a.patient) ? a.t.coPayment : `${a.t.yourShare}: ${euro(money(o, a.patient).eigen, a.lang)}`, a.lang);
      const aufpreis = aufpreisGegenBasis(item, o, a.patient, ctx);
      if (aufpreis) {
        if (aufpreis.art === "fest") regel(aufpreis.text);
        else sag(aufpreisAnzeige(aufpreis, a.lang, a.t, a.zusatz), a.lang);
      }
      if (o.einordnung) regel(o.einordnung);
      if (a.choices[item.key] === o.id) sag(a.t.yourChoice, a.lang);
    }
  }
  if (a.summe != null) sag(`${a.t.barLabel}: ${euro(a.summe, a.lang)}${a.summeZusatz ? ` ${a.summeZusatz}` : ""}`, a.lang);
  if (a.summe != null && a.summeAnders) sag(a.summeAnders, a.lang);
  return out;
}

/** Der ganze Vorlesetext als ein Stück (für Tests und zum Nachlesen). */
export const vorleseText = (a: Parameters<typeof vorleseTeile>[0]) => vorleseTeile(a).map((x) => x.text).join(" ");
