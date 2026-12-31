"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { AushangArt, AushangBlatt } from "@/lib/aushang";

/**
 * Aushang zum Ausdrucken (Ratgeber „Zuzahlungen 2027“ und „Festzuschuss 2027“): Fassung wählen, Name der Praxis eintragen,
 * Sprachen an- und abwählen, drucken. Das Blatt darunter ist zugleich die Druckfassung (app/globals.css, .aushang-…).
 * Der Name bleibt im Browser: kein Formular, keine Anfrage, kein Speicher.
 */
export function AushangDruck({ blaetter, stand }: { blaetter: AushangBlatt[]; stand: string }) {
  const [art, setArt] = useState<AushangArt>(blaetter[0].art);
  const [name, setName] = useState("");
  const [ohne, setOhne] = useState<string[]>([]);
  const ausKnopf = useRef(false);
  const id = useId();
  const blatt = blaetter.find((b) => b.art === art) ?? blaetter[0];
  const sprachen = blatt.sprachen.filter((s) => !ohne.includes(s.lang));

  // Von einer Fachseite kommt die passende Fassung mit: …?aushang=arzt#aushang
  useEffect(() => {
    const wunsch = new URLSearchParams(window.location.search).get("aushang");
    const b = blaetter.find((x) => x.art === wunsch);
    if (b) setArt(b.art);
  }, [blaetter]);

  // Nur der Knopf hier druckt das Blatt allein. Strg+P druckt weiter den ganzen Artikel.
  useEffect(() => {
    const html = document.documentElement;
    const vorDruck = () => {
      if (!ausKnopf.current) delete html.dataset.druck;
      ausKnopf.current = false;
    };
    window.addEventListener("beforeprint", vorDruck);
    return () => {
      window.removeEventListener("beforeprint", vorDruck);
      delete html.dataset.druck;
    };
  }, []);

  const drucken = () => {
    ausKnopf.current = true;
    document.documentElement.dataset.druck = "aushang";
    window.print();
  };

  const wahl =
    "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[6px] border border-linie-stark bg-white px-3 text-[15px] has-[:checked]:border-brand-700 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-700";

  return (
    <div className="space-y-6" data-testid="aushang">
      {blaetter.length > 1 && (
        <fieldset>
          <legend className="text-[15px] font-semibold">Für welche Praxis ist das Blatt?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {blaetter.map((b) => (
              <label key={b.art} className={wahl}>
                <input type="radio" name={`${id}-art`} value={b.art} checked={b.art === art} onChange={() => setArt(b.art)} className="h-4 w-4 accent-[#5A1D1D]" />
                {b.praxis}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div>
        <label htmlFor={`${id}-name`} className="text-[15px] font-semibold">
          Name Ihrer Praxis (freiwillig)
        </label>
        <input
          id={`${id}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoComplete="off"
          aria-describedby={`${id}-hinweis`}
          className="input mt-2 block min-h-[44px] w-full max-w-md"
        />
        <p id={`${id}-hinweis`} className="mt-1.5 text-[13px] text-tinte-2">
          Steht oben auf dem Blatt. Der Name bleibt in Ihrem Browser, Sorrida bekommt ihn nicht.
        </p>
      </div>
      <fieldset>
        <legend className="text-[15px] font-semibold">Weitere Sprachen unter dem deutschen Text</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {blatt.sprachen.map((s) => (
            <label key={s.lang} className={wahl}>
              <input
                type="checkbox"
                value={s.lang}
                checked={!ohne.includes(s.lang)}
                onChange={(e) => setOhne((o) => (e.target.checked ? o.filter((l) => l !== s.lang) : [...o, s.lang]))}
                className="h-4 w-4 accent-[#5A1D1D]"
              />
              <span lang={s.lang}>{s.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="button" className="j-knopf j-knopf-voll" onClick={drucken} data-testid="aushang-drucken">
        Aushang drucken oder als PDF speichern
      </button>

      <section className="aushang-blatt" aria-label="Vorschau des Aushangs" data-testid="aushang-blatt" data-art={blatt.art} data-sprachen={sprachen.length}>
        <div className="aushang-innen">
          <p className="aushang-praxis" data-leer={name.trim() ? undefined : ""}>{name.trim() || "Name Ihrer Praxis"}</p>
          <p className="aushang-marke">{blatt.marke}</p>
          <p className="aushang-titel">{blatt.titel}</p>
          <table className="aushang-tabelle">
            <thead>
              <tr>
                {blatt.zeilen.length > 1 && <td />}
                {blatt.spalten.map((s) => (
                  <th key={s} scope="col">{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {blatt.zeilen.map((z) => (
                <tr key={z.was}>
                  {blatt.zeilen.length > 1 && <th scope="row">{z.was}</th>}
                  <td>{z.alt}</td>
                  <td>{z.neu}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="aushang-saetze">
            {blatt.saetze.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          {sprachen.length > 0 && (
            <div className="aushang-sprachen">
              {sprachen.map((s) => (
                <div key={s.lang} lang={s.lang} dir={s.dir}>
                  <p className="aushang-sprache">{s.name}</p>
                  <p className="aushang-sprachtitel">{s.titel}</p>
                  {s.saetze.map((x) => (
                    <p key={x}>{x}</p>
                  ))}
                </div>
              ))}
            </div>
          )}
          <p className="aushang-fuss">
            <span>
              Grundlage: {blatt.grundlage}, ab 1.1.2027 in der Fassung des GKV-Beitragssatzstabilisierungsgesetzes (BGBl. 2026 I Nr. 228). Stand {stand}.
              {sprachen.length > 0 && " Maßgeblich ist der deutsche Text."}
            </span>
            <span className="aushang-quelle">Vorlage: sorrida.com</span>
          </p>
        </div>
      </section>
    </div>
  );
}
