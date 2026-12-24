// main.js — the start file of TeXidian.
// index.html (or a saved TeXidian.html) loads only this file. It sets up the look,
// shows the loading page, loads notes kept inside the HTML, draws the app inside the
// empty #root box, then hides the loading page.
// It also loads the note page (/Notes/), which opens when a note card is clicked.

import { applyTheme } from './Theme/theme.js';
import { showLoadingScreen, hideLoadingScreen } from './loading_screen.js';
import './Notes_Data/notes_state.js';              // the open notes (window.NotesState)
import '../Notes/Image_Store/image_store.js';          // pictures: stored once each in the notes file (must load before notes are opened)
import { startBrowserBackup } from './Notes_Data/browser_backup.js';
import { loadEmbeddedNotes } from './Standalone/embedded_data.js';
import { startCustomization } from './Customization/customization_store.js';
import { startLibrary } from '../Library/library_store.js';
import { startReadOnly, isReadOnlyExport } from './Export/read_only.js';
import { createHeader } from './Header/header.js';
import { createNavbar } from './Navbar/navbar.js';
import { createNotesArea } from './Notes_Card/notes_cards.js';
import '../Notes/Note_Page/note_route.js';           // a note card opens the note page (#Notes?id=…)
import '../Interconnected_Notes/link_popup.js';      // [[links]]: click → the linked note in a floating reader
import '../TeXidian_API/texidian_api.js';             // window.TeXidianAPI: for scripts / Claude in Chrome (TeXidian_API/README.md)

function startApp() {
  applyTheme();         // colours, fonts, light/dark
  showLoadingScreen();  // feather pen page while the app starts
  loadEmbeddedNotes();  // a saved TeXidian.html: open the notes stored inside it
  startReadOnly();      // an exported HTML (Export as HTML): read only (src/Export/read_only.js)
  startCustomization(); // Customization.json (or what the HTML holds): code colours, later styles …
  startLibrary();       // Library.json (or what the HTML holds): the BibTeX library (Library/)
  if (!isReadOnlyExport()) startBrowserBackup(); // keep a safety copy of unsaved work (not in a read-only export)

  const root = document.getElementById('root');
  if (!root) return; // no box to draw in: nothing to do

  root.innerHTML = `
    <main style="padding: calc(var(--header-height) + var(--navbar-height) + 24px) clamp(12px, 3vw, 36px) 40px;">
    </main>
  `;
  root.querySelector('main').appendChild(createNotesArea()); // note cards (or the graph)
  root.prepend(createHeader(), createNavbar());

  hideLoadingScreen(); // app is ready
}

startApp();
