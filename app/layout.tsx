import type { Metadata } from "next";
import { Cormorant_Garamond, Open_Sans } from "next/font/google";
import "./globals.css";
import { WegAnimationen } from "@/components/WegAnimationen";
import { KERNSATZ_TEXT, KERNSATZ_TITEL } from "@/lib/kernsatz";

const openSans = Open_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "600", "700"],
  variable: "--font-open-sans",
  display: "swap",
});

// Überschriften der Website und Wortmarke: Cormorant in mehreren Schnitten (wird beim Bauen geladen und von Sorrida
// selbst ausgeliefert, beim Besuch keine Verbindung zu Google). Vorgeladen wird nur „latin“: Deutsch braucht nicht mehr
// (ä, ö, ü, ß und „ “ liegen darin). latin-ext bleibt per unicode-range verfügbar und lädt nur bei Bedarf.
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal"],
  variable: "--font-cormorant",
  display: "swap",
});

// Kursiv als Ersatz ohne Vorladen: für /anatomie und die Erklärungsansicht (.j-schau em). Die Startseite setzt dieselbe
// Variable mit einer vorgeladenen Instanz (lib/schriftKursiv.ts), nur dort steht Kursiv auf der Website.
const cormorantKursiv = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400"],
  style: ["italic"],
  variable: "--font-cormorant-kursiv",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL ?? "http://localhost:3000"),
  title: "Sorrida",
  // Bestätigung für die Google Search Console (kein Geheimnis; Wert aus der Search Console als Variable setzen).
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
  description: `Sorrida – damit beide Seiten lächeln. ${KERNSATZ_TITEL} ${KERNSATZ_TEXT}`,
};

/** Setzt .js-weg sofort; WegAnimationen meldet sich mit .ein-bereit. Fehlt die Meldung, fällt die Pause weg (.ein-aus), und es bleibt dabei. */
const VORAB =
  "(function(){var h=document.documentElement;h.classList.add('js-weg');" +
  "setTimeout(function(){if(!h.classList.contains('ein-bereit')){h.classList.remove('js-weg');h.classList.add('ein-aus');}},4000);})();";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className={`${openSans.variable} ${cormorant.variable} ${cormorantKursiv.variable}`} suppressHydrationWarning>
      <head>
        {/* Vor dem ersten Bild: Wege warten auf ihren Auftritt, statt erst sichtbar zu sein und dann zu springen.
            Startet components/WegAnimationen.tsx nicht (Skript lädt nicht), ist nach 4 s wieder alles sichtbar. */}
        <script dangerouslySetInnerHTML={{ __html: VORAB }} />
      </head>
      <body>
        {children}
        <WegAnimationen />
      </body>
    </html>
  );
}
