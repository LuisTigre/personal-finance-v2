import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), basicSsl()],
  server: {
    host: true,
    port: 5174,
    proxy: {
      '/realms': {
        target: 'http://localhost:8080',
        changeOrigin: false,
        cookieDomainRewrite: '',
        cookiePathRewrite: '/',
        configure: (proxy, _options) => {
          proxy.on('proxyReq', (proxyReq, req, _res) => {
            if (req.headers.host) {
              proxyReq.setHeader('X-Forwarded-Host', req.headers.host);
            }
            proxyReq.setHeader('X-Forwarded-Port', '5174');
            proxyReq.setHeader('X-Forwarded-Proto', 'https');
          });
        }
      },
      '/resources': {
        target: 'http://localhost:8080',
        changeOrigin: false,
        cookieDomainRewrite: '',
        cookiePathRewrite: '/',
        configure: (proxy, _options) => {
          proxy.on('proxyReq', (proxyReq, req, _res) => {
            if (req.headers.host) {
              proxyReq.setHeader('X-Forwarded-Host', req.headers.host);
            }
            proxyReq.setHeader('X-Forwarded-Port', '5174');
            proxyReq.setHeader('X-Forwarded-Proto', 'https');
          });
        }
      },
      '/admin': {
        target: 'http://localhost:8080',
        changeOrigin: false,
        cookieDomainRewrite: '',
        cookiePathRewrite: '/',
        configure: (proxy, _options) => {
          proxy.on('proxyReq', (proxyReq, req, _res) => {
            if (req.headers.host) {
              proxyReq.setHeader('X-Forwarded-Host', req.headers.host);
            }
            proxyReq.setHeader('X-Forwarded-Port', '5174');
            proxyReq.setHeader('X-Forwarded-Proto', 'https');
          });
        }
      },
      '/api': { target: 'http://localhost:8081', changeOrigin: true },
    },
  },
})
