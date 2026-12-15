// Kurze Rückmeldung nach einem Klick, mit „Rückgängig“ (Eingang, Prüfung, Vermerk). Statt einer Nachfrage vorher: Die MFA
// arbeitet weiter und kann es einige Sekunden lang zurücknehmen. Eine Größe für alle Stellen: Schrift 14 px, Knopf
// mindestens 24 px hoch (Klasse „ziel“, bei Fingerbedienung 36 px). Kastenform wie andere Meldungen der App,
// nicht rund (rounded-full nur für Zähler, Statuspunkte und Schalter, docs/GESTALTUNG.md).
export function RueckgaengigHinweis({
  text,
  busy,
  onRueckgaengig,
  testid,
}: {
  text: string;
  busy: boolean;
  onRueckgaengig: () => void;
  testid: string;
}) {
  return (
    <span className="inline-flex items-center gap-3 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white" role="status" data-testid={testid}>
      {text}
      <button type="button" className="ziel font-semibold underline underline-offset-2" disabled={busy} onClick={onRueckgaengig}>
        {busy ? "Speichert …" : "Rückgängig"}
      </button>
    </span>
  );
}
