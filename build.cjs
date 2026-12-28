const fs = require("node:fs");
const js = require("esbuild").buildSync({
  entryPoints: ["main.js"],
  bundle: true,
  loader: { ".pcm": "binary" },
  write: false,
  minify: true,
}).outputFiles[0].text;
const license =
  "AAC-LC fallback: @audio/encode-aac 1.3.0, FFmpeg 7.1.5 (LGPL-2.1-or-later). Source and rebuild instructions: https://github.com/ammosu/CutPop-3D/tree/v2.0.1/aac-source\n" +
  fs.readFileSync("aac-source/LICENSE", "utf8") +
  fs.readFileSync("aac-source/LICENSE.ffmpeg", "utf8") +
  fs.readFileSync("node_modules/three/LICENSE", "utf8") +
  "\n" +
  fs.readFileSync("LICENSE", "utf8") +
  "\nfflate\n" +
  fs.readFileSync("node_modules/fflate/LICENSE", "utf8") +
  "\nmp4-muxer\n" +
  fs.readFileSync("node_modules/mp4-muxer/LICENSE", "utf8");
fs.writeFileSync("THIRD-PARTY.txt", license);
fs.writeFileSync(
  "CutPop.html",
  fs
    .readFileSync("studio.html", "utf8")
    .replace("/*bundle*/", () => "/* CutPop\n" + license + "*/\n" + js),
);
fs.mkdirSync("docs", { recursive: true });
fs.copyFileSync("CutPop.html", "docs/index.html");
fs.writeFileSync("docs/.nojekyll", "");
