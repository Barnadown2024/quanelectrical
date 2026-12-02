import { spawnSync } from "node:child_process";
import { packagePages } from "./package-pages.mjs";
const args = process.argv.slice(2),
  index = args.indexOf("--outDir");
const output = index >= 0 ? args[index + 1] : "dist";
const result = spawnSync(
  process.execPath,
  ["node_modules/astro/astro.js", "build", ...args],
  { stdio: "inherit" },
);
if (result.status !== 0) process.exit(result.status || 1);
await packagePages(output);
