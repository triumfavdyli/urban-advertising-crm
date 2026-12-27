import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))

// Many phones block the login cookie when the website calls the backend at its own address.
test('the production build calls the API on its own domain, whatever VITE_API_URL says', async (t) => {
  const { VITE_API_URL, NODE_ENV } = process.env
  t.after(() => {
    for (const [name, value] of Object.entries({ VITE_API_URL, NODE_ENV })) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  })
  delete process.env.NODE_ENV
  process.env.VITE_API_URL = 'https://other-site.example/api'

  const { output } = await build({ root, logLevel: 'silent', build: { write: false } })
  const code = output.map((file) => file.code ?? '').join('\n')
  assert.match(code, /baseURL:\s*["'`]\/api["'`]/)
  assert.doesNotMatch(code, /other-site\.example|localhost:5000/)
})

test('Netlify forwards /api to the backend before the rule for the pages', () => {
  const rules = readFileSync(`${root}/public/_redirects`, 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.startsWith('#'))
    .map((line) => line.trim().split(/\s+/))
  assert.deepEqual(rules, [
    ['/api/*', 'https://urban-advertising-crm.onrender.com/api/:splat', '200'],
    ['/*', '/index.html', '200'],
  ])
})
