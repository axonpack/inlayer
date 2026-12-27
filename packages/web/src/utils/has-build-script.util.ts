import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Whether `dir/package.json` exists and has a `build` script. */
export function hasBuildScript(dir: string): boolean {
  try {
    return (
      typeof JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).scripts?.build === "string"
    );
  } catch {
    return false;
  }
}
