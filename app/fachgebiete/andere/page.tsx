import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/PublicShell";
import { Seitenkopf } from "@/components/website/Seitenkopf";
import { SoBeginnenSie } from "@/components/website/SoBeginnenSie";
import { Teil } from "@/components/website/Teil";
import { pilotZiel } from "@/lib/pricing";
import { gastzugangOffen } from "@/lib/vorschau";
import { FACH_ZAHL } from "@/lib/fachZahl";
import { NUTZEN_FRAGEN } from "@/lib/nutzenQuelle";

export const metadata: Metadata = {
  title: "Sorrida für jedes Fach – mit eigenen Leistungen",
  description:
    "Rheumatologie, Nephrologie, Nuklearmedizin, Schmerzmedizin oder Physikalische Medizin: Legen Sie Ihre Leistungen selbst an. Kassenleistung zuerst, Preis, Hinweis zum Nutzen, Patienten-Link und schriftliche Vereinbarung funktionieren wie in jedem Fach.",
};

const BEISPIEL = [
  { anlass: "Gelenkschmerzen", name: "Abklärung auf entzündliches Rheuma", preis: "Kasse", kasse: "Bei Beschwerden Kassenleistung", nutzen: "" },
  { anlass: "Osteoporose", name: "Knochendichtemessung ohne Verdacht", preis: "50 €", kasse: "Bei begründetem Verdacht und geplanter Behandlung Kassenleistung", nutzen: NUTZEN_FRAGEN },
  { anlass: "Osteoporose", name: "Vitamin D bestimmen ohne Verdacht auf Mangel", preis: "25 €", kasse: "Bei Osteoporose oder Verdacht auf Mangel Kassenleistung", nutzen: "" },
];

export default function AnderesFach() {
  // Demo-Praxis nur, solange der Gastzugang offen ist; sonst die Vorschau mit demselben Beispiel (Spezifikation 8.1).
  const gast = gastzugangOffen();
  return (
    <PublicShell>
      <Seitenkopf
        titel="Ihr Fach ist nicht dabei? Dann legen Sie Ihre Leistungen selbst an."
        vorspann={`Für ${FACH_ZAHL} Fachrichtungen bringt Sorrida fertige Anlässe mit. Für alle anderen tragen Sie ein, was Sie anbieten.`}
        satz="Alles andere funktioniert genauso: Kassenleistung zuerst, Patienten-Link, Rückmeldung, schriftliche Vereinbarung und Auswertung."
        inhalt={[
          ["#einrichten", "So richten Sie es ein"],
          ["#beispiel", "Beispiel"],
          ["#vorlagen", "Vorlagen für Ihr Fach"],
          ["#start", "So beginnen Sie"],
        ]}
        aktionen={
          <>
            <Link href={gast ? "/demo?fach=hausarzt" : "/vorschau?fach=hausarzt"} className="j-knopf j-knopf-voll">
              Erst ansehen (Beispiel Hausarztpraxis)
            </Link>
            <Link href={pilotZiel("andere")} className="j-link d-k inline-flex min-h-[44px] items-center font-semibold text-brand-700">
              Pilotplatz anfragen
            </Link>
          </>
        }
      />

      <Teil id="einrichten" nr={1} titel="So richten Sie es ein">
        <ol className="d-g d-text space-y-4">
          {[
            "Im Pilotprogramm legen wir Ihre Praxis mit dem Fachgebiet „Andere Fachrichtung“ an.",
            "Unter Einstellungen → Fachgebiet und Leistungen je Leistung eintragen: Anlass, Name, Preis.",
            "Optional: wann die Kasse zahlt und was über den Nutzen bekannt ist. Beides sieht der Patient.",
            "Kassenleistungen ankreuzen, damit sie in der Auswahl immer oben stehen.",
          ].map((schritt, i) => (
            <li key={schritt} className="flex items-baseline">
              <span className="d-nr shrink-0">{i + 1}</span>
              <span>{schritt}</span>
            </li>
          ))}
        </ol>
      </Teil>

      <Teil id="beispiel" nr={2} titel="Beispiel Rheumatologie: eigene Leistungen">
        <div className="d-text">
          <table className="d-tabelle">
            <caption className="sr-only">Beispiel Rheumatologie: eigene Leistungen mit Preis</caption>
            <thead>
              <tr>
                <th scope="col">Leistung</th>
                <th scope="col" className="betrag">Preis</th>
              </tr>
            </thead>
            <tbody>
              {BEISPIEL.map((b) => (
                <tr key={b.name}>
                  <td className={b.preis === "Kasse" ? "d-kasse" : undefined}>
                    <span className="font-semibold">
                      {b.anlass}: {b.name}
                    </span>
                    {b.kasse && <span className="d-f mt-1 block">Kasse zahlt: {b.kasse}</span>}
                    {b.nutzen && <span className="d-f mt-1 block">Zum Nutzen: {b.nutzen}</span>}
                  </td>
                  <td data-kopf="Preis" className={`betrag ${b.preis === "Kasse" ? "text-salbei-600" : ""}`}>
                    {b.preis}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Teil>

      <Teil id="vorlagen" nr={3} titel="Ihr Fach soll fertige Vorlagen bekommen?">
        <div className="d-text">
          <p className="d-g">
            Schreiben Sie uns, welche Leistungen Sie am häufigsten erklären. Wir bauen daraus ein Regelwerk für Ihr Fach und lassen es von
            Kolleginnen und Kollegen gegenlesen.
          </p>
          <p className="d-k mt-4">
            <Link href={pilotZiel("andere")} className="j-link inline-flex min-h-[44px] items-center font-semibold text-brand-700">
              Im Formular angeben, welches Fach Sie haben
            </Link>
          </p>
        </div>
      </Teil>

      <Teil id="start" nr={4} titel="So beginnen Sie">
        <SoBeginnenSie fach="andere" begriff={false} />
      </Teil>
    </PublicShell>
  );
}
