/* Spiro service worker.
   Job 1: keep the app shell (HTML, JS, CSS, icons) so the app OPENS with no internet.
   Job 2: keep the last good copy of every API answer so the map and numbers can still show OFFLINE. */
import { clientsClaim } from 'workbox-core';
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from 'workbox-precaching';
import { registerRoute, NavigationRoute } from 'workbox-routing';
import { NetworkFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';

// A new service worker takes over right away instead of waiting for every tab to close.
self.skipWaiting();
clientsClaim();

/* ---------- 1. APP SHELL (precache) ----------
   self.__WB_MANIFEST is replaced at build time with the list of every built file and its version.
   They are all downloaded and stored when the service worker installs. */
cleanupOutdatedCaches();                       // delete shells left by older versions
precacheAndRoute(self.__WB_MANIFEST);

/* Any page address (also /?region=R4A&layer=air) is answered with the stored index.html, so the app opens offline. */
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

/* ---------- 2. API DATA (network first, saved copy as the fallback) ---------- */
const isApiGet = ({ request, url }) => request.method === 'GET' && url.pathname.startsWith('/api/v1/');

const savedCopyPlugin = {
  // A response is about to be saved: keep only good answers, and write down WHEN it was saved.
  cacheWillUpdate: async ({ response }) => {
    if (!response || response.status !== 200) return null;
    const headers = new Headers(response.headers);
    headers.set('x-spiro-saved-at', String(Date.now()));
    return new Response(await response.clone().blob(), { status: 200, statusText: 'OK', headers });
  },
  // A saved copy is about to be used: mark it, so the page can say "this is a saved copy".
  cachedResponseWillBeUsed: async ({ cachedResponse }) => {
    if (!cachedResponse) return cachedResponse;
    const headers = new Headers(cachedResponse.headers);
    headers.set('x-spiro-from-cache', '1');
    return new Response(await cachedResponse.clone().blob(), {
      status: cachedResponse.status, statusText: cachedResponse.statusText, headers,
    });
  },
  // The server answered, but with "busy" (429) or an error (5xx): treat it like a failure so a saved copy is used.
  fetchDidSucceed: async ({ response }) => {
    if (response.status === 429 || response.status >= 500) throw new Error(`Server answered ${response.status}`);
    return response;
  },
};

const apiStrategy = new NetworkFirst({
  cacheName: 'spiro-api-v1',
  networkTimeoutSeconds: 4,                    // slow connection: after 4 s use the saved copy if there is one
  plugins: [savedCopyPlugin, new ExpirationPlugin({ maxEntries: 300, maxAgeSeconds: 7 * 24 * 60 * 60, purgeOnQuotaError: true })],
});

registerRoute(isApiGet, async (args) => {
  try {
    return await apiStrategy.handle(args);
  } catch {
    // No internet (or the server is down) AND nothing saved for this request yet.
    // The website already knows how to show a 503 message, so answer with one.
    return new Response(
      JSON.stringify({ detail: 'You are offline (or the server is busy) and this data has not been saved on this device yet. Reconnect and try again.' }),
      { status: 503, headers: { 'Content-Type': 'application/json', 'x-spiro-offline': '1' } },
    );
  }
});
