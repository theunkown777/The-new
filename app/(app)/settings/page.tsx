import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isDental } from "@/lib/specialties";
import { kontoDarf } from "@/lib/permissions";
import { systemGruppe } from "@/lib/fachprofile";
import { gruppeHatPunkte } from "@/lib/katalogBeispiele";
import { anbindungGruppe } from "@/lib/pvsGuides";
import { ALLE_ZUSATZMODULE, ZUSATZMODULE, modulAn, modulFuerPfad } from "@/lib/module";

import { praxisText } from "@/lib/praxisFach";
// Was jedes Konto sieht, auch ohne Zugang zu den Einstellungen der Praxis (Rolle Behandler/in).
// Das Leistungsverzeichnis stand bisher für alle im Menü; es bleibt für alle erreichbar.
const FUER_ALLE = ["/settings/security", "/settings/lexikon", "/leistungsverzeichnis"];

// `nur`: Karte nur für Zahnarztpraxen (Punktwerte GOZ/BEMA, Preise der Zahn-Vorschläge, Leistungslexikon).
const CARDS: { href: string; title: string; description: string; nur?: "zahn" }[] = [
  {
    href: "/settings/fachgebiet",
    title: "Fachgebiet und Leistungen",
    description: "Fachgebiet der Praxis wählen, Preise und eigene Selbstzahlerleistungen pflegen.",
  },
  {
    href: "/leistungsverzeichnis",
    title: "Leistungsverzeichnis",
    description: "Amtliche Positionen Ihres Fachs nachschlagen und eigene Leistungen anlegen.",
  },
  {
    href: "/settings/praxis",
    title: "Angaben der Praxis",
    description: "Anschrift, Telefon, Kammer, Impressum und Datenschutzhinweise. Ihre Patienten sehen sie im Portal und unter jeder E-Mail.",
  },
  {
    href: "/zahlungen#konto",
    title: "Bankverbindung",
    description: "IBAN für den GiroCode auf dem Behandlungsweg Ihrer Patienten. Zahlungen gehen direkt auf Ihr Praxiskonto.",
  },
  {
    href: "/settings/security",
    title: "Sicherheit",
    description: "Zwei-Faktor-Anmeldung einrichten, festlegen, wie das Diktat Sprache erkennt, und KI-Hilfen ein- oder ausschalten.",
  },
  {
    href: "/settings/billing",
    title: "Abrechnung",
    description: "GOZ-/BEMA-Punktwerte für geschätzte Rechnungsbeträge pflegen.",
    nur: "zahn",
  },
  {
    href: "/settings/catalog",
    title: "Katalog",
    // Punktzahlen nur, wo das Fach ein Verzeichnis mit Punkten hat (siehe unten: katalogText).
    description: "",
  },
  {
    href: "/settings/templates",
    title: "Vorlagen",
    description: "Sitzungstyp-Vorlagen anlegen und Positionen inkl. Abhängigkeiten verwalten.",
  },
  {
    href: "/settings/connector",
    title: "Praxissoftware",
    description: "",
  },
  {
    href: "/settings/proposals",
    title: "Vorschlagspreise",
    description: "Preise je Behandlungsoption für Eigenanteil und Mehrumsatz in Vorschlägen.",
    nur: "zahn",
  },
  {
    href: "/settings/lexikon",
    title: "Leistungslexikon",
    description: "Nachschlagewerk zu gängigen Selbstzahlerleistungen – nicht patientenbezogen.",
    // Die Einträge (PZR, Füllungen, Prothetik …) sind zahnärztlich.
    nur: "zahn",
  },
  {
    href: "/settings/termine",
    title: "Online-Termine und Kalender",
    description: "Patienten buchen selbst und sehen nur freie Zeiten. Kalender der Praxis übertragen (Google, Outlook, Praxisprogramm).",
  },
  {
    href: "/settings/rueckmeldung",
    title: "Rückmeldung nach dem Termin",
    description: "Eine Frage im Patientenportal nach dem Besuch. Link zum Google-Profil für den neutralen Bewertungs-Hinweis hinterlegen.",
  },
  {
    href: "/settings/empfang",
    title: "Empfang",
    description: "Empfangs-PIN für das Tablet im Wartezimmer festlegen. Mit ihr kommt die Praxis nach der Übergabe an einen Patienten zurück.",
  },
  {
    href: "/settings/standorte",
    title: "Standorte",
    description: "Hauptpraxis und Zweigpraxen mit Behandlungsplätzen und Sprechzeit, für Termine und Auslastung je Standort.",
  },
  {
    href: "/settings/protokoll",
    title: "Protokoll und Datenschutz",
    description: "Wer hat sich wann angemeldet, Berichte freigegeben, Daten exportiert oder gelöscht. Stand der Zwei-Faktor-Anmeldung im Team.",
  },
  {
    href: "/settings/team",
    title: "Team",
    description: "Mitarbeitende einladen, Rollen verwalten und die Analyse für einzelne Mitarbeitende freigeben.",
  },
];

export default async function SettingsPage() {
  const ft = await praxisText();
  const session = await getServerSession(authOptions);
  const practice = session ? await prisma.practice.findUnique({ where: { id: session.user.practiceId }, select: { specialty: true, zusatzmodule: true, nurTestdaten: true, echteDatenAb: true } }) : null;
  const zahn = isDental(practice?.specialty);
  // Anbindung je Fach: Zahnarztpraxen über VDDS-media, Arztpraxen über GDT, sonst im Browser neben der eigenen Software.
  // Keine Namen einzelner Praxisprogramme, solange es je Programm kein Testprotokoll aus einer Praxis gibt (wie auf der Website).
  const gruppe = anbindungGruppe(practice?.specialty, systemGruppe);
  const anbindung =
    gruppe === "zahn"
      ? ft("Sorrida nutzt die Standardschnittstelle VDDS-media. Programme, die sie anbieten, können Sorrida mit dem aktuellen Patienten öffnen.")
      : gruppe === "arzt"
        ? ft("Sorrida nutzt die Standardschnittstelle GDT. Programme, die sie anbieten, können Sorrida mit dem aktuellen Patienten öffnen. Freigegebene Berichte gibt Sorrida über GDT zurück.")
        : ft("Sorrida läuft im Browser neben Ihrer Praxissoftware. Hier richten Sie eine Anbindung ein, falls Ihre Software GDT unterstützt.");
  // Punktzahlen kennt nur, wer ein Verzeichnis mit Punkten hat (EBM, BEMA, GOZ, GOÄ); sonst gibt es nur Beträge.
  const katalogText = gruppeHatPunkte(systemGruppe(practice?.specialty))
    ? "Leistungspositionen anlegen, bearbeiten, Punktzahlen/Festbeträge pflegen."
    : "Leistungspositionen anlegen, bearbeiten, Festbeträge pflegen.";
  const praxisEinstellungen = !!session && (await kontoDarf(session.user.id, "einstellungen.ansehen", session.user.practiceId));
  // Karten ausgeblendeter Zusatzmodule fallen weg (lib/module.ts), z. B. Bankverbindung ohne Rechnungen, Termine, Standorte.
  const karten = CARDS.filter((c) => (!c.nur || zahn) && (praxisEinstellungen || FUER_ALLE.includes(c.href)) && modulAn(practice, modulFuerPfad(c.href))).map((c) => (c.href === "/settings/connector" ? { ...c, description: anbindung } : c.href === "/settings/catalog" ? { ...c, description: katalogText } : c));
  // Pilot-Stand, nur lesend (F3): Umschalten darf nur das Sorrida-Team (scripts/praxis-schalter.ts).
  const eingeschaltet = ["Kern", ...ALLE_ZUSATZMODULE.filter((m) => modulAn(practice, m)).map((m) => ZUSATZMODULE[m].name)];
  const freigabeTag = practice?.echteDatenAb?.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" });
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 font-display text-3xl text-slate-900">Einstellungen</h1>
      {practice && (
        <section className="mb-4 rounded-xl border border-linie bg-papier-2 px-4 py-3 text-sm text-tinte" data-testid="pilot-stand">
          <p className="font-medium">
            {practice.nurTestdaten
              ? ft("Pilot mit erfundenen Daten. Echte Patientendaten erst ab dem Tag, den Sorrida Ihnen schriftlich bestätigt.")
              : ft(freigabeTag ? `Echte Patientendaten freigegeben ab ${freigabeTag}.` : "Echte Patientendaten freigegeben.")}
          </p>
          <p className="mt-1" data-testid="pilot-stand-module">
            Eingeschaltet: {eingeschaltet.join(", ")}. Weitere Bereiche schaltet das Sorrida-Team nach Absprache ein.
          </p>
        </section>
      )}
      {!praxisEinstellungen && (
        <p className="mb-4 rounded-lg bg-[#F5F2EE] px-3 py-2 text-sm text-slate-600" data-testid="einstellungen-eingeschraenkt">
          {ft("Mit Ihrer Rolle sehen Sie hier Ihr eigenes Konto. Die Einstellungen der Praxis verwaltet die Praxisleitung.")}
        </p>
      )}
      <p className="mb-4 text-sm text-slate-600" data-testid="frag-sorrida-link">
        Fragen zur Bedienung?{" "}
        <Link href="/hilfe-praxis" className="font-medium text-brand-700 underline">Frag Sorrida</Link> durchsucht die Hilfetexte.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {karten.map((card) => (
          <Link key={card.href} href={card.href} className="card hover:bg-slate-50">
            <h2 className="font-medium text-slate-900">{ft(card.title)}</h2>
            <p className="mt-1 text-sm text-slate-500">{ft(card.description)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
