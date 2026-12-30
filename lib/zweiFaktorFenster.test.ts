import { afterEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { generate } from "otplib";
import { bestaetigePasswortUndCode, createTotpSecret, verifyTotpToken } from "@/lib/twoFactor";

// Zwei-Faktor-Code: Er wechselt alle 30 Sekunden. Wer ihn kurz vor dem Wechsel abliest und kurz danach abschickt, kommt
// trotzdem hinein. Mehr Spielraum gibt es nicht: kein noch älterer Code, kein Code aus der Zukunft, kein fremder.

const FENSTER = 30;
/** Beginn eines Fensters (Sekunden, 04.01.2027 08:00 UTC). */
const BEGINN = Date.UTC(2027, 0, 4, 8) / 1000;
/** Stellt die Uhr und liefert den Code, den die App auf dem Handy um `epoch` anzeigt. */
const um = (sekunde: number) => vi.setSystemTime(sekunde * 1000);
const codeUm = (secret: string, epoch: number) => generate({ secret, epoch });

afterEach(() => void vi.useRealTimers());

describe("Zwei-Faktor-Code rund um den Wechsel", () => {
  it("abgelesen in der letzten Sekunde, abgeschickt nach dem Wechsel: gilt", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const s = createTotpSecret();
    const abgelesen = await codeUm(s, BEGINN - 1);
    for (const danach of [0, 1, 10, 29]) {
      um(BEGINN + danach);
      expect(await verifyTotpToken(abgelesen, s), `${danach} s nach dem Wechsel`).toBe(true);
      expect(await verifyTotpToken(` ${abgelesen} `, s), "mit Leerzeichen").toBe(true);
    }
    um(BEGINN + FENSTER);
    expect(await verifyTotpToken(abgelesen, s), "ein ganzes Fenster später").toBe(false);
  });

  it("genau zwei Fenster gelten: das laufende und das davor", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const s = createTotpSecret();
    for (const sekunde of [0, 15, 29]) {
      const gilt: number[] = [];
      for (let f = -4; f <= 4; f++) {
        const code = await codeUm(s, BEGINN + f * FENSTER);
        um(BEGINN + sekunde);
        if (await verifyTotpToken(code, s)) gilt.push(f);
      }
      expect(gilt, `Sekunde ${sekunde}`).toEqual([-1, 0]);
    }
  });

  it("ein Code zu einem anderen Konto und falsche Eingaben gelten nicht", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    um(BEGINN + 5);
    const s = createTotpSecret();
    const eigene = [await codeUm(s, BEGINN), await codeUm(s, BEGINN - FENSTER)];
    for (let i = 0; i < 20; i++) {
      const fremd = await codeUm(createTotpSecret(), BEGINN);
      if (!eigene.includes(fremd)) expect(await verifyTotpToken(fremd, s)).toBe(false);
    }
    for (const falsch of ["", "12345", "1234567", "abcdef", `${eigene[0].slice(0, 5)}x`]) expect(await verifyTotpToken(falsch, s), falsch).toBe(false);
  });

  it("gilt überall, wo der Code bestätigt wird; das Passwort bleibt Pflicht", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const s = createTotpSecret();
    const konto = { passwordHash: await bcrypt.hash("geheim-123", 4), totpSecret: s, totpBackupCodes: null };
    const abgelesen = await codeUm(s, BEGINN - 2);
    um(BEGINN + 6);
    expect((await bestaetigePasswortUndCode(konto, "geheim-123", abgelesen)).ok).toBe(true);
    expect((await bestaetigePasswortUndCode(konto, "falsch", abgelesen)).ok).toBe(false);
  });
});
