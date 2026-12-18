import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, cp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

function setup() {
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
  return { get, saved: () => saved }
}

test('preview, individual decisions, accept all, undo, clear and local persistence', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'musepad-'))
  t.after(() => rm(dir, { recursive:true }))
  await cp('web', dir, { recursive:true })
  await writeFile(join(dir,'config.js'), 'export default {}')
  const { get, saved } = setup()
  await import(join(dir,'app.js'))
  const field = get('text')
  field.value = 'teh dog was definately here'
  field.oninput()
  get('preview').onclick()
  assert.equal(field.value,'The dog was definitely here.')
  assert.equal(saved(),'teh dog was definately here')
  get('draft').onclick()
  const decide = i => get('results').children[0].children.at(-1).children[i].onclick()
  decide(0)
  assert.equal(saved(),'The dog was definately here')
  decide(1)
  assert.equal(get('count').textContent,1)
  get('undo').onclick()
  get('all').onclick()
  assert.equal(saved(),'The dog was definitely here.')
  get('clear').onclick()
  assert.equal(saved(),null)
  get('undo').onclick()
  assert.equal(saved(),'The dog was definitely here.')
})

test('Check writing handles delays, stale results and unavailable English engine', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'musepad-'))
  t.after(() => rm(dir, { recursive:true }))
  await cp('web', dir, { recursive:true })
  await writeFile(join(dir,'checker.js'), 'export const checkEnglish = () => new Promise((resolve,reject) => { globalThis.respond = { resolve, reject } })')
  const { get } = setup()
  await import(join(dir, 'app.js'))
  const field = get('text')
  field.value = 'My mssage.'
  field.oninput()
  get('check').onclick()
  globalThis.respond.resolve([{ start:3, original:'mssage', replacement:'message', category:'Spelling', reason:'Typo' }])
  await new Promise(setImmediate)
  get('preview').onclick()
  assert.equal(field.value, 'My message.')
  get('draft').onclick()
  get('check').onclick()
  field.value = 'My new draft.'
  field.oninput()
  globalThis.respond.resolve([])
  await new Promise(setImmediate)
  assert.equal(field.value, 'My new draft.')
  get('check').onclick()
  globalThis.respond.reject(Error('Offline'))
  await new Promise(setImmediate)
  assert.match(get('status').textContent, /Basic checks only/)
  assert.equal(get('check').disabled, false)
})
