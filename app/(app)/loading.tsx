// Warten auf die nächste Seite der App. Next.js zeigt das im Inhalt, solange der Server die Seite baut;
// Seitenleiste und Kopfzeile aus app/(app)/layout.tsx bleiben stehen. Der Hinweis erscheint erst nach 300 ms
// (app/globals.css, .lade-hinweis): Schnelle Wechsel zeigen gar nichts. Kein Spinner, nur ein Satz.
export default function AppLaden() {
  return (
    <div className="lade-hinweis mx-auto max-w-4xl" data-testid="app-laden">
      <div className="lade-flaeche flex min-h-[40vh] items-center justify-center rounded-2xl px-6 py-10">
        <p role="status" className="text-sm text-slate-600">
          Wird geladen …
        </p>
      </div>
    </div>
  );
}
