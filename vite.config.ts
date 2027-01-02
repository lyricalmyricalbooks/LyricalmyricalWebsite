/// <reference types="vitest/config" />
import { defineConfig, runnerImport } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fallbackFiles } from './scripts/spaFallback.mjs'
import { canonicalHostScript, stampSiteAddress } from './scripts/canonicalHost.mjs'


function figmaAssetResolver() {
  return {
    name: 'figma-asset-resolver',
    resolveId(id: string) {
      if (id.startsWith('figma:asset/')) {
        const filename = id.replace('figma:asset/', '')
        return path.resolve(import.meta.dirname, 'src/assets', filename)
      }
    },
  }
}

// `virtual:latest-app-update`: only the newest "What's new" note, for the button every admin page shows. The other
// hundreds of notes (admin/appUpdates.ts) stay out of the admin's first download and load when the window is opened.
function latestAppUpdate() {
  const id = 'virtual:latest-app-update'
  const dir = path.resolve(import.meta.dirname, 'src/app/admin/updates')
  return {
    name: 'latest-app-update',
    resolveId(source: string) { return source === id ? `\0${id}` : undefined },
    load(resolved: string) {
      if (resolved !== `\0${id}`) return
      // The order of appUpdates.ts › updateOrder: file names start with the date, then the day's number.
      const newest = readdirSync(dir).filter(f => f.endsWith('.ts')).sort((a, b) => b.localeCompare(a))[0]
      return newest ? `export { default } from ${JSON.stringify(path.join(dir, newest))}` : 'export default undefined'
    },
  }
}

// Shop pages need every editable string's default, not the names and hints Studio shows beside them (a third of each page's
// words). A build works the defaults out once and ships the plain list (features/site/storeWordDefaults.ts).
// The extras' click-to-edit regions go the same way, without their controls (features/site/extras/regionFeatures.ts).
function shopDataOnly() {
  const site = path.resolve(import.meta.dirname, 'src/app/features/site')
  const files: Record<string, string> = {
    [path.join(site, 'storeWordDefaults.ts')]: 'WORD_DEFAULTS',
    [path.join(site, 'extras/regionFeatures.ts')]: 'REGION_FEATURES',
  }
  return {
    name: 'shop-data-only',
    apply: 'build' as const,
    async load(id: string) {
      const file = path.resolve(id), name = files[file]
      if (!name) return
      const { module, dependencies } = await runnerImport<Record<string, unknown>>(file, { configFile: false, logLevel: 'silent' })
      for (const dep of dependencies) (this as unknown as { addWatchFile(f: string): void }).addWatchFile(path.resolve(import.meta.dirname, dep))
      return `export const ${name} = ${JSON.stringify(module[name])}`
    },
  }
}

// Runs while dist/index.html is still the clean app shell (the prerender replaces it with the home page later):
// writes spa.html (Firebase Hosting serves it for app routes without a prerendered page) and 404.html — the app
// shell itself, or with SPA_FALLBACK=redirect the old GitHub Pages redirect (see scripts/spaFallback.mjs).
function spaFallbackBase(base: string) {
  let outDir = 'dist'
  return {
    name: 'spa-fallback-base',
    apply: 'build' as const,
    configResolved(config: { build: { outDir: string } }) { outDir = path.resolve(import.meta.dirname, config.build.outDir) },
    writeBundle() {
      const page404 = path.join(outDir, '404.html')
      const files = fallbackFiles({
        indexHtml: readFileSync(path.join(outDir, 'index.html'), 'utf8'),
        page404: existsSync(page404) ? readFileSync(page404, 'utf8') : null,
        base,
        mode: process.env.SPA_FALLBACK,
      })
      for (const [name, html] of Object.entries(files)) writeFileSync(path.join(outDir, name), html)
    },
  }
}

// Sends visitors on the project's default Firebase Hosting addresses (and the www/bare twin of the shop's own
// domain) to SITE_URL, and names SITE_URL in index.html's built-in links (scripts/canonicalHost.mjs).
// Inert unless SITE_URL is a site at the root of its host.
function canonicalHost() {
  const siteUrl = process.env.SITE_URL || 'https://lyricalmyrical-web-v2.web.app'
  return {
    name: 'canonical-host',
    apply: 'build' as const,
    // Right after <meta charset> (which must stay in the first 1024 bytes), before anything starts loading.
    transformIndexHtml(html: string) {
      if (!/<meta charset[^>]*>/i.test(html)) throw new Error('index.html has no <meta charset> to place the canonical-host script after')
      const stamped = stampSiteAddress(html, siteUrl) // og:url and the no-JS JSON-LD name SITE_URL, not the default
      return stamped.replace(/<meta charset[^>]*>/i, tag => `${tag}\n    <script>${canonicalHostScript(siteUrl)}</script>`)
    },
  }
}

// The header and footer are in every shop page, but their code sits behind lazy page chunks, so the browser only asks
// for it after the entry script has run. Naming StoreHeader's chunk (and the chunks it imports, minus the entry) in
// index.html lets it download beside the entry. Page chunks (MainSite, BookDetail…) stay out: they differ per route.
function preloadShopChrome() {
  return {
    name: 'preload-shop-chrome',
    apply: 'build' as const,
    transformIndexHtml: {
      order: 'post' as const,
      handler(html: string, ctx: { bundle?: Record<string, any> }) {
        const bundle = ctx.bundle
        if (!bundle) return
        const chunks = Object.values(bundle).filter((c: any) => c.type === 'chunk')
        // Found by the module it holds, not its name: Rolldown names a shared chunk after another of its modules.
        const header: any = chunks.find((c: any) => (c.moduleIds || Object.keys(c.modules || {})).some((id: string) => /[\\/]features[\\/]site[\\/]StoreHeader\.tsx$/.test(id)))
        if (!header) return
        const entries = new Set(chunks.filter((c: any) => c.isEntry).map((c: any) => c.fileName))
        const seen = new Set<string>()
        const walk = (name: string) => {
          if (seen.has(name) || entries.has(name)) return
          seen.add(name)
          for (const dep of bundle[name]?.imports || []) walk(dep)
        }
        walk(header.fileName)
        // The Firebase SDK chunks load on first use, after the shop data is asked for; keep them out of the early set.
        const files = [...seen].filter(f => !/(^|\/)(firebase|index\.esm|firestoreLite|firebaseApp|bloom_blob)/.test(f))
          // Vite already preloads the entry's own static imports; name each file once.
          .filter(f => !html.includes(`/${f}"`))
        return files.map(f => ({
          tag: 'link',
          attrs: { rel: 'modulepreload', crossorigin: '', href: SITE_BASE.replace(/\/?$/, '/') + f },
          injectTo: 'head' as const,
        }))
      },
    },
  }
}

// Firebase Hosting serves the shop from the root of its address (dev too). SITE_BASE can still be overridden
// for a sub-path deploy; the old GitHub Pages folder (/LyricalmyricalWebsite/) now only forwards visitors.
const SITE_BASE = process.env.SITE_BASE ?? '/'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? SITE_BASE : '/',
  plugins: [
    figmaAssetResolver(),
    latestAppUpdate(),
    shopDataOnly(),
    react(),
    tailwindcss(),
    spaFallbackBase(SITE_BASE),
    canonicalHost(),
    preloadShopChrome(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // Few script files (crawlers stop after a budget), but only what a page needs (scripts/shopPageScripts.test.ts).
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /[\\/]node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
              tags: ['$initial'],
              priority: 40,
            },
            {
              // Everything index.html loads up front, and nothing that is only imported on demand.
              name: 'storefront-shared',
              tags: ['$initial'],
              priority: 20,
            },
            {
              // The files that start Firebase, on their own: folded in with small shared pieces, one of them being
              // wanted by the bag was enough to load the whole SDK on every shop page.
              name: 'firebase-start',
              test: /[\\/]src[\\/](app[\\/])?lib[\\/](firebase|firebaseApp|firestoreLite|appCheck)\.ts$/,
              minShareCount: 2,
              entriesAware: true,
              priority: 15,
            },
            {
              // What only some parts use and the designer also reads: it comes with the data of a shop that uses it
              // (features/site/frameShapes.ts), so it stays out of what every page downloads.
              name: 'part-extras',
              test: /[\\/]components[\\/](finishingTouches|stickers)\.tsx?$/,
              entriesAware: true,
              priority: 13,
            },
            {
              // The checkout's own form pieces (the card box, the address fields). On their own: the group below folds small
              // pieces together, and a new admin page once folded these into what every book page downloads.
              name: 'checkout-form',
              test: /[\\/]features[\\/]site[\\/](cardAttempt|StripeCardForm|paymentContrast|CheckoutFields|CountryField|GoogleMark|addressSuggest|comboboxAria)\.tsx?$/,
              minShareCount: 2,
              entriesAware: true,
              priority: 12,
            },
            {
              // What an order says (its state, tracking, money lines) and the rules for a discount code: the order page and the admin. On their own for the same
              // reason: the phone app's order and book screens once folded these into what every book page downloads.
              name: 'order-words',
              test: /[\\/]src[\\/](app[\\/](lib|features[\\/]site)|shared)[\\/](orderMoney|tradeOrder|tracking|fulfillmentTracking|orderStatus|orderLineNotes|digitalLine|emailLinkSignIn|previewStep|fieldLimits|discountCategories|discountValidation)\.ts$/,
              minShareCount: 2,
              entriesAware: true,
              priority: 12,
            },
            {
              // The animation library's shared pieces, on their own: folded in with shop code they could land in two
              // files that load each other, and then a class was built before the class it extends existed.
              name: 'motion-base',
              test: /[\\/]node_modules[\\/](motion-dom|motion-utils|framer-motion)[\\/]/,
              minShareCount: 2,
              entriesAware: true,
              priority: 13,
            },
            {
              // How fast the page was, counted after it is up: on its own, so no shop page waits for it.
              name: 'page-speed',
              test: /[\\/]src[\\/]app[\\/]lib[\\/]pageSpeed\.ts$/,
              priority: 12,
            },
            {
              // Shared rules and words no shop page uses: the admin's computer and phone screens share them, and the group
              // below once folded them into what every book page downloads.
              name: 'admin-shared',
              test: /[\\/]src[\\/](shared[\\/](visitWords|monthReport|shippingRates|edge|sourceWords|discountRecord|taxRatesEdit|counting)|app[\\/]features[\\/]site[\\/](bookFields|designFormat))\.ts$/,
              minShareCount: 2,
              entriesAware: true,
              priority: 12,
            },
            {
              // Code several lazy pages share, split by which pages use it. One chunk for all of it (or a "firebase"
              // vendor chunk) makes every shop page download the full Firebase SDK that only checkout, account and
              // the admin need. The threshold folds small pieces together, so pages keep few script files.
              name: 'shop-pages',
              test: /[\\/]src[\\/](app[\\/](lib|components|features[\\/]site)|shared|lib)[\\/]/,
              minShareCount: 2,
              entriesAware: true,
              entriesAwareMergeThreshold: 60_000,
              priority: 10,
            },
            {
              // The icons are ~300-byte files each; together they are a few KB.
              name: 'icons',
              test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
              minShareCount: 2,
              priority: 5,
            },
          ],
        },
      },
    },
  },
  assetsInclude: ['**/*.svg', '**/*.csv'],
  test: {
    // Vitest 5 caches transformed files on disk by default, and the cache doesn't notice a new file joining an
    // import.meta.glob (e.g. a new release note in admin/updates), so tests would read a stale list.
    fsModuleCache: false,
  },
}))
