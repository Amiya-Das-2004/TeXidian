# PDF.js (our copy)

PDF.js 6.5.438 (npm `pdfjs-dist`), by Mozilla: the PDF reader inside Firefox. Apache License 2.0
(see `LICENSE`). <https://mozilla.github.io/pdf.js/>

What's here, unchanged from the package:
- `pdf.min.mjs` and `pdf.worker.min.mjs`.
- `cmaps/`, `standard_fonts/`, `wasm/` and `iccs/`: fonts and decoders that some PDFs need. They are
  fetched only when a PDF asks for them.

TeXidian's reader (`../pdf_reader.js`) loads PDF.js only when a PDF is opened. To update it, copy
the same files from a newer `pdfjs-dist`.
