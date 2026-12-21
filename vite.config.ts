import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { openCodeBridgePlugin } from './tools/opencode-proxy/vitePlugin.ts'

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self' https://tatoeba.org https://*.tatoeba.org https://openrouter.ai https://api.openai.com https://api.anthropic.com http://127.0.0.1:* http://localhost:*",
  'media-src https://tatoeba.org https://*.tatoeba.org',
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ')

function cspPlugin(): Plugin {
  return {
    name: 'inject-content-security-policy',
    apply: 'build',
    transformIndexHtml(html) {
      return {
        html,
        tags: [
          {
            tag: 'meta',
            attrs: {
              'http-equiv': 'Content-Security-Policy',
              content: CONTENT_SECURITY_POLICY,
            },
            injectTo: 'head-prepend',
          },
        ],
      }
    },
  }
}

/**
 * The preview entry is authored as preview.html so the app index stays
 * untouched. `write-preview-headers.mjs` copies it to index.html for the
 * Cloudflare Pages project root.
 */

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const preview = mode === 'preview' || process.env.BUILD_PROFILE === 'preview'
  const buildId = process.env.GITHUB_SHA?.slice(0, 12) || 'local'

  return {
    base: '/',
    define: {
      __PREVIEW__: JSON.stringify(preview),
      __BUILD_ID__: JSON.stringify(buildId),
    },
    plugins: preview
      ? [svelte()]
      : [
          svelte(),
          cspPlugin(),
          openCodeBridgePlugin(),
          VitePWA({
            registerType: 'prompt',
            injectRegister: null,
            manifest: {
              name: 'Bunkai — Japanese sentence breakdown',
              short_name: 'Bunkai',
              description: 'A local-first Japanese sentence breakdown for phone and desktop.',
              theme_color: '#e7dcc9',
              background_color: '#e7dcc9',
              display: 'standalone',
              start_url: '/',
              scope: '/',
              id: '/',
              lang: 'en',
              dir: 'ltr',
              categories: ['education', 'productivity'],
              icons: [
                {
                  src: '/pwa-192x192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
                {
                  src: '/pwa-512x512.png',
                  sizes: '512x512',
                  type: 'image/png',
                },
                {
                  src: '/maskable-icon-512x512.png',
                  sizes: '512x512',
                  type: 'image/png',
                  purpose: 'maskable',
                },
              ],
            },
            workbox: {
              globPatterns: ['**/*.{js,css,html,svg,woff2}', 'apple-touch-icon-180x180.png'],
              navigateFallback: '/index.html',
              cleanupOutdatedCaches: true,
              clientsClaim: false,
              skipWaiting: false,
            },
            devOptions: {
              enabled: false,
            },
          }),
        ],
    build: preview
      ? {
          outDir: 'dist-preview',
          assetsDir: '',
          rollupOptions: {
            input: { preview: 'preview.html' },
          },
        }
      : undefined,
  }
})
