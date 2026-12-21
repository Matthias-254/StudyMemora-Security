import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Shared protection for local development and local build previews.
const commonPolicy = [
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com",
  "font-src 'self' https://cdnjs.cloudflare.com data:",
  "img-src 'self' data: blob:",
]

function headers(development) {
  // React Fast Refresh injects an inline script in development.
  // Limit script sources in the built preview without enabling inline scripts.
  const policy = development
    ? [...commonPolicy, "connect-src 'self' http://localhost:3000 ws://localhost:5173"]
    : [...commonPolicy, "default-src 'self'", "script-src 'self'",
        "connect-src 'self' http://localhost:3000"]

  return {
    'Content-Security-Policy': policy.join('; '),
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  }
}

export default defineConfig({
  plugins: [react()],
  server: { headers: headers(true) },
  preview: { headers: headers(false) },
})
