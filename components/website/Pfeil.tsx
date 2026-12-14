/**
 * Kleiner Pfeil hinter Textlinks, die die Seite verlassen (höchstens drei je Seite). Als Zeichnung statt Zeichen „→“:
 * Das Zeichen liegt nicht in „latin“ und lädt sonst zwei zusätzliche Schriftdateien. Rein schmückend (aria-hidden).
 */
export function Pfeil() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="ml-1 inline-block h-[0.85em] w-[0.85em] align-[-0.05em]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 8h11M9 4l4 4-4 4" />
    </svg>
  );
}
