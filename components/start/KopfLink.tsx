"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Link in Kopf und Handy-Menü der Website. Steht man auf der Seite, auf die er zeigt, trägt er aria-current="page"
// (Bordeaux mit Unterstrich, app/globals.css). Ziele mit „#“ (Teile der Startseite) sind nie die aktive Seite.
export function KopfLink({ href, className, children, testid }: { href: string; className: string; children: React.ReactNode; testid?: string }) {
  const pfad = usePathname() ?? "/";
  const aktiv = !href.includes("#") && pfad === href.split("?")[0];
  return (
    <Link href={href} className={className} aria-current={aktiv ? "page" : undefined} data-testid={testid}>
      {children}
    </Link>
  );
}
