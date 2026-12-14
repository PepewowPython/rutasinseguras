import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // En desarrollo, las llamadas a /api se redirigen al backend (misma origen: sin CORS y con cookies)
    proxy: {
      '/api': process.env.VITE_DEV_API || 'http://localhost:5000'
    }
  }
})
