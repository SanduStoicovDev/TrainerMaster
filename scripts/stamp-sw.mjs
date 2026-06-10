// Riscrive la VERSION del service worker a ogni build: byte diversi →
// il browser reinstalla il SW e rinfresca la cache (incluso /offline).
// Necessario perché con Turbopack non c'è un plugin tipo @serwist/next.
import { readFileSync, writeFileSync } from "node:fs";

const swPath = new URL("../public/sw.js", import.meta.url);
const src = readFileSync(swPath, "utf8");
const version = `v${Date.now()}`;
const out = src.replace(
  /const VERSION = "[^"]*";/,
  `const VERSION = "${version}";`,
);

if (out === src) {
  console.error("[stamp-sw] pattern VERSION non trovato in public/sw.js");
  process.exit(1);
}

writeFileSync(swPath, out);
console.log(`[stamp-sw] service worker -> ${version}`);
