// Nach `vite build` rennen wir das hier:
// dist/index.html  ->  dist/viewer.template.html
// So weiss das PS-Skript klar, dass dies das Template (mit __DATA__-Token) ist.
import { renameSync, existsSync } from "node:fs";
import { join } from "node:path";

const distDir = join(process.cwd(), "dist");
const src = join(distDir, "index.html");
const dst = join(distDir, "viewer.template.html");

if (!existsSync(src)) {
  console.error(`[rename-template] ${src} fehlt - vite build hat nichts produziert.`);
  process.exit(1);
}

if (existsSync(dst)) {
  // overwrite
  renameSync(dst, dst + ".old");
}

renameSync(src, dst);
console.log(`[rename-template] ${src} -> ${dst}`);
