// The privacy page (spec/public.md, Routes): the same approved text with public mode off and on, with no email in it.
import { afterEach, expect, test } from 'bun:test'
import { ScreenCache } from '@uxwoz/core'
import { people } from '../packages/web/src/people.ts'
import { createServer } from '@uxwoz/web/src/server.ts'

const env = { UXWOZ_ADMIN_EMAIL: 'owner@example.com' }
let server: ReturnType<typeof createServer> | null = null
afterEach(() => { server?.stop(true); server = null })
const page = async (o: object) => {
  server?.stop(true)
  server = createServer({ port: 0, cache: new ScreenCache(), env, log: () => {}, ...o })
  const res = await fetch(new URL('/privacy', server.url))
  expect(res.status).toBe(200)
  expect(res.headers.get('content-type')).toContain('text/html')
  return res.text()
}

test('/privacy opens on a local copy, on a private server and in public mode, the same page', async () => {
  const local = await page({ public: false, owner: '' })
  expect(await page({ public: false, owner: 'sesame' })).toBe(local)
  expect(await page({ public: true, owner: 'sesame', people: people(':memory:') })).toBe(local)
})

test('/privacy holds its whole look: the shared styles stand before its own, and no @import is left to fetch', async () => {
  const style = (await page({ public: false, owner: '' })).match(/<style>([\s\S]*?)<\/style>/)![1]!
  expect(style).not.toMatch(/@import|@font-face/)
  const at = ['--sky1:', 'overflow: hidden; padding-top: var(--bar-h)', 'overflow: visible; padding: 16px'].map((s) => style.indexOf(s))
  expect(at[0]).toBeGreaterThan(-1)
  expect(at).toEqual([...at].sort((a, b) => a - b))
})

test('/privacy links to GitHub, names who handles the data, and holds no email', async () => {
  const html = (await page({ public: true, owner: 'sesame', people: people(':memory:') })).replace(/<style>[\s\S]*?<\/style>/g, '')
  expect(html).toContain('run by <a href="https://github.com/ZSvedic">ZSvedic</a> on GitHub.')
  expect(html).toContain('<a href="https://github.com/ZSvedic/uxwoz/issues">Open an issue on GitHub</a>')
  for (const who of ['Railway', 'Resend', 'OpenRouter', 'OpenAI', 'Anthropic', 'speech recognition']) expect(html).toContain(who)
  expect(html).toContain('Backup copies are deleted after 60 days.')
  // The counts (analytics.ts), in the owner's approved words, each the last line of its list.
  expect(html).toContain(`<li>One cookie that keeps you signed in. No ads, and nothing that follows you to other sites.</li>
    <li>Counts of visits and of the features used: the kind of device and browser, the country and city, and the site you came from. Never what you type or make. <a href="https://stats.uxwoz.com/share/1ygVUYLTf83efXTx">See the numbers.</a></li>
  </ul>`)
  expect(html).toContain('<li>Visit counts are kept for 2 years.</li>\n  </ul>')
  expect(html).not.toMatch(/umami\.is|No tracking/)
  expect(html).not.toContain('@')
  expect(html).not.toContain('mailto:')
  expect(html).not.toMatch(/{{|<!--/) // no blank left unfilled
})
