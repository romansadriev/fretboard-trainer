import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],

  // GitHub Pages serves the app from /fretboard-trainer/; Tauri and dev use /
  base: process.env.PAGES_BASE ?? '/',

  // Tauri expects a fixed port in dev mode
  server: {
    port: 1420,
    strictPort: true,
  },

  // Vitest configuration (used via `npx vitest run`)
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },

  // Suppress Vite clearing the terminal (so Rust/Tauri errors stay visible)
  clearScreen: false,

  // Tauri-specific env variables are allowed
  envPrefix: ['VITE_', 'TAURI_'],

  build: {
    // Target modern Chromium (Tauri on Windows uses WebView2 / Chromium)
    target: 'chrome105',
    // Produce source maps in debug mode
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
  },
})
