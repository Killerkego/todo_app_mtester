import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Fejlesztéskor a /api kéréseket a helyben futó backend kapja (élesben a frontend Nginx-e továbbítja).
    proxy: {
      '/api': process.env.API_URL ?? 'http://localhost:3000',
    },
  },
})
