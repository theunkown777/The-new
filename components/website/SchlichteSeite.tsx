import Link from "next/link";
import type { ReactNode } from "react";
import { Haken } from "@/components/Haken";

/**
 * Schlichte Seite im Satz „Das Blatt“ (Spezifikation 8.6), für kurze Seiten ohne Website-Kopf:
 * Passwort vergessen, Passwort setzen, E-Mail-Bestätigung, Seite nicht gefunden.
 * Papier, oben links die kleine Wortmarke wie im Kopf, Inhalt linksbündig in der Textspalte. Keine Karte, kein großes Logo.
 * `rand`: optionale Randnotizen (am Handy unter dem Text).
 */
export function SchlichteSeite({ children, rand }: { children: ReactNode; rand?: ReactNode }) {
  return (
    <main className="journal website min-h-screen">
      <header className="border-b border-linie">
        <div className="d-rahmen py-3">
          <Link href="/" prefetch={false} className="j-link inline-flex min-h-[44px] items-center gap-3 decoration-transparent" aria-label="Sorrida Startseite">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/sorrida-mark-108.webp" alt="" width={36} height={36} className="h-9 w-9" />
            <span className="font-brand text-[17px] text-brand-700">SORRIDA</span>
          </Link>
        </div>
      </header>
      <div className="d-rahmen pb-24 pt-12 lg:pt-16">
        <div className="d-satz">
          <div className="d-text">{children}</div>
          {rand && <aside className="d-rand space-y-4 lg:pt-2">{rand}</aside>}
        </div>
      </div>
    </main>
  );
}

/** Fehlermeldung wie auf /login: Strich in Rot, kein Kasten. */
export function Fehlerzeile({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="d-k border-l-2 border-red-700 pl-4 text-red-700">
      {children}
    </p>
  );
}

/** Erfolgsmeldung: Salbei-Haken auf Papier, keine grüne Fläche. */
export function Erledigtzeile({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="d-k flex items-start gap-2 text-tinte">
      <Haken className="mt-[0.2em] shrink-0" />
      <span>{children}</span>
    </p>
  );
}
