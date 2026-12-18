import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Tells ORION where Filmelo's server lives. The address is already public in the built site.
const serverFile = () => ({
  name: 'server-file',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'server.json', source: JSON.stringify({ api: process.env.VITE_API_URL || '' }) }) }
})

export default defineConfig({
  plugins: [react(), serverFile()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true
      }
    }
  }
})
