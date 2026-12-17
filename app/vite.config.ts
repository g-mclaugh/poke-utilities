import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-static';
import { defineConfig } from 'vitest/config';

// BASE_PATH lets one source build for the preview (/poke-utilities/next) and the final cutover (/poke-utilities).
const base = (process.env.BASE_PATH ?? '') as '' | `/${string}`;

export default defineConfig({
  plugins: [
    sveltekit({
      adapter: adapter({ pages: 'build', assets: 'build', fallback: '404.html', strict: false }),
      paths: { base, relative: false },
      prerender: { handleHttpError: 'warn' }
    })
  ],
  // dev only: the Dynamax rooms service (server/rooms/server.mjs) behind the same /api/rooms path the live site's Caddy gives it
  server: { proxy: { '/api/rooms': { target: process.env.ROOMS_URL || 'http://127.0.0.1:8780', changeOrigin: true } } },
  test: { include: ['src/**/*.test.ts'] }
});
