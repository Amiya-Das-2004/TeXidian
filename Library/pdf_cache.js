// pdf_cache.js — a copy of each Google Drive paper PDF kept in THIS browser's own storage (IndexedDB), so it opens
// at once and offline after the first download (owner, 2026-12-24; library step 4b; the old app's
// N_PDF_Reader/03_Pdf_Cache.js). The PDF in Drive is never changed; this copy is not in Library.json nor in the
// notes file. Up to PDF_CACHE_LIMIT; past it the copies opened longest ago go first. A copy is replaced when Drive
// has a newer version (pdf_open.js checks in the background). "Clear stored PDFs" (Library ⋯) removes all.
// pdfCacheGet(driveId) → { blob, modifiedTime, name } | null · pdfCachePut(driveId, blob, info) · pdfCacheClear() ·
// pdfCacheUsage() → { count, bytes }

const PDF_CACHE_DB = 'texidian-pdf-cache';
const PDF_CACHE_STORE = 'pdfs';
export const PDF_CACHE_LIMIT = 800 * 1024 * 1024; // 800 MB

let pdfCacheDb = null;

function pdfCacheOpen() {
  if (pdfCacheDb) return pdfCacheDb;
  pdfCacheDb = new Promise((resolve, reject) => {
    const req = indexedDB.open(PDF_CACHE_DB, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(PDF_CACHE_STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { pdfCacheDb = null; reject(req.error); };
  });
  return pdfCacheDb;
}

function pdfCacheTx(mode, fn) {
  return pdfCacheOpen().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction(PDF_CACHE_STORE, mode);
    const store = tx.objectStore(PDF_CACHE_STORE);
    let out;
    Promise.resolve(fn(store, (v) => { out = v; })).catch(reject);
    tx.oncomplete = () => resolve(out);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  }));
}

function pdfReq(r) {
  return new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
}

export async function pdfCacheGet(driveId) {
  try {
    const rec = await pdfCacheTx('readonly', (s, set) => pdfReq(s.get(driveId)).then(set));
    if (!rec) return null;
    pdfCacheTx('readwrite', s => s.put({ ...rec, openedAt: Date.now() }, driveId)).catch(() => {}); // (most recently opened)
    return rec;
  } catch (_) { return null; }
}

async function pdfCacheAll() {
  return pdfCacheTx('readonly', (s, set) => Promise.all([pdfReq(s.getAllKeys()), pdfReq(s.getAll())])
    .then(([keys, vals]) => set(keys.map((k, i) => ({ id: k, ...vals[i] })))));
}

export async function pdfCachePut(driveId, blob, { modifiedTime = '', name = '' } = {}) {
  try {
    await pdfCacheTx('readwrite', s => s.put({ blob, modifiedTime, name, size: blob.size, openedAt: Date.now() }, driveId));
    // keep under the limit: the copies opened longest ago go first
    const all = (await pdfCacheAll()).sort((a, b) => (a.openedAt || 0) - (b.openedAt || 0));
    let total = all.reduce((n, r) => n + (r.size || 0), 0);
    const drop = [];
    for (const r of all) { if (total <= PDF_CACHE_LIMIT || r.id === driveId) continue; drop.push(r.id); total -= r.size || 0; }
    if (drop.length) await pdfCacheTx('readwrite', s => Promise.all(drop.map(id => pdfReq(s.delete(id)))));
  } catch (e) { console.warn('[pdf cache] could not keep a copy:', e); }
}

export async function pdfCacheUsage() {
  try {
    const all = await pdfCacheAll();
    return { count: all.length, bytes: all.reduce((n, r) => n + (r.size || 0), 0) };
  } catch (_) { return { count: 0, bytes: 0 }; }
}

export async function pdfCacheClear() {
  try { await pdfCacheTx('readwrite', s => pdfReq(s.clear())); } catch (_) { /* nothing kept */ }
}
