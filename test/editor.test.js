import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, localReview, validateReview, categories } from '../web/editor.js'

test('all eight categories, contractions and paragraphs', () => {
  const input = "We was late ,so I definately had to to make a decision in order to get home.\n\nThe reason was because I'd left due to the fact that it rained."
  const edits = localReview(input)
  assert.deepEqual(new Set(edits.map(e => e.category)), new Set(categories))
  assert.equal(apply(input, edits), "We were late, so I definitely had to decide to get home.\n\nThe reason was that I'd left because it rained.")
})
test('preserve voice, quoted text and links', () => {
  assert.deepEqual(localReview('Yeah, nah. “Teh” is what she wrote. https://teh.example'), [])
})
test('exact offsets with repeated text and emoji', () => {
  const input = '😎 teh teh'
  assert.equal(apply(input, localReview(input).slice(1)), '😎 teh the')
  assert.throws(() => apply('new draft', localReview(input)))
})
test('validate server spans and reject ambiguous or conflicting proposals', () => {
  const edit = original => ({ original, replacement:'', reason:'Repeated', category:'Repetition' })
  const review = (...parts) => validateReview('a a b', { edits:parts.map(edit), tone:'Direct' })
  assert.equal(apply('a a b', review('a a ').edits), 'b')
  for (const invalid of [['a'], ['x'], ['a a', 'a b']]) assert.throws(() => review(...invalid))
})

test('Pages fallback detects grammar, spelling and sentence boundaries without a service', () => {
  const input = 'the important thing is for it read well. and analyrsie the writing and come up with a better predictive scene'
  const edits = localReview(input)
  assert.equal(edits.length, 5)
  assert.equal(apply(input, edits), 'The important thing is for it to read well. And analyse the writing and come up with a better predictive scene.')
  const other = 'we need it for them work together. she should of called'
  assert.equal(apply(other, localReview(other)), 'We need it for them to work together. She should have called.')
})

test('preserve deliberate repetition and the subjunctive', () => {
  assert.deepEqual(localReview('If it were up to me, I’d go very very slowly.'), [])
})
