# Gdrive — Google Drive for TeXidian

TeXidian can keep its 4 files (Notes, Bookmarks, Library, Customization) in a **TeXidian** folder in
Google Drive, the same way as in a folder on your computer: **Connect → Connect to Google Drive**.

## Who sees what

- Each person signs in with **their own** Google account and sees **only their own** Drive.
- TeXidian asks for the `drive.file` permission only: it sees **only the files it creates** (or that
  you open with it), never the rest of anyone's Drive.
- The Client ID and API key in `drive_config.js` are **not secret** (every "Sign in with Google" site
  has them in its page). They open nothing by themselves, and Google refuses them on any address you
  did not list.
- Never share your **Google Cloud login**: it is the only thing that can change these keys.

## One-time setup for the site (the site's owner, about 10 minutes)

1. Open **console.cloud.google.com** and **create a project** (e.g. "TeXidian").
2. **APIs & Services → Library**: turn on **Google Drive API** and **Google Picker API**.
3. **Google Auth Platform** (OAuth consent screen) → **Get started**: app name "TeXidian", audience
   **External**, a support / contact email.
   Google shows this email to everyone who signs in: use a separate email if you don't want yours shown.
4. **Data access → Add or remove scopes**: add `https://www.googleapis.com/auth/drive.file` only.
   Then **Audience → Publish app** (`drive.file` needs no review by Google; while "Testing", only the
   test users you list can sign in).
5. **Clients → Create client → Web application → Authorized JavaScript origins**:
   `https://amiya-das-2004.github.io` (nothing else; no redirect address). Copy the **Client ID**.
6. **APIs & Services → Credentials → Create credentials → API key**, then edit it:
   **Website restrictions** → `https://amiya-das-2004.github.io/*`, **API restrictions** → only
   **Google Picker API**. Copy the key.
7. **Project number**: **IAM & Admin → Settings**.
8. Put the three values in `Gdrive/drive_config.js` (`DRIVE_SITE_KEYS`) and publish. From then on,
   everyone on the site just signs in.

**Testing on your own computer** (`http://localhost:8765`): make a **second** Client ID with that
origin, and paste it in TeXidian (**Connect → Connect to Google Drive** → the Google keys box; later the ⚙
next to Google Drive). It stays in your browser and never goes into the code.

The same steps are inside TeXidian: the **?** in the corner of the Google keys box, with direct links
and the page's own address filled in.

## What people see

| Where TeXidian is open | Connect → Connect to Google Drive |
| :--- | :--- |
| The live site (`DRIVE_SITE_KEYS` filled in) | Google's sign-in, straight away (no box) |
| localhost / another website | the **Google keys** box (Client ID, API key, project number; **?** = the guide) |
| A downloaded file (`file://`) | **File offline**: go to the site, or host locally (commands for the computer) |

Never paste the **Client secret** anywhere: a web page must not have one.

## Folders (Connect menu)

- **Files folder** (the 4 JSON files): a folder on the computer (**Connect locally**) or in Drive
  (**Connect to Google Drive** → choose a folder in your Drive, or create a TeXidian folder; next time the same folder comes back).
- **Document folder** (PDFs, documents — saved in Library.json) and **Access folder** (images and files
  for Claude — saved in Customization.json): each can have a computer folder AND a Drive folder; optional.
- **Connect old files**: from the computer or from Drive (pick the .json files in Google's window).

### What TeXidian can see in Drive

| | Everyone (`drive.file`) | With **Full folder search** (`drive.readonly`) |
| :--- | :--- | :--- |
| Files TeXidian / Claude create | ✅ | ✅ |
| Files already in a chosen folder | after **Add existing files** (pick them once) | ✅ all |

**Full folder search** is asked for only when someone presses it (Connect document / access folder).
For it, the Cloud project's **Data access** also lists `…/auth/drive.readonly` — a "restricted" permission:
without Google's verification, at most 100 people can ever turn it on, and they see Google's "unverified
app" screen (Advanced → Go to TeXidian). If Google refuses, TeXidian stays without it.

## Files

| File | Job |
| :--- | :--- |
| `drive_config.js` | The site's keys (only on its own address) and "Use my own Client ID" (this browser) |
| `drive_auth.js` | Google sign-in (Google Identity Services), the access token (~1 hour per tab) |
| `drive_files.js` | The Drive REST calls: list, read, write, create files and folders |
| `drive_folder.js` | A Drive folder that works like a computer folder for the storage code |
| `drive_picker.js` | Google's folder window ("Use another Google Drive folder") |
| `drive_connect.js` | Connect to Google Drive: sign in, find / make the TeXidian folder, use it |
| `drive_full_search.js` | Full folder search: the extra permission, asked only on a click; detects a refusal |
| `drive_setup_help.js` | The Google keys box (3 inputs + ?) and the step-by-step guide with links |
