// pdf_fonts.js — the PDF fonts (the Overleaf looks), copied from the old app's I_PDF_Export/02_PDF_Fonts.js.
// The font files (pdf_font_data.js, ~830 KB, Latin subset WOFF2) are loaded only when a PDF is made, so the app
// and saved HTML files stay small. In a saved one-file TeXidian.html they can't be loaded: the PDF then uses the
// browser's own serif font (a note says so in the dialog). Licences: Font_Licenses.md.
// Math is always KaTeX's Computer Modern–style font, scaled per text font so formulas match the words.

export const PDF_FONTS = [
  { key: 'lmodern', label: 'Default LaTeX', family: 'TeXidian PDF Latin Modern', latex: '\\usepackage{lmodern}', feel: 'Classic, thin', mathScale: 1.0 },
  { key: 'termes', label: 'Times', family: 'TeXidian PDF Termes', latex: '\\usepackage{newtxtext,newtxmath}', feel: 'Compact, formal', mathScale: 1.1 },
  { key: 'pagella', label: 'Palatino', family: 'TeXidian PDF Pagella', latex: '\\usepackage{newpxtext,newpxmath}', feel: 'Rounder and softer, easy to read', mathScale: 1.08 },
  { key: 'libertinus', label: 'Libertinus', family: 'TeXidian PDF Libertinus', latex: '\\usepackage{libertinus}', feel: 'Elegant, used in many papers', mathScale: 1.06 },
  { key: 'charter', label: 'Charter', family: 'TeXidian PDF Charter', latex: '\\usepackage[charter]{mathdesign}', feel: 'Thick and clear; good on projectors', mathScale: 1.12 },
];

// Code blocks use Latin Modern Mono in every look (like LaTeX's \ttfamily)
export const PDF_MONO_FAMILY = 'TeXidian PDF LM Mono';

export function getPdfFont(key) {
  return PDF_FONTS.find(f => f.key === key) || PDF_FONTS[0];
}

const PDF_FONT_FACES = [
  { face: 'regular', weight: 400, style: 'normal' },
  { face: 'bold', weight: 700, style: 'normal' },
  { face: 'italic', weight: 400, style: 'italic' },
  { face: 'bolditalic', weight: 700, style: 'italic' },
];

let pdfFontData = null; // { lmodern: { regular, bold, … }, … } once loaded; false = can't be loaded here

async function pdfLoadFontData() {
  if (pdfFontData !== null) return pdfFontData;
  try {
    const mod = await import('./pdf_font_data.js'); // (not in the one-file build: there this fails → serif)
    pdfFontData = mod.PDF_FONT_DATA || false;
  } catch (_) {
    pdfFontData = false;
  }
  return pdfFontData;
}

// Are the embedded fonts available here? (false in a saved one-file HTML)
export async function pdfFontsAvailable() {
  return Boolean(await pdfLoadFontData());
}

// Registers the four faces of one font (once) and waits until the browser has decoded them
export async function ensurePdfFont(key) {
  const font = getPdfFont(key);
  const data = await pdfLoadFontData();
  if (!data) return font;
  const styleId = `tix-pdf-font-${font.key}`;
  if (!document.getElementById(styleId) && data[font.key]) {
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = PDF_FONT_FACES.map(f => `@font-face { font-family: '${font.family}'; font-style: ${f.style}; font-weight: ${f.weight};
      font-display: block; src: url(data:font/woff2;base64,${data[font.key][f.face]}) format('woff2'); }`).join('\n');
    document.head.appendChild(style);
  }
  if (!document.getElementById('tix-pdf-font-lmmono') && data.lmmono) {
    const mono = document.createElement('style');
    mono.id = 'tix-pdf-font-lmmono';
    mono.textContent = `@font-face { font-family: '${PDF_MONO_FAMILY}'; font-style: normal; font-weight: 400; font-display: block;
      src: url(data:font/woff2;base64,${data.lmmono.regular}) format('woff2'); }`;
    document.head.appendChild(mono);
  }
  if (document.fonts && document.fonts.load) {
    await Promise.all([
      ...PDF_FONT_FACES.map(f => document.fonts.load(`${f.style} ${f.weight} 16px "${font.family}"`, 'Ag')),
      document.fonts.load(`16px "${PDF_MONO_FAMILY}"`, 'Ag'),
    ]);
  }
  return font;
}
