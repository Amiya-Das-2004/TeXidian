# TeXidian

A notes app for study and research, in the spirit of **Overleaf + Obsidian**.
Write notes with math, diagrams, tables and citations, all in your browser.

> **Status:** being rebuilt from scratch, one file at a time.
> The earlier version lives on the [`Notes`](../../tree/Notes) branch.

## Use it

Open the live app: **https://amiya-das-2004.github.io/TeXidian/**

No install, no account. Your notes stay on your own computer.

## What it will do

- **Notes as blocks:** text, headings, math, code, tables, images, callouts
- **LaTeX math** that renders as you type
- **Citations** from a BibTeX library, with an automatic References list
- **Links between notes** (`[[Note name]]`) and a graph of how notes connect
- **Diagrams** with TikZ and Mermaid (```mermaid, like Obsidian), SVG pictures, 3D views and **Desmos graphs** (with your own free key from [desmos.com/my-api](https://www.desmos.com/my-api), kept in your Customization.json)
- **Save to one file** that you keep, copy or back up anywhere
- **Export to PDF** with a LaTeX look

Features are added step by step. See [`.claude/plan.md`](.claude/plan.md) for the order.

## Troubleshooting

Browser pages like `chrome://…` can't be opened from a link: **copy the address into the address bar**.

### The 3D view doesn't run ("Error creating WebGL context")

3D blocks need **WebGL** (3D drawing in the browser). Saved 3D pictures always show; only ▶ Run needs it.

1. **Test WebGL:** open **https://get.webgl.org** — a spinning cube means it works.
   More detail: **https://webglreport.com**.
2. **Switch graphics acceleration off and on again** (this fixed it for us):
   Settings → System → **"Use graphics acceleration when available"** → off → **Relaunch** → on → **Relaunch**.
3. **Still not working?** Close *all* windows of the browser and open it again (after several 3D crashes the
   browser can block 3D for a site until it restarts).
4. **Look at the browser's own pages:**

   | | Graphics acceleration | 3D status (WebGL should say "Hardware accelerated") | If your graphics card is refused |
   | :--- | :--- | :--- | :--- |
   | **Chrome** | `chrome://settings/system` | `chrome://gpu` | `chrome://flags/#ignore-gpu-blocklist` → Enabled |
   | **Edge** | `edge://settings/system` | `edge://gpu` | `edge://flags/#ignore-gpu-blocklist` → Enabled |
   | **Brave** | `brave://settings/system` | `brave://gpu` | `brave://flags/#ignore-gpu-blocklist` → Enabled |

   The last column ("Override software rendering list") is only for when the 3D status page says WebGL is
   disabled. Relaunch after changing it.
5. **`chrome://gpu` is blocked / "Managed by your organization"** in the browser menu: a school or work
   administrator controls this browser and may have switched 3D off. Use another browser, or a personal
   browser profile, for 3D.
6. **Brave only:** if the 3D view stays blank, click the **Shields** (lion) icon and set *Block fingerprinting*
   to *Standard* (or off) for the TeXidian site.

### Google Drive: "no edit access" when saving a notes file

Google lets TeXidian change only the files it made, or files you pick once in Google's own window (so it never
touches the rest of your Drive). A notes file you uploaded to Drive yourself can be opened but not saved until then:
TeXidian asks — **Allow editing (pick it once)** (pick that file in Google's window) or **Save as a new file**
(TeXidian makes `Name (TeXidian).json` beside it; the original stays as it was).

### Brave: "Select a folder on this computer" does nothing

Brave switches off folder access (the File System Access API) by default:
`brave://flags/#file-system-access-api` → **Enabled** → **Relaunch**. (The Connect menu shows this too.)

## Notes written by an AI

Ask any AI to write a note as JSON in [this format](TeXidian_API/NOTE_JSON_FORMAT.md) (it has a ready prompt to give
it, and a [full example](TeXidian_API/example-note.json)), or as Markdown. Copy its answer, then in TeXidian press
**+** (New note) → **Paste**.

## Google Drive

On the live site: **Connect → Connect to Google Drive**, then sign in with your Google account.
Your files go into a **TeXidian** folder in **your own** Drive. Your **notes** can come from any folder of their own (on the computer or in Drive): Connect → **Notes** →
choose the folder, then the notes file (several notes files can live side by side). TeXidian can see only the files it
creates there, never the rest of your Drive.

- **A downloaded TeXidian.html** (opened as a file) can't sign in to Google — Google allows sign-in only
  from web addresses. Connect → Connect to Google Drive shows the two ways: open the live site, or host
  the file on your computer (the box shows the exact commands for Windows, macOS or Linux, with the
  file's folder filled in). On Windows, Python is needed (`py --version`; install with
  `winget install Python.Python.3.12`).
- **On your own computer (localhost) or your own website**, Google needs keys made for that address:
  see *Host it yourself* below.

## Host it yourself

TeXidian is plain files: copy the repository and serve it from any web address (GitHub Pages, your own
server, or your computer with `python3 -m http.server 8765`).

Google Drive on your own copy needs **your own** Google keys (the live site's keys work only on its
address):

1. Follow the steps in [`Gdrive/README.md`](Gdrive/README.md), using **your** address
   (e.g. `https://you.github.io` or `http://localhost:8765`) as the Authorized JavaScript origin.
2. In TeXidian: **Connect → Connect to Google Drive** opens the **Google keys** box: paste the Client ID,
   API key and project number (the **?** in its corner shows the same steps with direct links).
   They stay in your browser only. Change them later with the ⚙ next to Google Drive.
   Never paste the "Client secret": a web page must not have one.

Or put them in `Gdrive/drive_config.js` (`DRIVE_SITE_KEYS`, with your address in `origins`) so that
everyone using your copy just signs in.

## How it is built

- Plain HTML, CSS and JavaScript. No frameworks, no build step, no npm.
- Hosted for free on GitHub Pages from the `main` branch.

## For developers

Run it locally (needed because the code uses JavaScript modules):

```bash
python3 -m http.server 8765
```

Then open `http://localhost:8765/`.

Project notes, rules and the build plan are in [`.claude/`](.claude/).

## License

MIT — TeXidian's own code. The open-source projects it includes keep their own licences: see [ACKNOWLEDGEMENTS.md](ACKNOWLEDGEMENTS.md).
