import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Zeitrechner ehrlich: Die Zahl ist die heutige Zeit der Praxis (Beispielwerte oder ihre Angaben), keine Ersparnis von
// Sorrida. Was wegfällt, prüfen wir im Pilot. Dazu „unverbindlich“ bei den Preisen und der Kasten „Für Praxen“ auf /rechner.

const lies = (datei: string) => readFileSync(join(process.cwd(), datei), "utf8");

describe("Zeitrechner auf der Startseite", () => {
  const z = lies("components/ZeitRechner.tsx");

  it("verspricht keine gewonnene Zeit und kein „bis zu“", () => {
    expect(z).not.toMatch(/Gewonnene Zeit|bis zu|wieder für Patienten da/);
    expect(z).toContain('<p className="j-marke">Zeit für Rückfragen und Schreiben, pro Monat</p>');
  });

  it("unterscheidet Beispielwerte beim Laden von den Angaben der Praxis", () => {
    expect(z).toMatch(/const \[eigene, setEigene\] = useState\(false\)/);
    expect(z).toContain('eigene ? "Pro Monat, nach Ihren Angaben" : "Pro Monat, mit Beispielwerten"');
    // Die Hinweiszeile bleibt stehen (kein Sprung der Zahl), nur der sichtbare Text wechselt.
    expect(z).not.toContain("{!eigene && <p");
    expect(z).toContain("Mit Beispielwerten. Stellen Sie Ihre eigenen Werte ein.</span>");
    expect(z).toContain('${eigene ? "invisible" : ""}');
    expect(z).toContain('${eigene ? "" : "invisible"}`}>Nach Ihren Angaben.</span>');
    expect(z).toContain('eigene ? "Nach Ihren Angaben geht heute so viel Zeit dafür weg." : "Mit diesen Beispielwerten ginge so viel Zeit dafür weg."');
    expect(z).toContain("Wie viel davon mit Sorrida wegfällt, prüfen wir im Pilot mit Ihnen.");
  });

  it("nennt Arbeitstage nur ab 8 Stunden, die Startwerte bleiben", () => {
    expect(z).toMatch(/\{stunden >= 8 && `Das sind etwa \$\{tage\} \$\{tage === 1 \? "Arbeitstag" : "Arbeitstage"\} einer Fachkraft\. `\}/);
    for (const start of ["useState(25)", "useState(50)", "useState(6)", "useState(8)"]) expect(z).toContain(start);
  });

  it("führt unter den Reglern zum Pilot, Überschrift und Anker bleiben", () => {
    expect(z).toContain("href={PILOT_ZIEL}");
    // Pfeil bleibt beim Umbruch am letzten Wort.
    expect(z).toContain('Im Pilot mit Ihnen nachmessen: Pilotplatz <span className="whitespace-nowrap">anfragen&nbsp;<span className="j-pfeil inline-block" aria-hidden="true">→</span></span>');
    expect(z).not.toMatch(/data-testid="zeitrechner-pilot"[^>]*inline-flex|inline-flex[^>]*data-testid="zeitrechner-pilot"/);
    expect(z.indexOf("Im Pilot mit Ihnen nachmessen")).toBeGreaterThan(z.indexOf("Minuten für Kostenschätzung"));
    expect(z.indexOf("Im Pilot mit Ihnen nachmessen")).toBeLessThan(z.indexOf("Zeit für Rückfragen und Schreiben"));
    // Überschrift fragt nach der heutigen Zeit, nicht nach einer Ersparnis (sonst liest man 19,7 h als Versprechen).
    expect(z).toContain("Wie viel Zeit kostet das <em>Ihr Team</em> heute?");
    expect(z).not.toMatch(/bekommt <em>Ihr Team<\/em> zurück/);
    expect(z.match(/\sid="zeitrechner"/g)).toHaveLength(1);
  });

  it("rechnet nichts in Euro um und vergleicht nicht mit dem Preis", () => {
    expect(z).not.toMatch(/€|Euro|eur\(|PLANS/);
  });
});

describe("Preise: unverbindlich", () => {
  const p = lies("components/PricingPlans.tsx");
  it("steht direkt unter der Pilot-Zeile", () => {
    const pilot = p.indexOf('data-testid="preise-pilot"');
    const satz = p.indexOf("Die Anfrage ist unverbindlich und kostet nichts. Was nach den drei Monaten gilt, legen wir Ihnen vor dem Start schriftlich vor.");
    expect(pilot).toBeGreaterThan(-1);
    expect(satz).toBeGreaterThan(pilot);
    expect(p.slice(pilot, satz)).toMatch(/^[^<]*>\s*\{PILOT_PREISZEILE\}\s*<\/p>\s*<p className="j-text mt-2 text-\[15px\]"[^>]*>\s*$/);
  });
});

describe("/rechner spricht Praxen an", () => {
  const r = lies("app/rechner/page.tsx");
  it("hat unter der Liste den Kasten „Für Praxen“ mit Zeitrechner und Pilot", () => {
    const liste = r.indexOf('data-testid="rechner-liste"');
    const kasten = r.indexOf('<aside className="mt-14 bg-papier-2 px-6 py-8');
    expect(liste).toBeGreaterThan(-1);
    expect(kasten).toBeGreaterThan(r.indexOf("</ul>"));
    expect(r).toContain('<h2 className="j-titel text-[1.7rem] text-tinte">Für Praxen</h2>');
    expect(r.replace(/\s+/g, " ")).toContain(
      "Empfehlen Sie diese Rechner gern Ihren Patienten. Sorrida stellt dieselben Beträge für jeden Patienten zusammen. Wie viel Zeit Ihr Team heute für Fragen zu Kosten braucht, rechnen Sie im Zeitrechner mit Ihren eigenen Zahlen nach.",
    );
    expect(r).toContain('href="/#zeitrechner" className="j-knopf j-knopf-voll">Zum Zeitrechner</Link>');
    expect(r).toContain('href={PILOT_ZIEL} className="j-knopf j-knopf-linie">Pilotplatz anfragen</Link>');
    expect(r.match(/#zeitrechner/g)).toHaveLength(1);
  });
});
