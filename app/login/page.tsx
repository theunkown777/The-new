"use client";

import { useEffect, useRef, useState } from "react";
import { getSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { safeCallbackPath } from "@/lib/safeRedirect";
import { AUTH_UNAVAILABLE_MESSAGE, authServiceAvailable } from "@/lib/authAvailable";
import { fehlerMelden } from "@/components/fehlerMelden";
import { Begriffnotiz } from "@/components/website/Randnotiz";

/** Was Besucher sehen, wenn die Anmeldung technisch nicht geht. Die Ursache steht im Fehlerprotokoll. */
const GESTOERT = "Die Anmeldung ist gerade gestört. Bitte versuchen Sie es später noch einmal.";

// Meldungen am Feld bei leerem Absenden, im Wortlaut wie Pilot- und Hilfe-Formular (lib/leadFelder.ts): ohne Punkt.
type LoginFeld = "email" | "password" | "token";
const LOGIN_REIHENFOLGE: LoginFeld[] = ["email", "password", "token"];
function loginPruefen(werte: Record<LoginFeld, string>, mitCode: boolean): Partial<Record<LoginFeld, string>> {
  const f: Partial<Record<LoginFeld, string>> = {};
  if (mitCode) {
    if (!werte.token.trim()) f.token = "Bitte den Code aus der App angeben";
    return f;
  }
  const mail = werte.email.trim();
  if (!mail) f.email = "Bitte E-Mail angeben";
  else if (!/^[^\s@]+@[^\s@]+$/.test(mail)) f.email = "Bitte eine gültige E-Mail angeben";
  if (!werte.password) f.password = "Bitte Passwort angeben";
  return f;
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [needsTotp, setNeedsTotp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [feldFehler, setFeldFehler] = useState<Partial<Record<LoginFeld, string>>>({});
  // Wohin der Fokus nach einer Meldung geht: falsches Passwort ins Passwortfeld, falscher Code ins Codefeld, sonst auf die
  // Meldung selbst. Zählt mit, damit derselbe Fehler zweimal hintereinander den Fokus wieder setzt.
  const [fokus, setFokus] = useState<{ ziel: "password" | "token" | "meldung"; n: number } | null>(null);
  const passwortFeld = useRef<HTMLInputElement>(null);
  const codeFeld = useRef<HTMLInputElement>(null);
  const meldung = useRef<HTMLParagraphElement>(null);
  const melden = (text: string, ziel: "password" | "token" | "meldung" = "meldung") => {
    setError(text);
    setFokus((f) => ({ ziel, n: (f?.n ?? 0) + 1 }));
  };
  useEffect(() => {
    if (!fokus) return;
    const el = fokus.ziel === "password" ? passwortFeld.current : fokus.ziel === "token" ? codeFeld.current : meldung.current;
    el?.focus();
    if (el instanceof HTMLInputElement) el.select();
  }, [fokus]);

  /** Zurück zum ersten Schritt, z. B. wenn jemand am geteilten Rechner mit einem anderen Konto anmelden will. */
  const anderesKonto = () => {
    setNeedsTotp(false);
    setFeldFehler({});
    setEmail("");
    setPassword("");
    setToken("");
    setError(null);
    window.setTimeout(() => document.getElementById("email")?.focus(), 0);
  };

  // Schon angemeldet? Dann gleich zur Übersicht (die Startseite ist statisch und zeigt keine Sitzung). Nicht bei einer
  // Demo-Sitzung (man soll in ein echtes Konto wechseln können), nicht bei offener Zwei-Faktor-Einrichtung (dort ist die
  // neue Anmeldung gewollt) und nicht mit Rücksprung-Adresse. Bis zur Antwort steht das Formular wie sonst; Fehler still.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("callbackUrl")) return;
    let aktiv = true;
    getSession()
      .then((s) => {
        if (aktiv && s?.user?.id && !s.user.demo && !s.user.mfaPending) router.replace("/dashboard");
      })
      .catch(() => {});
    return () => {
      aktiv = false;
    };
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Leere Felder: Meldung am Feld und Fokus auf das erste, wie im Pilot- und Hilfe-Formular (noValidate am Formular).
    const neu = loginPruefen({ email, password, token }, needsTotp);
    setFeldFehler(neu);
    const erstes = LOGIN_REIHENFOLGE.find((k) => neu[k]);
    if (erstes) {
      setError(null);
      document.getElementById(erstes)?.focus();
      return;
    }
    setLoading(true);
    setError(null);

    if (!(await authServiceAvailable())) {
      setLoading(false);
      melden(AUTH_UNAVAILABLE_MESSAGE);
      return;
    }

    let result: Awaited<ReturnType<typeof signIn>>;
    try {
      result = await signIn("credentials", {
        email,
        password,
        ...(needsTotp ? { token } : {}),
        redirect: false,
      });
    } catch {
      result = undefined;
    }

    setLoading(false);

    // Technik nur ins Fehlerprotokoll (components/fehlerMelden.ts), der Besucher bekommt einen einfachen Satz.
    if (!result) {
      fehlerMelden(new Error("Anmeldung: Der Anmeldedienst antwortet nicht. Einstellungen der Anmeldung prüfen (/api/status)."));
      melden(GESTOERT);
      return;
    }

    if (result?.error) {
      if (result.error === "2FA_REQUIRED") {
        setNeedsTotp(true);
        setError(null);
        return;
      }
      if (result.error === "2FA_INVALID") {
        melden("Der Code ist ungültig oder abgelaufen.", "token");
        return;
      }
      if (result.error.startsWith("Zu viele")) {
        melden(result.error);
        return;
      }
      if (result.error === "CredentialsSignin") {
        melden("E-Mail oder Passwort ist falsch.", "password");
        return;
      }
      fehlerMelden(new Error(`Anmeldung nicht möglich: ${result.error}`));
      melden(GESTOERT);
      return;
    }

    // Rücksprung z. B. in das aus der Praxissoftware geöffnete Fenster. Volle
    // Navigation statt router.push + refresh: der Start-Link ist ein
    // Einmal-Token und darf nur einmal gerendert werden.
    const callbackUrl = new URLSearchParams(window.location.search).get("callbackUrl");
    if (callbackUrl) {
      window.location.assign(safeCallbackPath(callbackUrl, window.location.origin));
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  // Satz „Das Blatt“ (Spezifikation 8.6): Papier, kleine Wortmarke, linksbündig, keine Karte.
  return (
    <main className="journal website min-h-screen">
      <header className="border-b border-linie">
        <div className="d-rahmen py-3">
          <Link href="/" prefetch={false} className="j-link inline-flex min-h-[44px] items-center gap-3 decoration-transparent" aria-label="Sorrida Startseite">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/sorrida-mark-108.webp" alt="" width={36} height={36} className="h-9 w-9" />
            <span className="font-brand text-[17px] text-brand-700">SORRIDA</span>
          </Link>
        </div>
      </header>

      <div className="d-rahmen pb-24 pt-12 lg:pt-16">
        <div className="d-satz">
          <div className="d-text">
            <h1 className="d-t1">Anmelden</h1>
            <p className="d-t3 mt-6">Anmeldung für Ihre Praxis.</p>
            <form onSubmit={handleSubmit} className="mt-12 max-w-[28rem] space-y-6" noValidate>
              {error && (
                <p ref={meldung} tabIndex={-1} role="alert" id="anmelden-meldung" className="d-k border-l-2 border-red-700 pl-4 text-red-700 focus:outline-none">
                  {error}
                </p>
              )}
              <div>
                <label className="label" htmlFor="email">E-Mail</label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  autoFocus
                  disabled={needsTotp}
                  className="input disabled:opacity-60"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (feldFehler.email) setFeldFehler({ ...feldFehler, email: undefined });
                  }}
                  aria-invalid={feldFehler.email ? true : undefined}
                  aria-describedby={feldFehler.email ? "email-fehler" : undefined}
                />
                {feldFehler.email && <p id="email-fehler" className="d-k mt-1 text-red-700" data-testid="anmelden-fehler-email">{feldFehler.email}</p>}
              </div>
              <div>
                <label className="label" htmlFor="password">Passwort</label>
                <input
                  ref={passwortFeld}
                  id="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  disabled={needsTotp}
                  className="input disabled:opacity-60"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (feldFehler.password) setFeldFehler({ ...feldFehler, password: undefined });
                  }}
                  aria-invalid={feldFehler.password ? true : undefined}
                  aria-describedby={[feldFehler.password && "password-fehler", error && !needsTotp && "anmelden-meldung"].filter(Boolean).join(" ") || undefined}
                />
                {feldFehler.password && <p id="password-fehler" className="d-k mt-1 text-red-700" data-testid="anmelden-fehler-password">{feldFehler.password}</p>}
                {/* Unter dem Feld, wo man nach einem Fehler hinsieht; in der Tab-Reihenfolge nach dem Passwort. */}
                {!needsTotp && (
                  <Link href="/forgot-password" className="j-link d-k mt-1 inline-flex min-h-[44px] items-center text-tinte-2">
                    Passwort vergessen?
                  </Link>
                )}
              </div>
              {needsTotp && (
                <div>
                  <label className="label" htmlFor="token">Code aus der App auf Ihrem Handy</label>
                  <input
                    id="token"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    required
                    ref={codeFeld}
                    aria-invalid={feldFehler.token ? true : undefined}
                    aria-describedby={[feldFehler.token && "token-fehler", error && "anmelden-meldung"].filter(Boolean).join(" ") || undefined}
                    placeholder="6-stelliger Code oder Backup-Code (XXXX-XXXX)"
                    className="input"
                    value={token}
                    onChange={(e) => {
                      setToken(e.target.value);
                      if (feldFehler.token) setFeldFehler({ ...feldFehler, token: undefined });
                    }}
                  />
                  {feldFehler.token && <p id="token-fehler" className="d-k mt-1 text-red-700" data-testid="anmelden-fehler-token">{feldFehler.token}</p>}
                </div>
              )}
              <button type="submit" disabled={loading} className="j-knopf j-knopf-voll w-full disabled:opacity-60 sm:w-auto">
                {loading ? "Anmelden…" : needsTotp ? "Code bestätigen" : "Anmelden"}
              </button>
              {needsTotp && (
                <p className="d-k">
                  <button type="button" onClick={anderesKonto} className="j-link inline-flex min-h-[44px] items-center text-tinte-2" data-testid="anderes-konto">
                    Anderes Konto
                  </button>
                </p>
              )}
            </form>
            <p className="d-k mt-12">
              Noch kein Konto?{" "}
              <Link href="/register" className="j-link font-semibold text-brand-700">
                Zugang für Ihre Praxis
              </Link>
            </p>
            <p className="d-f mt-4">
              <Link href="/vorschau" className="j-link">Vorschau ansehen</Link> ·{" "}
              <Link href="/" prefetch={false} className="j-link">Website</Link> ·{" "}
              <Link href="/impressum" className="j-link">Impressum</Link> ·{" "}
              <Link href="/datenschutz" className="j-link">Datenschutz</Link>
            </p>
          </div>
          <aside className="d-rand space-y-4 lg:pt-2">
            <p className="d-notiz">
              <b>Sie sind Patient?</b> Hier ist keine Anmeldung nötig. Ihre Praxis schickt Ihnen einen persönlichen Link zu Ihrem Behandlungsweg.
            </p>
            <Begriffnotiz wort="zwei-faktor" />
          </aside>
        </div>
      </div>
    </main>
  );
}
