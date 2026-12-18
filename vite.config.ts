/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// OpenGame向けビルド（OPENGAME=1）は、iframe内の任意のパスで配信されるので相対パスにし、
// オフライン用のService Workerを入れない（配信元のキャッシュや審査の環境と競合させない）
const opengame = process.env.OPENGAME === '1';

export default defineConfig({
  base: opengame ? './' : process.env.VITE_BASE || '/',
  plugins: [
    react(),
    tailwindcss(),
    !opengame &&
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'RecallRogue',
        short_name: 'RecallRogue',
        description: 'Study because you want to play. Missing a day costs nothing.',
        theme_color: '#15110d',
        background_color: '#15110d',
        display: 'standalone',
        icons: [{ src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,jpg}'] },
    }),
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
