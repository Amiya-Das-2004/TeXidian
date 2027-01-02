// slide_templates.js — slide deck templates (owner, 2027-01-02; plan.md Slides step 2).
// A deck's look lives in its TITLE PAGE's code: the lines \slidecolors \titlestyle \footerstyle \header \footer
// \titlegraphic \sectionpages. A template keeps exactly those lines, the pictures they name (logos, as data) and the
// slide shape. Templates are kept in Customization.json → "slideTemplates": [{ name, aspect, look, files, saved }].
// A deck never needs a template: using one COPIES its look into the deck (the deck keeps its own copy).
// Website: saving / using templates needs the Customization file connected (the usual box); the single-file
// TeXidian.html keeps them inside itself, with no box (owner's rule).
// lookLines(code) · listSlideTemplates() · saveSlideTemplate(deck, name) · applySlideTemplate(deck, tpl) · removeSlideTemplate(name)

import { getCustomization, setCustomization } from '../src/Customization/customization_store.js';
import { putImage, imageData } from '../Notes/Image_Store/image_store.js';
import { deckSlides } from './slides_data.js';

const TPL_KEY = 'slideTemplates';
const TPL_LOOK = /^\s*\\(slidecolors|slidecolours|titlestyle|footerstyle|header|footer|titlegraphic|sectionpages)(?![A-Za-z])/;

// The look lines of a title page's code (in order)
export function lookLines(code) {
  return String(code || '').split('\n').filter(l => TPL_LOOK.test(l));
}

// The file names those lines use: \titlegraphic{…}, logo=…, logoright=…
function tplFilesNamed(lines) {
  const names = new Set();
  lines.forEach((l) => {
    const tg = /^\s*\\titlegraphic(?:\[[^\]]*\])?\{([^}]*)\}/.exec(l);
    if (tg) names.add(tg[1].trim());
    (l.match(/\blogo(?:right)?\s*=\s*([^,\]\s]+)/g) || []).forEach(m => names.add(m.split('=')[1].trim()));
  });
  return [...names].filter(Boolean);
}

function tplTitlePage(deck) {
  return deckSlides(deck).find(s => s.layout === 'title') || deckSlides(deck)[0];
}

export function listSlideTemplates() {
  const list = getCustomization(TPL_KEY, []);
  return Array.isArray(list) ? list.filter(t => t && t.name) : [];
}

// This deck's look → a template called `name` (replaces one of that name). Returns the template.
export async function saveSlideTemplate(deck, name) {
  const clean = String(name || '').trim();
  if (!clean) throw new Error('Give the template a name.');
  const look = lookLines(tplTitlePage(deck).code);
  if (!look.length) throw new Error('This deck has no look lines yet (\\slidecolors, \\titlestyle, \\footer … in the title page\'s code).');
  const files = {};
  tplFilesNamed(look).forEach((n) => {
    const f = deck.files && deck.files[n];
    const data = f ? imageData(f.url || f.src || '') : '';
    if (data) files[n] = data; // (the logo itself, so any deck can use the template)
  });
  const tpl = { name: clean, aspect: deck.aspect || '16:9', look, files, saved: new Date().toISOString().slice(0, 10) };
  const list = listSlideTemplates().filter(t => t.name.toLowerCase() !== clean.toLowerCase());
  list.push(tpl);
  await setCustomization(TPL_KEY, list);
  return tpl;
}

export async function removeSlideTemplate(name) {
  await setCustomization(TPL_KEY, listSlideTemplates().filter(t => t.name !== name));
}

// A template's look → this deck: its look lines replace the title page's, its pictures join the deck's files
// (a name already used for another picture gets "-2"), the slide shape follows. The title, authors … stay.
export function applySlideTemplate(deck, tpl) {
  if (!tpl) return;
  const page = tplTitlePage(deck);
  const rename = new Map();
  Object.entries(tpl.files || {}).forEach(([n, data]) => {
    let name = n;
    const mine = deck.files[name];
    if (mine && imageData(mine.url || mine.src || '') !== data) {
      const dot = n.lastIndexOf('.');
      let k = 2;
      do { name = dot > 0 ? `${n.slice(0, dot)}-${k}${n.slice(dot)}` : `${n}-${k}`; k++; } while (deck.files[name]);
    }
    if (!deck.files[name]) deck.files[name] = { url: putImage(data), name };
    if (name !== n) rename.set(n, name);
  });
  const lines = (tpl.look || []).map((l) => {
    let out = l;
    rename.forEach((to, from) => { out = out.split(`{${from}}`).join(`{${to}}`).replace(new RegExp(`(logo(?:right)?\\s*=\\s*)${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[,\\]\\s])`, 'g'), `$1${to}`); });
    return out;
  });
  const kept = String(page.code || '').split('\n').filter(l => !TPL_LOOK.test(l) && !/^%\s*Look: template /.test(l));
  while (kept.length && !kept[kept.length - 1].trim()) kept.pop();
  page.code = `${kept.join('\n')}\n\n% Look: template “${tpl.name}”\n${lines.join('\n')}\n`;
  if (tpl.aspect) deck.aspect = tpl.aspect;
}
