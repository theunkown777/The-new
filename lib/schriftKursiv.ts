import { Cormorant_Garamond } from "next/font/google";

/**
 * Kursive Cormorant nur für die Startseite: „Schriftlich vorab.“ in der H1 (.d-t1 em). Nur app/page.tsx importiert
 * diese Datei, darum lädt next/font die Schrift nur dort vor. Die Variable `kursiv.variable` steht an der Wurzel der
 * Startseite. Alle anderen Seiten bekommen über das Root-Layout einen Ersatz ohne Vorladen.
 */
export const kursiv = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400"],
  style: ["italic"],
  variable: "--font-cormorant-kursiv",
  display: "swap",
});
