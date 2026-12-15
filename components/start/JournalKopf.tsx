import Link from "next/link";
import { Laechelbogen } from "@/components/Behandlungsweg";
import { WebsiteHilfe } from "@/components/WebsiteHilfe";
import { KopfLink } from "@/components/start/KopfLink";
import { MenueSchliessen } from "@/components/start/MenueSchliessen";
import { PILOT_ZIEL } from "@/lib/pricing";
import { RUNDGANG_HREF } from "@/lib/rundgang";
import { gastzugangOffen } from "@/lib/vorschau";

// Kopf und Fuß der Website („Das Blatt“): eine ruhige Zeile mit Haarlinie, nicht klebend, kein Knopf.
// Ab 1024 px links drei Ziele (Vorschau, Fachgebiete, Preise), rechts drei Werkzeuge (Rundgang, Fragen, Anmelden).
// Am Tablet (ab 768 px) links dieselben drei Ziele, rechts „Fragen“ und „Menü“; Rundgang und Anmelden stehen im Menü.
// Am Handy: Wortmarke, „Fragen“ und „Menü“. Das Menü ist ein <details> (geht ohne JavaScript) und schließt sich mit
// Escape, beim Tippen daneben, wenn der Fokus es verlässt, und nach einem Link (MenueSchliessen).
// „Fragen“ öffnet „Frag Sorrida“ (Links mit data-frag-oeffnen; components/WebsiteHilfe.tsx lädt den Chat beim ersten
// Klick). Ohne JavaScript und auf Seiten ohne Chat führt der Link zur Hilfe. Den Link gibt es nur einmal, er steht am PC und am Handy an derselben Stelle.
// Links auf die Startseite (Wortmarke, Fachgebiete, Preise) ohne Vorabladen: Sie ist statisch und kommt schnell;
// vorgeladen brächte sie auf jeder Unterseite ihren Code und die kursive Schrift mit (die es nur auf der Startseite gibt).

const ziel = "j-link d-k inline-flex min-h-[44px] items-center decoration-transparent";
const menuePunkt = "flex min-h-[44px] items-center border-b border-linie d-k text-tinte hover:text-brand-700";

/** gastzugang: bleibt in der Signatur (die Startseite übergibt ihn); der Kopf selbst führt nicht mehr auf /demo. */
export function JournalKopf({ angemeldet }: { angemeldet: boolean; gastzugang?: boolean }) {
  return (
    <header className="border-b border-linie">
      <div className="d-rahmen flex items-center gap-4 py-3 sm:gap-6 lg:gap-12">
        <Link href="/" prefetch={false} className="j-link flex min-h-[44px] shrink-0 items-center gap-3 decoration-transparent" aria-label="Sorrida Startseite">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/sorrida-mark-108.webp" alt="" width={36} height={36} className="h-9 w-9" />
          <span className="font-brand text-[17px] text-brand-700">SORRIDA</span>
        </Link>
        <nav className="hidden items-center gap-6 md:flex lg:gap-8" aria-label="Hauptnavigation">
          <KopfLink href="/vorschau" className={`${ziel} text-tinte`} testid="kopf-knopf">
            Vorschau
          </KopfLink>
          <Link href="/#fach" prefetch={false} className={`${ziel} text-tinte`}>
            Fachgebiete
          </Link>
          <Link href="/#preise" prefetch={false} className={`${ziel} text-tinte`}>
            Preise
          </Link>
        </nav>
        <nav className="ml-auto flex items-center gap-4 sm:gap-6 lg:gap-8" aria-label="Werkzeuge">
          {/* Rundgang: einfacher Link (kein next/link), damit die Startseite ihn auch von anderen Seiten aus öffnet.
              data-rundgang-ausloeser: Hierhin geht der Fokus nach dem Rundgang, wenn es sonst kein Ziel gibt. */}
          <a href={RUNDGANG_HREF} className={`${ziel} hidden text-tinte-2 lg:inline-flex`} data-rundgang-ausloeser="" data-testid="rundgang-link-kopf">
            Rundgang
          </a>
          <a href="/hilfe" className={`${ziel} text-tinte-2`} aria-haspopup="dialog" data-frag-oeffnen="" data-testid="frag-sorrida-knopf">
            Fragen
          </a>
          {angemeldet ? (
            <Link href="/dashboard" prefetch={false} className={`${ziel} hidden font-semibold text-brand-700 lg:inline-flex`} data-testid="zur-uebersicht">
              Zur Übersicht
            </Link>
          ) : (
            <KopfLink href="/login" prefetch={false} className={`${ziel} hidden text-tinte-2 lg:inline-flex`}>
              Anmelden
            </KopfLink>
          )}
          <details className="j-menue relative lg:hidden">
            <summary className={`j-menue-knopf ${ziel} min-w-[44px] cursor-pointer list-none justify-end text-tinte-2`}>Menü</summary>
            <nav className="j-menue-liste absolute right-0 top-full z-30 mt-2 w-64 border border-linie bg-papier px-4 py-1" aria-label="Menü">
              {/* Diese drei stehen ab 768 px schon links im Kopf. */}
              <KopfLink href="/vorschau" className={`${menuePunkt} md:hidden`}>Vorschau</KopfLink>
              <Link href="/#fach" prefetch={false} className={`${menuePunkt} md:hidden`}>Fachgebiete</Link>
              <Link href="/#preise" prefetch={false} className={`${menuePunkt} md:hidden`}>Preise</Link>
              <a href={RUNDGANG_HREF} className={menuePunkt} data-testid="rundgang-link-menue">Rundgang</a>
              <KopfLink href="/ratgeber" prefetch={false} className={menuePunkt}>Ratgeber</KopfLink>
              <KopfLink href="/hilfe" className={menuePunkt}>Hilfe und Kontakt</KopfLink>
              <Link href={PILOT_ZIEL} className={`${menuePunkt} font-semibold !text-brand-700`}>Pilotplatz anfragen</Link>
              <Link href={angemeldet ? "/dashboard" : "/login"} prefetch={false} className={`${menuePunkt} border-b-0`}>
                {angemeldet ? "Zur Übersicht" : "Anmelden"}
              </Link>
            </nav>
          </details>
          <MenueSchliessen />
        </nav>
      </div>
    </header>
  );
}

/** Fußzeile: Wortmarke mit Bogen und Namenszeile, drei Spalten Links, rechtlicher Hinweis. Den Demo-Link gibt es nur mit offenem Gastzugang. */
// `zweckLink={false}`: Die Seite zeigt die Zweckbestimmung schon selbst (PublicShell, /hilfe); dann fehlt der Link darauf.
export function JournalFuss({ gastzugang = gastzugangOffen(), zweckLink = true }: { gastzugang?: boolean; zweckLink?: boolean } = {}) {
  const demo: [string, string][] = gastzugang ? [["/demo", "Demo-Praxis öffnen"]] : [];
  const zweck: [string, string][] = zweckLink ? [["/impressum#zweck", "Wofür Sorrida bestimmt ist"]] : [];
  const spalten: [string, [string, string][]][] = [
    ["Sorrida", [["/vorschau", "Vorschau"], ["/#fach", "Fachgebiete"], ["/#preise", "Preise"], [PILOT_ZIEL, "Pilotplatz anfragen"], ["/hilfe", "Hilfe und Kontakt"], [RUNDGANG_HREF, "Rundgang"], ...demo]],
    ["Lesen", [["/ratgeber", "Ratgeber"], ["/rechner", "Rechner"], ["/leistungen", "Leistungen A–Z"], ["/neu", "Neu in Sorrida"]]],
    ["Rechtliches", [["/impressum", "Impressum"], ["/datenschutz", "Datenschutz"], ["/avv", "AVV-Muster"], ["/vertrauen", "Umgang mit Daten"], ["/status", "Status"], ...zweck]],
  ];
  const fussLink = "j-link d-k flex min-h-[44px] items-center text-tinte-2 decoration-transparent md:inline-flex md:min-h-0";
  return (
    <footer className="border-t border-linie">
      <div className="d-rahmen py-16">
        <div className="max-w-[20rem]">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/sorrida-mark-108.webp" alt="" width={32} height={32} className="h-8 w-8" />
            <span className="font-brand text-brand-700">SORRIDA</span>
          </div>
          <Laechelbogen className="mt-4 h-2 w-10 text-brand-700" />
          <p className="d-k mt-4 text-tinte-2">Sorrida ist italienisch und heißt „lächeln“. Damit beide Seiten lächeln.</p>
        </div>
        {/* Am Handy zwei Spalten, damit der Fuß kurz bleibt; ab md drei. */}
        <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 md:gap-12 lg:max-w-[61rem]">
          {spalten.map(([titel, links]) => (
            <nav key={titel} aria-label={titel}>
              <p className="d-k font-semibold text-tinte">{titel}</p>
              {/* Am Handy ist jede Zeile 44 px hoch und in voller Breite antippbar; ab md enger. */}
              <ul className="mt-2 md:mt-4 md:space-y-2">
                {links.map(([href, name]) => (
                  <li key={href}>
                    {href === RUNDGANG_HREF ? (
                      <a href={href} className={fussLink} data-testid="rundgang-link-fuss">
                        {name}
                      </a>
                    ) : (
                      <Link prefetch={false} href={href} className={fussLink}>
                        {name}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="border-t border-linie">
        <p className="d-rahmen d-f py-6">
          Keine Abrechnungs- oder Rechtsberatung. Genannte Produktnamen sind Marken ihrer Inhaber. ·{" "}
          <Link prefetch={false} href="/lizenzen" className="j-link">
            Lizenzen und Quellen
          </Link>
        </p>
      </div>
    </footer>
  );
}

/**
 * Rahmen für alle öffentlichen Seiten außer der Startseite: Papier, Kopf, Inhalt, Fuß und „Frag Sorrida“.
 * `hilfe={false}` auf Seiten, die auch hinter dem Vorschau-Schloss erreichbar sind (Pflichtseiten, siehe LegalPage).
 * Dort hört niemand auf „Fragen“ im Kopf; der Link führt dann einfach zur Hilfe.
 */
export function JournalRahmen({ children, hilfe = true, zweckLink = true }: { children: React.ReactNode; hilfe?: boolean; zweckLink?: boolean }) {
  return (
    <div className="journal website flex min-h-screen flex-col">
      <a href="#inhalt" className="sprunglink">Zum Inhalt</a>
      <JournalKopf angemeldet={false} />
      <div id="inhalt" className="flex-1">{children}</div>
      <JournalFuss zweckLink={zweckLink} />
      {hilfe && <WebsiteHilfe />}
    </div>
  );
}
