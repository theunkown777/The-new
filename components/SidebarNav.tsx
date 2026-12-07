"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ICONS, menueAktiv, type MenueGruppe } from "@/lib/menue";

// Seitenleiste der App auf dem Desktop. Die Punkte kommen aus der einen Menüliste (lib/menue.ts), gefiltert nach
// Modul und Recht. Gruppen nach dem Arbeitsweg (Heute, Abrechnung, Praxis); der aktive Eintrag trägt den
// Lächelbogen aus dem Logo statt einer gefüllten Fläche.
export { NAV_ICONS };

function Icon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={NAV_ICONS[name]} />
    </svg>
  );
}

export function SidebarNav({ gruppen, eingang = 0 }: { gruppen: MenueGruppe[]; eingang?: number }) {
  const path = usePathname();
  return (
    <nav className="space-y-4" aria-label="Hauptnavigation">
      {gruppen.map((g) => {
        const punkte = g.punkte.filter((p) => p.orte.includes("seite"));
        if (punkte.length === 0) return null;
        return (
          <div key={g.titel}>
            <p className="font-display px-3 pb-1 text-base text-slate-500">{g.titel}</p>
            <div className="space-y-0.5">
              {punkte.map(({ href, name, symbol }) => {
                const active = menueAktiv(path, href);
                return (
                  <Link
                    key={href}
                    href={href}
                    data-hilfe={`menue:${href}`}
                    aria-current={active ? "page" : undefined}
                    className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${active ? "bg-white font-semibold text-brand-800 shadow-[0_6px_18px_-14px_rgba(107,42,36,.7)]" : "text-slate-700 hover:bg-white/70 hover:text-brand-700"}`}
                  >
                    <Icon name={symbol} />
                    {name}
                    {href === "/eingang" && eingang > 0 && <span className="ml-auto rounded-full bg-brand-600 px-2 py-0.5 text-xs font-semibold text-white" data-testid="eingang-zahl">{eingang > 99 ? "99+" : eingang}</span>}
                    {active && (
                      <svg viewBox="0 0 40 8" className="absolute bottom-1 left-10 h-1.5 w-8 text-brand-600" aria-hidden="true">
                        <path d="M2 2 Q20 10 38 2" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" />
                      </svg>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}
