import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { pdfDateiname } from "@/lib/pdfDatei";

const ROUTEN = {
  einverstaendnis: "app/api/proposals/[id]/einverstaendnis/route.ts",
  kosteninformation: "app/api/proposals/[id]/nachweis/route.ts",
  bericht: "app/api/reports/[id]/pdf/route.ts",
};
const kopf = (datei: string) => ({ "Content-Disposition": `attachment; filename="${datei}"` });

describe("Dateinamen der PDFs", () => {
  it("Art und die ersten sechs Buchstaben/Ziffern der ID, nur ASCII", () => {
    expect(pdfDateiname("einverstaendnis", "cm4k8x2p90001abcd")).toBe("einverstaendnis-cm4k8x.pdf");
    expect(pdfDateiname("bericht", "a-b_c/dß-ı-e1f2g3")).toBe("bericht-abcde1.pdf");
    expect(pdfDateiname("kosteninformation", "")).toBe("kosteninformation-.pdf");
    for (const id of ["cm4k8x2p9", "Ş-ı-Ł-ą-12345678", "\"; x=1", "../../etc"]) {
      const datei = pdfDateiname("bericht", id);
      expect(datei, id).toMatch(/^bericht-[A-Za-z0-9]{0,6}\.pdf$/);
    }
  });

  it("der Header lässt sich setzen; mit einem Namen wie Kılıç bricht er ab", () => {
    expect(() => new Headers(kopf(pdfDateiname("bericht", "cm4k8x2p90001abcd")))).not.toThrow();
    // So sah es früher aus: der Nachname im Dateinamen. ı (U+0131) ist in Headern nicht erlaubt.
    expect(() => new Headers(kopf("bericht-Kılıç-cm4k8x.pdf"))).toThrow();
  });

  it("die drei PDF-Routen nutzen pdfDateiname und keinen Namen des Patienten", () => {
    for (const [art, datei] of Object.entries(ROUTEN)) {
      const quelle = fs.readFileSync(path.join(process.cwd(), datei), "utf8");
      const zeilen = quelle.split("\n").filter((z) => z.includes("filename="));
      expect(zeilen.length, datei).toBe(1);
      expect(zeilen[0], datei).toContain(`pdfDateiname("${art}", `);
      expect(zeilen[0], datei).not.toMatch(/lastName|firstName|patient/);
    }
  });
});
