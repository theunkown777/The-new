import Link from "next/link";
import { JournalRahmen } from "@/components/start/JournalKopf";
import { Zweckbestimmung } from "@/components/Zweckbestimmung";

// Gemeinsamer Rahmen für öffentliche Seiten außerhalb der Startseite (Spezifikation 6.1): Kopf und Fuß wie auf der Startseite,
// dazwischen derselbe Rahmen (.d-rahmen), linksbündig. Die Seite setzt Seitenkopf und Teile (components/website).
// Am Ende steht das Kleingedruckte in der Textspalte, in Schriftstufe F, mit der Zweckbestimmung im selben Wortlaut
// wie im Impressum und auf /hilfe (lib/zweckbestimmung.ts). `zweck={false}` nur dort, wo die Seite sie selbst im Text zeigt.
// `full`: Die Seite bringt keinen Seitenkopf mit (Anatomie); dann setzt der Rahmen selbst Luft oben und vor dem Kleingedruckten.
export function PublicShell({ children, full = false, zweck = true }: { children: React.ReactNode; full?: boolean; zweck?: boolean }) {
  return (
    <JournalRahmen>
      <main className={`d-rahmen pb-16 ${full ? "pt-12 sm:pt-16" : ""}`.trim()}>
        {children}
        <div className={`d-satz border-t border-linie pt-6 ${full ? "mt-16" : ""}`.trim()}>
          <div className="d-text d-f space-y-4">
            <p>
              Beispielpreise und Hinweise ohne Gewähr, keine Rechts- oder Abrechnungsberatung. <Link href="/impressum" className="j-link">Impressum</Link> ·{" "}
              <Link href="/datenschutz" className="j-link">Datenschutz</Link> · <Link href="/avv" className="j-link">AVV-Muster</Link> ·{" "}
              <Link href="/lizenzen" className="j-link">Lizenzen und Quellen</Link>
            </p>
            {zweck && <Zweckbestimmung />}
          </div>
        </div>
      </main>
    </JournalRahmen>
  );
}
