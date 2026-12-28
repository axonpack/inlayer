#!/usr/bin/env node
// Builds every example in example/frameworks/<name>/ (or only the names given) and checks that its
// export works in an inlayer host: `_inlayer/routes.json` exists and the reference resolver serves
// `/`, `/about`, `/items/123`, and an unknown path as `404.html` or the SPA fallback.
//
// Each example's package.json has an `inlayer` script that builds the app and its route table. The
// export is found in `inlayer-www`, `dist`, `out`, `build/client`, `build` or `.output/public`,
// whichever holds `_inlayer/routes.json`. Build packages/web first (`bun install` at the root).
//
//   node example/frameworks/check.mjs [name ...]
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const resolver = join(here, "../../packages/web/build/utils/resolve-route.util.js");
if (!existsSync(resolver)) {
  console.error("packages/web isn't built. Run `bun install` at the repo root first.");
  process.exit(1);
}
const { resolveRoute } = await import(resolver);

const names = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(here).filter((name) => existsSync(join(here, name, "package.json")));

const OUT_DIRS = ["inlayer-www", "dist", "out", "build/client", "build", ".output/public"];

function run(cwd, cmd, args) {
  const result = spawnSync(cmd, args, { cwd, stdio: "inherit" });
  if (result.status !== 0) throw new Error(`${cmd} ${args.join(" ")} exited with ${result.status}`);
}

function check(name) {
  const dir = join(here, name);
  run(dir, "bun", ["install"]);
  run(dir, "bun", ["run", "inlayer"]);

  const out = OUT_DIRS.map((sub) => join(dir, sub)).find((path) =>
    existsSync(join(path, "_inlayer/routes.json")),
  );
  if (!out) throw new Error(`no _inlayer/routes.json in any of ${OUT_DIRS.join(", ")}`);
  if (!existsSync(join(out, "index.html"))) throw new Error(`no index.html in ${out}`);
  const tableFile = join(out, "_inlayer/routes.json");
  const table = JSON.parse(readFileSync(tableFile, "utf8"));
  const isFile = (path) => existsSync(join(out, path)) && statSync(join(out, path)).isFile();

  const problems = [];
  for (const path of ["/", "/about", "/items/123"]) {
    const { file, status } = resolveRoute(path, table, isFile);
    if (status !== 200) problems.push(`${path} -> ${status} ${file}`);
  }
  const missing = resolveRoute("/no-such-page", table, isFile);
  const isFallback = missing.status === 200 && missing.file === table.fallback;
  const is404 = missing.status === 404 && isFile("/404.html");
  if (!isFallback && !is404) {
    problems.push(
      `/no-such-page -> ${missing.status} ${missing.file} (want 404.html or the fallback)`,
    );
  }
  if (problems.length) throw new Error(problems.join("; "));
}

let failed = 0;
for (const name of names) {
  try {
    check(name);
    console.log(`ok   ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAIL ${name}: ${error.message}`);
  } finally {
    // Keep the disk and memory small between examples.
    if (!process.env.KEEP)
      rmSync(join(here, name, "node_modules"), { recursive: true, force: true });
  }
}
process.exit(failed ? 1 : 0);
