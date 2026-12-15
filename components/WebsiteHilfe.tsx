"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { websiteChatErlaubt } from "@/lib/chatOrt";

// Frag Sorrida auf der öffentlichen Website. Eingehängt nur in der Startseite (app/page.tsx) und im Rahmen der
// Unterseiten (JournalRahmen), nicht im Root-Layout: Auf der Vorschau-Domain schreibt proxy.ts gesperrte Seiten auf
// /demnaechst um, die Adresse im Browser bleibt aber „/“. Am Pfad allein ließe sich das nicht erkennen; die
// Demnächst-Seite rendert keinen dieser Rahmen, also auch kein Frag Sorrida. Die Prüfung des Pfads bleibt als zweite
// Sicherung (keine App, keine Patientenseiten). Ohne KI, ohne Speicher im Browser. lib/websiteHilfeOrt.test.ts prüft das.
//
// Beim Laden steht hier nur ein kleiner Zuhörer. Der Chat (FragSorrida) und „Zeig mir wo“ (HilfeZeiger) kommen erst
// beim ersten Klick auf einen Link mit data-frag-oeffnen (der Link „Fragen“ im Kopf). Gleiche Regeln wie im Chat: nur die
// Hauptmaustaste, ohne Strg, Umschalt, Alt oder Meta; sonst bleibt es ein normaler Link zur Hilfe. Ohne JavaScript
// führt derselbe Link zu /hilfe. Vorgeladen wird, sobald der Zeiger oder der Fokus auf „Fragen“ kommt, und einmal im
// Leerlauf nach dem Laden der Seite. Ist der Chat da, übernimmt sein eigener Zuhörer; dieser meldet sich ab.

type Teile = {
  FragSorrida: typeof import("@/components/FragSorrida").FragSorrida;
  HilfeZeiger: typeof import("@/components/HilfeZeiger").HilfeZeiger;
};

let unterwegs: Promise<Teile> | null = null;

/** Chat-Code einmal holen; Vorladen und erster Klick teilen sich die Anfrage. Schlägt es fehl, versucht der nächste Aufruf neu. */
function chatLaden(): Promise<Teile> {
  unterwegs ??= Promise.all([import("@/components/FragSorrida"), import("@/components/HilfeZeiger")]).then(
    ([f, z]) => {
      // Suche und Website-Wissen gleich danach zusammen anstoßen (nicht abwarten): Der Chat holt sie sonst nacheinander,
      // die Vorschläge warten dann zwei Runden. Erst danach, damit das Fenster die Leitung für sich hat.
      // Fehler hier stören nicht; der Chat lädt dieselben Module selbst.
      void Promise.all([import("@/lib/hilfeSuche"), import("@/lib/hilfeWissen/website"), import("@/lib/hilfeWissen/typ")]).catch(() => {});
      return { FragSorrida: f.FragSorrida, HilfeZeiger: z.HilfeZeiger };
    },
    (fehler) => {
      unterwegs = null;
      throw fehler;
    },
  );
  return unterwegs;
}
const vorladen = () => void chatLaden().catch(() => {});

export function WebsiteHilfe() {
  const pfad = usePathname() ?? "/";
  const erlaubt = websiteChatErlaubt(pfad);
  const [teile, setTeile] = useState<Teile | null>(null);
  const [ausloeser, setAusloeser] = useState<HTMLElement | null>(null);
  const letzter = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!erlaubt || teile) return;
    let aktiv = true;
    const klick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-frag-oeffnen]") : null;
      if (!el) return;
      e.preventDefault();
      letzter.current = el;
      chatLaden().then(
        (t) => {
          if (!aktiv) return;
          setAusloeser(letzter.current);
          setTeile(t);
        },
        // Lädt der Chat nicht (etwa ohne Netz), führt der Link wie ohne JavaScript zur Hilfe.
        () => {
          if (aktiv) window.location.assign(el.getAttribute("href") || "/hilfe");
        },
      );
    };
    const absicht = (e: Event) => {
      if (e.target instanceof Element && e.target.closest("[data-frag-oeffnen]")) vorladen();
    };
    document.addEventListener("click", klick);
    document.addEventListener("pointerover", absicht, { passive: true });
    document.addEventListener("focusin", absicht);

    // Leerlauf: erst nach dem Laden der Seite, damit Schriften, Bilder und das Blatt zuerst kommen.
    let ruhe: number | undefined;
    let zeit: number | undefined;
    const imLeerlauf = () => {
      if (typeof window.requestIdleCallback === "function") ruhe = window.requestIdleCallback(vorladen);
      else zeit = window.setTimeout(vorladen, 3000);
    };
    if (document.readyState === "complete") imLeerlauf();
    else window.addEventListener("load", imLeerlauf, { once: true });

    return () => {
      aktiv = false;
      document.removeEventListener("click", klick);
      document.removeEventListener("pointerover", absicht);
      document.removeEventListener("focusin", absicht);
      window.removeEventListener("load", imLeerlauf);
      if (ruhe !== undefined) window.cancelIdleCallback(ruhe);
      if (zeit !== undefined) window.clearTimeout(zeit);
    };
  }, [erlaubt, teile]);

  if (!erlaubt || !teile) return null;
  const { FragSorrida, HilfeZeiger } = teile;
  return (
    <>
      <FragSorrida modus="website" startAusloeser={ausloeser} />
      <HilfeZeiger />
    </>
  );
}
