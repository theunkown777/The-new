# Gestaltung der App für die Praxis

Dieses Blatt gilt für alles unter `app/(app)` (die App für die Praxis). Die Regeln der öffentlichen Website stehen weiter unten im Abschnitt [Website](#website). Die Patientenseiten haben ihre eigene Gestaltung. Die Farbe Grau ist aber auch auf der Website die warme Tinte: Der Rahmen der öffentlichen Seiten (Journal-Rahmen, Startseite, Anmeldung, 404) trägt die Klasse `website` mit denselben warmen slate-Werten wie die App. Die Patientenseiten bleiben vorerst beim gewohnten Grau.

Ziel: Jede neue Seite sieht aus wie die vorhandenen, ohne dass jemand Farben oder Formen neu erfindet.

## So wirkt es technisch

- Der Rahmen `app/(app)/layout.tsx` trägt die Klasse `praxis-app`. Nur darin gelten die Regeln der App.
- Farben und Rundungen sind Variablen in `app/globals.css`. `tailwind.config.ts` verweist darauf.
- Jede Farbstufe gibt es in drei Rollen:
  - `--slate-500` für Schrift und Symbole (`text-`, `fill-`, `stroke-`)
  - `--slate-fl-500` für Flächen (`bg-`)
  - `--slate-li-500` für Linien (`border-`, `divide-`, `ring-`)
- Außerhalb der App stehen in den Variablen die gewohnten Werte; nur auf der Website (`.website`) ist Grau ebenfalls warm. In der App stehen dort die Werte unten.
- Wer in der App `text-slate-600` schreibt, bekommt deshalb warme Tinte statt kühlem Grau. Nichts muss umbenannt werden.
- `lib/gestaltung.test.ts` prüft die Kontraste aus `app/globals.css`, hell und dunkel. Wer Farbwerte ändert, lässt diesen Test laufen.

## Farben

| Rolle | Wert | Klasse in der App |
|---|---|---|
| Papier (Seite) | `#F5F2EE` | kommt vom Rahmen |
| Dunkleres Papier (Seitenleiste, Füllflächen) | `#ECE5DC` | `bg-slate-100` |
| Karte, Feld | `#FFFFFF` | `card`, `bg-white`, `input` |
| Tinte (Überschrift, wichtiger Text) | `#24201F` | `text-slate-900` |
| Text | `#3F3834` | `text-slate-700` |
| Text, zurückgenommen | `#524A45` | `text-slate-600` |
| Kleiner Text, Platzhalter | `#6B625B` | `text-slate-500` |
| Haarlinie | `#DCD2C6` | `border-slate-200` |
| Starke Linie (Felder, zweite Knöpfe) | `#C4B6A6` | `border-slate-300` |
| Bordeaux (einziger Akzent) | `#5A1D1D` | `btn-primary`, `text-brand-700` |
| Salbei (Kasse, Erledigtes) | `#557350` | `text-salbei-600`, `emerald-*`, `green-*` |

- Bordeaux ist der einzige Akzent: erster Knopf, Links, aktiver Menüpunkt, Fokusring.
- Salbei steht nur für die Kassenleistung und für Erledigtes. `emerald-*` und `green-*` ergeben in der App Salbei.
- Gelb (`amber-*`) und Rot (`red-*`) bleiben Hinweisen und Fehlern vorbehalten.
- Kleiner Text ist `text-slate-500`, nie `text-slate-400`. `slate-400` ist nur für Symbole und Trennzeichen.

## Schrift

- Überschrift der Seite: `<h1 className="font-display text-3xl text-slate-900">` (Cormorant).
- Überschrift eines Abschnitts: `<h2 className="font-semibold text-slate-900">` (Open Sans).
- Text: Open Sans, 15 px, `text-sm` in Karten und Listen.
- Zahlen in Kennzahlen: `tabular-nums`.
- Eine Seite hat genau eine `h1`. Danach folgen `h2`, dann `h3`. Keine Ebene überspringen.

## Abstände

- Raster 4 px, üblich sind 8, 12, 16 und 24 px (`gap-2`, `gap-3`, `gap-4`, `gap-6`).
- Karte: 24 px innen (`card`). Listen in Karten: `card p-0`, die Zeilen bringen `px-5 py-3` mit.
- Zwischen Abschnitten einer Seite: `mb-8` oder `space-y-6`.
- Der Inhalt endet am Handy über der unteren Leiste. Das regelt der Rahmen (`praxis-inhalt`).

## Formen

- Felder und Knöpfe: 6 px Rundung. Karten und Kästen: 10 px. Das ergibt sich aus `rounded-lg`, `rounded-xl` und `rounded-2xl`.
- Runde Formen (`rounded-full`) nur für Zähler, Statuspunkte und Schalter.
- Karten haben eine Haarlinie, keinen Schatten. Schatten nur für das, was schwebt: Dialog, Menü, Suchfeld.
- Klassen: `card`, `btn btn-primary`, `btn btn-secondary`, `input`, `label`.
- Höchstens ein `btn-primary` je Ansicht. Alles Weitere ist `btn-secondary` oder ein Link.
- `select`, Datum, Uhrzeit und mehrzeiliger Text bekommen die Klasse `input`. Den Pfeil am Auswahlfeld zeichnet die App selbst.
- Kästchen und Auswahlpunkte brauchen keine Klasse. Größe bei Bedarf mit `h-4 w-4` oder `h-5 w-5`.

## Bausteine

| Baustein | Datei | Wofür |
|---|---|---|
| Leerer Zustand | `components/Leer.tsx` | Liste ohne Einträge: Symbol, ein Satz, höchstens ein Knopf |
| Hilfe am Ort | `components/Hinweis.tsx` | Erklärtext hinter „?“, beim ersten Besuch offen |
| Haken | `components/Haken.tsx` | Bestätigung nach dem Speichern, zeichnet sich einmal |
| Verlaufslinie | `components/Verlauf.tsx` | Kleine Linie neben einer Kennzahl, 8 bis 12 Abschnitte |
| Vergleich | `lib/analytics.ts` (`veraenderung`, `vergleichSatz`) | „+4 Punkte gegenüber den 30 Tagen davor“ |
| Untere Leiste | `components/UntereLeiste.tsx` | Vier Ziele am Handy und Tablet |
| Führung im Gastzugang | `components/DemoFuehrung.tsx` | Vier Schritte zum Mitklicken (Vorschlag, Patientenansicht, Vereinbarung drucken, Prüfung „Leistung ohne Vereinbarung“), nur in Demo-Praxen; „Rundgang in N Stationen“ (am Handy „Rundgang“) startet den Rundgang. Die Funktion heißt überall „Rundgang“. Beim Laden hält ein unsichtbarer Platzhalter (dieselbe Leiste) den Platz frei, damit nichts verrutscht |
| Rundgang | `components/AppRundgang.tsx`, `components/RundgangKarte.tsx` | Hauptseiten der Reihe nach, Stand in der Adresse (`?rundgang=n`), nach Rechten gefiltert. Texte in `lib/rundgang.ts` |
| Rundgang der Website | `components/start/Rundgang.tsx`, `components/RundgangKarte.tsx` | 5 Stationen auf der Startseite. Die Karte steht am Desktop immer rechts unten. Siehe Abschnitt Website |
| Mail-Hülle | `lib/email.ts` (`mailHuelle`, `mailKnopf`) | Jede Mail im selben Kleid |
| PDF-Kopf und -Fuß | `lib/pdf.ts` (`pdfKopf`, `pdfFuss`) | Jedes PDF mit gleichem Kopf und Seitenzahl |

## Bewegung

- Kurz und mit Grund: 150 bis 200 ms für Knöpfe, Karten, Hinweise und Dialoge.
- Klassen: `ein-dialog` (Dialog), `ein-schleier` (abgedunkelter Hintergrund), `haken` (Haken), `verlauf-linie` (Verlaufslinie).
- Wer im Gerät „Bewegung reduzieren“ gewählt hat, sieht keine Bewegung. Das regelt eine Stelle in `app/globals.css`.
- Kurven und Dauern stehen als Variablen oben in `app/globals.css` (`--ease-out`, `--ease-in-out`, `--dauer-kurz` und weitere). Keine eigenen Werte an der Stelle.
- Hover gilt nur bei echter Maus (`hoverOnlyWhenSupported` in `tailwind.config.ts`). Am Handy und Tablet bleibt nach einem Tipp keine Hover-Farbe stehen.
- Für die Website gelten eigene, strengere Regeln (Abschnitt Website, Bewegung).

## Barrierefreiheit

- Fokus ist überall sichtbar (Bordeaux, 2 px). `focus:outline-none` nur zusammen mit einem eigenen Fokusring.
- Jedes Feld hat eine Beschriftung: `<label htmlFor>` mit `id` am Feld, ein umschließendes `<label>` oder `aria-label`.
- Text hat mindestens 4,5:1 Kontrast. Das gilt auch für Platzhalter und gesperrte Knöpfe.
- Der Sprunglink „Zum Inhalt“ ist das erste Element. Das Ziel ist `<main id="inhalt">`.
- Der aktive Menüpunkt trägt `aria-current="page"`.
- Klickziele sind mindestens 24 px hoch, am Handy 36 px (`ziel`).
- Knöpfe und wichtige Ausgaben bekommen ein `data-testid`.
- Rundgang: Solange eine Karte unten steht, trägt `<html>` das Merkmal `data-rundgang`, die Höhe der Karte in `--rundgang-hoehe` und den Abstand vom unteren Rand bis zur Oberkante der Karte in `--rundgang-oben`. Belegt die Karte die rechte untere Ecke (Handy, Website-Karte), kommt `data-rundgang-ecke` dazu. Fest positionierte Bausteine unten rechts bekommen die Klasse `rundgang-ausweichen`. Dann stehen sie knapp über der Karte, statt sie zu verdecken oder von ihr verdeckt zu werden. So hält es der Knopf „Frag Sorrida“ in der App (`components/FragSorrida.tsx`). Auf der Website gibt es diesen Knopf nicht mehr. Steht die Karte links (App am Desktop), bleibt der Knopf unten rechts. Esc beendet den Rundgang überall außer in Eingabefeldern und offenen Dialogen (`aria-modal="true"`).

## Handy (390 px)

- Unten liegt eine feste Leiste: Heute, Patienten, Eingang, Mehr.
- Festgesetzte Elemente am unteren Rand (`fixed bottom-0`, `sticky bottom-0`) rücken von selbst über die Leiste.
- Eingabefelder haben am Handy 16 px Schrift, damit das iPhone nicht hineinzoomt.
- Tabellen bekommen `overflow-x-auto` und eine Mindestbreite.

## Dunkle Ansicht (Beta)

- Schalter unter Einstellungen → Sicherheit. Gespeichert wird nur die ausdrückliche Wahl, im Browser (`localStorage`, Schlüssel `sorrida-ansicht`).
- Die Klasse `dunkel` am `html`-Element setzt andere Werte in dieselben Variablen. Seiten müssen nichts dafür tun.
- Feste Farbwerte in Klammern (`bg-[#F5F2EE]`) folgen der dunklen Ansicht nicht von selbst. Neue Seiten nutzen deshalb die Klassen aus der Tabelle oben.

## So ja

- `text-slate-*`, `bg-slate-*`, `border-slate-*` und `brand-*` statt fester Farbwerte.
- `card` für jeden Kasten mit Inhalt.
- Sätze statt Etiketten: „Rückruf gewünscht: heute anrufen“.
- Kennzahlen mit Vergleich zum Zeitraum davor: nur Zahl und Richtung.
- Leere Listen mit `Leer`, Dauer-Erklärungen mit `Hinweis`.

## So nicht

- Kein kühles Grau als Seitenhintergrund, keine eigenen Schatten an Karten.
- Keine zweite Akzentfarbe. Kein Farbverlauf.
- Kein Rot oder Grün für Geldbeträge. Keine Wertung an Kennzahlen („gut“, „schlecht“).
- Kein `text-slate-400` für Text.
- Keine Bilder, Schriften oder Skripte von fremden Servern. Symbole sind eingebettete SVG.
- Keine Wörter wie „Empfehlung“, „beste“ oder „optimal“ für Leistungen. Vorausgewählt ist die Kassen- bzw. Regelleistung.
- Die 3D-Modelle werden nicht beworben und nicht neu verlinkt.

---

# Website

Dieser Teil gilt für alle öffentlichen Seiten: Startseite, Fachseiten (auch `/zahnmedizin` und `/fachgebiete/andere`), Vorschau, Hilfe mit Pilot-Ansicht, Registrierung, Demo-Einstieg, Anmeldung, Passwort-Seiten, E-Mail-Bestätigung, Leistungen, Ratgeber, Rechner, Vertrauen, Neu, Status, Rechtliches und die Seite „nicht gefunden“.
Er gilt nicht für `/anatomie`, `components/modelle`, die App und die Patientenseiten.

Der Satz heißt „Das Blatt“: ein Fachjournal auf warmem Papier, ruhig, linksbündig, mit viel Weißraum.
Die Regeln prüfen `lib/websiteStil.test.ts` (Muster und Klassen) und `lib/gestaltung.test.ts` (Kontraste).
Maßgeblich ist der Code. Wo er bewusst von der ursprünglichen Planung abweicht, steht das unten unter „Bewusst anders als geplant“.

## Grundidee

1. Im Mittelpunkt steht, was Sorrida herstellt: eine **Kosteninformation** für einen Patienten, gesetzt wie ein Blatt aus der Praxis. Die Kassenleistung steht in der ersten Zeile. Es gibt kein Gerät, keinen Bildschirm, keine Kachel.
2. Das Blatt erklärt sich selbst: Nummerierte **Randnotizen** stehen neben dem Blatt. Dieselbe Randspalte erklärt auf allen Seiten Fachwörter und nennt Quellen.
3. Alle Seiten folgen **einem Raster** aus Textspalte und Randspalte. Höchstens ein Hauptknopf je Bildschirm. Bordeaux ist der einzige Akzent.

Ton: Sie-Form, kurze Sätze, Merkblatt statt Werbung. Keine Prozent-Versprechen, keine erfundenen Zahlen, keine Kundenstimmen, keine Logos, keine Siegel. Sorrida hat noch keine Kunden; nichts darf das Gegenteil andeuten. Kein „mit einem Klick“ (`lib/wortwahl.test.ts`).

## Farben und Rollen

| Rolle | Wert | Klasse | Wo |
|---|---|---|---|
| Seite | Papier `#F5F2EE` | Grund von `.journal` | überall |
| Tisch | Papier-2 `#ECE5DC` | `.d-tisch` | höchstens eine Fläche je Seite, nur unter dem Beispielblatt |
| Blatt | Papier `#F5F2EE` | `.d-blatt` | das Beispielblatt auf dem Tisch |
| Text | Tinte `#24201F` | `text-tinte` | Titel, Grundtext |
| Text zurückgenommen | `#5E5650` | `text-tinte-2` | Vorspann, Randnotizen, Spaltenköpfe, Kleingedrucktes |
| Haarlinie | Linie `#DCD2C6` | `border-linie` | zwischen Zeilen und Teilen, unter dem Kopf, Rand des Blatts |
| Feldrand | `#C4B6A6` | `border-linie-stark` | Formularfelder, Unterstrich von Links in Ruhe |
| Tabellenlinie | Tinte | `border-tinte` | 1 px über jeder Tabelle, doppelte Summenlinie im Blatt |
| Akzent | Bordeaux `#5A1D1D` | `text-brand-700`, `.j-knopf-voll` | Teilnummern, Leitwort der Randnotiz, wichtige Links, Hauptknopf, Fokusring, ein `<em>` in der H1 der Startseite |
| Hauptknopf unter der Maus | `#431515` | in `.j-knopf-voll:hover` | nur dort |
| Kasse | Salbei `#557350` | `text-salbei-600`, `.d-kasse` | nur Kassenzeilen im Blatt und in Fach-Tabellen |
| Erledigt | Salbei | `text-salbei-600` | Haken bei erledigten Schritten, Erfolg von Formularen |
| Hinweis, Fehler | `amber-800`, `red-700` | Tailwind | nur echte Hinweise (z. B. „Entwurf“ auf Fachseiten) und Formularfehler |
| Feld | Weiß | `.input` | nur Eingabefelder |

- Kein Vollband in Bordeaux oder Tinte. Keine weißen Karten. Kein `bg-white` außer in Feldern.
- Salbei-Schrift nur auf Papier (4,76 : 1), nie auf Papier-2. Auf Papier-2 höchstens `salbei-700`.
- Keine Klassen mit festen Farbwerten (`bg-[#…]`, `text-[#…]`, `border-[#…]`). Keine `slate-`, `emerald-`, `green-`, `sky-`, `blue-`Klassen auf Website-Seiten.
- Keine neuen Farbtöne. Abstufungen nur aus den vorhandenen Tailwind-Skalen.

## Schrift: sechs Stufen

Cormorant Garamond für Titel, Open Sans für alles andere. Keine dritte Schrift.

| Stufe | Klasse | Größe | Schrift | Wofür |
|---|---|---|---|---|
| T1 | `.d-t1` | 36–48 px | Cormorant 500 | genau eine `h1` je Seite |
| T2 | `.d-t2` | 27–32 px | Cormorant 500 | `h2`; Titel „Kosteninformation“ im Blatt |
| T3 | `.d-t3` | 19–21 px | Open Sans, tinte-2 | ein Vorspann unter der `h1` |
| G | `.d-g` | 17 px | Open Sans | Fließtext; `h3` = G in 600 |
| K | `.d-k` | 15 px | Open Sans | Tabellen, Randnotizen, Kopf, Fuß, Knöpfe, Formulare |
| F | `.d-f` | 13 px | Open Sans, tinte-2 | Quellen, Stand, Paragrafen, Spaltenköpfe, Kleingedrucktes |

- Nichts unter 13 px. Keine `text-xs`, `text-[10px]` bis `text-[12px]`, keine freien Größen wie `text-[clamp(…)]` oder `text-4xl`.
- `<em>` kommt auf der ganzen Website genau einmal vor: „Schriftlich vorab.“ in der H1 der Startseite. Alle anderen Titel ohne Kursiv.
- Teilnummer `.d-nr` (15 px, 600, Bordeaux) steht im `h2` vor dem Titel. Keine Überzeile, keine Großbuchstaben-Zeile.
- Hochzahl `.d-hoch` im Blatt verweist auf die Randnotiz mit derselben Ziffer.
- Beträge: Open Sans, `tabular-nums`, Stufe K. Keine Plakatzahlen. Die größte Zahl der Website ist ein Betrag in K 600 (Ausnahme: das Ergebnis des Zeitrechners in T2).
- Zeilenlänge Fließtext höchstens die Textspalte (40 rem).
- Lesetexte (Ratgeber-Artikel, Rechtliches) stehen in `.d-lesen`: Grundschrift, `h2` in T2 mit Haarlinie, Tabellen wie im Blatt.

## Raster

| Breite | Textspalte | Abstand | Randspalte |
|---|---|---|---|
| ab 1200 px | bis 40 rem | 4 rem | 17 rem |
| 1024–1199 px | bis 36 rem | 3 rem | 15 rem |
| unter 1024 px | volle Breite | – | Randnotizen stehen unter dem Text, zu dem sie gehören |

- Rahmen `.d-rahmen`: höchstens 78 rem breit, innen 20 px (ab 640 px 32 px). Kopf, Inhalt und Fuß stehen bündig.
- `.d-satz` ist das Raster. Kinder: `.d-text` (Textspalte), `.d-rand` (Randspalte), `.d-breit` (über beide Spalten).
- Inhalt steht linksbündig. Rechts bleibt am großen Bildschirm Weißraum. Nichts wird mittig gesetzt.
- Die Randspalte trägt nur Randnotizen, Begriffe, Quellen und „Auf dieser Seite“. Nie Knöpfe, nie Bilder.
- Unter 768 px wird jede `.d-tabelle` zur Liste: Jede Zeile ist ein Block, der Spaltenkopf steht klein über dem Wert (`td[data-kopf]`). Kein waagerechtes Scrollen.

## Abstände

- Nur die Stufen 4, 8, 16, 24, 48, 64 und 96 px (`1`, `2`, `4`, `6`, `12`, `16`, `24`).
- Absatz zu Absatz, Titel zu Text: 16 px. Tabelle zu Text, Feld zu Feld: 24 px.
- Zwischen zwei Teilen: `.d-teil`, Haarlinie oben, 64 px Luft (ab 1024 px 96 px). Kein Farbwechsel.

## Linien und Formen

- Radius 0 für alles. 6 px nur für Knöpfe und Felder (`.j-knopf`, `.input`). Keine Pillen, keine `rounded-xl`/`2xl`/`3xl`/`full`.
- Vier Linien:
  - Haarlinie: 1 px `linie`.
  - Tabellenlinie: 1 px Tinte oben an jeder Tabelle.
  - Summenlinie `.d-summe`: doppelt, 3 px Tinte, nur unter „Ihr Eigenanteil“ im Blatt.
  - Kassenbalken `.d-kasse`: 3 px Salbei links, nur an Kassenzeilen.
- Keine Schatten. Ausnahme ist nur, was wirklich schwebt: Fenster „Frag Sorrida“, Handy-Menü, Rundgang-Karte.
- Der Bogen aus dem Logo (`Laechelbogen`) steht einmal je Seite, nur im Fuß.

## Knöpfe und Links

- Hauptknopf: `j-knopf j-knopf-voll` (Bordeaux, 6 px, 48 px hoch). Höchstens einer je Bildschirm, höchstens zwei je Datei. Kein Pfeil im Knopf.
- Zweiter Knopf `j-knopf j-knopf-linie` nur in Formularen und in der Rundgang-Karte (Zurück).
- Textlink: `j-link`. Wichtiger Textlink („Pilotplatz anfragen“): dazu `font-semibold text-brand-700`.
- Pfeil „→“ nur am Ende eines Textlinks, der die Seite verlässt, höchstens drei je Seite. Der Pfeil bewegt sich nicht.
- Kein Knopf im Kopf. Kein schwebender Knopf.
- Tippziele am Handy mindestens 44 px. Links, die allein in einer Zeile stehen, bekommen `inline-flex min-h-[44px] items-center`. Links mitten im Satz sind davon ausgenommen.

**Hauptknopf je Seite (verbindlich):**

| Seite | Hauptknopf | Sonst |
|---|---|---|
| `/` | „Vorschau ansehen“ (oben), „Pilotplatz anfragen“ (Teil 5) | Textlink „Pilotplatz anfragen“ oben |
| `/fachgebiete/[id]`, `/zahnmedizin` | „Vorschau für dieses Fach“ (oben), „Pilotplatz anfragen“ (Teil „So beginnen Sie“) | Textlinks |
| `/fachgebiete/andere` | „Erst ansehen (Beispiel Hausarztpraxis)“ (oben, Demo bzw. Vorschau), „Pilotplatz anfragen“ (So beginnen Sie) | Textlinks |
| `/vorschau` | „Pilotplatz anfragen“ (am Ende) | Demo-Link nur bei offenem Gastzugang |
| `/hilfe` | „Nachricht senden“ (Formular) | Link zur Pilot-Ansicht |
| `/hilfe?anliegen=pilot` | „Pilotplatz anfragen“ (Formular) | Link zur Hilfe |
| `/register` | geschlossen: „Pilotplatz anfragen“; offen: „Konto für die Praxis anlegen“ | Vorschau- bzw. Demo-Link |
| `/demo` | „Demo-Praxis öffnen“ | – |
| `/login` | „Anmelden“ | – |
| `/forgot-password`, `/reset-password` | „Link anfordern“, „Passwort setzen“ | – |
| Ratgeber, Artikel, `/vertrauen`, `/leistungen`, `/rechner`, `/neu`, `/status`, Rechtliches, „nicht gefunden“ | keiner | „Nächster Schritt“ als Textlink |

## Ein Ort für die Pilot-Anfrage

- Alle Wege zur Anfrage nutzen `PILOT_ZIEL` (`/hilfe?anliegen=pilot`) oder `pilotZiel(fach)` aus `lib/pricing.ts`. Kein Link auf `/hilfe#pilot` oder `/register` als Pilot-Ziel.
- Jeder Link auf `/demo` hängt an `gastzugangOffen()`. Ist der Gastzugang zu, führt der Link zur Vorschau bzw. zur Pilot-Anfrage. `lib/rundgang.test.ts` prüft das.

## Bausteine

| Baustein | Datei | Wofür |
|---|---|---|
| Teil | `components/website/Teil.tsx` | Abschnitt mit Haarlinie, `h2` mit Teilnummer, darunter das Raster |
| Seitenkopf | `components/website/Seitenkopf.tsx` | `h1`, Vorspann, ein Satz, Hauptknopf und Textlinks; ab drei Teilen „Auf dieser Seite“ in der Randspalte |
| Rand, Randnotiz, Begriffnotiz, Hochzahl | `components/website/Randnotiz.tsx` | Randspalte; Notiz mit Ziffer und Leitwort; Fachwort aus `lib/begriffe.ts`; Verweis im Blatt |
| Beispielblatt | `components/website/Beispielblatt.tsx` | Die Kosteninformation auf dem Tisch, mit Randnotizen. Daten aus `lib/beispielblatt.ts`, nichts erfunden |
| So beginnen Sie | `components/website/SoBeginnenSie.tsx` | Vier Schritte und der Satz zur Anmeldung mit Code vom Handy (`lib/einstieg.ts`), optional der Hauptknopf zur Pilot-Anfrage |
| Offene Fragen | `components/website/OffeneFragen.tsx` | Fragen und Antworten offen gesetzt, nichts klappt auf |
| Schlichte Seite | `components/website/SchlichteSeite.tsx` | Kurze Seiten ohne Website-Kopf: Wortmarke, Textspalte; dazu `Fehlerzeile` und `Erledigtzeile` |
| Rahmen | `components/PublicShell.tsx`, `JournalRahmen` in `components/start/JournalKopf.tsx` | Kopf, Inhalt in `.d-rahmen`, Kleingedrucktes in F, Fuß, „Frag Sorrida“ |
| Register der Fächer | `components/FachWahl.tsx` | Suchfeld, Filter als Textlinks, Fächer in Spalten mit Haarlinien, ohne Symbole |
| Preistabelle | `components/PricingPlans.tsx` | Paket, Für, im Monat. Nichts hervorgehoben |
| Hinweiszeile | `components/Hinweiszeile.tsx` | Dünne Zeile auf Papier für Testdaten, Demo und E-Mail-Bestätigung (App-Einstieg) |

Eine Vorlage für jede Unterseite, in dieser Reihenfolge:
1. `Seitenkopf`.
2. `Teil`e mit Nummer, Haarlinie dazwischen.
3. Höchstens ein Tisch je Seite, nur unter einem Beispielblatt.
4. Fragen, wenn nötig: `OffeneFragen`, höchstens fünf, sonst ein Link auf `/hilfe#faq`.
5. „Nächster Schritt“: ein Absatz mit genau einem Textlink.

## Kopf und Fuß

- **Kopf** (`components/start/JournalKopf.tsx`): Wortmarke, Haarlinie darunter, nicht klebend. Ab 1024 px links „Vorschau“, „Fachgebiete“, „Preise“, rechts „Rundgang“, „Fragen“, „Anmelden“ (angemeldet „Zur Übersicht“). Kein Knopf, kein Link auf `/demo`. Die aktive Seite trägt `aria-current="page"` und ist Bordeaux unterstrichen.
- Unter 1024 px: Wortmarke, rechts „Fragen“ und „Menü“ als Wörter. Das Menü ist ein `<details>` mit Haarlinien und 44 px hohen Zeilen.
- **„Fragen“** ist ein Link auf `/hilfe` mit `data-frag-oeffnen`. Mit JavaScript öffnet er das Fenster „Frag Sorrida“ (`components/FragSorrida.tsx`, Modus „website“), ohne JavaScript führt er zur Hilfe. Es gibt keinen schwebenden Knopf.
- **Fuß**: Wortmarke, einmal der Bogen, der Satz „Sorrida ist italienisch und heißt „lächeln“. Damit beide Seiten lächeln.“ Darunter drei Spalten: Sorrida, Lesen, Rechtliches. „Demo-Praxis öffnen“ nur mit offenem Gastzugang. Zuletzt der rechtliche Hinweis in F. Keine Symbole sozialer Netzwerke, keine Siegel, keine Telefonnummer.

## Bewegung

- Es bewegt sich fast nichts. Erlaubt sind:
  - einmaliges Einblenden des Auftakts der Startseite (`.d-auftakt`, 300 ms, nur Deckkraft),
  - Farbwechsel an Links und Knöpfen (150 ms),
  - Nachgeben beim Drücken eines Knopfs (`scale(0.97)`),
  - Einblenden von Handy-Menü, Fenster „Frag Sorrida“ und Rundgang-Karte (150 ms).
- Im Website-Teil von `app/globals.css` gibt es nur die Keyframes `j-blende`, `j-menue-ein` und `frag-ein`.
- Kein Einblenden beim Scrollen, keine wandernden Pfeile, keine Kacheln, die sich heben, keine Laufbänder.
- Bei „Bewegung reduzieren“ bewegt sich gar nichts, auch das Einblenden des Auftakts entfällt.

## Wörter

- Feste Wörter: „Kosteninformation“ (das Blatt), „Vorschau“ (ohne Konto), „Demo-Praxis“ (Gastzugang), „Pilotplatz“, „Praxisleitung“, „fester Monatspreis“ (statt „keine Zähler“), „Code aus der App auf Ihrem Handy“ (statt „2FA“).
- **Glossar** (`lib/begriffe.ts`): GDT, VDDS-media, AVV, Zwei-Faktor-Anmeldung, IGeL-Monitor, GiroCode, Selbstzahlerleistung, Patienten-Link, Testdaten, § 630c BGB. Je ein bis zwei Sätze, Sie-Form.
  - Ausgabe immer als `Begriffnotiz` in der Randspalte. Kein Tooltip, nichts klappt auf.
  - Nur beim ersten Vorkommen auf einer Seite. Fachwörter des eigenen Fachs (Festzuschuss, GOÄ, Eigenanteil) bekommen keine Notiz.
  - Alle Begriffe stehen zusammen auf `/hilfe#begriffe`.

## Rundgang

- Sechs Stationen auf der Startseite (`lib/rundgang.ts`): „So sieht es Ihr Patient“, „So läuft es, und was Ihr Team abgibt“, „Ihr Fach“, „Daten, Recht, Praxissoftware“, „Preis“, „So beginnen Sie“.
- Start nur über die Links „Rundgang“ in Kopf, Menü und Fuß (`/#rundgang`). Keine Einladung, nichts schwebt vorher.
- Die Karte steht am Desktop rechts unten, am Handy unten über die ganze Breite. Sie schwebt, deshalb mit Schatten. Titel in T2, Text in K, Stand in F, keine Rundung.
- Immer nur eine Führung zur Zeit (Website-Rundgang, Demo-Führung oder Einrichtung).

## So nicht (Nelly-Liste)

Diese Muster sehen aus wie andere Praxis-Software und kommen auf der Website nicht vor:

- Logo-Laufband oder Logo-Leiste („X Praxen vertrauen …“), auch keine Leiste mit Logos von Praxissoftware.
- Große Prozent-Kacheln oder Plakatzahlen. Zahlen stehen im Satz, mit Quelle.
- Geräte-Rahmen (iMac, iPhone, Handy-Bild). Gezeigt wird das gedruckte Blatt.
- Abwechselnde Links-rechts-Blöcke mit Screenshots.
- Kundenstimmen-Karten mit Porträt.
- „Gespräch vereinbaren“ als Dauer-Knopf, überhaupt ein Knopf im Kopf.
- Ankündigungsleiste oben.
- Preis-Karten mit Schild „Am beliebtesten“ oder „Mittleres Paket“, hervorgehobene mittlere Karte, Häkchen-Listen, ein Knopf je Paket.
- Sicherheits-Raster mit vier Symbolen.
- QR-Code zur Demo.
- Überzeile + Headline auf jedem Abschnitt. Stattdessen Teilnummer und ein ruhiger Titel.
- FAQ-Akkordeon als Standardbaustein am Seitenende. Fragen stehen offen auf `/hilfe` und auf den Fachseiten.
- Symbole im Kreis, Pastell-Kacheln, dunkler Schlussaufruf, „bis zu“-Versprechen, „mit einem Klick“.

## Bewusst anders als geplant

Hier gilt der Code:

- `.d-lesen` ist ein zusätzlicher Baustein für lange Lesetexte (Ratgeber, Rechtliches).
- Die Fach-Tabelle hat zwei Spalten (Leistung | Wer zahlt). Der Betrag steht in „Wer zahlt“.
- `/fachgebiete/andere` hat oben den Hauptknopf „Erst ansehen (Beispiel Hausarztpraxis)“, weil es für „andere“ kein eigenes Beispiel gibt.
- Die Glossar-Sätze für GDT und VDDS-media lauten anders als im ersten Entwurf; sie stehen in `lib/begriffe.ts`.
- Die Wortmarke im Kopf ist als Link 44 px hoch. Der Kopf ist dadurch etwa 68 px hoch.
- `.j-zahl` und `.j-knopf-hell` sind aus `app/globals.css` entfernt, weil sie nirgends mehr genutzt werden.
- Passwort vergessen, Passwort setzen, E-Mail-Bestätigung und „nicht gefunden“ stehen jetzt auch im Satz „Das Blatt“ (`SchlichteSeite`).
- `/demnaechst` (Sperrseite) bleibt, wie sie ist. Nur der Link zur Pilot-Anfrage zeigt auf `PILOT_ZIEL`.
- Das Fenster „Frag Sorrida“ teilt sich den Code mit der App. Auf der Website hat es keine Rundung und mindestens 13 px Schrift; die Antworten stehen weiter in hellen Kästen.
- `KassenSockel` (Grafik bei „Kasse zuerst“ auf `/vertrauen`) hat runde Balken. Er ist die einzige Grafik, die bleibt, und wird mit der App geteilt.

## Offen (entscheidet der Inhaber)

1. **Nach dem Pilot:** Die Zeile „30 % Nachlass“ ist entfernt (keine Prozent-Versprechen). Jetzt steht dort ein Verweis auf den Pilotvertrag. Soll wieder eine Zahl hinein, dann nur so, wie sie im Vertrag steht.
2. **Inhalt der Pakete:** `PLANS.punkte` nennen GiroCode, Termine und Analyse. Die Website zeigt sie nicht mehr. Sollen sie als „später als Zusatz“ erscheinen?
3. **Knopf im Auftakt:** Hauptknopf ist „Vorschau ansehen“, der Pilotplatz ist ein Textlink. Für mehr Anfragen ließe sich das tauschen.
4. **Eigene Seite `/pilot`:** wäre klarer, braucht aber eine Änderung in `lib/vorschau.ts`. Nicht Teil des Umbaus.
5. **Glossar:** Die Sätze in `lib/begriffe.ts` bitte fachlich gegenlesen.
6. **Sperrseite `/demnaechst`:** bleibt im alten Stil (Karte, Anmeldefeld für die Vorschau). Soll sie auch in den Satz „Das Blatt“?
7. **Fenster „Frag Sorrida“:** Die Antworten stehen noch in hellen Kästen, weil der Code mit der App geteilt ist. Ein eigener Website-Satz wäre ein eigener kleiner Umbau.
8. **Zahlen auf der Fachseite:** „Was Praxen belastet“ nennt Anteile aus Umfragen (z. B. „76 %“) im Satz, mit Quelle. Das ist erlaubt, wirkt aber werblicher als der Rest. Bitte prüfen, ob es so bleiben soll.
9. **Telefon:** Es gibt bewusst keine Telefonnummer. Kontakt läuft nur über das Formular auf `/hilfe`.
