import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// In development, React runs on :5173 and forwards API calls to the Express server on :5000.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:5000',
      '/media': 'http://localhost:5000',
    },
  },
})
