import fs from "node:fs/promises";
import path from "node:path";
import { build } from "esbuild";
/** Flatten Astro's module directory so Pages can collect imported Wasm modules. */
export async function packagePages(directory) {
  const root = path.resolve(directory),
    worker = path.join(root, "_worker.js"),
    wasm = new Map();
  const temp = path.join(root, "_worker.entry.js");
  await build({
    entryPoints: [path.join(worker, "index.js")],
    outfile: temp,
    bundle: true,
    format: "esm",
    platform: "neutral",
    target: "es2022",
    external: ["node:*", "cloudflare:*"],
    plugins: [
      {
        name: "pages-wasm",
        setup(b) {
          b.onResolve({ filter: /\.wasm$/ }, (args) => {
            const source = path.resolve(args.resolveDir, args.path),
              name = path.basename(source);
            wasm.set(name, source);
            return { path: "./" + name, external: true };
          });
        },
      },
    ],
  });
  for (const [name, source] of wasm)
    await fs.copyFile(source, path.join(root, name));
  await fs.rm(worker, { recursive: true });
  await fs.rename(temp, worker);
  console.log(`Packaged Pages Worker with ${wasm.size} WebAssembly module(s).`);
}
