"use client";

import { useState } from "react";
import { HINWEIS_LINK, Hinweiszeile } from "@/components/Hinweiszeile";

// Bitte, die E-Mail-Adresse zu bestätigen: eine ruhige Zeile auf Papier (components/Hinweiszeile.tsx), „Erneut senden“ als Textlink.
export function VerifyEmailBanner() {
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function resend() {
    setSending(true);
    setMessage(null);
    const res = await fetch("/api/auth/resend-verification", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setSending(false);
    setMessage(res.ok ? "E-Mail verschickt." : data.error ?? "Fehlgeschlagen.");
  }

  return (
    <Hinweiszeile
      testid="email-bestaetigen"
      aktionen={
        <>
          <button type="button" onClick={resend} disabled={sending} className={HINWEIS_LINK}>
            {sending ? "Sendet…" : "Erneut senden"}
          </button>
          {message && <span className="text-slate-600" role="status">{message}</span>}
        </>
      }
    >
      Bitte bestätigen Sie Ihre E-Mail-Adresse.
    </Hinweiszeile>
  );
}
