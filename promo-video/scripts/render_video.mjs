import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

function findBrowser(dir) {
  if (!fs.existsSync(dir)) return undefined;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findBrowser(full);
      if (found) return found;
    } else if (entry.name === "chrome-headless-shell.exe") {
      return full;
    }
  }
  return undefined;
}

const browserExecutable = findBrowser(
  path.join(rootDir, "node_modules", ".remotion")
);
const concurrency = Math.max(2, Math.min(8, Math.floor(os.cpus().length * 0.75)));
const outputLocation = path.join(rootDir, "out", "kemvodnik-predstavitev-sl.mp4");

console.log(`Bundling KemVodnikPromo (concurrency=${concurrency})...`);
const bundled = await bundle({
  entryPoint: path.join(rootDir, "src", "index.ts"),
  publicDir: path.join(rootDir, "public"),
});

const comp = await selectComposition({
  serveUrl: bundled,
  id: "KemVodnikPromo",
  browserExecutable,
});

console.log(
  `Rendering ${comp.width}x${comp.height} @ ${comp.fps}fps (${comp.durationInFrames} frames)...`
);
let lastPct = -1;
await renderMedia({
  composition: comp,
  serveUrl: bundled,
  codec: "h264",
  audioCodec: "aac",
  audioBitrate: "192k",
  crf: 18,
  pixelFormat: "yuv420p",
  imageFormat: "jpeg",
  jpegQuality: 92,
  concurrency,
  outputLocation,
  browserExecutable,
  onProgress: ({ progress, renderedFrames, encodedFrames }) => {
    const pct = Math.floor(progress * 100);
    if (pct >= lastPct + 10 || pct === 100) {
      lastPct = pct;
      console.log(
        `Progress: ${pct}% (rendered=${renderedFrames}/${comp.durationInFrames}, encoded=${encodedFrames})`
      );
    }
  },
});

const stat = fs.statSync(outputLocation);
console.log(
  `DONE! Wrote ${outputLocation} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`
);
