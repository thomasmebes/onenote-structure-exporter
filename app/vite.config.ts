import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

// Im Dev-Modus injizieren wir window.__NOTEBOOK_DATA inline aus dem
// Fixture, damit Hot-Reload sofort Daten hat. Production geht ueber
// eine adjacent <basename>.data.js, die das PS-Skript schreibt - der
// document.write-Loader im index.html greift dann.
function injectDevFixture(): Plugin {
  return {
    name: "inject-dev-fixture",
    apply: "serve",
    transformIndexHtml(html) {
      const fixturePath = resolve(__dirname, "public/fixtures/notebook.json");
      if (!existsSync(fixturePath)) {
        console.warn(`[dev] Fixture fehlt: ${fixturePath}`);
        return html;
      }
      const raw = readFileSync(fixturePath, "utf8");
      // Dev: inline-Skript setzt das globale Objekt direkt, document.write
      // ueberspringen wir damit. Das ist NICHT der Production-Pfad.
      const inject = `<script>window.__NOTEBOOK_DATA = ${raw};</script>`;
      // Den Loader-Block aus dem index.html in Dev ausschalten - er wuerde
      // einen 404 fuer eine nicht existente .data.js produzieren.
      return html
        .replace(/<script>\s*\/\/ Laedt.*?<\/script>/s, inject);
    },
  };
}

export default defineConfig({
  plugins: [react(), injectDevFixture(), viteSingleFile()],
  base: "./",
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
    watch: {
      usePolling: true,
      interval: 300,
    },
  },
  build: {
    target: "es2022",
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});
