# FFmpeg in TeXidian — licence notice

TeXidian's **Convert to mp4** button (Video / GIF block) runs **FFmpeg** inside your browser
(nothing is uploaded). The program is the WebAssembly build made by the **ffmpeg.wasm** project.

| File | What | Licence |
| --- | --- | --- |
| `lib/ffmpeg-core.wasm`, `lib/ffmpeg-core.js` | FFmpeg (with x264 for H.264 / mp4, and its other libraries), `@ffmpeg/core` 0.13.0 (single thread), unmodified | **GPL-2.0-or-later** — full text: `lib/COPYING.GPLv2` (copied from FFmpeg's repository) |
| `lib/LICENSE-ffmpeg.wasm-glue-MIT.txt` | the licence file shipped in the `@ffmpeg/core` package (the ffmpeg.wasm project's own glue) | MIT |
| `ffmpeg_convert.js` | TeXidian's own code that starts FFmpeg and talks to it | MIT (TeXidian's licence) |

FFmpeg runs as a **separate program** in its own background worker: TeXidian only hands it a file and gets the
converted file back. TeXidian's own code stays under the MIT licence.

## Where the source code is (GPL)

- ffmpeg.wasm (build scripts for these exact files): <https://github.com/ffmpegwasm/ffmpeg.wasm> — npm package
  `@ffmpeg/core` version 0.13.0: <https://www.npmjs.com/package/@ffmpeg/core/v/0.13.0>
- FFmpeg: <https://github.com/FFmpeg/FFmpeg> (also <https://ffmpeg.org/download.html>)
- x264: <https://code.videolan.org/videolan/x264>

Note: H.264 (the video format inside most mp4 files) is covered by patents in some countries, separately from
the licence. TeXidian is free and non-commercial; webm is the patent-free alternative.
