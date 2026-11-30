/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

/** Header blok `for = "/*"` di netlify.toml, agar `vite preview` (uji CSP/PWA) sama dengan produksi. */
function netlifyHeaders(): Record<string, string> {
  const toml = readFileSync(new URL('./netlify.toml', import.meta.url), 'utf8')
  const block = toml.split('[[headers]]').find(b => /for\s*=\s*"\/\*"/.test(b)) || ''
  const out: Record<string, string> = {}
  for (const m of block.matchAll(/^\s*([A-Za-z-]+)\s*=\s*"(.*)"\s*$/gm)) if (m[1] !== 'for') out[m[1]] = m[2]
  return out
}

export default defineConfig({
  plugins: [react()],
  preview: { headers: netlifyHeaders() },
  test: {
    include: ['src/**/*.test.ts'],
    env: { TZ: 'Asia/Jakarta' },
  },
})
