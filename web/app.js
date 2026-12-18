import { checkEnglish } from './checker.js'
import { localReview, apply, validateReview } from './editor.js'
import config from './config.js'
const { url, key } = config

const $ = id => document.getElementById(id)
const field = $('text')
const dialog = document.querySelector('dialog')
const storageKey = 'musepad:draft:v2'
let text = '', edits = [], tone = '', preview = false, token = '', pending
const history = []
try { text = localStorage.getItem(storageKey) || '' } catch {}
document.querySelector('.review').hidden = !(url && key)

function node(tag, value, className = '') {
  const el = document.createElement(tag)
  el.textContent = value
  el.className = className
  return el
}

function checkpoint() {
  history.push({ text, edits, tone })
  if (history.length > 30) history.shift()
}

function cancelReview() {
  pending?.abort()
  pending = null
  $('notice').textContent = ''
}

let version = 0, timer
function stopCheck() {
  clearTimeout(timer)
  version++
  $('check').disabled = !text.trim()
  $('check').textContent = 'Check writing'
  $('status').textContent = ''
}

async function runCheck() {
  stopCheck()
  cancelReview()
  const current = version
  const source = text
  if (!source.trim()) return
  $('status').textContent = 'Checking English on this device…'
  $('check').disabled = true
  $('check').textContent = 'Checking…'
  let deadline
  try {
    const extra = await Promise.race([
      checkEnglish(source),
      new Promise((_, reject) => { deadline = setTimeout(reject, 20000) })
    ])
    if (current !== version) return
    edits = localReview(source, extra)
    tone = ''
    if (!edits.length) preview = false
    render()
    $('status').textContent = 'Checked on this device · English (AU)'
  } catch {
    if (current !== version) return
    $('status').textContent = 'Basic checks only. The English checker couldn’t load. Try again.'
  } finally {
    clearTimeout(deadline)
    if (current === version) {
      $('check').textContent = 'Check writing'
      $('check').disabled = false
    }
  }
}
$('check').onclick = () => {
  reset(text, false)
  runCheck()
}

function reset(value, automatic = true) {
  text = value
  stopCheck()
  edits = localReview(value)
  if (automatic && text.trim()) {
    $('status').textContent = 'Checking as you type…'
    timer = setTimeout(runCheck, 650)
  }
  tone = ''
  preview = false
  $('results').scrollTop = 0
  render()
}

function decide(edit, accept) {
  stopCheck()
  checkpoint()
  if (accept) text = apply(text, [edit])
  const delta = accept ? edit.replacement.length - edit.original.length : 0
  edits = edits.filter(e => e !== edit).map(e =>
    e.start > edit.start ? { ...e, start: e.start + delta } : e)
  if (!accept) tone = ''
  if (!edits.length) preview = false
  render()
}

function card(edit) {
  const el = node('article', '')
  const change = node('button', '', 'change')
  change.title = 'Locate in draft'
  const visible = value => value.trim() ? value : value ? 'Space' : 'Remove'
  change.append(node('del', visible(edit.original)), ' → ', node('ins', visible(edit.replacement)))
  change.onclick = () => {
    preview = false
    render()
    field.focus()
    field.setSelectionRange(edit.start, edit.start + edit.original.length)
  }
  const controls = node('div', '', 'tools')
  const accept = node('button', 'Accept', 'primary')
  const dismiss = node('button', 'Dismiss')
  accept.onclick = () => decide(edit, true)
  dismiss.onclick = () => decide(edit, false)
  controls.append(accept, dismiss)
  el.append(node('strong', edit.category), change, node('p', edit.reason), controls)
  return el
}

function render() {
  cancelReview()
  const shown = preview ? apply(text, edits) : text
  if (field.value !== shown) field.value = shown
  field.readOnly = preview
  field.setAttribute('aria-label', preview ? 'Revised text' : 'Your draft')
  $('draft').setAttribute('aria-pressed', !preview)
  $('preview').setAttribute('aria-pressed', preview)
  $('preview').disabled = $('all').hidden = !edits.length
  $('example').hidden = !!text
  $('clear').hidden = !text
  $('copy').disabled = !shown
  $('undo').disabled = !history.length
  $('review').disabled = !text.trim() || text.length > 12000
  if (text.length > 12000) $('notice').textContent = 'AI review supports up to 12,000 characters. Try a shorter passage.'
  const words = shown.match(/\S+/g)?.length || 0
  $('words').textContent = words + (words === 1 ? ' word' : ' words')
  try {
    if (text) localStorage.setItem(storageKey, text)
    else localStorage.removeItem(storageKey)
    $('saved').textContent = preview ? 'Preview only' : text ? 'Draft saved locally' : 'Local draft'
  } catch { $('saved').textContent = 'Local saving unavailable' }
  $('count').textContent = edits.length
  const results = $('results')
  results.replaceChildren()
  if (tone) {
    const details = node('details', '')
    details.open = true
    details.append(node('summary', 'Tone of the revision'), node('p', tone))
    results.append(details)
  }
  if (!edits.length) {
    const empty = node('div', '', 'empty')
    empty.append(node('h3', !text ? 'Ready when you are' : tone ? 'Review complete' : 'No open suggestions'),
      node('p', !text ? 'Type or paste a draft. Spelling and grammar checks run automatically.' :
      tone ? 'Your draft matches the reviewed text.' : 'Use Check writing to review the draft again.'))
    results.append(empty)
  }
  results.append(...edits.map(card))
}

field.oninput = () => {
  checkpoint()
  reset(field.value)
}
$('draft').onclick = () => { preview = false; render(); field.focus() }
$('preview').onclick = () => { preview = true; render() }
$('example').onclick = () => {
  checkpoint()
  reset("I definately wasn't ready to leave Melbourne. We was halfway to the the airport when I changed my mind.\n\nI asked the driver to pull over in order to make a decision. He laughed ,then turned the meter off.")
}
$('clear').onclick = () => { checkpoint(); reset(''); field.focus() }
$('all').onclick = () => {
  stopCheck()
  checkpoint()
  text = apply(text, edits)
  edits = []
  preview = false
  render()
}
$('undo').onclick = () => {
  stopCheck()
  const previous = history.pop()
  text = previous.text
  $('check').disabled = !text.trim()
  edits = previous.edits
  tone = previous.tone
  preview = false
  render()
}
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(field.value)
    $('copy').lastChild.textContent = 'Copied'
    setTimeout(() => { $('copy').lastChild.textContent = 'Copy' }, 1400)
  } catch {
    field.select()
    $('saved').textContent = 'Use your device’s Copy command'
  }
}

$('cancel').onclick = () => dialog.close()
dialog.onclose = () => { $('login').reset(); $('error').textContent = '' }
$('login').onsubmit = async event => {
  event.preventDefault()
  const submit = dialog.querySelector('.primary')
  submit.disabled = true
  try {
    const result = await fetch(url + '/auth/v1/token?grant_type=password', {
      method:'POST', headers:{ apikey:key, 'Content-Type':'application/json' },
      body:JSON.stringify(Object.fromEntries(new FormData($('login')))), signal:AbortSignal.timeout(15000)
    })
    const data = await result.json()
    if (!result.ok || !data.access_token) throw Error()
    if (!dialog.open) return
    token = data.access_token
    $('logout').hidden = false
    dialog.close()
    $('notice').textContent = 'Signed in. Review when ready.'
  } catch { $('error').textContent = 'Sign-in failed. Check your details and connection.' }
  finally { submit.disabled = false }
}
$('logout').onclick = () => {
  cancelReview()
  token = ''
  $('logout').hidden = true
  $('review').disabled = !text.trim() || text.length > 12000
}
$('review').onclick = async () => {
  if (!token) return dialog.showModal()
  stopCheck()
  const request = pending = new AbortController()
  $('review').disabled = true
  $('notice').textContent = 'Reviewing your draft…'
  let failure = 'AI review unavailable. Your draft and current suggestions are unchanged.'
  try {
    const result = await fetch(url + '/functions/v1/review-writing', {
      method:'POST', headers:{ apikey:key, Authorization:'Bearer ' + token, 'Content-Type':'application/json' },
      body:JSON.stringify({ text }), signal:AbortSignal.any([request.signal, AbortSignal.timeout(60000)])
    })
    if (request.signal.aborted) return
    if (result.status === 401) {
      token = ''
      $('logout').hidden = true
      failure = 'Session expired. Sign in again to review.'
    }
    if (result.status === 429) failure = 'Too many reviews. Please wait a minute.'
    if (!result.ok) throw Error()
    const data = await result.json()
    if (request.signal.aborted) return
    const review = validateReview(text, data)
    edits = review.edits
    tone = review.tone
    $('results').scrollTop = 0
    render()
  } catch {
    if (!request.signal.aborted) $('notice').textContent = failure
  } finally {
    if (pending === request) { pending = null; $('review').disabled = false }
  }
}
reset(text)
