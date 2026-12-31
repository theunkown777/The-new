// Aushang für die Praxis zum 1.1.2027 (components/ratgeber/AushangDruck.tsx): ein Blatt DIN A4, oben die deutsche Fassung,
// darunter die anderen Sprachen der Patientenansicht. Drei Fassungen: Therapie, Arzt, Zahn.
//
// Alle Beträge und Sätze kommen aus dem Regelwerk (lib/zuzahlung.ts, FESTZUSCHUSS_SAETZE), die Sätze zur Zuzahlung in den
// Fremdsprachen aus lib/i18n. Nur die Zahn-Fassung hat hier eigene Übersetzungen, mit denselben Fachwörtern wie dort.
// Dieses Modul läuft auf dem Server; die Seite gibt der Druck-Ansicht nur fertige Texte (die Wörterbücher bleiben draußen).
import { FESTZUSCHUSS_SAETZE } from "@/lib/proposals";
import { LOCALES, PATIENT_LANGS, uiFuer, type PatientLang } from "@/lib/patientI18n";
import { zuzahlungText, type ZuzahlungArt, type ZuzahlungJahr } from "@/lib/zuzahlung";

export type AushangArt = "therapie" | "arzt" | "zahn";
type Fremd = Exclude<PatientLang, "de">;

export interface AushangSprache {
  lang: Fremd;
  /** Name der Sprache in eigener Schreibweise. */
  name: string;
  dir: "ltr" | "rtl";
  titel: string;
  saetze: string[];
}
export interface AushangBlatt {
  art: AushangArt;
  /** Beschriftung der Auswahl. */
  praxis: string;
  marke: string;
  titel: string;
  /** Spaltenköpfe: was vorher galt und was jetzt gilt. */
  spalten: [string, string];
  zeilen: { was: string; alt: string; neu: string }[];
  saetze: string[];
  grundlage: string;
  sprachen: AushangSprache[];
}

const FREMD = PATIENT_LANGS.filter((l): l is Fremd => l !== "de");
/** Zahl und Zeichen bleiben zusammen, auch im schmalen Kasten. */
const fest = (t: string) => t.replace(/(\d) (€|%)/g, "$1\u00a0$2");

/** Belastungsgrenze (§ 62 SGB V), wie im Ratgeber „Zuzahlungsbefreiung“. */
const QUITTUNG =
  "Heben Sie alle Quittungen auf. Ab 2 % der jährlichen Bruttoeinnahmen, bei schwerwiegend chronisch Kranken ab 1 %, befreit Ihre Krankenkasse Sie auf Antrag.";
const KINDER = "Kinder und Jugendliche bis zum 18. Geburtstag zahlen keine Zuzahlung.";

const zeile = (was: string, art: ZuzahlungArt) => ({ was, alt: zuzahlungText(art, 2026), neu: zuzahlungText(art, 2027) });

/** Prozentsätze des Festzuschusses eines Jahres: ohne Bonus, Bonusheft 5 Jahre, Bonusheft 10 Jahre. */
const saetze = (jahr: ZuzahlungJahr) => ([0, 5, 10] as const).map((b) => Math.round(FESTZUSCHUSS_SAETZE[jahr][b] * 100)) as [number, number, number];

type Drei = [number, number, number];
/** Zahn-Fassung in den Fremdsprachen; Fachwörter wie in lib/i18n, das deutsche Wort steht in Klammern dabei. */
const ZAHN: Record<Fremd, { titel: string; text: (alt: Drei, neu: Drei) => string }> = {
  en: {
    titel: "Dentures, crowns and bridges: your insurer's subsidy changes in 2027",
    text: (a, n) =>
      `What counts is the day your health insurer approves the treatment and cost plan (Heil- und Kostenplan). If that is on or before 31.12.2026, the fixed subsidy (Festzuschuss) is ${a[0]}%, with a bonus booklet (Bonusheft) ${a[1]}% (5 years) or ${a[2]}% (10 years). If it is on or after 1.1.2027, it is ${n[0]}%, with a bonus booklet ${n[1]}% or ${n[2]}%.`,
  },
  tr: {
    titel: "Kron, köprü ve protezler: sigortanızın katkısı 2027'de değişiyor",
    text: (a, n) =>
      `Sağlık sigortanızın tedavi ve maliyet planını (Heil- und Kostenplan) onayladığı gün belirleyicidir. Bu gün 31.12.2026 veya öncesiyse sabit katkı (Festzuschuss): %${a[0]}, bonus defteriyle (Bonusheft) %${a[1]} (5 yıl) veya %${a[2]} (10 yıl). Bu gün 1.1.2027 veya sonrasıysa: %${n[0]}, bonus defteriyle %${n[1]} veya %${n[2]}.`,
  },
  uk: {
    titel: "Зубне протезування: субсидія лікарняної каси змінюється у 2027 році",
    text: (a, n) =>
      `Вирішальним є день, коли Ваша лікарняна каса схвалює план лікування та витрат (Heil- und Kostenplan). Якщо це не пізніше 31.12.2026, фіксована субсидія (Festzuschuss) становить ${a[0]} %, з бонусною книжкою (Bonusheft) ${a[1]} % (5 років) або ${a[2]} % (10 років). Якщо це 1.1.2027 або пізніше, вона становить ${n[0]} %, з бонусною книжкою ${n[1]} % або ${n[2]} %.`,
  },
  ru: {
    titel: "Зубное протезирование: субсидия больничной кассы меняется в 2027 году",
    text: (a, n) =>
      `Решающим является день, когда Ваша больничная касса одобряет план лечения и расходов (Heil- und Kostenplan). Если это не позднее 31.12.2026, фиксированная субсидия (Festzuschuss) составляет ${a[0]} %, с бонусной книжкой (Bonusheft) ${a[1]} % (5 лет) или ${a[2]} % (10 лет). Если это 1.1.2027 или позже, она составляет ${n[0]} %, с бонусной книжкой ${n[1]} % или ${n[2]} %.`,
  },
  pl: {
    titel: "Korony, mosty i protezy: dopłata kasy chorych zmienia się w 2027 r.",
    text: (a, n) =>
      `Liczy się dzień, w którym kasa chorych zatwierdza plan leczenia i kosztów (Heil- und Kostenplan). Jeśli przypada najpóźniej 31.12.2026, stała dopłata (Festzuschuss) wynosi ${a[0]}%, z książeczką bonusową (Bonusheft) ${a[1]}% (5 lat) lub ${a[2]}% (10 lat). Jeśli przypada 1.1.2027 lub później, wynosi ${n[0]}%, z książeczką bonusową ${n[1]}% lub ${n[2]}%.`,
  },
  ar: {
    titel: "التيجان والجسور وأطقم الأسنان: دعم التأمين الصحي يتغير في عام 2027",
    text: (a, n) => {
      // Prozentwerte laufen im arabischen Text von links nach rechts (wie in lib/i18n/ar.ts)
      const p = (x: number) => `\u2066${x}%\u2069`;
      return `المعيار هو اليوم الذي يوافق فيه صندوق تأمينكم الصحي على خطة العلاج والتكاليف (Heil- und Kostenplan). إذا كان في 31.12.2026 أو قبله، يبلغ الدعم الثابت (Festzuschuss) ${p(a[0])}، ومع دفتر المكافأة (Bonusheft) ${p(a[1])} (5 سنوات) أو ${p(a[2])} (10 سنوات). وإذا كان في 1.1.2027 أو بعده، يبلغ ${p(n[0])}، ومع دفتر المكافأة ${p(n[1])} أو ${p(n[2])}.`;
    },
  },
};

/** Fremdsprachen eines Blatts zur Zuzahlung: Titel und Regel wie in der Patientenansicht. */
const zuzahlungSprachen = (arten: ZuzahlungArt[]): AushangSprache[] =>
  FREMD.map((lang) => {
    const t = uiFuer(lang);
    return { lang, name: LOCALES[lang].name, dir: LOCALES[lang].dir, titel: t.zuzahlungTitel, saetze: arten.map((art) => t.zuzahlungRegel({ art })) };
  });

const BLAETTER: Record<AushangArt, () => AushangBlatt> = {
  therapie: () => ({
    art: "therapie",
    praxis: "Therapiepraxis",
    marke: "Behandlung auf Verordnung · neu ab 1. Januar 2027",
    titel: "Ihre gesetzliche Zuzahlung",
    spalten: ["Erste Behandlung bis 31.12.2026", "Erste Behandlung ab 1.1.2027"],
    zeilen: [zeile("Behandlung auf Verordnung", "heilmittel")],
    saetze: [
      "Es zählt der Tag der ersten Behandlung, nicht das Datum auf der Verordnung.",
      KINDER,
      "Befreit? Bitte zeigen Sie uns den Nachweis Ihrer Krankenkasse.",
      QUITTUNG,
      "Die Beträge legt das Gesetz fest. Wir ziehen die Zuzahlung für Ihre Krankenkasse ein.",
    ],
    grundlage: "§§ 32, 43c, 61 und 62 SGB V",
    sprachen: zuzahlungSprachen(["heilmittel"]),
  }),
  arzt: () => ({
    art: "arzt",
    praxis: "Arztpraxis",
    marke: "Rezept, Behandlung, Krankenhaus · neu ab 1. Januar 2027",
    titel: "Ihre gesetzliche Zuzahlung",
    spalten: ["Bis 31.12.2026", "Ab 1.1.2027"],
    zeilen: [
      // Arznei- und Hilfsmittel haben dieselben Beträge (lib/aushang.test.ts prüft das)
      zeile("Arzneimittel und Hilfsmittel, z. B. Einlagen, Hörgerät", "arzneimittel"),
      zeile("Physiotherapie, Ergotherapie, Logopädie, Podologie", "heilmittel"),
      // Wie in der Tabelle des Ratgebers „Zuzahlungen 2027“ (§ 39 Abs. 4, § 61 SGB V)
      { was: "Krankenhaus, höchstens 28 Tage im Kalenderjahr", alt: "10 € je Tag", neu: "15 € je Tag" },
    ],
    saetze: [
      "Es zählt der Tag, an dem Sie das Rezept einlösen, das Hilfsmittel bekommen oder zur ersten Behandlung gehen. Das Datum auf dem Rezept zählt nicht.",
      KINDER,
      "Befreit? Bitte zeigen Sie den Nachweis Ihrer Krankenkasse vor.",
      QUITTUNG,
    ],
    grundlage: "§§ 31, 32, 33, 39, 61 und 62 SGB V",
    sprachen: zuzahlungSprachen(["arzneimittel"]),
  }),
  zahn: () => {
    const [alt, neu] = [saetze(2026), saetze(2027)];
    return {
      art: "zahn",
      praxis: "Zahnarztpraxis",
      marke: "Kronen, Brücken, Prothesen · neu ab 1. Januar 2027",
      titel: "Festzuschuss zum Zahnersatz",
      spalten: ["Bewilligt bis 31.12.2026", "Bewilligt ab 1.1.2027"],
      zeilen: ["Ohne Bonus", "Bonusheft 5 Jahre", "Bonusheft 10 Jahre"].map((was, i) => ({ was, alt: `${alt[i]} %`, neu: `${neu[i]} %` })),
      saetze: [
        "Es zählt der Tag, an dem Ihre Krankenkasse den Heil- und Kostenplan bewilligt.",
        "Die Prozentwerte gelten für die durchschnittlichen Kosten der Regelversorgung.",
        "Härtefälle: weiterhin doppelter Festzuschuss, höchstens die tatsächlichen Kosten.",
        "Bitte bringen Sie Ihr Bonusheft mit. Ihren Eigenanteil nennen wir Ihnen vorab.",
      ],
      grundlage: "§ 55 SGB V",
      sprachen: FREMD.map((lang) => ({ lang, name: LOCALES[lang].name, dir: LOCALES[lang].dir, titel: ZAHN[lang].titel, saetze: [ZAHN[lang].text(alt, neu)] })),
    };
  },
};

/** Fertiges Blatt einer Fassung. */
export function aushang(art: AushangArt): AushangBlatt {
  const b = BLAETTER[art]();
  return {
    ...b,
    zeilen: b.zeilen.map((z) => ({ was: z.was, alt: fest(z.alt), neu: fest(z.neu) })),
    saetze: b.saetze.map(fest),
    sprachen: b.sprachen.map((s) => ({ ...s, saetze: s.saetze.map(fest) })),
  };
}
