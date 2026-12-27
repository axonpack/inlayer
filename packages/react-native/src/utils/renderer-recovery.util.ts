/**
 * After the renderer dies the page reloads once. If it dies again before the reloaded page has
 * finished loading, it stays down and only reports.
 */
export function createRendererRecovery() {
  let recovering = false;
  return {
    /** Called when the renderer stops on `url`. `reload` says whether to reload; `message` is for `onWebError`. */
    stopped(url: string): { reload: boolean; message: string } {
      if (recovering)
        return {
          reload: false,
          message: `The web view's renderer stopped again while reloading ${url}; not reloaded again`,
        };
      recovering = true;
      return { reload: true, message: `The web view's renderer stopped; reloaded ${url}` };
    },
    /** Called when a page finishes loading. */
    loaded() {
      recovering = false;
    },
  };
}
