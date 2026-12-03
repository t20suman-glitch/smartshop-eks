import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiProxy = (target) => ({
  target,
  changeOrigin: true,
  rewrite: (path) => path.replace(/^\/api/, ''),
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/users': apiProxy('http://127.0.0.1:3001'),
      '/api/login': apiProxy('http://127.0.0.1:3001'),
      '/api/products': apiProxy('http://127.0.0.1:3002'),
      '/api/orders': apiProxy('http://127.0.0.1:3003'),
    },
  },
})
