"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";

// Begleitkarte für den Rundgang (Website und App). Nicht modal: Die Seite dahinter bleibt lesbar und bedienbar,
// es gibt keine Abdunkelung und keine Fokusfalle. Bedienung: Zurück, Weiter, Beenden; Esc beendet überall auf der
// Seite (außer in Eingabefeldern und offenen Dialogen), Pfeil links/rechts wechseln nur in der Karte.
// Beim Start springt der Fokus auf die Überschrift, Wechsel meldet ein aria-live-Bereich.
// Solange eine Karte offen ist, bekommt die Seite unten so viel Platz, wie die Karte hoch ist (app/globals.css,
// html[data-rundgang]); so verdeckt sie am Ende der Seite nichts. Die Website-Karte steht am Desktop immer rechts unten
// (keine Station setzt `seite`, Spezifikation 4.4).
// Ab 1280 px wird die Website-Karte schmaler: so breit wie die freie Fläche rechts neben dem Satz (50vw − 26,5rem ergibt
// sich aus .d-rahmen mit 78rem und dem Satz mit 61rem, dazu etwas Luft und die Bildlaufleiste), höchstens 27rem, mindestens 18rem. Ab etwa 1408 px verdeckt
// sie so keine Tabelle und keine Randnotiz mehr; darunter nur noch einen schmalen Rand. Weil sie dort neben dem Satz steht,
// darf sie höher sein (bis 62 % der Fensterhöhe), damit der Text trotz schmaler Karte ohne Rollen hineinpasst.
// Website am Handy (unter 640 px): Die Karte bleibt niedrig (höchstens 30 % der Höhe). Sie zeigt Titel, ersten Absatz,
// Links und Knöpfe; weitere Absätze und Punkte erst ab 640 px. Der Stand („1 von 6“) steht dann zwischen den Knöpfen,
// das Schließen-Kreuz neben dem Titel. Tab nach dem letzten Knopf führt in den markierten Abschnitt der Seite.

export type RundgangVariante = "website" | "app";
export type RundgangSeite = "links" | "rechts";

const STIL: Record<RundgangVariante, { karte: string; stand: string; titel: string; text: string; link: string; zu: string; zurueck: string; weiter: string }> = {
  // Satz „Das Blatt“: keine Überzeile in Großbuchstaben, Titel in T2, Text in K, keine Rundung. Die Karte schwebt wirklich,
  // deshalb darf sie als eines von drei Elementen der Website einen Schatten tragen (docs/GESTALTUNG.md, Website).
  website: {
    karte:
      "fixed inset-x-3 bottom-3 z-40 flex max-h-[max(30dvh,13rem)] flex-col border border-linie-stark bg-papier text-tinte shadow-[0_24px_48px_-24px_rgba(60,40,30,.55)] sm:inset-x-auto sm:bottom-6 sm:max-h-[min(30rem,46dvh)] sm:w-[27rem] xl:max-h-[min(36rem,62dvh)] xl:w-[max(18rem,min(27rem,calc(50vw-26.5rem)))]",
    stand: "d-f tabular-nums",
    titel: "d-t2 text-tinte focus:outline-none",
    text: "d-k text-tinte-2",
    // Eigene Zeile: 44 px hoch wie alle Links in eigener Zeile auf der Website (docs/GESTALTUNG.md).
    link: "j-link font-semibold text-brand-700 min-h-[44px]",
    zu: "grid h-11 w-11 shrink-0 place-items-center rounded-[6px] text-tinte-2 hover:bg-papier-2 hover:text-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700",
    // Gesperrt (Station 1) mit eigenen Farben statt blasser: Text bleibt bei mindestens 4,5:1 (docs/GESTALTUNG.md).
    zurueck: "j-knopf j-knopf-linie !min-h-[44px] !px-4 aria-disabled:cursor-default aria-disabled:border-linie aria-disabled:bg-papier-2 aria-disabled:text-tinte-2 aria-disabled:hover:border-linie aria-disabled:hover:text-tinte-2",
    weiter: "j-knopf j-knopf-voll !min-h-[44px] !px-4",
  },
  app: {
    karte:
      "card fixed inset-x-3 bottom-4 z-40 flex max-h-[45dvh] flex-col !p-0 shadow-lg lg:inset-x-auto lg:bottom-6 lg:left-[18rem] lg:max-h-[min(34rem,70dvh)] lg:w-[26rem]",
    stand: "text-xs font-semibold uppercase tracking-wide text-slate-500",
    titel: "font-display text-2xl leading-tight text-slate-900 focus:outline-none",
    text: "text-sm leading-relaxed text-slate-700",
    link: "font-medium text-brand-700 underline",
    zu: "flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-50 hover:text-brand-700",
    // Gesperrt: dieselben Farben wie gesperrte Knöpfe in der App (app/globals.css, .btn[aria-disabled="true"]).
    zurueck: "btn btn-secondary aria-disabled:cursor-default",
    weiter: "btn btn-primary",
  },
};

/** Breite der rechten unteren Ecke, in der schwebende Knöpfe sitzen (z. B. „Frag Sorrida“), in rem. */
const ECKE_REM = 14;

/**
 * Solange eine Karte offen ist: ihre Höhe als CSS-Variable, damit die Seite unten Platz macht. Dazu der Abstand vom
 * unteren Rand des Fensters bis zur Oberkante der Karte (--rundgang-oben) und, wenn die Karte die rechte untere Ecke
 * belegt, das Merkmal data-rundgang-ecke. Dann rücken Bausteine mit der Klasse „rundgang-ausweichen“ über die Karte
 * (app/globals.css, docs/GESTALTUNG.md). Gemessen wird ohne die Einblend-Bewegung (offsetHeight und berechnete Lage),
 * neu bei Größenänderung der Karte und des Fensters und bei neuer Lage (lage, z. B. Seite der Website-Karte).
 */
export function useRundgangPlatz(ref: React.RefObject<HTMLElement | null>, an: boolean, lage = "") {
  useEffect(() => {
    const el = ref.current;
    if (!an || !el) return;
    const html = document.documentElement;
    const setzen = () => {
      const cs = getComputedStyle(el);
      const hoehe = el.offsetHeight;
      const unten = parseFloat(cs.bottom) || 0;
      const rechts = parseFloat(cs.right);
      const rem = parseFloat(getComputedStyle(html).fontSize) || 16;
      html.style.setProperty("--rundgang-hoehe", `${Math.ceil(hoehe)}px`);
      html.style.setProperty("--rundgang-oben", `${Math.ceil(unten + hoehe)}px`);
      if (Number.isFinite(rechts) && rechts < ECKE_REM * rem) html.setAttribute("data-rundgang-ecke", "");
      else html.removeAttribute("data-rundgang-ecke");
    };
    setzen();
    html.setAttribute("data-rundgang", "an");
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(setzen) : null;
    ro?.observe(el);
    window.addEventListener("resize", setzen);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", setzen);
      html.removeAttribute("data-rundgang");
      html.removeAttribute("data-rundgang-ecke");
      html.style.removeProperty("--rundgang-hoehe");
      html.style.removeProperty("--rundgang-oben");
    };
  }, [ref, an, lage]);
}

/** Am Desktop: Seite der Website-Karte. Feste Klassen, damit Tailwind sie findet. */
const SEITE: Record<RundgangSeite, string> = { links: "sm:left-6", rechts: "sm:right-6" };

/**
 * Fokus nach dem Ende zurückgeben: an den Auslöser, sonst an den Knopf seines Menüs, sonst an den Ersatz (Website:
 * der zuletzt gezeigte Abschnitt, damit der Bildschirm und die Tab-Reihenfolge dort bleiben), sonst an den
 * Start-Link, sonst an den Inhalt. Ersatz und Inhalt bekommen dafür tabindex="-1".
 */
export function fokusZurueck(ausloeser: HTMLElement | null, ersatz: HTMLElement | null = null) {
  // Sichtbar heißt: im Dokument, mit Fläche und nicht im Inhalt eines zugeklappten <details> (dessen <summary> zählt).
  const sichtbar = (x: Element | null | undefined): x is HTMLElement => {
    if (!x || !document.contains(x) || (x as HTMLElement).getClientRects().length === 0) return false;
    const details = x.closest("details");
    if (details && !details.open && !x.closest("summary")) return false;
    const pruefen = (x as HTMLElement & { checkVisibility?: () => boolean }).checkVisibility;
    return pruefen ? pruefen.call(x) : true;
  };
  // Mit Ersatz zählt der Auslöser nur, wenn er im Blick ist: Sonst bliebe der Bildschirm unten und der nächste
  // Tab spränge nach oben.
  const imBlick = (x: HTMLElement) => {
    const r = x.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  };
  const passt = (x: Element | null | undefined): x is HTMLElement => sichtbar(x) && !x.closest(".rundgang-karte") && (!ersatz || imBlick(x));
  let ziel: HTMLElement | null = passt(ausloeser) ? ausloeser : null;
  if (!ziel && ausloeser) {
    const summary = ausloeser.closest("details")?.querySelector("summary");
    if (passt(summary)) ziel = summary;
  }
  if (!ziel && ersatz && sichtbar(ersatz)) {
    if (!ersatz.hasAttribute("tabindex")) ersatz.setAttribute("tabindex", "-1");
    ziel = ersatz;
  }
  if (!ziel) {
    const start = document.querySelector("[data-rundgang-ausloeser]");
    if (sichtbar(start)) ziel = start;
  }
  if (!ziel) {
    const inhalt = document.getElementById("inhalt");
    if (inhalt) {
      if (!inhalt.hasAttribute("tabindex")) inhalt.setAttribute("tabindex", "-1");
      ziel = inhalt;
    }
  }
  window.setTimeout(() => ziel?.focus({ preventScroll: true }), 0);
}

/**
 * Website: Tab nach dem letzten Knopf der Karte führt in den markierten Abschnitt (app/globals.css, .rundgang-ziel):
 * auf sein erstes bedienbares Element, sonst auf den Abschnitt selbst (tabindex="-1"). So liest man weiter, wo die Karte
 * hinzeigt, statt am Anfang der Seite. Gibt false zurück, wenn es keinen markierten Abschnitt gibt.
 */
function inDenAbschnitt(): boolean {
  const ziel = document.querySelector<HTMLElement>(".rundgang-ziel");
  if (!ziel) return false;
  const bedienbar = Array.from(ziel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select, textarea, summary, [tabindex]:not([tabindex="-1"])')).find(
    (el) => el.getClientRects().length > 0 && !el.closest(".rundgang-karte") && !el.closest("[aria-hidden='true']"),
  );
  let el = bedienbar ?? null;
  if (!el) {
    if (!ziel.hasAttribute("tabindex")) ziel.setAttribute("tabindex", "-1");
    el = ziel;
  }
  el.focus({ preventScroll: true });
  // Liegt das Ziel unter der Karte oder über dem Bild, so weit rollen, dass es über der Karte steht.
  const karte = document.querySelector<HTMLElement>(".rundgang-karte")?.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const frei = karte ? karte.top : window.innerHeight;
  if (r.top < 0 || r.bottom > frei - 8) window.scrollBy({ top: r.top - Math.max(16, (frei - r.height) / 3) });
  return true;
}

const istFeld = (el: EventTarget | null) => el instanceof HTMLElement && !!el.closest("input, textarea, select, [contenteditable='true']");

/** Element mit dem Fokus, bevor die Karte ihn nimmt; null für die Seite selbst und für die Karte. */
const fokusVorher = (): HTMLElement | null => {
  const aktiv = document.activeElement;
  return aktiv instanceof HTMLElement && aktiv !== document.body && !aktiv.closest(".rundgang-karte") ? aktiv : null;
};

export function RundgangKarte({
  variante,
  nr,
  anzahl,
  titel,
  text,
  punkte,
  links,
  seite = "links",
  fokusBeimStart = true,
  onStart,
  onZurueck,
  onWeiter,
  onEnde,
}: {
  variante: RundgangVariante;
  nr: number;
  anzahl: number;
  titel: string;
  text: string[];
  punkte?: string[];
  /** `handy`: Website unter 640 px nur diese Links zeigen (lib/rundgang.ts). */
  links?: { href: string; name: string; handy?: boolean }[];
  /** Nur Website, ab 640 px Breite: Seite der Karte. */
  seite?: RundgangSeite;
  fokusBeimStart?: boolean;
  /**
   * Einmal beim Aufbau der Karte, bevor sie den Fokus nimmt: das Element, das ihn bis dahin hatte (sonst null).
   * Eltern brauchen das für den Fokus am Ende; ihre eigenen Effekte liefen erst nach dem der Karte.
   */
  onStart?: (vorher: HTMLElement | null) => void;
  onZurueck: () => void;
  onWeiter: () => void;
  onEnde: () => void;
}) {
  const s = STIL[variante];
  const web = variante === "website";
  const uid = useId();
  const karte = useRef<HTMLElement>(null);
  const kopf = useRef<HTMLHeadingElement>(null);
  const inhalt = useRef<HTMLDivElement>(null);
  const [ansage, setAnsage] = useState("");
  const [rollbar, setRollbar] = useState(false);
  const gemeldet = useRef(nr);
  const letzte = nr >= anzahl;
  useRundgangPlatz(karte, true, `${variante}-${seite}`);

  // Beim Start: erst melden, wo der Fokus war, dann Fokus auf die Überschrift (sie liest Station und Titel vor).
  // Nur einmal melden: Im Entwicklungsmodus läuft der Effekt doppelt, beim zweiten Mal läge der Fokus schon in der Karte.
  const start = useRef(onStart);
  const gestartet = useRef(false);
  useEffect(() => {
    if (!gestartet.current) {
      gestartet.current = true;
      start.current?.(fokusVorher());
    }
    if (fokusBeimStart) kopf.current?.focus({ preventScroll: true });
  }, [fokusBeimStart]);

  // Esc beendet den Rundgang auch, wenn der Fokus auf der Seite liegt. Nicht in Eingabefeldern, nicht bei offenem
  // Dialog (Suche, Kürzel, Menü am Handy) und nicht, wenn schon jemand anderes die Taste verarbeitet hat.
  const ende = useRef(onEnde);
  useEffect(() => {
    ende.current = onEnde;
  }, [onEnde]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || e.isComposing || istFeld(e.target)) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      e.preventDefault();
      ende.current();
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, []);

  // Wechsel der Station melden (nicht beim Start, da liest die Überschrift) und den Text nach oben rollen.
  useEffect(() => {
    if (gemeldet.current === nr) return;
    gemeldet.current = nr;
    setAnsage(`Station ${nr} von ${anzahl}: ${titel}`);
    inhalt.current?.scrollTo({ top: 0 });
  }, [nr, anzahl, titel]);

  // Ragt der Text über die Karte hinaus, muss der Bereich mit der Tastatur erreichbar sein.
  useEffect(() => {
    const el = inhalt.current;
    if (!el) return;
    const pruefen = () => setRollbar(el.scrollHeight > el.clientHeight + 1);
    pruefen();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(pruefen) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [nr]);

  const taste = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onEnde();
    } else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && !e.altKey && !e.ctrlKey && !e.metaKey && !istFeld(e.target)) {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "ArrowRight" && !letzte) onWeiter();
      if (e.key === "ArrowLeft" && nr > 1) onZurueck();
    }
  };

  return (
    <section
      ref={karte}
      aria-labelledby={`${uid}-titel`}
      aria-describedby={`${uid}-stand`}
      className={`rundgang-karte ein-dialog ${s.karte} ${variante === "website" ? SEITE[seite] : ""}`}
      data-testid="rundgang-karte"
      data-station={nr}
      data-seite={variante === "website" ? seite : undefined}
      onKeyDown={taste}
    >
      <div
        className={`flex shrink-0 items-center justify-between gap-3 pl-5 pr-2 pt-2 ${variante === "app" ? "border-b border-slate-100 pb-1" : "pb-0 max-sm:absolute max-sm:right-1 max-sm:top-1 max-sm:z-10 max-sm:p-0"}`}
      >
        <p id={`${uid}-stand`} className={`${s.stand} ${web ? "max-sm:sr-only" : ""}`} data-testid="rundgang-stand">
          Station {nr} von {anzahl}
        </p>
        <button type="button" onClick={onEnde} aria-label="Rundgang beenden" className={s.zu} data-testid="rundgang-x">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div
        ref={inhalt}
        className={`min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 pb-3 pt-2 ${web ? "max-sm:space-y-2 max-sm:pb-2 max-sm:pt-3" : ""}`}
        tabIndex={rollbar ? 0 : undefined}
        role={rollbar ? "group" : undefined}
        aria-label={rollbar ? `Text zu Station ${nr}` : undefined}
      >
        <h2 ref={kopf} id={`${uid}-titel`} tabIndex={-1} className={`${s.titel} ${web ? "max-sm:pr-10 max-sm:text-[1.5rem] max-sm:leading-[1.1]" : ""}`} data-testid="rundgang-titel">
          {titel}
        </h2>
        {text.map((t, i) => (
          <p key={t} className={`${s.text} ${web && i > 0 ? "max-sm:hidden" : ""}`}>
            {t}
          </p>
        ))}
        {punkte && punkte.length > 0 && (
          <ul className={`list-disc space-y-1 pl-5 ${s.text} ${web ? "max-sm:hidden" : ""}`}>
            {punkte.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        {links && links.length > 0 && (
          <ul className={`${web ? "" : "space-y-1.5"} text-[15px]`} aria-label="Weiterführende Seiten" data-testid="rundgang-links">
            {links.map((l) => (
              <li key={l.href} className={web && links.some((x) => x.handy) && !l.handy ? "max-sm:hidden" : undefined}>
                <Link prefetch={false} href={l.href} className={`ziel ${s.link}`}>
                  {l.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className={`flex shrink-0 flex-wrap items-center gap-2 px-5 pb-4 pt-3 ${variante === "app" ? "border-t border-slate-100" : "border-t border-linie max-sm:pb-3 max-sm:pt-2"}`}>
        <button
          type="button"
          aria-disabled={nr <= 1 ? true : undefined}
          onClick={() => nr > 1 && onZurueck()}
          className={s.zurueck}
          data-testid="rundgang-zurueck"
        >
          Zurück
        </button>
        {/* Am Handy steht der Stand hier statt oben (oben ist er nur für Vorleser da, die Karte bleibt so niedriger). */}
        {web && (
          <p className={`${s.stand} mx-auto sm:hidden`} aria-hidden="true">
            {nr} von {anzahl}
          </p>
        )}
        <button
          type="button"
          onClick={letzte ? onEnde : onWeiter}
          onKeyDown={(e) => {
            if (web && e.key === "Tab" && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && inDenAbschnitt()) e.preventDefault();
          }}
          className={`ml-auto ${s.weiter}`}
          data-testid={letzte ? "rundgang-ende" : "rundgang-weiter"}
        >
          {letzte ? "Rundgang beenden" : "Weiter"}
        </button>
      </div>
      <p className="sr-only" aria-live="polite" data-testid="rundgang-ansage">
        {ansage}
      </p>
    </section>
  );
}
