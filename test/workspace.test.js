import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, cp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('preview, individual decisions, accept all, undo, clear and local persistence', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'musepad-'))
  t.after(() => rm(dir, { recursive:true }))
  await cp('web', dir, { recursive:true })
  await writeFile(join(dir,'config.js'), 'export default {}')
  const element = () => ({
    children:[], append(...items) { this.children.push(...items) },
    replaceChildren() { this.children = [] }, setAttribute() {}, focus() {}
  })
  const elements = {}
  const get = id => elements[id] ??= element()
  globalThis.document = { getElementById:get, querySelector:get, createElement:element }
  let saved
  globalThis.localStorage = {
    getItem:() => saved, setItem:(_,value) => { saved = value }, removeItem:() => { saved = null }
  }
  await import(join(dir,'app.js'))
  const field = get('text')
  field.value = 'teh dog was definately here'
  field.oninput()
  get('preview').onclick()
  assert.equal(field.value,'the dog was definitely here')
  assert.equal(saved,'teh dog was definately here')
  get('draft').onclick()
  const decide = i => get('results').children[0].children.at(-1).children[i].onclick()
  decide(0)
  assert.equal(saved,'the dog was definately here')
  decide(1)
  assert.equal(get('count').textContent,0)
  get('undo').onclick()
  get('all').onclick()
  assert.equal(saved,'the dog was definitely here')
  get('clear').onclick()
  assert.equal(saved,null)
  get('undo').onclick()
  assert.equal(saved,'the dog was definitely here')
})
