import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Set VITE_BASE=/<repo-name>/ when deploying to a GitHub Pages project subpath
  base: process.env.VITE_BASE || '/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons.svg'],
      manifest: {
        name: 'Atelier Shelf — 3D Interactive Book Reader',
        short_name: 'Atelier Shelf',
        description:
          'Minimalist 3D wooden bookshelf and EPUB/PDF/TXT reader with vinyl turntable audio.',
        theme_color: '#f4efe7',
        background_color: '#f4efe7',
        display: 'standalone',
        icons: [
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('three') || id.includes('@react-three')) {
              return 'three-vendor';
            }
            if (id.includes('epubjs') || id.includes('jszip')) {
              return 'epub-vendor';
            }
            if (id.includes('react-dom') || id.includes('/react/') || id.includes('zustand')) {
              return 'react-vendor';
            }
          }
        },
      },
    },
  },
});
