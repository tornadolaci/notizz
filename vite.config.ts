import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';

import { version as appVersion } from './package.json';
export default defineConfig({
  // The app lives at https://nomadnet.hu/app/notizz (subdirectory hosting)
  base: '/app/notizz/',
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'robots.txt', 'icons/*.png'],
      manifest: {
        name: 'Notizz – Listák és jegyzetek',
        short_name: 'Notizz',
        description: 'Bevásárlólisták és jegyzetek offline használattal és közös szinkronizálással',
        // Override VitePWA's fixed green default. Use the page's live theme-color
        // and let Android choose the navigation bar when it draws it separately.
        theme_color: undefined,
        background_color: '#f6f0e5',
        display: 'standalone',
        orientation: 'portrait',
        lang: 'hu',
        start_url: '/app/notizz/',
        scope: '/app/notizz/',
        icons: [
          {
            src: 'icons/192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'icons/512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'icons/apple-touch-icon.png',
            sizes: '180x180',
            type: 'image/png',
          },
        ],
        categories: ['productivity', 'utilities'],
        share_target: {
          // Must live inside the PWA scope
          action: '/app/notizz/share-target',
          // GET puts the shared fields in the query string, which the SPA can
          // read directly - POST would need a service worker fetch handler
          method: 'GET',
          // Explicit default - silences a Chrome DevTools manifest warning
          enctype: 'application/x-www-form-urlencoded',
          params: {
            title: 'title',
            text: 'text',
            url: 'url',
          },
        },
      },
      // Wait until the old tabs close. Do not reload an editor mid-session.
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: 'script',
      injectManifest: { globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'] },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: {
      $lib: '/src/lib',
    },
  },
  server: {
    proxy: {
      // Local PHP backend: php -S localhost:8080 server/dev-router.php
      // (the front controller matches the path after "api/", so no rewrite needed)
      '/app/notizz/api': 'http://localhost:8080',
    },
  },
  preview: {
    proxy: {
      '/app/notizz/api': 'http://localhost:8080',
    },
  },
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  build: {
    target: 'esnext',
    sourcemap: false,
    minify: 'terser',
    rollupOptions: {
      output: {
        manualChunks: {
          'svelte-vendor': ['svelte'],
        },
      },
    },
  },
});
