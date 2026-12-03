import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    proxy: {
      '/api': 'http://localhost:3000'
    }
  },
  // vite preview (used by the E2E suite) proxies /api to the local backend
  // Bound to IPv4 loopback: "localhost" can resolve to ::1 only (GitHub runners),
  // and the E2E base URL and CI health check use 127.0.0.1.
  preview: {
    host: '127.0.0.1',
    proxy: {
      '/api': process.env.E2E_API_URL || 'http://127.0.0.1:5096'
    }
  }
})
