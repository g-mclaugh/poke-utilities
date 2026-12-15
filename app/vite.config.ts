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
  test: { include: ['src/**/*.test.ts'] }
});
