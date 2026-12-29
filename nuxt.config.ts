import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  // Reine Browser-App: "npm run generate" erzeugt statische Dateien, kein Server nötig.
  ssr: false,
  telemetry: false,
  css: ['~/assets/main.css'],
  app: {
    head: {
      title: 'Hahnenfuß – Geheimschriften',
      htmlAttrs: { lang: 'de' },
      // Leeres Symbol, damit der Browser nicht nach /favicon.ico sucht
      link: [{ rel: 'icon', href: 'data:,' }],
    },
  },
  nitro: {
    // Sprachdaten für die Texterkennung mitliefern, statt sie von einem fremden Server zu laden
    publicAssets: [{
      dir: fileURLToPath(new URL('./node_modules/@tesseract.js-data/eng/4.0.0_best_int', import.meta.url)),
      baseURL: 'ocr',
    }],
  },
  vite: {
    optimizeDeps: { include: ['tesseract.js'] },
  },
})
