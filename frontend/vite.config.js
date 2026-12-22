import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Shared protection for local development and local build previews.
const commonPolicy = [
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob:",
]

function headers(development) {
  // React Fast Refresh injects an inline script in development.
  // Limit script sources in the built preview without enabling inline scripts.
  const policy = development
    ? [...commonPolicy, "connect-src 'self' ws://localhost:5173"]
    : [...commonPolicy, "default-src 'self'", "script-src 'self'",
        "connect-src 'self'"]

  return {
    'Content-Security-Policy': policy.join('; '),
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  }
}

// Alleen voor de lokale Vite-server. Productie gebruikt dezelfde origin voor UI en API.
const proxy = { '/api': 'http://127.0.0.1:3000' }

export default defineConfig({
  plugins: [react()],
  server: { proxy, headers: headers(true) },
  preview: { proxy, headers: headers(false) },
})
