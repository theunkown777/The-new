// "Kasse zuerst" zum Ansehen: Unten (links) der Kassenanteil in Salbei als
// Sockel, darauf der Eigenanteil in Bordeaux. Beträge stehen als Text daneben,
// damit nichts nur über Farbe erkennbar ist. Mit kasseZeigen={false} (privat Versicherte) nur der Betrag,
// den die Praxis berechnet: Eine Erstattung des Tarifs ist kein Kassenanteil.

const eur = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;

export function KassenSockel({
  kasse: kasseWert,
  eigen,
  labels = { kasse: "Kasse zahlt", eigen: "Ihr Anteil" },
  kasseZeigen = true,
  className = "",
}: {
  kasse: number;
  eigen: number;
  labels?: { kasse: string; eigen: string };
  /** false: nur der Betrag, den die Praxis berechnet (PKV) */
  kasseZeigen?: boolean;
  className?: string;
}) {
  const kasse = kasseZeigen ? kasseWert : 0;
  const total = Math.max(kasse + eigen, 1);
  return (
    <div className={className} data-testid="kassen-sockel">
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
        {kasse > 0 && <span className="h-full rounded-l-full bg-salbei-500" style={{ width: `${(kasse / total) * 100}%` }} />}
        {eigen > 0 && <span className={`h-full bg-brand-600 ${kasse > 0 ? "" : "rounded-l-full"} rounded-r-full`} style={{ width: `${(eigen / total) * 100}%` }} />}
      </div>
      <div className="mt-1.5 flex justify-between gap-3 text-xs">
        {kasseZeigen && <span className="flex items-center gap-1.5 text-slate-600"><span className="h-2 w-2 rounded-full bg-salbei-500" />{labels.kasse} <b className="tabular-nums text-slate-900">{eur(kasse)}</b></span>}
        <span className="flex items-center gap-1.5 text-slate-600"><span className="h-2 w-2 rounded-full bg-brand-600" />{labels.eigen} <b className="tabular-nums text-slate-900">{eur(eigen)}</b></span>
      </div>
    </div>
  );
}
