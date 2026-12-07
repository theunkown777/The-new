// Dateinamen der PDFs: nur ASCII, ohne Patientennamen. Ein Name wie „Kılıç“ im Header Content-Disposition
// bricht den Download ab (Header dürfen nur ISO-8859-1 enthalten) und steht sonst in jedem Download-Ordner.

/** „einverstaendnis-ab12cd.pdf“: Art des Dokuments und die ersten sechs Buchstaben/Ziffern der ID. */
export const pdfDateiname = (art: string, id: string) => `${art}-${id.replace(/[^A-Za-z0-9]/g, "").slice(0, 6)}.pdf`;
