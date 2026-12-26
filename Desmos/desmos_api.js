// desmos_api.js — loads Desmos's calculator kit (owner, 2026-12-26) from desmos.com with YOUR key (desmos_key.js),
// once, only when a Desmos block is opened. It needs the internet (Desmos doesn't allow an offline copy on the free
// plan); every block keeps a picture of its graph, so reading, PDF and exports work without it.
// loadDesmos() → Promise of window.Desmos (rejects with a readable message)

import { getDesmosKey, getDesmosVersion } from './desmos_key.js';

let dsLoading = null;
let dsLoadedWith = '';

export function loadDesmos() {
  const key = getDesmosKey();
  if (!key) return Promise.reject(Object.assign(new Error('No Desmos key yet'), { noKey: true }));
  const want = `${getDesmosVersion()}|${key}`;
  if (dsLoading && dsLoadedWith === want) return dsLoading;
  if (window.Desmos && dsLoadedWith && dsLoadedWith !== want) {
    return Promise.reject(new Error('The Desmos key or version changed: reload the page to use the new one.'));
  }
  dsLoadedWith = want;
  dsLoading = new Promise((resolve, reject) => {
    if (location.protocol === 'file:') { reject(new Error('Desmos runs on the website (or a local server), not in a file opened from the computer. The saved picture still shows.')); return; }
    const s = document.createElement('script');
    s.src = `https://www.desmos.com/api/${getDesmosVersion()}/calculator.js?apiKey=${encodeURIComponent(key)}`;
    s.async = true;
    s.onload = () => (window.Desmos ? resolve(window.Desmos) : reject(new Error('Desmos did not start (is the key right?)')));
    s.onerror = () => reject(new Error('Desmos could not be loaded: no internet, desmos.com blocked, or the key / version is not accepted.'));
    document.head.appendChild(s);
  });
  dsLoading.catch(() => { dsLoading = null; dsLoadedWith = ''; });
  return dsLoading;
}
