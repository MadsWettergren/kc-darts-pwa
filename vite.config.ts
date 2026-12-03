import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.BASE_PATH ?? '/';
// https://vite.dev/config/
export default defineConfig({
  base,
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [
      svelte(),
      VitePWA({
        // A new version waits until the player says yes, so it never reloads a game by surprise.
        registerType: 'prompt',
        includeAssets: ['appicon.png', 'favicon.ico', 'apple-touch-icon-180x180.png'],
        manifest: {
          name: 'KC Dart',
          short_name: 'KC Dart',
          description: 'Darts scoring for 501, 301, Mickey Mouse and Bermuda Triangle',
          lang: 'en',
          display: 'standalone',
          orientation: 'any',
          theme_color: '#1f1f1f',
          background_color: '#1f1f1f',
          scope: base,
          start_url: base,
          icons: [
            { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            {
              src: 'maskable-icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          // Everything the app needs offline, including the two sounds.
          globPatterns: ['**/*.{js,css,html,png,svg,ico,wav,flac,webmanifest}'],
          // The default cache limit is 2 MB per file, which a long fanfare could pass.
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          cleanupOutdatedCaches: true,
        },
      }),
    ],
});
