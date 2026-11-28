// Registers the service worker (/sw.js). Imported once from main.jsx.
import { registerSW } from 'virtual:pwa-register';

registerSW({
  immediate: true,
  // Fires once, the first time all app files are stored. App.jsx listens for this event and shows a short message.
  onOfflineReady() {
    window.dispatchEvent(new Event('spiro:offline-ready'));
  },
  onRegisterError(error) {
    console.error('Service worker registration failed:', error);
  },
});
