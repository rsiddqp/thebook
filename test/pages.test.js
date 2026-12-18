import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import config from '../web/config.js'

test('branch root serves the editor and every module without a build', async () => {
  const root = new URL('https://rsiddqp.github.io/thebook/')
  const seen = new Set()
  async function visit(url) {
    assert.ok(url.href.startsWith(root.href))
    if (seen.has(url.href)) return
    seen.add(url.href)
    const path = url.href.slice(root.href.length) || 'index.html'
    const source = await readFile(path, 'utf8')
    if (path === 'index.html') assert.match(source, /<textarea id="text"/)
    const references = path.endsWith('.html') ? /(?:href|src)="([^"]+)"/g : /from '([^']+)'/g
    for (const [, ref] of source.matchAll(references)) await visit(new URL(ref, url))
  }
  await visit(root)
  for (const asset of ['app.js','editor.js','style.css','config.js'])
    assert.ok(seen.has(new URL('web/' + asset, root).href))
  assert.deepEqual(config, {})
})
