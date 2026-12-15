import type { Metadata } from "next";
import Link from "next/link";
import { SchlichteSeite } from "@/components/website/SchlichteSeite";

export const metadata: Metadata = { title: "Seite nicht gefunden – Sorrida" };

// Deutsche Seite für Adressen, die es nicht gibt (statt der englischen Standardseite). Satz „Das Blatt“.
export default function NichtGefunden() {
  return (
    <SchlichteSeite>
      <h1 className="d-t1">Diese Seite gibt es nicht</h1>
      <p className="d-t3 mt-6">Vielleicht ist der Link unvollständig oder die Seite wurde verschoben.</p>
      <p className="d-g mt-4">Patienten: Bitte öffnen Sie den Link aus der Nachricht Ihrer Praxis noch einmal oder rufen Sie in der Praxis an.</p>
      <p className="d-k mt-12 flex flex-wrap gap-x-8 gap-y-2">
        <Link href="/" prefetch={false} className="j-link inline-flex min-h-[44px] items-center font-semibold text-brand-700">Zur Startseite</Link>
        <Link href="/login" className="j-link inline-flex min-h-[44px] items-center">Zur Anmeldung</Link>
      </p>
    </SchlichteSeite>
  );
}
