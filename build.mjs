import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const entryPath = join(root, "src", "main.js");
const corePath = join(root, "core.js");
const outputPath = join(root, "main.js");
const coreImport = 'const core = require("../core.js");';

const [entrySource, coreSource] = await Promise.all([
  readFile(entryPath, "utf8"),
  readFile(corePath, "utf8")
]);

if (!entrySource.includes(coreImport)) {
  throw new Error(`Expected import not found: ${coreImport}`);
}

const coreBody = coreSource.replace(/^"use strict";\s*/, "");
const inlinedCore = [
  "const core = (() => {",
  "  const module = { exports: {} };",
  "  const exports = module.exports;",
  ...coreBody.split("\n").map((line) => (line ? `  ${line}` : "")),
  "  return module.exports;",
  "})();"
].join("\n");

const bundled = entrySource.replace(coreImport, () => inlinedCore);
const relativeRequires = bundled.match(/require\(["']\.\.?\/[^"']+["']\)/g);

if (relativeRequires) {
  throw new Error(`Unbundled relative imports found: ${relativeRequires.join(", ")}`);
}

await writeFile(outputPath, bundled, "utf8");
