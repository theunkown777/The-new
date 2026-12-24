import { Behandlungsweg } from "@/components/Behandlungsweg";

// Fachseite: das Handy-Bild der Startseite (components/start/PatientenKarte.tsx) für das eigene Fach. Es zeigt einen
// echten Anlass aus dem Katalog des Fachs so, wie der Patient ihn im persönlichen Link sieht: Kassenleistung zuerst und
// gewählt, mit Salbei-Ring, darunter eine Wahl mit Aufpreis-Zeile. Nur Anzeige: Namen und Aufpreis-Satz kommen fertig
// aus dem Katalog und aus websiteAufpreise (dieselbe Zeile wie im Vorschlag); hier wird nichts gerechnet.

export type FachHandyOption = { name: string; art: string; hinweis?: string | null; aufpreis?: string | null };

export function FachHandy({ praxis, anlass, kasse, wahl }: { praxis: string; anlass: string; kasse: FachHandyOption | null; wahl: FachHandyOption | null }) {
  const karten = [kasse && { ...kasse, gewaehlt: true }, wahl && { ...wahl, gewaehlt: false }].filter(Boolean) as (FachHandyOption & { gewaehlt: boolean })[];
  return (
    <div className="relative mx-auto w-full max-w-[300px]" data-testid="fach-handy">
      <div className="absolute inset-0 translate-x-4 translate-y-3 rotate-[3.5deg] rounded-[1.6rem] bg-salbei-200/70" aria-hidden="true" />
      <div className="absolute inset-0 translate-x-2 translate-y-1.5 rotate-[1.6deg] rounded-[1.6rem] bg-salbei-100" aria-hidden="true" />
      <div className="relative" aria-hidden="true">
        <div className="j-blatt relative flex aspect-[375/760] w-full flex-col overflow-hidden rounded-[1.6rem] bg-[#FFFDFB] ring-1 ring-salbei-200">
          <svg viewBox="0 0 375 40" className="block w-full shrink-0">
            <path d="M0 0 H375 V8 Q187.5 46 0 8 Z" className="fill-salbei-600" />
          </svg>
          <div className="min-h-0 flex-1 space-y-3 overflow-hidden px-4 pt-1">
            <div className="flex flex-col items-center gap-0.5 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/sorrida-mark.webp" alt="" className="h-7 w-7" />
              <p className="text-[11px] text-slate-600">{praxis}</p>
            </div>
            <div className="rounded-[1.3rem] bg-salbei-50 px-4 pb-3 pt-3 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-salbei-700">Ihr Behandlungsweg</p>
              <div className="mt-2"><Behandlungsweg erreicht={2} aktuell={2} size="gross" /></div>
              <p className="font-display mt-1 text-[1.5rem] leading-tight text-slate-900">Guten Tag</p>
              <p className="mt-1 text-[12px] leading-snug text-slate-600" data-testid="fach-handy-anlass">{anlass}</p>
            </div>
            {karten.map((k) => (
              <div key={k.name} className={`rounded-2xl border bg-white p-3 ${k.gewaehlt ? "border-salbei-500 ring-2 ring-salbei-500" : "border-slate-200"}`} data-testid={k.gewaehlt ? "fach-handy-kasse" : "fach-handy-wahl"}>
                <p className="text-[14px] font-medium leading-snug text-slate-900">{k.name}</p>
                <p className="text-[12px] text-slate-500">{k.art}</p>
                {k.aufpreis && <p className="mt-1 text-[12px] font-medium leading-snug text-slate-800">{k.aufpreis}</p>}
                {k.hinweis && <p className={`mt-1 text-[12px] leading-snug ${k.gewaehlt ? "text-salbei-700" : "text-slate-600"}`}>{k.hinweis}</p>}
              </div>
            ))}
          </div>
          <div className="shrink-0 border-t border-salbei-100 bg-white px-4 pb-4 pt-3">
            <div className="rounded-xl bg-salbei-600 py-2.5 text-center text-[14px] font-semibold text-white">Diese Auswahl besprechen</div>
          </div>
        </div>
      </div>
    </div>
  );
}
