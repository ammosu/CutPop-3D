# AAC-LC fallback

The HTML embeds the unmodified AAC-LC WebAssembly module from @audio/encode-aac 1.3.0. FFmpeg 7.1.5 is LGPL-2.1-or-later, with the license in LICENSE.ffmpeg. The adapter and build files in this directory come from [audiojs/encode](https://github.com/audiojs/encode/tree/ec691796d760d1f5481d0a7499ff42b75c3e7fc0/packages/encode-aac). Only the FFmpeg AAC-LC module is bundled.

To modify and relink, run npm ci from the project root. Download [FFmpeg source](https://github.com/ammosu/CutPop-3D/releases/download/v2.0.1/FFmpeg-3978a28.tar.gz) ([upstream commit](https://github.com/FFmpeg/FFmpeg/tree/3978a28d5bdded4ce7eff2535c920326b5c8f2fc)) and extract it. With Emscripten, Bash and make available, run the following from the project root.

    FFMPEG=/absolute/path/to/extracted/FFmpeg bash aac-source/build.sh
    cp aac-source/src/aac.wasm.js node_modules/@audio/encode-aac/src/aac.wasm.js
    npm run build

Run node aac-test.cjs with Chrome, ffprobe and ffmpeg installed to check native, unsupported and missing AudioEncoder cases.
