// Schalter einer Praxis, die nur das Sorrida-Team umlegt (F3, F4): Pilot mit erfundenen Daten und Zusatzmodule.
// Ablauf: docs/BETRIEB.md, Abschnitt 13. Regeln und Texte: lib/praxisSchalter.ts.
//
// Probelauf (ändert nichts, zeigt den Stand):
//   npx tsx scripts/praxis-schalter.ts --praxis <Kennung>
// Zusatzmodule setzen (die Liste ersetzt die bisherige; „keine“ = nur Kern):
//   npx tsx scripts/praxis-schalter.ts --praxis <Kennung> --module termine,rechnungen --wer "<Name>" --ausfuehren \
//     --datenbank <Rechner:Port/Datenbank>
// Echte Patientendaten freigeben (der Tag, den Sorrida der Praxis schriftlich bestätigt; nicht in der Zukunft):
//   npx tsx scripts/praxis-schalter.ts --praxis <Kennung> --echte-daten-ab JJJJ-MM-TT --wer "<Name>" \
//     --bestaetigen "<genauer Praxisname>" --ausfuehren --datenbank <Rechner:Port/Datenbank>
// Zurück auf erfundene Testdaten:
//   npx tsx scripts/praxis-schalter.ts --praxis <Kennung> --testdaten-an --wer "<Name>" --ausfuehren \
//     --datenbank <Rechner:Port/Datenbank>
//
// Ohne --ausfuehren ist jeder Aufruf ein Probelauf: Er zeigt die geplante Änderung und den fertigen Befehl.
// Jede Änderung steht danach im Protokoll der Praxis (Einstellungen → Protokoll), mit „Sorrida-Team: <Name>“.
// Änderung und Protokolleintrag laufen in einer Transaktion: ohne Eintrag keine Änderung.
//
// Braucht DATABASE_URL in der Umgebung (die Datei .env zählt nicht). Gibt nur Name, Kennung und Schalter der Praxis
// aus, keine Geheimnisse und nie Angaben zu Patienten.
import { resolveDatabaseUrls } from "../lib/databaseUrl";

async function main(): Promise<number> {
  // Vor dem Laden von Prisma lesen: @prisma/client lädt beim Import die Datei .env nach. Geändert wird nur in der
  // Datenbank, die ausdrücklich angegeben ist.
  const url = process.env.DATABASE_URL?.trim();
  const { PrismaClient } = await import("@prisma/client");
  const S = await import("../lib/praxisSchalter");
  const { auditSummary } = await import("../lib/audit");

  const aufruf = S.argumenteLesen(process.argv.slice(2));
  if ("fehler" in aufruf) {
    console.error(`${aufruf.fehler}\n\n${S.NUTZUNG}`);
    return 2;
  }
  if (!url) {
    console.error("DATABASE_URL fehlt. Ohne Angabe der Datenbank wird nichts gelesen und nichts geändert.");
    return 2;
  }
  // Nur DATABASE_URL, keine andere Variable: Die Datenbank, die oben steht, ist die, in der geändert wird.
  const adressen = resolveDatabaseUrls({ DATABASE_URL: url });
  if (!adressen) {
    console.error("DATABASE_URL ist keine PostgreSQL-Adresse.");
    return 2;
  }
  const ziel = S.datenbankZiel(adressen.direct);
  if (aufruf.ausfuehren && aufruf.datenbank !== ziel) {
    console.error(`Die Angabe hinter --datenbank stimmt nicht mit der Datenbank aus DATABASE_URL überein (${ziel}). Nichts gelesen, nichts geändert.`);
    return 1;
  }
  const auswahl = { id: true, name: true, isDemo: true, nurTestdaten: true, echteDatenAb: true, zusatzmodule: true } as const;
  const prisma = new PrismaClient({ datasourceUrl: adressen.direct });
  try {
    const praxis = await prisma.practice.findUnique({ where: { id: aufruf.praxisId }, select: auswahl });
    if (!praxis) {
      console.error(`Keine Praxis mit der Kennung ${aufruf.praxisId} in ${ziel}.`);
      return 1;
    }
    console.log(S.standText({ ziel, praxis }));
    console.log("");
    if (!aufruf.aktion) {
      console.log(S.probelaufText(aufruf, praxis, ziel));
      return 0;
    }
    const plan = S.planen(aufruf, praxis);
    if ("fehler" in plan) {
      console.error(plan.fehler);
      return 1;
    }
    console.log(S.planText(plan));
    console.log("");
    if (plan.unveraendert) return 0;
    if (!aufruf.ausfuehren) {
      console.log(S.probelaufText(aufruf, praxis, ziel));
      return 0;
    }

    const eintrag = await prisma.$transaction(async (tx) => {
      // Zeile der Praxis sperren und frisch lesen: Ein zweiter Aufruf zur selben Zeit wartet hier.
      await tx.$queryRaw`select id from "Practice" where id = ${praxis.id} for update`;
      const jetzt = await tx.practice.findUnique({ where: { id: praxis.id }, select: auswahl });
      if (!jetzt) throw new Error("Die Praxis gibt es nicht mehr. Nichts geändert.");
      const p = S.planen(aufruf, jetzt);
      if ("fehler" in p) throw new Error(p.fehler);
      await tx.practice.update({ where: { id: jetzt.id }, data: p.data });
      const e = S.protokollEintrag(jetzt.id, aufruf.wer!, p);
      await tx.auditLog.create({
        data: { practiceId: e.practiceId, userId: null, userName: e.userName ?? null, action: e.action, entityType: e.entityType ?? null, entityId: e.entityId ?? null, summary: auditSummary(e.action, e.summary) },
      });
      return e;
    });
    console.log(`Geändert. Im Protokoll der Praxis steht: ${auditSummary(eintrag.action, eintrag.summary)} (${eintrag.userName}).`);
    return 0;
  } catch (e) {
    // Änderung und Protokoll laufen in einer Transaktion: Bricht sie ab, bleibt alles stehen. Der Probelauf zeigt den Stand.
    console.error(`Fehler: ${e instanceof Error ? e.message : String(e)}\nNichts geändert. Stand mit dem Probelauf prüfen.`);
    return 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().then(
  (code) => process.exit(code),
  (e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
