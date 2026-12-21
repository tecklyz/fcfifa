import { defineConfig } from 'vite';

export default defineConfig({
  // relative paths, so the build works at tecklyz.github.io/fcfifa/ as well as at the root of a site
  base: './',
  build: { chunkSizeWarningLimit: 2000 },
});
