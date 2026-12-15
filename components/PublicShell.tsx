import { JournalRahmen } from "@/components/start/JournalKopf";
import { Zweckbestimmung } from "@/components/Zweckbestimmung";

// Gemeinsamer Rahmen für öffentliche Seiten außerhalb der Startseite (Spezifikation 6.1): Kopf und Fuß wie auf der Startseite,
// dazwischen derselbe Rahmen (.d-rahmen), linksbündig. Die Seite setzt Seitenkopf und Teile (components/website).
// Am Ende steht das Kleingedruckte in der Textspalte, höchstens 34rem breit, in Schriftstufe F, mit der Zweckbestimmung im selben Wortlaut
// wie im Impressum und auf /hilfe (lib/zweckbestimmung.ts). `zweck={false}` nur dort, wo die Seite sie selbst im Text zeigt.
// Die Links auf Impressum, Datenschutz, AVV und Lizenzen stehen nur im Fuß, der Fuß verlinkt die Zweckbestimmung hier nicht noch einmal.
// `full`: Die Seite bringt keinen Seitenkopf mit (Anatomie); dann setzt der Rahmen selbst Luft oben und vor dem Kleingedruckten.
export function PublicShell({ children, full = false, zweck = true }: { children: React.ReactNode; full?: boolean; zweck?: boolean }) {
  return (
    <JournalRahmen zweckLink={false}>
      <main className={`d-rahmen pb-16 ${full ? "pt-12 sm:pt-16" : ""}`.trim()}>
        {children}
        <div className={`d-satz border-t border-linie pt-6 ${full ? "mt-16" : ""}`.trim()}>
          {/* Kleingedrucktes ruhiger: schmaler Block (34rem), 8 px zwischen den Absätzen. Wortlaut unverändert. */}
          <div className="d-text d-f max-w-[34rem] space-y-2">
            <p>Beispielpreise und Hinweise ohne Gewähr, keine Rechts- oder Abrechnungsberatung.</p>
            {zweck && <Zweckbestimmung dicht />}
          </div>
        </div>
      </main>
    </JournalRahmen>
  );
}
