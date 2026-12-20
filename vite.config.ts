import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Caminhos relativos: o app funciona em qualquer endereço (GitHub Pages usa /nome-do-repo/).
  base: './',
  plugins: [react()],
})
