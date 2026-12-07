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
  schrift = "text-xs",
  eckig = false,
}: {
  kasse: number;
  eigen: number;
  labels?: { kasse: string; eigen: string };
  /** false: nur der Betrag, den die Praxis berechnet (PKV) */
  kasseZeigen?: boolean;
  className?: string;
  /** Schriftklasse der Beträge darunter; die Website setzt mindestens 13 px („d-f“). */
  schrift?: string;
  /** Website („Das Blatt“): ohne Rundung, Farben aus Papier und Tinte. App und Portal bleiben, wie sie sind. */
  eckig?: boolean;
}) {
  const kasse = kasseZeigen ? kasseWert : 0;
  const total = Math.max(kasse + eigen, 1);
  const r = eckig
    ? { leiste: "bg-papier-2", links: "", rechts: "", allein: "", punkt: "", text: "text-tinte-2", betrag: "text-tinte" }
    : { leiste: "rounded-full bg-slate-100", links: "rounded-l-full", rechts: "rounded-r-full", allein: "rounded-l-full", punkt: "rounded-full", text: "text-slate-600", betrag: "text-slate-900" };
  return (
    <div className={className} data-testid="kassen-sockel">
      <div className={`flex h-3 w-full gap-[2px] overflow-hidden ${r.leiste}`} aria-hidden="true">
        {kasse > 0 && <span className={`h-full bg-salbei-500 ${r.links}`} style={{ width: `${(kasse / total) * 100}%` }} />}
        {eigen > 0 && <span className={`h-full bg-brand-600 ${kasse > 0 ? "" : r.allein} ${r.rechts}`} style={{ width: `${(eigen / total) * 100}%` }} />}
      </div>
      <div className={`mt-1.5 flex justify-between gap-3 ${schrift}`}>
        {kasseZeigen && <span className={`flex items-center gap-1.5 ${r.text}`}><span className={`h-2 w-2 bg-salbei-500 ${r.punkt}`} />{labels.kasse} <b className={`tabular-nums ${r.betrag}`}>{eur(kasse)}</b></span>}
        <span className={`flex items-center gap-1.5 ${r.text}`}><span className={`h-2 w-2 bg-brand-600 ${r.punkt}`} />{labels.eigen} <b className={`tabular-nums ${r.betrag}`}>{eur(eigen)}</b></span>
      </div>
    </div>
  );
}
