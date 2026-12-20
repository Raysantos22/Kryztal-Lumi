import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig(({mode}) => {
  // All Vercel preview branches are isolated from the POS and customer data.
  const sample = mode === 'sample' || process.env.MODE === 'sample' ||
    (process.env.VERCEL === '1' && process.env.VERCEL_ENV !== 'production')
  return {
    plugins: [react(), tailwindcss(), sample && {
      name:'sample-label',
      transformIndexHtml(html) {
        return html.replace('<head>', '<head>\n    <meta name="robots" content="noindex, nofollow" />')
          .replace('<title>Kryztal Lumi — Magic Blush &amp; Magic Lip Gloss</title>', '<title>Kryztal Lumi — Magic Blush preview</title>')
          .replace('content="Kryztal Lumi — Magic Blush &amp; Magic Lip Gloss"', 'content="Kryztal Lumi — Magic Blush preview"')
          .replace(/<meta (name="description"|property="og:description") content="[^"]*"/g,
            '<meta $1 content="Sample checkout only. No orders, payments or deliveries."')
      },
    }],
    define: { 'import.meta.env.KL_SAMPLE': JSON.stringify(sample) },
    server: { proxy: { '/api': 'http://127.0.0.1:8791' } },
  }
})
