"use client";

import { PortalLinkButton } from "@/components/PortalLinkButton";
import { recallTerminText, recallText } from "@/lib/recall";

/**
 * Erinnerung an die Vorsorge. Bietet die Praxis Online-Termine an, führt der Link direkt zu den freien
 * Zeiten (der Anlass ist eingetragen) und der Patient bucht selbst. Verschickt wird nichts von allein:
 * Die Praxis kopiert den Text und schickt ihn selbst ab.
 */
export function RecallButton({ patientId, firstName, practiceName, leistung, hinweis, buchungAktiv = false }: {
  patientId: string;
  firstName: string;
  practiceName: string;
  leistung: string;
  hinweis: string;
  /** Online-Terminbuchung der Praxis ist eingeschaltet */
  buchungAktiv?: boolean;
}) {
  const text = (u: string) => (buchungAktiv ? recallTerminText : recallText)({ firstName, practiceName, leistung, hinweis, url: u });
  return (
    <div className="flex flex-col items-start gap-2 md:items-end">
      <PortalLinkButton
        patientId={patientId}
        firstName={firstName}
        practiceName={practiceName}
        label={buchungAktiv ? "Termin anbieten" : "Erinnerung erstellen"}
        copyLabel="Text kopieren"
        message={text}
        onCreated={async () => {
          // Nur vermerken, die Liste nicht neu laden: Sonst gilt die Person sofort als „erinnert“ und die Zeile
          // verschwindet samt dem Text, den die Praxis gerade kopieren will.
          await fetch(`/api/patients/${patientId}/recall`, { method: "POST" });
        }}
      />
    </div>
  );
}
