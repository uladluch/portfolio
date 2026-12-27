import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './', // works in any folder, not only at the root of a domain
  // Hashed files apart from public/assets, so that public/_headers can cache them for good.
  build: { assetsDir: 'static' },
  plugins: [react(), tailwindcss()],
  server: { port: 4556, strictPort: true },
  preview: { port: 4556, strictPort: true },
})
