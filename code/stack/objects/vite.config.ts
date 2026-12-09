import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // `VITE_BASE` : le dossier où la galerie est publiée (GitHub Pages : `/house/objets/`) ; `/` pour tout le reste.
  base: process.env.VITE_BASE ?? '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // three.js et sa scène font l'essentiel du paquet : un seul morceau, sans avertissement.
  build: { chunkSizeWarningLimit: 2500 },
  server: { port: 5190 },
})
