import { env } from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { facts, person, university } from './src/data.js'

/**
 * Adds what search engines and link previews read. They need full addresses,
 * and Vercel tells the build which domain the page will have.
 */
function pageInfo() {
  const site = env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : ''
  const about = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: person.name,
    description: facts.who.text,
    ...(site && { url: `${site}/` }),
    email: `mailto:${person.email}`,
    affiliation: { '@type': 'CollegeOrUniversity', name: university },
    sameAs: [person.github, person.linkedin],
  }
  const head = (tag, attrs, children) => ({ tag, attrs, children, injectTo: 'head' })
  return {
    name: 'page-info',
    transformIndexHtml: () => [
      ...(site ? [head('link', { rel: 'canonical', href: `${site}/` }), head('meta', { property: 'og:url', content: `${site}/` })] : []),
      head('meta', { property: 'og:image', content: `${site}/social.jpg` }),
      head('script', { type: 'application/ld+json' }, JSON.stringify(about)),
    ],
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    pageInfo(),
  ],
  build: {
    // The 3D code is one large file on purpose. It loads after the page is on the screen.
    chunkSizeWarningLimit: 700,
  },
})
