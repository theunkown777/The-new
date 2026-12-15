"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { BefundArt } from "@/lib/billingCheck";
import { RUECKGAENGIG_MS, VorschlagVermerk, vermerkSenden } from "@/components/VorschlagVermerk";
import { PruefungAbhaken, pruefungSenden } from "@/components/PruefungAbhaken";

// Offene Zeilen der Abrechnungsprüfung (app/(app)/abrechnungspruefung/page.tsx).
// Nach einem Klick verschwindet die Zeile sofort; 10 Sekunden steht dort „Erledigt · Rückgängig“.
// Neu geladen wird im Hintergrund und gebündelt: 10 Sekunden nach der letzten Aktion oder beim Verlassen der Seite.
// So lassen sich zehn Zeilen mit zehn Klicks abarbeiten, ohne dass die Seite bei jeder Zeile neu aufbaut.

const NeuLaden = createContext<() => void>(() => {});

/** Umschließt die offenen Listen: sammelt die Aktionen und lädt einmal neu. */
export function PruefungListe({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const offen = useRef(false);
  const planen = useCallback(() => {
    offen.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      offen.current = false;
      router.refresh();
    }, RUECKGAENGIG_MS);
  }, [router]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      // Beim Verlassen: Zahlen in Menü und Übersicht auf den neuen Stand bringen.
      if (offen.current) router.refresh();
    },
    [router],
  );
  return <NeuLaden.Provider value={planen}>{children}</NeuLaden.Provider>;
}

type Erledigt = "papier" | "pvs" | "abgehakt";

export function PruefungZeile({ schluessel, art, proposalId, text, schwere, href }: {
  schluessel: string;
  art: BefundArt;
  /** Bei „ohne_rechnung“ und „ohne_vereinbarung“ die Kennung des Vorschlags */
  proposalId: string | null;
  text: string;
  schwere: "hoch" | "mittel";
  href: string;
}) {
  const planen = useContext(NeuLaden);
  const [erledigt, setErledigt] = useState<Erledigt | null>(null);
  const [weg, setWeg] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState(false);

  useEffect(() => {
    if (!erledigt) return;
    const t = setTimeout(() => setWeg(true), RUECKGAENGIG_MS);
    return () => clearTimeout(t);
  }, [erledigt]);

  const fertig = (was: Erledigt) => (gesetzt: boolean) => {
    if (gesetzt) setErledigt(was);
    planen();
  };

  async function rueckgaengig() {
    if (!erledigt) return;
    setBusy(true);
    setFehler(false);
    const ok = erledigt === "abgehakt" ? await pruefungSenden(schluessel, false) : proposalId ? await vermerkSenden(proposalId, erledigt, false) : false;
    setBusy(false);
    if (!ok) return setFehler(true);
    setErledigt(null);
    planen();
  }

  if (weg) return null;
  const punkt = <span className={`mr-2 inline-block h-2 w-2 rounded-full ${schwere === "hoch" ? "bg-red-600" : "bg-amber-500"}`} aria-hidden="true" />;

  if (erledigt)
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-4 text-sm" data-testid="pruefung-zeile-erledigt">
        <p className="min-w-0 flex-1 basis-full text-slate-500 line-through decoration-slate-300 sm:basis-0">{text}</p>
        <span className="inline-flex items-center gap-3 rounded-full bg-slate-900 px-3 py-1 text-xs text-white" role="status" data-testid="pruefung-rueckgaengig">
          Erledigt
          <span aria-hidden="true">·</span>
          <button type="button" className="font-semibold underline" disabled={busy} onClick={rueckgaengig}>
            {busy ? "Speichert …" : "Rückgängig"}
          </button>
        </span>
        {fehler && <p role="alert" className="basis-full text-sm text-red-700">Das hat nicht geklappt. Bitte versuchen Sie es noch einmal.</p>}
      </div>
    );

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm" data-testid="pruefung-zeile">
      <p className="min-w-0 flex-1 basis-full text-slate-800 sm:basis-0">
        {punkt}
        {text}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {art === "ohne_rechnung" && proposalId && <VorschlagVermerk proposalId={proposalId} vermerk="pvs" am={null} von={null} kompakt nachSetzen={fertig("pvs")} />}
        {art === "ohne_vereinbarung" && proposalId && (
          <VorschlagVermerk proposalId={proposalId} vermerk="papier" am={null} von={null} kompakt nachSetzen={fertig("papier")} knopfTestid="pruefung-papier" />
        )}
        {art !== "ohne_rechnung" && <PruefungAbhaken schluessel={schluessel} am={null} von={null} nachSetzen={fertig("abgehakt")} />}
        <Link href={href} className="btn-secondary whitespace-nowrap !py-1 text-xs">Prüfen</Link>
      </div>
      {art === "ohne_vereinbarung" && (
        // Vor einer Selbstzahlerleistung ist eine schriftliche Vereinbarung Pflicht (GOÄ § 2, BMV-Ä § 18 Abs. 8).
        <p className="basis-full text-xs text-slate-500" data-testid="pruefung-abhaken-hinweis">
          Nur abhaken, wenn die Vereinbarung anders vorliegt oder keine nötig war, zum Beispiel weil die Leistung doch über die Kasse lief.
        </p>
      )}
    </div>
  );
}
