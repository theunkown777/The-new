"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RundgangKarte, fokusZurueck } from "@/components/RundgangKarte";
import { RUNDGANG_ANKER, RUNDGANG_HREF, RUNDGANG_SCHLUESSEL, RUNDGANG_ZU, rundgangWebsite } from "@/lib/rundgang";

// Rundgang auf der Startseite (lib/rundgang.ts, RUNDGANG_WEBSITE): sechs Stationen, eine Karte, immer an derselben Stelle.
// Es gibt keine Einladung und nichts, das von selbst erscheint. Start nur über „/#rundgang“ (Links „Rundgang“ in Kopf,
// Handy-Menü und Fuß). Gespeichert wird nur beim Beenden: „sorrida-rundgang“ = „zu“ im Sitzungsspeicher dieses Tabs
// (app/datenschutz, Abschnitt 3; lib/browserSpeicher.test.ts). Ohne diesen Klick nichts.

type Modus = "aus" | "lauf";

const ZIEL = "rundgang-ziel";
const ZIEL_VOLL = "rundgang-ziel-voll";

/** Zu markierender Bereich: zu einer Überschrift der ganze Abschnitt, sonst das Element selbst. */
const bereich = (el: HTMLElement): HTMLElement => (/^H[1-6]$/.test(el.tagName) ? (el.closest("section") as HTMLElement | null) ?? el : el);

export function Rundgang({ gastzugang }: { gastzugang: boolean }) {
  const stationen = useMemo(() => rundgangWebsite(gastzugang), [gastzugang]);
  const [modus, setModus] = useState<Modus>("aus");
  const [nr, setNr] = useState(1);
  // Zählt die Starts: Ein neuer Start setzt die Karte neu auf, damit der Fokus wieder auf die Überschrift springt.
  const [lauf, setLauf] = useState(0);
  const ausloeser = useRef<HTMLElement | null>(null);
  // Zuletzt gezeigter Abschnitt: Ersatz für den Fokus am Ende, wenn der Auslöser fehlt oder nicht im Blick ist.
  const letzterBereich = useRef<HTMLElement | null>(null);

  const starten = useCallback((von: HTMLElement | null) => {
    ausloeser.current = von;
    setNr(1);
    setLauf((n) => n + 1);
    setModus("lauf");
  }, []);

  // Anker „#rundgang“ aus der Adresse entfernen, damit ein weiterer Klick auf den Link wieder wirkt.
  const ankerWeg = () => window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);

  // Beim Laden: „/#rundgang“ startet sofort. Nur einmal je Seitenaufruf (auch wenn React den Effekt im
  // Entwicklungsmodus doppelt ausführt).
  const geladen = useRef(false);
  useEffect(() => {
    if (geladen.current) return;
    geladen.current = true;
    if (window.location.hash === `#${RUNDGANG_ANKER}`) {
      ankerWeg();
      starten(null);
    }
  }, [starten]);

  // Links „Rundgang“ auf dieser Seite starten ohne Neuladen.
  useEffect(() => {
    const klick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      const href = a?.getAttribute("href");
      if (!a || (href !== RUNDGANG_HREF && href !== `#${RUNDGANG_ANKER}`)) return;
      e.preventDefault();
      a.closest("details")?.removeAttribute("open");
      starten(a);
    };
    const anker = () => {
      if (window.location.hash !== `#${RUNDGANG_ANKER}`) return;
      ankerWeg();
      starten(null);
    };
    document.addEventListener("click", klick);
    window.addEventListener("hashchange", anker);
    return () => {
      document.removeEventListener("click", klick);
      window.removeEventListener("hashchange", anker);
    };
  }, [starten]);

  // Zielabschnitt markieren und in den Blick holen.
  useEffect(() => {
    if (modus !== "lauf") return;
    const station = stationen[nr - 1];
    const roh = station.anker.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    const ziele = roh.map(bereich);
    const breite = document.documentElement.clientWidth;
    for (const z of ziele) {
      z.classList.add(ZIEL);
      if (z.getBoundingClientRect().width >= breite - 2) z.classList.add(ZIEL_VOLL);
    }
    letzterBereich.current = ziele[0] ?? null;
    const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const erstes = ziele[0];
    if (erstes) {
      const oben = erstes.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(erstes).scrollMarginTop) || 0);
      // Überschrift der Station: der Anker selbst oder die erste große Überschrift im Abschnitt.
      const kopf = /^H[1-6]$/.test(roh[0].tagName) ? roh[0] : roh[0].querySelector<HTMLElement>("h1, h2");
      // Eine klebende Überschrift (sticky) zeigt nicht ihre eigentliche Lage: Dann gilt nur der Anfang des Abschnitts.
      const klebt = (el: HTMLElement) => {
        for (let x: HTMLElement | null = el; x && x !== erstes; x = x.parentElement) if (getComputedStyle(x).position === "sticky") return true;
        return false;
      };
      const kopfOben = kopf && !klebt(kopf) ? kopf.getBoundingClientRect().top + window.scrollY : oben;
      // Ziele am Anfang der Seite (Auftakt): ganz nach oben, damit Kopf und Link „Rundgang“ im Blick bleiben.
      // Sonst an den Anfang des Abschnitts. Steht viel Luft über der Überschrift, davon höchstens 2rem, damit der Inhalt
      // über der Karte steht und nicht von ihr verdeckt wird.
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      let ziel = oben < window.innerHeight * 0.3 ? 0 : Math.max(oben, kopfOben - 2 * rem);
      // Randspalte neben dem Text (ab 1024 px): Sie soll über der Karte enden, nicht unter ihr. Dazu höchstens so weit
      // weiter scrollen, dass die Überschrift noch ganz im Blick bleibt (Abstand 0,5rem zum oberen Rand).
      const karte = document.querySelector<HTMLElement>(".rundgang-karte");
      const rand = erstes.querySelector<HTMLElement>(".d-rand");
      if (karte && rand && ziel > 0) {
        const frei = window.innerHeight - karte.offsetHeight - (parseFloat(getComputedStyle(karte).bottom) || 0) - rem;
        const r = rand.getBoundingClientRect();
        const randOben = r.top + window.scrollY - ziel;
        const randUnten = r.bottom + window.scrollY - ziel;
        if (randOben < frei && randUnten > frei) ziel += Math.max(0, Math.min(randUnten - frei, kopfOben - 0.5 * rem - ziel));
      }
      window.scrollTo({ top: ziel, behavior: ruhig ? "auto" : "smooth" });
    }
    return () => {
      for (const z of ziele) z.classList.remove(ZIEL, ZIEL_VOLL);
    };
  }, [modus, nr, stationen]);

  // Beendet: nur dann wird gespeichert.
  const beenden = () => {
    try {
      window.sessionStorage.setItem(RUNDGANG_SCHLUESSEL, RUNDGANG_ZU);
    } catch {
      // Speicher gesperrt: Es wird nichts gespeichert.
    }
    setModus("aus");
    fokusZurueck(ausloeser.current, letzterBereich.current);
    ausloeser.current = null;
  };

  if (modus !== "lauf") return null;
  const s = stationen[nr - 1];
  return (
    <RundgangKarte
      key={lauf}
      variante="website"
      nr={nr}
      anzahl={stationen.length}
      titel={s.titel}
      text={s.text}
      punkte={s.punkte}
      links={s.links}
      seite="rechts"
      onZurueck={() => setNr((n) => Math.max(1, n - 1))}
      onWeiter={() => setNr((n) => Math.min(stationen.length, n + 1))}
      onEnde={beenden}
    />
  );
}
