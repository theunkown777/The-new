"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Erledigtzeile, Fehlerzeile, SchlichteSeite } from "@/components/website/SchlichteSeite";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [status, setStatus] = useState<"pending" | "ok" | "error">("pending");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setError("Kein gültiger Bestätigungslink.");
      return;
    }
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) {
          setStatus("error");
          setError(data.error ?? "Bestätigung fehlgeschlagen.");
          return;
        }
        setStatus("ok");
      });
  }, [token]);

  if (status === "pending") return <p className="d-k text-tinte-2" role="status">Wird bestätigt…</p>;

  if (status === "error") {
    return <Fehlerzeile>{error}</Fehlerzeile>;
  }

  return (
    <Erledigtzeile>E-Mail-Adresse bestätigt. Vielen Dank!</Erledigtzeile>
  );
}

export default function VerifyEmailPage() {
  return (
    <SchlichteSeite>
      <h1 className="d-t1">E-Mail-Bestätigung</h1>
      <div className="mt-12">
        <Suspense fallback={null}>
          <VerifyEmailInner />
        </Suspense>
      </div>
      <p className="d-k mt-12">
        <Link href="/dashboard" className="j-link inline-flex min-h-[44px] items-center font-semibold text-brand-700">
          Zur App
        </Link>
      </p>
    </SchlichteSeite>
  );
}
