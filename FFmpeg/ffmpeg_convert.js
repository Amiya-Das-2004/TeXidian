// ffmpeg_convert.js — "Convert to mp4" (owner, 2026-12-28): any video a browser can't play (.avi, .ogv / Theora .ogg,
// .wmv, .flv, .mkv …) → an mp4 (H.264 + AAC) that plays everywhere. FFmpeg runs INSIDE the browser (nothing is
// uploaded), in a background worker, from FFmpeg/lib/ (the ffmpeg.wasm build; GPL — see FFmpeg/NOTICE.md).
// The 35 MB program is downloaded the first time it is used (the browser keeps it after). The single-file
// TeXidian.html loads it from the website (it is too big to put inside every saved file): that needs the internet.
// convertToMp4(fileOrBlob, name, { onProgress(0…1), onStage(text) }) → Promise<File> · stopConversion()

const FF_SITE = 'https://amiya-das-2004.github.io/TeXidian/';
let ffWorker = null;   // the running FFmpeg (kept between conversions)
let ffLoaded = null;   // Promise: FFmpeg is ready
let ffPending = null;  // { resolve, reject, onProgress } of the conversion running now

function ffBase() {
  const local = !window.__TEXIDIAN_STANDALONE__ && /^https?:$/.test(location.protocol);
  return new URL('FFmpeg/lib/', local ? document.baseURI : FF_SITE).href;
}

// the worker's code, made from text (so it also works in the one-file build)
const FF_WORKER_CODE = `
let core = null;
self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'load') {
      importScripts(m.coreURL);
      core = await self.createFFmpegCore({ mainScriptUrlOrBlob: m.coreURL + '#' + btoa(JSON.stringify({ wasmURL: m.wasmURL })),
        locateFile: (p, prefix) => (p.endsWith('.wasm') ? m.wasmURL : prefix + p) });
      core.setLogger(() => {});
      core.setProgress((d) => self.postMessage({ type: 'progress', value: d && typeof d.progress === 'number' ? d.progress : 0 }));
      self.postMessage({ type: 'loaded' });
    } else if (m.type === 'convert') {
      core.FS.writeFile(m.inName, new Uint8Array(m.data));
      let ret;
      try { core.exec(...m.args); ret = core.ret; } finally { core.reset(); }
      let out = null;
      try { out = core.FS.readFile(m.outName); } catch (_) { out = null; }
      try { core.FS.unlink(m.inName); } catch (_) {}
      try { core.FS.unlink(m.outName); } catch (_) {}
      if (!out || !out.length) { self.postMessage({ type: 'error', message: 'FFmpeg could not convert this file (code ' + ret + ').' }); return; }
      self.postMessage({ type: 'done', data: out.buffer }, [out.buffer]);
    }
  } catch (err) {
    self.postMessage({ type: 'error', message: String((err && err.message) || err) });
  }
};`;

function ffStart() {
  if (ffLoaded) return ffLoaded;
  ffLoaded = new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([FF_WORKER_CODE], { type: 'text/javascript' }));
    ffWorker = new Worker(url);
    URL.revokeObjectURL(url);
    ffWorker.onmessage = (e) => {
      const m = e.data || {};
      if (m.type === 'loaded') { resolve(); return; }
      if (m.type === 'progress') { if (ffPending && ffPending.onProgress) ffPending.onProgress(Math.max(0, Math.min(1, m.value))); return; }
      if (m.type === 'done') { const p = ffPending; ffPending = null; if (p) p.resolve(m.data); return; }
      if (m.type === 'error') {
        const p = ffPending; ffPending = null;
        if (p) p.reject(new Error(m.message)); else { reject(new Error(m.message)); ffReset(); }
      }
    };
    ffWorker.onerror = (e) => { const err = new Error((e && e.message) || 'FFmpeg could not start (no internet?).'); if (ffPending) { ffPending.reject(err); ffPending = null; } reject(err); ffReset(); };
    const base = ffBase();
    ffWorker.postMessage({ type: 'load', coreURL: `${base}ffmpeg-core.js`, wasmURL: `${base}ffmpeg-core.wasm` });
  });
  return ffLoaded;
}

function ffReset() {
  if (ffWorker) ffWorker.terminate();
  ffWorker = null;
  ffLoaded = null;
}

// Stop the conversion running now (FFmpeg is closed; the next one starts it again)
export function stopConversion() {
  if (ffPending) { ffPending.reject(Object.assign(new Error('Conversion stopped.'), { stopped: true })); ffPending = null; }
  ffReset();
}

export async function convertToMp4(file, name = 'video', { onProgress = () => {}, onStage = () => {} } = {}) {
  if (ffPending) throw new Error('Another video is being converted: wait for it, or stop it.');
  onStage('Starting the converter (the first time it downloads 35 MB)…');
  await ffStart();
  const ext = (String(name).toLowerCase().match(/\.([a-z0-9]{1,5})$/) || [])[1] || 'video';
  const inName = `in.${ext}`;
  const outName = 'out.mp4';
  const data = await file.arrayBuffer();
  onStage('Converting to mp4…');
  const args = ['-i', inName, '-map', '0:v:0?', '-map', '0:a:0?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p',
    '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', outName];
  const out = await new Promise((resolve, reject) => {
    ffPending = { resolve, reject, onProgress };
    ffWorker.postMessage({ type: 'convert', inName, outName, args, data }, [data]);
  });
  const base = String(name).replace(/\.[^.]+$/, '') || 'video';
  return new File([out], `${base}.mp4`, { type: 'video/mp4' });
}
