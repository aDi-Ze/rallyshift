import { defineConfig } from 'vite'
export default defineConfig({
  build: { rollupOptions: { input: { main: 'index.html', controller: 'controller/index.html' } } },
})
