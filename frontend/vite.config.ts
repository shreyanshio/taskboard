import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      strategies: 'generateSW',
      manifest: {
        id: '/',
        name: 'TASKBOARD',
        short_name: 'TASKBOARD',
        description:
          'Focused student productivity workspace for daily tasks, calendar planning, study timers, routines, and verified progress.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'any',
        theme_color: '#111418',
        background_color: '#111418',
        categories: ['productivity', 'education'],
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          {
            name: 'Today & Tasks',
            short_name: 'Today',
            description: 'Open your daily task planner',
            url: '/',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Focus & Study',
            short_name: 'Study',
            description: 'Open study timers and Pomodoro focus',
            url: '/study',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Calendar',
            short_name: 'Calendar',
            description: 'View scheduled tasks on the monthly calendar',
            url: '/calendar',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Public Leaderboard',
            short_name: 'Leaderboard',
            description: 'View verified public study standings',
            url: '/leaderboard',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,svg,png}'],
        globIgnores: [
          '**/node_modules/**',
          '**/_headers',
          '**/_routes.json',
          '**/icons/icon-*.png',
        ],
        cleanupOutdatedCaches: true,
        skipWaiting: false,
        clientsClaim: false,
        sourcemap: false,
        // Serve the explicit static offline page when a document navigation cannot reach the network.
        // The page is included in the precache because the glob patterns include HTML files.
        navigateFallback: '/offline.html',
        // Never serve document fallback HTML for API endpoints, OAuth callback URLs,
        // or PWA control/asset files. The plain /auth route can use the offline page.
        navigateFallbackDenylist: [
          /^\/api(?:\/|$)/,
          /[?&](?:code|access_token|refresh_token|error)=/,
          /^\/sw\.js$/,
          /^\/manifest\.webmanifest$/,
          /^\/offline\.html$/,
          /^\/workbox-[^/]+\.js$/,
        ],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/api/'),
            handler: 'NetworkOnly',
          },
          {
            urlPattern: ({ url }) =>
              url.hostname.endsWith('.supabase.co') ||
              url.pathname === '/auth' ||
              url.pathname.startsWith('/auth/'),
            handler: 'NetworkOnly',
          },
          {
            urlPattern: ({ request }) => request.headers.has('authorization'),
            handler: 'NetworkOnly',
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          motion: ['motion'],
          query: ['@tanstack/react-query'],
          icons: ['lucide-react'],
          forms: ['react-hook-form', '@hookform/resolvers', 'zod'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
});
