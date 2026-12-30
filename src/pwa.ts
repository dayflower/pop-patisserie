// Lets the game start offline once it has been opened. See sw.js.

/** Failures are ignored: the game then simply needs the network to start. */
export function installOffline(): void {
  // The dev server has no service worker, and plain HTTP does not allow one.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
  // Ask the browser not to evict the progress. Only as an installed app, because some browsers show a prompt.
  if (matchMedia('(display-mode: standalone)').matches) navigator.storage?.persist?.().catch(() => {});
}
