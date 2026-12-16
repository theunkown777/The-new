"use client";

import { befundKurzname, type FindingCode } from "@/lib/dentalFindings";

export type ModellStelle = { name: string; notiz: string; zahn: number | null; befund: string | null };

/**
 * „Im Modell markiert“ am Anfang von Schritt 2: die Stellen aus dem Anatomie-Modell mit Name und Notiz, vollständig.
 * Zahn: ein Tipp wählt den Zahn. Fächer: als Text, dazu die Bitte, den passenden Anlass anzukreuzen.
 */
export function AusModell({
  stellen,
  dental,
  teeth,
  onZahn,
  fachSatz,
}: {
  stellen: ModellStelle[];
  dental: boolean;
  teeth: Partial<Record<string, FindingCode>>;
  onZahn: (n: number) => void;
  /** Satz für Fächer (über ft() mit dem Personenwort). */
  fachSatz: string;
}) {
  if (!stellen.length) return null;
  const notiz = (m: ModellStelle) => (m.notiz ? ` („${m.notiz}“)` : "");
  // „Schon eingetragen“ stimmt nur, wenn mindestens eine markierte Stelle einen Befund hat.
  const mitBefund = stellen.some((m) => m.zahn != null && !!teeth[String(m.zahn)]);
  return (
    <div className="space-y-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-800" data-testid="aus-modell">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-slate-900">Im Modell markiert:</span>
        {stellen.map((m) =>
          dental && m.zahn != null ? (
            <button
              key={m.name}
              type="button"
              className="inline-flex min-h-[44px] flex-col items-start justify-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-left hover:border-slate-500"
              onClick={() => onZahn(m.zahn!)}
              data-testid="aus-modell-zahn"
            >
              <span>
                <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full border border-white bg-brand-600 align-middle" aria-hidden="true" />
                <span className="font-medium">{m.name}</span>{notiz(m)}
              </span>
              <span className="text-[12.5px] text-slate-600">
                {teeth[String(m.zahn)] ? `Befund: ${befundKurzname(teeth[String(m.zahn)]!)}` : "noch kein Befund gewählt"}
              </span>
            </button>
          ) : (
            <span key={m.name} className="inline-flex min-h-[44px] items-center rounded-lg bg-white px-3 py-1.5">
              <span><span className="font-medium">{m.name}</span>{notiz(m)}</span>
            </span>
          ),
        )}
      </div>
      <p className="text-[12.5px] text-slate-600">
        {!dental
          ? fachSatz
          : mitBefund
            ? "Zähne mit Befund sind schon eingetragen. Der Punkt am Zahn zeigt die Markierung."
            : "Der Punkt am Zahn zeigt die Markierung. Bitte den Befund wählen."}
      </p>
    </div>
  );
}
