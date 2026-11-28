import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('./package.json', 'utf8'));   // the version number comes from package.json
// If your project already imports other plugins here (for example tailwindcss()), KEEP them in the list below.

export default defineConfig({
  // Constants replaced at build time; App.jsx shows them in the footer ("Spiro v1.0.0 · built 2026-11-09").
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',   // we write our own service worker (src/sw.js); the plugin adds the file list to it
      srcDir: 'src',
      filename: 'sw.js',              // built to /sw.js, so its scope is the whole site
      registerType: 'autoUpdate',     // a new version replaces the old one automatically
      injectRegister: false,          // we register it ourselves in src/pwa.js
      devOptions: { enabled: false }, // test with: npm run build && npm run preview

      // The "Install app" part (keep this if you do NOT already have your own manifest file).
      // If you already have public/manifest.json from the earlier activity, set `manifest: false` instead.
      manifest: {
        id: '/',
        name: 'Spiro: Air Quality and Health Map',
        short_name: 'Spiro',
        description: 'Philippine regional air quality (Open-Meteo) shown next to PSA SDG 3 health statistics.',
        lang: 'en',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#0b1220',
        theme_color: '#0b1220',
        categories: ['health', 'weather', 'education'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },

      // Which built files go into the app-shell cache.
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
    }),
  ],
});