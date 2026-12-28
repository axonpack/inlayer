// The one contract every framework example shares: the app answers getPlatform(), the page answers ping().
export type FrameworkBridge = {
  native: { getPlatform(): string };
  web: { ping(): string };
};
