"use client";

import { FUEHRUNG_SCHRITT_EREIGNIS } from "@/lib/rundgang";

// Druckknopf der Karte „Kosteninformation und Vereinbarung“ (app/(app)/proposals/[id]/page.tsx). Ein normaler Link
// auf das Blatt zum Unterschreiben. Der Klick meldet zusätzlich Schritt 3 der Führung im Gastzugang
// (components/DemoFuehrung.tsx). Außerhalb des Gastzugangs hört niemand auf das Ereignis; es wird nichts gespeichert.
export function VereinbarungDruckenLink({ proposalId }: { proposalId: string }) {
  return (
    <a
      className="btn-secondary"
      href={`/api/proposals/${proposalId}/einverstaendnis`}
      data-testid="vereinbarung-drucken"
      onClick={() => window.dispatchEvent(new CustomEvent(FUEHRUNG_SCHRITT_EREIGNIS, { detail: 3 }))}
    >
      Vereinbarung zum Unterschreiben drucken
    </a>
  );
}
