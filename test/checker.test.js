import { suggestions } from '../web/checker.js'
import { apply, localReview } from '../web/editor.js'
import test from 'node:test'
import assert from 'node:assert/strict'

function problem(start, original, fix, kind = 0) {
  return {
    span: () => ({ start }),
    get_problem_text: () => original,
    suggestions: () => [{ kind:() => kind, get_replacement_text:() => fix }],
    lint_kind_pretty: () => 'Spelling',
    message: () => 'Check this word.'
  }
}
test('combine spelling with sentence boundaries, skipping quotes and duplicate results', () => {
  const text = 'writng is “fun” and enjoiable'
  const extra = suggestions(text, [
    problem(0,'writng','writing'), problem(0,'writng','wrong'), problem(12,'fun','funny'),
    problem(text.indexOf('enjoiable'),'enjoiable','enjoyable')
  ])
  assert.equal(apply(text, localReview(text,extra)), 'Writing is “fun” and enjoyable.')
})
test('interpret Harper span offsets after emoji, insertions, deletions and stale edits', () => {
  const text = '😄 Oh yes yes'
  const edits = suggestions(text, [problem(2,'Oh',',',2), problem(8,' yes','',1), problem(0,'gone','no')])
  assert.equal(apply(text, edits), '😄 Oh, yes')
})
