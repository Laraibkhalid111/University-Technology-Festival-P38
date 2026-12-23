import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

// API routing by environment:
// - Development: the browser calls same-origin /api and Vite proxies it to Express.
// - Production: Express serves the built app, so /api is already same-origin.
// API_PROXY_TARGET is read here only. It is never exposed to browser code,
// because only VITE_* variables reach the client.
// On Windows a terminal can report the drive letter in lowercase (c:\ instead of C:\),
// which makes Vitest load its modules twice. Use the folder's real on-disk spelling.
const root = fs.realpathSync.native(fileURLToPath(new URL('.', import.meta.url)))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, '')
  const proxy = {
    '/api': {
      target: env.API_PROXY_TARGET || 'http://localhost:3000',
      changeOrigin: false,
    },
  }

  return {
    root,
    plugins: [react(), tailwindcss()],
    server: { proxy },
    preview: { proxy },
    test: {
      environment: 'jsdom',
      include: ['tests/**/*.test.{js,jsx}'],
      setupFiles: ['./tests/setup.js'],
    },
  }
})
