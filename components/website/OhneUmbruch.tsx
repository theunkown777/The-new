// Hält „E-Mail“ in einer Zeile: Am Handy bricht der Browser sonst am Bindestrich um („E-“ am Zeilenende, „Mail“ darunter).
// Kein geschützter Bindestrich (U+2011): Das Zeichen liegt außerhalb der Schrift-Untermenge „latin“ und lüde eine weitere
// Schriftdatei.
export function OhneUmbruch({ text }: { text: string }) {
  const teile = text.split("E-Mail");
  if (teile.length === 1) return <>{text}</>;
  return (
    <>
      {teile.map((t, i) => (
        <span key={i}>
          {i > 0 && <span className="whitespace-nowrap">E-Mail</span>}
          {t}
        </span>
      ))}
    </>
  );
}
