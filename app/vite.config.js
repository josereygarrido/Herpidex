import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { target: 'chrome108', assetsInlineLimit: 0 }, server: { port: 5199, strictPort: true } });
