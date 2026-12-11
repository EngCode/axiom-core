import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const fromRepo = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  root: fromRepo('./website/'),
  base: './',
  publicDir: false,
  plugins: [react()],
  resolve: { alias: { '@': fromRepo('./src/') } },
  server: { fs: { allow: [fromRepo('./')] } },
  build: {
    outDir: fromRepo('./dist-site/'),
    emptyOutDir: true,
    rolldownOptions: {
      input: [fromRepo('./website/index.html'), fromRepo('./website/docs/index.html')],
    },
  },
})
