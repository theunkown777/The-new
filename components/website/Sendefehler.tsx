import { BETREIBER } from "@/lib/betreiber";

/**
 * Meldung nach einem Sendefehler der Formulare (Pilot-Anfrage, Hilfe-Anfrage): vorn der Grund vom Server, wenn es einen
 * gibt, sonst „Senden hat nicht geklappt.“; dann der zweite Weg per E-Mail an die Adresse aus lib/betreiber.ts.
 * Ohne Adresse nur die Bitte, es noch einmal zu versuchen. Keine Telefonnummer.
 */
export function Sendefehler({ grund }: { grund?: string }) {
  const email = BETREIBER.email.trim();
  const vorn = (grund?.trim() || "Senden hat nicht geklappt").replace(/[.!]$/, "");
  return (
    <>
      {vorn}. Bitte versuchen Sie es noch einmal
      {email ? (
        <>
          {" "}oder schreiben Sie uns eine E-Mail an{" "}
          <a href={`mailto:${email}`} className="j-link font-semibold">
            {email}
          </a>
          .
        </>
      ) : (
        "."
      )}
    </>
  );
}
