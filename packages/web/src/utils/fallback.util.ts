/**
 * The page that serves a path nothing else matches. `--fallback` overrides the adapter's default
 * (`/index.html` for `spa`, none for `static`), for frameworks that name their shell differently,
 * such as SvelteKit's `200.html`. Returns an error message when the flag is unusable.
 */
export function resolveFallback(
  adapter: string,
  flag: string | undefined,
  isFile: (path: string) => boolean,
): { fallback?: string; error?: string } {
  if (flag === undefined) return { fallback: adapter === "spa" ? "/index.html" : undefined };
  if (adapter === "next") return { error: "--fallback applies to spa and static builds only." };
  if (!flag.startsWith("/") || flag.includes("..")) {
    return { error: `--fallback must be a path in the export, such as /200.html (got ${flag}).` };
  }
  if (!isFile(flag)) return { error: `The fallback ${flag} isn't in the export.` };
  return { fallback: flag };
}
