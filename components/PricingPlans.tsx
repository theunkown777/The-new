import { PILOT_PREISZEILE, PLANS, SETUP_EUR, VAT_NOTE, eur } from "@/lib/pricing";

// Preis der Website („Das Blatt“, Spezifikation Teil 4): gesetzt wie eine Gebührenordnung. Drei gleich gesetzte Zeilen,
// nichts ist hervorgehoben, kein Schild, kein Knopf je Zeile. Zuerst steht, dass der Pilot nichts kostet; sonst läse sich
// „Pilotplatz anfragen“ wie eine Bestellung zum Listenpreis. Steht in einem Teil (components/website/Teil.tsx).
export function PricingPlans() {
  return (
    <div className="d-text">
      <p className="d-g" data-testid="preise-pilot">
        {PILOT_PREISZEILE}
      </p>
      <table className="d-tabelle mt-6">
        <caption className="sr-only">Pakete und Preise im Monat</caption>
        <thead>
          <tr>
            <th scope="col">Paket</th>
            <th scope="col">Für</th>
            <th scope="col" className="betrag">
              im Monat
            </th>
          </tr>
        </thead>
        <tbody>
          {PLANS.map((p) => (
            <tr key={p.id}>
              <td className="font-semibold">{p.name}</td>
              <td data-kopf="Für">{p.fuer}</td>
              <td data-kopf="im Monat" className="betrag">
                {(p.ab ? "ab " : "") + eur(p.preis)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="d-k mt-6">Fester Monatspreis. Sie zahlen nicht nach Menge.</p>
      <p className="d-k mt-2">In jedem Paket: Kosteninformation, Patienten-Link und Vereinbarung zum Unterschreiben.</p>
      <p className="d-f mt-4">
        Für MVZ und Praxisgruppen machen wir ein Angebot. Einrichtung einmalig {eur(SETUP_EUR)}, für Pilotpraxen kostenlos. {VAT_NOTE}
      </p>
    </div>
  );
}
