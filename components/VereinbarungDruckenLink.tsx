"use client";

import { FUEHRUNG_SCHRITT_EREIGNIS } from "@/lib/rundgang";

// Druckknopf der Karte „Kosteninformation und Vereinbarung“ (app/(app)/proposals/[id]/page.tsx). Ein normaler Link
// auf das Blatt zum Unterschreiben. Es öffnet sich in einem neuen Tab (?ansehen=1, Content-Disposition inline):
// dort drucken, ohne erst den Download-Ordner zu suchen. Die Detailseite bleibt offen, gleich daneben steht
// „Papier unterschrieben vermerken“. Der Klick meldet zusätzlich Schritt 3 der Führung im Gastzugang
// (components/DemoFuehrung.tsx). Außerhalb des Gastzugangs hört niemand auf das Ereignis; es wird nichts gespeichert.
export function VereinbarungDruckenLink({ proposalId }: { proposalId: string }) {
  return (
    <a
      className="btn-secondary"
      href={`/api/proposals/${proposalId}/einverstaendnis?ansehen=1`}
      target="_blank"
      rel="noopener"
      data-testid="vereinbarung-drucken"
      onClick={() => window.dispatchEvent(new CustomEvent(FUEHRUNG_SCHRITT_EREIGNIS, { detail: 3 }))}
    >
      Vereinbarung zum Unterschreiben drucken<span className="sr-only"> (öffnet einen neuen Tab)</span>
    </a>
  );
}
