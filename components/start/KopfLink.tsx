"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Link in Kopf und Handy-Menü der Website. Steht man auf der Seite, auf die er zeigt, trägt er aria-current="page"
// (Bordeaux mit Unterstrich, app/globals.css). Ziele mit „#“ (Teile der Startseite) sind nie die aktive Seite.
// `prefetch={false}` für Ziele, die selten der nächste Schritt sind (Anmelden, Ratgeber): kein Vorabladen beim Laden.
export function KopfLink({ href, className, children, testid, prefetch }: { href: string; className: string; children: React.ReactNode; testid?: string; prefetch?: false }) {
  const pfad = usePathname() ?? "/";
  const aktiv = !href.includes("#") && pfad === href.split("?")[0];
  return (
    <Link href={href} prefetch={prefetch} className={className} aria-current={aktiv ? "page" : undefined} data-testid={testid}>
      {children}
    </Link>
  );
}
