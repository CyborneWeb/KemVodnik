import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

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

const bundled = await bundle({
  entryPoint: path.join(rootDir, "src", "index.ts"),
  publicDir: path.join(rootDir, "public"),
});

const comp = await selectComposition({
  serveUrl: bundled,
  id: "KemVodnikPromo",
  browserExecutable,
});

const samples = [
  { name: "01_intro", frame: 100 },
  { name: "02_search", frame: 610 },
  { name: "04_protection_actions", frame: 1200 },
  { name: "05_zones_map", frame: 1680 },
  { name: "06_tools", frame: 2010 },
  { name: "07_themes_wipe", frame: 2320 },
  { name: "08_outro", frame: 2640 },
];

for (const s of samples) {
  const out = path.join(rootDir, "out", `preview_${s.name}.jpg`);
  await renderStill({
    composition: comp,
    serveUrl: bundled,
    output: out,
    frame: s.frame,
    imageFormat: "jpeg",
    browserExecutable,
  });
  console.log(`Rendered ${s.name} (frame ${s.frame})`);
}
