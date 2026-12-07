// Server-Seite der Zusatzmodule (lib/module.ts): Seiten, Sitzungs-Routen und Token-Routen prüfen hier,
// ob das Modul in der Praxis an ist. Ausgeblendet heißt: Die Seite leitet freundlich zur Übersicht,
// die Route antwortet mit 403 (angemeldet) bzw. 404 (Link mit Token, verrät nichts).

import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { modulAn, moduleSet, type Modul } from "@/lib/module";

export const MODUL_AUS_TEXT = "Diese Funktion ist in Ihrer Praxis zurzeit ausgeblendet.";
export const MODUL_AUS_OEFFENTLICH_TEXT = "Nicht verfügbar.";

/** Eingeschaltete Module der Praxis (immer mit „kern“). Unbekannte Praxis: nur Kern. */
export async function praxisModule(practiceId: string): Promise<Set<Modul>> {
  const p = await prisma.practice.findUnique({ where: { id: practiceId }, select: { zusatzmodule: true } });
  return moduleSet(p);
}

async function an(practiceId: string, modul: Modul): Promise<boolean> {
  if (modul === "kern") return true;
  return modulAn(await praxisModule(practiceId), modul);
}

/**
 * Für Seiten eines Zusatzmoduls, ganz oben: ohne Sitzung zur Anmeldung, bei ausgeblendetem Modul zur Übersicht
 * mit Hinweis (/dashboard?ausgeblendet=<schlüssel>).
 */
export async function nurMitModul(modul: Modul): Promise<void> {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (!(await an(session.user.practiceId, modul))) redirect(`/dashboard?ausgeblendet=${modul}`);
}

/** Für Sitzungs-Routen, NACH der Sitzungsprüfung: 403, wenn das Modul aus ist, sonst null. */
export async function modulFehlt(practiceId: string, modul: Modul): Promise<NextResponse | null> {
  if (await an(practiceId, modul)) return null;
  return NextResponse.json({ error: MODUL_AUS_TEXT, code: "MODUL_AUS" }, { status: 403 });
}

/** Für Token-Routen (Portal, Patienten-Link, Buchungsseite), NACH dem Auflösen des Tokens: 404 ohne Einzelheiten. */
export async function modulFehltOeffentlich(practiceId: string, modul: Modul): Promise<NextResponse | null> {
  if (await an(practiceId, modul)) return null;
  return NextResponse.json({ error: MODUL_AUS_OEFFENTLICH_TEXT }, { status: 404 });
}
