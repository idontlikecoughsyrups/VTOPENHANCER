/** Registers the offline service worker in production builds only. */
export function registerServiceWorker(onUpdate?: (apply: () => void) => void): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        reg.addEventListener('updatefound', () => {
          const next = reg.installing;
          next?.addEventListener('statechange', () => {
            if (next.state === 'installed' && navigator.serviceWorker.controller) {
              onUpdate?.(() => {
                next.postMessage('SKIP_WAITING');
                navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
              });
            }
          });
        });
      })
      .catch(() => {
        /* offline caching unavailable; the app still works online */
      });
  });
}
