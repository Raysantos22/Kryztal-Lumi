import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig(({mode}) => {
  // All Vercel preview branches are isolated from the POS and customer data.
  const sample = mode === 'sample' || (process.env.VERCEL === '1' && process.env.VERCEL_ENV !== 'production')
  return {
    plugins: [react(), tailwindcss()],
    define: { 'import.meta.env.KL_SAMPLE': JSON.stringify(sample) },
    server: { proxy: { '/api': 'http://127.0.0.1:8791' } },
  }
})
