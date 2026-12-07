"use client";

import { useEffect } from "react";

// Startet die Behandlungsweg-Animation erst, wenn der Weg ins Bild kommt.
// Ohne JavaScript bleibt alles sichtbar (die Pause greift nur mit .js-weg).
// Das frühere Einblenden ganzer Blätter (.j-ein, .j-blatt-ein) gibt es auf der Website nicht mehr; deshalb beobachtet
// diese Datei nur noch die Wege (.weg-anim).

export function WegAnimationen() {
  useEffect(() => {
    const html = document.documentElement;
    // Kam das Skript zu spät (app/layout.tsx hat die Pause schon aufgehoben), wird nichts mehr angehalten.
    if (html.classList.contains("ein-aus")) html.classList.add("ein-bereit");
    else html.classList.add("js-weg", "ein-bereit");
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        e.target.classList.add("im-blick");
      }),
      { threshold: 0.3 },
    );
    const gesehen = new WeakSet<Element>();
    const scan = () => {
      document.querySelectorAll(".weg-anim:not(.im-blick)").forEach((el) => {
        if (gesehen.has(el)) return;
        gesehen.add(el);
        io.observe(el);
      });
    };
    scan();
    // Höchstens einmal pro Bild nachsehen, nicht bei jeder einzelnen Änderung im Dokument.
    let geplant = 0;
    const mo = new MutationObserver(() => {
      if (geplant) return;
      geplant = requestAnimationFrame(() => {
        geplant = 0;
        scan();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
      cancelAnimationFrame(geplant);
    };
  }, []);
  return null;
}
