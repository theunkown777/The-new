import { JournalRahmen } from "@/components/start/JournalKopf";
import { infoSeitenOffen } from "@/lib/vorschau";

// Rahmen für Impressum, Datenschutz und AVV im Satz „Das Blatt“: Titel in T1, Lesetext in der Textspalte (.d-lesen).
// Diese Pflichtseiten sind auch hinter dem Vorschau-Schloss erreichbar. „Frag Sorrida“ erscheint dort nur, wenn die
// übrigen Informationsseiten offen sind; sonst stünden Preise und Funktionen auf einer verschlossenen Domain.
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <JournalRahmen hilfe={infoSeitenOffen()}>
      <main className="d-rahmen pb-24">
        <div className="d-satz pb-12 pt-12 lg:pt-16">
          <h1 className="d-t1 d-text">{title}</h1>
        </div>
        <div className="d-satz">
          <div className="d-text d-lesen">{children}</div>
        </div>
      </main>
    </JournalRahmen>
  );
}
