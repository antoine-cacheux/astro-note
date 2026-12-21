import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Page de l'éditeur en un seul fichier HTML (scripts et styles intégrés).
export default defineConfig({
  root: import.meta.dirname,
  plugins: [react(), viteSingleFile()],
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2019' },
  logLevel: 'warn',
});
