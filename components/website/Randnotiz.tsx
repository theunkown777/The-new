import { BEGRIFFE, type BegriffSchluessel } from "@/lib/begriffe";

// Randspalte der Website: nummerierte Randnotizen am Beispielblatt, Begriffserklärungen und Quellen.
// Immer sichtbar, ohne JavaScript, ohne Tooltip. Ab 1024 px rechts neben dem Text, darunter unter dem Absatz.

/** Die Randspalte selbst. Nie Knöpfe, nie Bilder. */
export function Rand({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <aside className={`d-rand space-y-4 ${className}`.trim()}>{children}</aside>;
}

/** Eine Randnotiz: Ziffer und Leitwort in Bordeaux, dann der Text. Mit Ziffer ist sie Ziel der Hochzahl (#rn-N). */
export function Randnotiz({ nr, leitwort, children, id }: { nr?: number; leitwort: string; children: React.ReactNode; id?: string }) {
  return (
    <p id={id ?? (nr != null ? `rn-${nr}` : undefined)} className="d-notiz">
      {nr != null && <span className="d-notiz-nr">{nr}</span>}
      <b>{leitwort}</b> {children}
    </p>
  );
}

/** Erklärung eines Fachworts aus lib/begriffe.ts, als Randnotiz. Nur beim ersten Vorkommen auf einer Seite. */
export function Begriffnotiz({ wort }: { wort: BegriffSchluessel }) {
  const b = BEGRIFFE[wort];
  return (
    <p id={`begriff-${wort}`} className="d-notiz">
      <b>{b.wort}.</b> {b.erklaerung}
    </p>
  );
}

/** Hochzahl im Blatt: springt zur Randnotiz mit derselben Ziffer, Vorleser lesen deren Text mit. */
export function Hochzahl({ nr }: { nr: number }) {
  return (
    <a href={`#rn-${nr}`} aria-describedby={`rn-${nr}`} className="d-hoch">
      {nr}
    </a>
  );
}
