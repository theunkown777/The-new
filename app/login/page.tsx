"use client";

import { useEffect, useState } from "react";
import { getSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { safeCallbackPath } from "@/lib/safeRedirect";
import { AUTH_UNAVAILABLE_MESSAGE, authServiceAvailable } from "@/lib/authAvailable";
import { fehlerMelden } from "@/components/fehlerMelden";
import { Begriffnotiz } from "@/components/website/Randnotiz";

/** Was Besucher sehen, wenn die Anmeldung technisch nicht geht. Die Ursache steht im Fehlerprotokoll. */
const GESTOERT = "Die Anmeldung ist gerade gestört. Bitte versuchen Sie es später noch einmal.";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [needsTotp, setNeedsTotp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
    setLoading(true);
    setError(null);

    if (!(await authServiceAvailable())) {
      setLoading(false);
      setError(AUTH_UNAVAILABLE_MESSAGE);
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
      setError(GESTOERT);
      return;
    }

    if (result?.error) {
      if (result.error === "2FA_REQUIRED") {
        setNeedsTotp(true);
        setError(null);
        return;
      }
      if (result.error === "2FA_INVALID") {
        setError("Der Code ist ungültig oder abgelaufen.");
        return;
      }
      if (result.error.startsWith("Zu viele")) {
        setError(result.error);
        return;
      }
      if (result.error === "CredentialsSignin") {
        setError("E-Mail oder Passwort ist falsch.");
        return;
      }
      fehlerMelden(new Error(`Anmeldung nicht möglich: ${result.error}`));
      setError(GESTOERT);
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
            <form onSubmit={handleSubmit} className="mt-12 max-w-[28rem] space-y-6">
              {error && (
                <p role="alert" className="d-k border-l-2 border-red-700 pl-4 text-red-700">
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
                  disabled={needsTotp}
                  className="input disabled:opacity-60"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <div className="flex items-baseline justify-between gap-4">
                  <label className="label" htmlFor="password">Passwort</label>
                  {!needsTotp && (
                    <Link href="/forgot-password" className="j-link d-f inline-flex min-h-[44px] items-center">
                      Passwort vergessen?
                    </Link>
                  )}
                </div>
                <input
                  id="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  disabled={needsTotp}
                  className="input disabled:opacity-60"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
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
                    placeholder="6-stelliger Code oder Backup-Code (XXXX-XXXX)"
                    className="input"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                  />
                </div>
              )}
              <button type="submit" disabled={loading} className="j-knopf j-knopf-voll w-full disabled:opacity-60 sm:w-auto">
                {loading ? "Anmelden…" : needsTotp ? "Code bestätigen" : "Anmelden"}
              </button>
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
