import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

const simulator = 'http://127.0.0.1:8791'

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
    server: {
      proxy: {
        '/api': {
          target: simulator,
          changeOrigin: true,
          configure(proxy) {
            // Only translate requests from this local Vite origin. The
            // simulator checks POST origins against its own loopback port.
            proxy.on('proxyReq', (outgoing, incoming) => {
              const local = '127.0.0.1:' + incoming.socket.localPort
              if (incoming.headers.host === local && incoming.headers.origin === 'http://' + local) {
                outgoing.setHeader('origin', simulator)
              }
            })
          },
        },
      },
    },
  }
})
