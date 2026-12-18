import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import process from 'process'
import { entryPages } from './src/lib/routing.js'

export default defineConfig({
  plugins: [
    tailwindcss(),
    svelte(),
    {
      name: 'suite-entry-pages',
      apply: 'build',
      enforce: 'post',
      generateBundle(_, bundle) {
        // GitHub Pages and Cloudflare can serve deep links without a catch-all rewrite.
        for (const segment of entryPages) {
          this.emitFile({
            type: 'asset',
            fileName: `${segment}/index.html`,
            source: bundle['index.html'].source,
          })
        }
      },
    },
  ],
  base: process.env.BASE_PATH || '/',
  resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
})
