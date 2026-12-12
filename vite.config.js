import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [svelte()],
  base: '/maths-mock/',
  build: {
    outDir: 'docs',
    emptyOutDir: true,
  },
});
