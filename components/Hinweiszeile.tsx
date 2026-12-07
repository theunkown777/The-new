/**
 * Hinweiszeile: eine dünne Zeile auf Papier mit Haarlinie darunter, über dem Inhalt der App.
 * Genutzt vom Testdaten-Band, vom Hinweis im Gastzugang und von der Bitte, die E-Mail-Adresse zu bestätigen.
 * Keine farbige Fläche, keine Pillen: Aktionen sind Textlinks (HINWEIS_LINK). In der dunklen Ansicht nimmt die
 * Zeile Papier, Haarlinie und Tinte der App (app/globals.css, .hinweiszeile).
 */
export const HINWEIS_LINK = "ziel font-medium text-brand-700 underline underline-offset-2 hover:no-underline disabled:opacity-60";

export function Hinweiszeile({
  children,
  aktionen,
  sticky = false,
  role,
  testid,
  className = "",
}: {
  /** Der Hinweis selbst, ein bis zwei kurze Sätze. */
  children: React.ReactNode;
  /** Textlinks oder Knöpfe im Stil von Textlinks, rechts neben dem Hinweis (am Handy darunter). */
  aktionen?: React.ReactNode;
  /** Bleibt beim Blättern oben stehen. */
  sticky?: boolean;
  role?: "note" | "status";
  testid?: string;
  className?: string;
}) {
  return (
    <div
      className={`hinweiszeile border-b border-linie bg-papier px-4 py-2 text-sm text-tinte sm:px-6 lg:px-10 ${sticky ? "sticky top-0 z-30" : ""} ${className}`}
      role={role}
      data-testid={testid}
    >
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <p className="min-w-0 flex-1">{children}</p>
        {aktionen && <div className="flex shrink-0 flex-wrap items-baseline gap-x-5 gap-y-1">{aktionen}</div>}
      </div>
    </div>
  );
}
