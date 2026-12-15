/** @type {import('next').NextConfig} */

// Sicherheits-Header für alle Seiten (Art. 32 DSGVO, Stand der Technik):
// nur HTTPS, kein Einbetten in fremde Seiten, keine Pfade mit Portal-Token
// im Referrer an Dritte, Mikrofon nur für das eigene Befund-Diktat.
// Inhaltsrichtlinie: Sorrida lädt nichts von fremden Servern. Skripte, Schriften, Bilder und
// Verbindungen sind nur von der eigenen Adresse erlaubt; eingeschleuster Code kann so weder fremde
// Skripte nachladen noch Daten an fremde Server schicken. 'unsafe-inline' bleibt nötig, weil Next.js
// beim Seitenaufbau eigene Inline-Skripte und -Stile setzt. blob: und data: braucht es für die
// 3D-Modelle (Rechenkern im Hintergrund), QR-Codes und Datei-Downloads.
const dev = process.env.NODE_ENV !== "production";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' blob: data:${dev ? " ws: wss:" : ""}`,
  "worker-src 'self' blob:",
  "media-src 'self' blob:",
  "frame-src 'self' blob:",
  "manifest-src 'self'",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: csp },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=()" },
];

// Buchungsseite für neue Patienten (/t/<kennung>): Sie darf als Rahmen (iframe) auf der Website der
// Praxis laufen. Nur dort gilt deshalb frame-ancestors * und es wird kein X-Frame-Options gesetzt;
// alle anderen Schutz-Header bleiben gleich. Die Seite zeigt nur freie Zeiten und ein Formular.
const einbettbar = securityHeaders
  .filter((h) => h.key !== "X-Frame-Options")
  .map((h) => (h.key === "Content-Security-Policy" ? { ...h, value: csp.replace("frame-ancestors 'self'", "frame-ancestors *") } : h));

const zwischenspeicher = [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }];

const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      // Alle Seiten außer /t/…: Ein einmal gesetztes X-Frame-Options lässt sich je Pfad nicht wieder entfernen.
      { source: "/((?!t/).*)", headers: securityHeaders },
      // :path+ (mindestens ein Teil): Für die nackte Adresse /t gilt die Regel darüber, sonst bekäme sie beide.
      { source: "/t/:path+", headers: [...einbettbar, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      // Portal- und Freigabe-Links enthalten das Zugangstoken im Pfad. „Meine Praxen auf diesem Gerät“ verlinkt auf solche Links.
      { source: "/(portal|p|a|meine-praxen)/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      // Nur einzeln genannte Dateien aus public/ (kleines Logo im Kopf, Papier-Korn): sieben Tage im Browser behalten.
      // Ändert sich eine davon, bekommt sie einen neuen Namen (z. B. sorrida-mark-109.webp) und kommt hier neu in die
      // Liste. Nicht ganze Ordner: Lizenztexte (/fonts/LIZENZEN.txt), App-Symbole und die übrigen Logos behalten bei
      // einer Änderung ihren Namen und sollen sofort frisch sein.
      ...["/brand/sorrida-mark-108.webp", "/papier-korn.png"].map((source) => ({ source, headers: zwischenspeicher })),
    ];
  },
  serverExternalPackages: ["pdfkit"],
  // Schriften für die PDFs (lib/pdf.ts liest sie zur Laufzeit von der Platte): mit in die Server-Funktionen packen.
  outputFileTracingIncludes: { "/api/**/*": ["./lib/pdfSchriften/**/*"] },
};

module.exports = nextConfig;
