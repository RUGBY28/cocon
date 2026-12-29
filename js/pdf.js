// Sort le texte d'un PDF avec PDF.js (Mozilla), directement sur l'appareil. Chargé seulement au besoin.
export async function ouvrirPdf(octets) {
  const pdfjs = await import('../lib/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../lib/pdf.worker.min.mjs', import.meta.url).href;
  const tache = pdfjs.getDocument({ data: octets.slice(), isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0 });
  try {
    const doc = await tache.promise, pages = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), haut = page.getViewport({ scale: 1 }), lecteur = page.streamTextContent().getReader(), m = [];
      // Lecture pas à pas : fonctionne aussi sur les Safari plus anciens.
      for (;;) {
        const { value, done } = await lecteur.read(); if (done) break;
        for (const i of value.items) if (i.str) { const [x, y] = haut.convertToViewportPoint(i.transform[4], i.transform[5]); m.push({ t: i.str, x, y, l: i.width, h: i.height || Math.abs(i.transform[3]) }); }
      }
      pages.push(m); page.cleanup();
    }
    return pages;
  } finally { tache.destroy(); }
}
