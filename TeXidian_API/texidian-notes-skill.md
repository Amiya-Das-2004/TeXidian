---
name: "texidian-notes"
description: "Read, search, add, edit, move or delete notes and blocks (text, headings, equations, code, tables, callouts, images, videos / GIFs, TikZ, SVG, Mermaid, Desmos graphs, 3D, columns), add Markdown, cite papers from the library and edit macros in the TeXidian notes app open in Chrome, using very few tokens."
---

# TeXidian notes — cheap reading and editing

TeXidian is a notes app in the browser, usually open at **https://amiya-das-2004.github.io/TeXidian/**
(sometimes `http://localhost:8765/` or a saved `TeXidian.html`). The notes are loaded into a global
in-memory object, `NotesState`. They are kept in **Notes.json**, in the folder the user connected
(on the computer or in Google Drive); the user writes it with the app's own **Save** button.

## Why this way (token cost)

- Never read the page with `read_page` or `get_page_text`, never dump `NotesState`, never read the HTML or
  `Notes.json`: they are huge (pictures are stored inside as base64 in `NotesState.assets`).
- Instead, run small JavaScript calls in the tab (`javascript_tool`, action `javascript_exec`) that do the
  work in the page and return a few lines. Rough costs: list notes ~500 tokens, outline a note ~300–800,
  one edit ~400–800. A screenshot is ~1,500: take one only to see how something rendered.
- Edits change the app's memory. The screen updates at once and the Save button shows an unsaved count.
  Never click Save: saving is the user's choice. Unsaved edits are lost if the page reloads.
- Batch several calls with `browser_batch` when you know the next steps.
- The app's own API is `window.TeXidianAPI` (**version 9**, December 2026; documented in the app's
  repository: `TeXidian_API/README.md`). The helper below uses it. If `TeXidianAPI.version` is above 9,
  list `Object.keys(TeXidianAPI)` first: new functions may exist. If it is below 9 (an old copy of the
  app), some commands below (Desmos / video blocks, fold lines; below 8 also Markdown, library, macros, suggestions)
  are missing: tell the user to reload.
- Which note is open (~150 tokens):
  `const h=decodeURIComponent(location.hash);(NotesState.notes.find(x=>h.includes(x.id))||{title:'none'}).title`

## Step 1 — load the helper (once per page load)

Check with `typeof __T`. If it's `"undefined"` (fresh page or after a reload), send this exactly as one
`javascript_exec` call. It returns `helper ready`; don't re-send it while `__T` exists.

```js
window.__T=(()=>{const S=()=>NotesState,A=TeXidianAPI;
const N=q=>{const ns=S().notes,l=String(q).toLowerCase();return ns.find(n=>n.id===q)||ns.find(n=>n.title.toLowerCase()===l)||ns.find(n=>n.title.toLowerCase().includes(l))||(()=>{throw Error('no note: '+q)})()};
const F={heading:'title',text:'content',equation:'tex',code:'code',table:'content',image:'caption',tikz:'code',svg:'code',mermaid:'code',three:'code',desmos:'caption',media:'caption'};
const tx=b=>b.type==='block'?`${b.env}${b.title?' ('+b.title+')':''} [${(b.members||[]).length} inside${b.foldAt?', fold line':''}]`:b.type==='desmos'?`Desmos ${b.tool||'graphing'}${b.caption?': '+b.caption:''}`:b.type==='media'?`${b.name||'video'}${b.caption?': '+b.caption:''}`:b.type==='columns'?`Columns [${(b.members||[]).length}]`:b.type==='code'?`[${b.language}] ${b.code}`:String(b[F[b.type]]??'');
const cut=(s,k)=>{s=String(s||'').replace(/\s+/g,' ');return s.length>k?s.slice(0,k)+'…':s};
const hold=n=>{const m={};n.blocks.forEach((b,i)=>(b.members||[]).forEach(id=>m[id]=(b.type==='columns'?'columns ':'callout ')+i));return m};
const ok=()=>'ok, unsaved='+A.unsavedChanges();
const B=(q,i)=>{const n=N(q),p=String(i).split('.'),b=n.blocks[+p[0]];if(!b)throw Error('no block '+i);const r=p[1]!=null?n.blocks.find(x=>x.id===(b.members||[])[+p[1]]):b;if(!r)throw Error('no block '+i);return r};
const lv=v=>(v&&typeof v.level==='number'?{...v,level:'h'+v.level}:v);
return{
list:()=>S().notes.map(n=>`${n.title} | ${n.folder} | ${n.blocks.length}b`).join('\n'),
outline:(q,k=50)=>{const n=N(q),h=hold(n);return n.blocks.map((b,i)=>`${i} ${b.type}${b.level?' '+b.level:''}${h[b.id]!=null?' (in '+h[b.id]+')':''}: ${cut(tx(b),k)}`).join('\n')},
read:(q,i=0,j)=>N(q).blocks.slice(i,(j??i)+1).map((b,x)=>`[${i+x} ${b.type}] ${tx(b)}`).join('\n'),
raw:(q,i)=>{const b=B(q,i);return JSON.stringify(b.type==='image'?{...b,url:cut(b.url,30)}:b.type==='desmos'?{...b,state:b.state?'(Desmos state)':null}:b)},
find:(s,k=60)=>{const l=s.toLowerCase(),r=[];for(const n of S().notes){if(n.title.toLowerCase().includes(l))r.push(`${n.title} | title`);if((n.tags||[]).some(t=>String(t).toLowerCase().includes(l)))r.push(`${n.title} | tag`);n.blocks.forEach((b,i)=>{const t=tx(b),p=t.toLowerCase().indexOf(l);if(p>=0)r.push(`${n.title} | ${i} | ${cut(t.slice(Math.max(0,p-20)),k)}`)})}return r.join('\n')||'none'},
set:(q,i,v)=>{const n=N(q),b=B(q,i);A.updateBlock(n.id,b.id,typeof v==='string'?{[F[b.type]||'content']:v}:lv(v));return ok()},
replace:(q,i,a,c)=>{const n=N(q),b=B(q,i),f=F[b.type]||'content';if(!String(b[f]).includes(a))return 'text not found';A.updateBlock(n.id,b.id,{[f]:String(b[f]).replace(a,c)});return ok()},
add:(q,x,at)=>{const n=N(q),o=typeof x==='string'?{type:'text',content:x}:lv(x),{type='text',...opts}=o;const r=A.addBlock(n.id,type,opts,at??'end');return ok()+' id='+r.ids[0]},
put:(q,c,is)=>{const n=N(q);A.addToCallout(n.id,B(q,c).id,is.map(i=>B(q,i).id));return ok()},
fold:(q,c,i,shut)=>{const n=N(q);A.setCalloutFold(n.id,B(q,c).id,i==null?null:B(q,i).id,shut==null?{}:{collapsed:shut});return ok()},
out:(q,c,i)=>{const n=N(q),cb=B(q,c),id=B(q,i).id;A.setCalloutBlocks(n.id,cb.id,(cb.members||[]).filter(x=>x!==id));return ok()},
del:(q,i)=>{const n=N(q);A.removeBlock(n.id,B(q,i).id);return ok()},
move:(q,i,j)=>{const n=N(q);A.moveBlock(n.id,B(q,i).id,j);return ok()},
md:(q,text,at)=>{const n=N(q),r=A.addMarkdown(n.id,text,at??'end');return ok()+' blocks='+r.ids.length},
cols:(q,c,is)=>{const n=N(q);A.setColumnsBlocks(n.id,B(q,c).id,is.map(i=>B(q,i).id));return ok()},
mdNote:(text,folder='')=>{const r=A.addNoteFromText(text,{folder});return ok()+' note='+r.title+' blocks='+r.blocks},
papers:(s='',k=20)=>A.listPapers(s).slice(0,k).map(p=>`${p.key} | ${cut(p.author,30)} | ${p.year} | ${cut(p.title,60)}${p.group?' | '+p.group:''}`).join('\n')||'no papers',
bib:(text,group='')=>{const r=A.addBibtex(text,{group});return `added=${r.added} skipped=${r.skipped} keys=${r.keys.join(',')}`},
citeStyle:(q,style,refs)=>JSON.stringify(A.setNoteCitations(N(q).id,{style,references:refs})),
macros:()=>A.getMacros().equation,
macro:(line,kind='equation')=>{const r=A.addMacro(line,kind);return typeof r==='string'?r:ok()},
sug:(kind,s='',q,k=12)=>A.suggest(kind,s,q==null?null:N(q).id).slice(0,k).map(x=>`${x.put}${x.hint?' | '+cut(x.hint,50):''}`).join('\n')||'none',
tags:q=>{const t=A.noteTags(N(q).id);return `figures: ${t.figures.join(', ')||'-'}\nequations: ${t.equations.join(', ')||'-'}\ntables: ${t.tables.join(', ')||'-'}`},
note:(title,folder='General',tags=[])=>{A.addNote({title,folder,tags});return ok()},
props:(q,p)=>{Object.assign(N(q),p);SaveNotesState();initNotesApp();return ok()},
delNote:q=>{const n=N(q);S().notes.splice(S().notes.indexOf(n),1);SaveNotesState();return ok()},
imgs:async(k=10)=>(await A.listInboxImages()).slice(0,k).map(f=>`${f.name} | ${f.where}${f.size?' | '+Math.round(f.size/1024)+'KB':''}`).join('\n')||'no images',
img:async(q,f,o={})=>{await A.addImageFromInbox(N(q).id,f,o);return ok()},
vid:async(q,f,o={})=>{const r=await A.addMediaFromAccess(N(q).id,f,o);return ok()+' kept '+r.kept},
clip:async(q,o={})=>{await A.addImageFromClipboard(N(q).id,o);return ok()}
}})();'helper ready'
```

## Step 2 — commands

`q` picks a note by id, exact title, or part of the title (case-insensitive; the first match wins, so use
a distinctive part). Block numbers come from `outline` and start at 0. A block inside a callout can also be
addressed as `'7.1'` = the 2nd block inside the callout at index 7.

| Command | What it does |
|---|---|
| `__T.list()` | every note: title, folder, number of blocks |
| `__T.outline(q)` | numbered blocks with type and a 50-char preview (`outline(q,120)` for more); blocks inside a callout say `(in callout 7)` |
| `__T.read(q, 3, 5)` | full text of blocks 3–5 (`read(q,3)` = one block) |
| `__T.raw(q, i)` | all fields of one block as JSON (picture data cut short) |
| `__T.find('word')` | search titles, tags and block text → note, block number, snippet |
| `__T.set(q, i, 'text')` | replace the main text of a block (field table below) |
| `__T.set(q, i, {language:'python'})` | change any fields of a block |
| `__T.replace(q, i, 'old', 'new')` | change part of a block's main text: the cheapest small fix |
| `__T.add(q, x, at)` | insert a block at index `at` (default: end); `x` = a string (paragraph) or an object, see below. Returns its id |
| `__T.put(q, c, [i, j])` | put blocks `i`, `j` inside the callout at `c` (they move right after it; what's inside stays) |
| `__T.out(q, c, i)` | take block `i` out of the callout at `c` (it stays in the note, after the callout) |
| `__T.fold(q, c, i, true)` | fold line in the callout at `c` before its block `i` (e.g. `'7.1'`): folded, the blocks above stay visible (a question), the rest hide (the answer); `true` = start folded; `i` = `null` removes the line |
| `__T.del(q, i)` | delete a block (deleting a callout keeps the blocks that were inside, as normal blocks) |
| `__T.move(q, i, j)` | move a block to index `j` (a callout / Columns block brings its blocks) |
| `__T.md(q, markdown, at)` | add Markdown / LaTeX as blocks (headings, `> [!note]` callouts, `$$` maths, ``` code, ```mermaid, tables) — the cheapest way to add a lot |
| `__T.cols(q, c, [i, j])` | put blocks `i`, `j` side by side in the Columns block at `c` |
| `__T.mdNote(markdown, 'Folder')` | a whole new note from Markdown (a first `# Title` line becomes its title) or from JSON |
| `__T.papers('word')` | the library's papers (key, authors, year, title, group); all when empty |
| `__T.bib('@article{key, …}', 'Group')` | add BibTeX entries to the library |
| `__T.citeStyle(q, 'authoryear', {heading:'References'})` | a note's citation style (`numeric`, `authoryear`, `authortitle`) and References list |
| `__T.tags(q)` | the tags a note uses (figures, equations, tables) — for `$\fig{…}$`, `$\eq{…}$`, `$\table{…}$` |
| `__T.sug('notes', 'wav')` | suggestions as the app shows them: `'notes'` (for `[[…]]`), `'papers'` (`\cite`), `'fig'` / `'eq'` / `'table'` / `'tags'` (add a note as 3rd argument; default the open note), `'links'` (bookmarks + links in notes, for `[text](…)`). Each line starts with the exact text to write |
| `__T.macros()` · `__T.macro('\\newcommand{\\R}{\\mathbb{R}}')` | the maths macros (all notes) · add one (`macro(line,'tikz')` for a TikZ line) |
| `__T.note('Title','Folder',['tag'])` | new empty note (folder defaults to General) |
| `__T.props(q, {title, folder, tags, description})` | change a note's details |
| `__T.delNote(q)` | delete a whole note: ask the user first |
| `await __T.imgs(5)` | 5 images of the user's access folder (name, computer / drive, size) |
| `await __T.img(q, 'file.png', {caption, width, tag, at})` | add an image from that folder; `width` = 10–100 %, `tag` = label for `$\fig{tag}$`, `at` = position |
| `await __T.clip(q, {caption, width, at})` | add the image currently on the clipboard |
| `await __T.vid(q, 'clip.mp4', {caption, width, loop, at})` | add a video / GIF from the access folder (up to 10 MB kept in the notes file, bigger played from the folder) |

## Block types for `add`

| Type | Object to pass | Main text field |
|---|---|---|
| paragraph | `'Some text with $x^2$ and **bold**'` | `content` |
| heading | `{type:'heading', title:'Results', level:2}` (1–6) | `title` |
| equation (display) | `{type:'equation', tex:'\\nabla\\cdot\\sigma=0', numbered:true, tag:'eq-balance'}` (numbered / tag optional) | `tex` |
| code | `{type:'code', language:'julia', code:'...', title:''}` | `code` |
| table | `{type:'table', content:'| A | B |\n| :--- | :---: |\n| 1 | $x$ |'}` (Markdown or LaTeX `\begin{tabular}…`; `numbered:true`, `tag` optional; caption: `\caption{…}` inside LaTeX) | `content` |
| TikZ | `{type:'tikz', code:'\\begin{tikzpicture}…\\end{tikzpicture}', caption:'', tag:'fig-x'}` (drawn by the app on the website; `\\usetikzlibrary` lines may go above) | `code` |
| SVG | `{type:'svg', code:'<svg …>…</svg>', width:60}` | `code` |
| Mermaid | `{type:'mermaid', code:'flowchart LR\n  A --> B'}` (drawn by the app) | `code` |
| 3D view | `{type:'three', code:'scene.add(…)', height:400}` (three.js: quick code gets THREE, scene, camera, controls, lights; or a whole page starting with `<`) | `code` |
| Desmos graph | `{type:'desmos', expressions:['y=x^2','y=2x'], caption:'Parabola'}` (`tool`: `graphing` default, `3d`, `geometry`, `scientific`, `fourfunction`; drawn by Desmos with the user's own key when the note opens; `link:'https://www.desmos.com/calculator/…'` shows a shared graph instead) | `caption` |
| Video / GIF | use `__T.vid` for a file in the access folder; a web video: `{type:'media', src:'https://…/clip.mp4', caption:''}` | `caption` |
| columns | `{type:'columns'}`, then `__T.cols(q, c, [i, j])` | (blocks side by side) |
| callout | `{type:'block', env:'Definition', title:'Couple stress', content:'...'}` (env: a name from `TeXidianAPI.calloutTypes()` — Theorem, Lemma, Corollary, Proposition, Definition, Example, Remark, Note, Proof, Tip, Warning, Important, Info, or the user's own). Its `content` becomes a text block inside it | (blocks inside) |

**Callouts hold blocks.** A callout has no text of its own: it lists the ids of the blocks inside in
`members`, and those blocks are normal blocks kept right after it in the note. To make a callout with an
equation inside: `__T.add(q,{type:'block',env:'Theorem',title:'Gauss',content:'For any closed surface:'})`,
then `__T.add(q,{type:'equation',tex:'...'},at)` and `__T.put(q, calloutIndex, [eqIndex])`. Headings and callouts
can't go inside a callout. With a title, the callout shows only the title (no "Theorem 1").
**Question / answer callouts:** put the question block and the answer blocks inside, then `__T.fold(q, c, '<c>.1', true)`:
folded, only the question shows; the header's arrow shows the answer.

Not in the API: PDF export (the user clicks Export as PDF), linking PDFs to papers, callout styles. Saying how is fine.

**Citations.** Cite a library paper inside maths: `$\cite{key}$` (several: `$\cite{a, b}$`; keys from `__T.papers()`; in JS strings write `\\cite`).
The note's References list follows by itself. A key that isn't in the library shows as [?]: add the paper with `__T.bib` first.

**Desmos graphs** need the user's own free Desmos key (they add it in the block: never ask for it, never write it anywhere).
Equations given in `expressions` are drawn the first time the note is open for editing with a key.

**Pictures that need drawing** (TikZ, Mermaid) are drawn by the app when the note is open on the website; a saved
TeXidian.html shows only pictures drawn before. Check one with a screenshot only if the user asks.

References in text (inside `$…$`): `$\fig{tag}$` → "Fig. 1", `$\eq{tag}$` → "Eq. 2" (`$\eqref{tag}$` → "(2)"),
`$\table{tag}$` → "Table 1"; `[[Note title]]` links to another note; `[text](https://…)` is a web link.
**Write exact names:** check tags with `__T.tags(q)`, note titles with `__T.sug('notes','part')`, paper keys with
`__T.papers('word')` and links with `__T.sug('links','word')` — a wrong name shows as [?] or a grey link.
(The user gets the same suggestions while typing `[[`, `\cite{`, `\fig{`, `](` in the app.)

## Images

The user connects an **access folder** once: Connect (header) → **Connect access folder** → on the computer
and / or in Google Drive. Then `__T.imgs()` shows file names and `__T.img()` adds one (~200–300 tokens; the
app shrinks big images itself). "Add my latest screenshot" → the first name from `imgs(1)`. If `img` fails
with "No access folder is connected", tell the user how to connect it; a computer folder may need **Allow**
after a browser restart (same place), and a Drive folder needs the user signed in to Google in that tab.
`__T.clip` fails with "No picture on the clipboard" when nothing is copied. Never paste base64 yourself
(`addImageFromDataUrl`): a screenshot costs ~100,000 tokens that way. To change an image's caption or size:
`__T.set(q, i, {caption:'...', width:60})`.

All edits change memory only and count as unsaved: they reach Notes.json when the user clicks Save.

Inside text, keep the user's style: `$...$` for inline maths and LaTeX commands as they write them.
In JS strings, backslashes must be doubled (`'\\sigma'`).

## Working method

1. Find before reading: `list` → `outline` or `find` → `read` only the blocks you need.
   To add a lot of content, write it as Markdown and use `md` (one call) rather than many `add` calls.
2. For small fixes use `replace`, so you send less text.
3. Write content plainly, in the user's own style. Don't add technical claims they didn't give you.
4. Each edit returns `ok, unsaved=N`. Tell the user in a line what changed, and that it's kept only when they click Save.
5. Before deleting a note or several blocks, confirm with the user.

## If something fails

- `no note: …` → run `__T.list()` and use a clearer part of the title.
- `[BLOCKED: Cookie/query string data]` instead of a result → Chrome's filter hid an answer containing `=`,
  `?`, `&` or a URL. The edit itself still happened. Re-run only the read part with `.replace(/[?&=]/g,'~')`
  at the end, or return less.
- `NotesState is not defined` / `TeXidianAPI is not defined` → the TeXidian tab isn't active, or the page is
  still loading.
- `TeXidianAPI.<name> is not a function` → the app changed. Run `Object.keys(TeXidianAPI)` and
  `TeXidianAPI.version`, use the new name if one obviously matches, and tell the user the skill needs an update.
- `Unknown block type …` → use one of `TeXidianAPI.blockTypes()`.
- Every page tool fails on a saved `TeXidian.html` → turn on "Allow access to file URLs" for the Claude
  extension (`chrome://extensions` → Claude → Details).
