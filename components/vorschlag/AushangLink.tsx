/**
 * Weg vom Vorschlag zum Aushang für Empfang und Wartezimmer (components/ratgeber/AushangDruck.tsx). Öffnet in einem neuen
 * Fenster, damit der angefangene Vorschlag offen bleibt.
 */
export function AushangLink({ fassung }: { fassung: "therapie" | "arzt" | "zahn" }) {
  const ziel = fassung === "zahn" ? "/ratgeber/festzuschuss-2027#aushang" : `/ratgeber/zuzahlungen-2027${fassung === "arzt" ? "?aushang=arzt" : ""}#aushang`;
  return (
    <p data-testid="aushang-link">
      Für Empfang und Wartezimmer:{" "}
      <a href={ziel} target="_blank" rel="noopener noreferrer" className="text-brand-700 underline underline-offset-2">
        Aushang zum Ausdrucken, in sieben Sprachen
      </a>
    </p>
  );
}
