// Offsets always refer to the current draft. Never guess which repeated span an AI meant.
export const categories = ['Grammar', 'Spelling', 'Punctuation', 'Clarity', 'Word choice', 'Repetition', 'Structure', 'Filler']

export function validateReview(text, review) {
  if (!Array.isArray(review?.edits) || typeof review.tone !== 'string' || !review.tone.trim())
    throw Error('Incomplete review')
  const edits = review.edits.map(({ original, replacement, reason, category }) => {
    if (![original, replacement, reason].every(value => typeof value === 'string') ||
        !original.trim() || !reason.trim() || original === replacement || !categories.includes(category))
      throw Error('Invalid correction')
    const start = text.indexOf(original)
    if (start < 0 || start !== text.lastIndexOf(original)) throw Error('Ambiguous correction')
    return { start, original, replacement, reason, category }
  }).sort((a,b) => a.start - b.start)
  for (let i = 1; i < edits.length; i++) {
    if (edits[i].start < edits[i-1].start + edits[i-1].original.length) throw Error('Overlapping corrections')
  }
  return { edits, tone: review.tone }
}

export function apply(text, edits) {
  for (const { start, original, replacement } of [...edits].reverse()) {
    if (!text.startsWith(original, start)) throw Error('Draft has changed')
    text = text.slice(0, start) + replacement + text.slice(start + original.length)
  }
  return text
}

export function localReview(text, extra = []) {
  const edits = []
  const protectedSpans = [...text.matchAll(/https?:\/\/\S+|\S+@\S+|`[^`]*`|“[^”]*”|"[^"]*"/g)]
  function check(pattern, category, fix, reason) {
    for (const match of text.matchAll(pattern)) {
      const start = match.index, original = match[0], end = start + original.length
      if (protectedSpans.some(m => m.index < end && start < m.index + m[0].length) ||
          edits.some(e => e.start < end && start < e.start + e.original.length)) continue
      let replacement = fix(match)
      if (/^[A-Z]/.test(original)) replacement = replacement.replace(/^./, c => c.toUpperCase())
      if (/^[A-Z ]+$/.test(original)) replacement = replacement.toUpperCase()
      edits.push({ start, original, replacement, category, reason })
    }
  }
  const typos = { teh:'the', recieve:'receive', seperate:'separate', definately:'definitely',
    occured:'occurred', untill:'until', wierd:'weird', becuase:'because', alot:'a lot',
    accomodate:'accommodate', tommorow:'tomorrow', adress:'address', writting:'writing',
    grammer:'grammar', speling:'spelling', sentance:'sentence', mispelled:'misspelled',
    erors:'errors', erros:'errors', thier:'their', assitant:'assistant', imporant:'important',
    writen:'written', reallly:'really', neccessary:'necessary', wich:'which', freind:'friend',
    tomorow:'tomorrow', langauge:'language', poeple:'people', shoud:'should', woud:'would',
    analsye:'analyse', analysie:'analyse', analyrise:'analyse', analyrsie:'analyse', analayse:'analyse' }
  check(new RegExp('\\b(' + Object.keys(typos).join('|') + ')\\b','gi'), 'Spelling',
    m => typos[m[0].toLowerCase()], 'Correct the spelling.')
  check(/\b(the|and|to|of|in|a|my|we|I|you|is|for|on|it) +\1\b/gi, 'Repetition', m => m[1], 'Remove a repeated word.')
  check(/\b(he|she|it) dont\b(?!['’])/gi, 'Grammar', m => m[1] + " doesn’t", 'Match the verb to the singular subject.')
  check(/\b(he|she|it) don(['’])t\b/gi, 'Grammar', m => m[1] + ' doesn' + m[2] + 't', 'Use the singular verb and keep the contraction.')
  check(/\b(we|they|you) was\b/gi, 'Grammar', m => m[1] + ' were', 'Use “were” with this subject.')
  check(/\bi\b/g, 'Grammar', () => 'I', 'Capitalise the first-person pronoun.')
  check(/ +([,;])([a-zA-Z])/g, 'Punctuation', m => m[1] + ' ' + m[2], 'Move the space after the punctuation mark.')
  check(/ +([,!?;:]|\.(?!\.))/g, 'Punctuation', m => m[1], 'Remove the space before punctuation.')
  check(/[,;]([a-zA-Z])/g, 'Punctuation', m => m[0][0] + ' ' + m[1], 'Add a space after the punctuation mark.')
  check(/\bin order to\b/gi, 'Filler', () => 'to', '“To” already expresses purpose.')
  check(/\bdue to the fact that\b/gi, 'Clarity', () => 'because', 'State the cause directly.')
  check(/\bmake a decision\b/gi, 'Word choice', () => 'decide', 'Use a direct verb.')
  check(/\bthe reason (is|was) because\b/gi, 'Structure', m => 'the reason ' + m[1] + ' that', 'Avoid introducing the cause twice.')
  check(/\bfor (it|him|her|them|us|me|you) (?=(?:read|write|sound|work|look|feel|make|get|be|have|run|do|go|see|understand|know|learn|take|come|use|find|say|finish|start)\b)/gi,
    'Grammar', m => m[0] + 'to ', 'Add “to” before the infinitive.')
  check(/\b(we|they|you) (is|has|does)\b/gi, 'Grammar',
    m => m[1] + ' ' + ({is:'are',has:'have',does:'do'})[m[2].toLowerCase()], 'Match the verb to its subject.')
  check(/\b(he|she|it) (are|have)\b/gi, 'Grammar',
    m => m[1] + ' ' + ({are:'is',have:'has'})[m[2].toLowerCase()], 'Check agreement with the singular subject.')
  check(/\b(should|would|could|might|must) of\b/gi, 'Grammar', m => m[1] + ' have', 'Use “have” after this modal verb.')
  check(/\b(dont|doesnt|didnt|isnt|wasnt|werent|wont|wouldnt|couldnt|shouldnt|hasnt|havent|arent)\b/gi,
    'Punctuation', m => m[0].slice(0,-1) + '’t', 'Restore the apostrophe in the contraction.')
  check(/\b(at this point in time|at the present time)\b/gi, 'Filler', () => 'now', 'Say when in one word.')
  check(/\b(in the event that|in the case that)\b/gi, 'Clarity', () => 'if', 'Introduce the condition directly.')
  check(/\b(in my personal opinion|in my own opinion)\b/gi, 'Repetition', () => 'in my opinion', '“My” already identifies whose opinion this is.')
  check(/\b(come up with a plan to|make an attempt to)\b/gi, 'Word choice',
    m => /^come/i.test(m[0]) ? 'plan to' : 'try to', 'A direct verb keeps the sentence moving.')
  check(/\b(?!had |that |very |really |bye |never |more )([a-z]{3,}) +\1\b/gi, 'Repetition', m => m[1], 'Check whether this repetition is intentional.')

  for (const edit of extra) {
    const { start, original } = edit
    const end = start + original.length
    if (!text.startsWith(original, start) ||
        protectedSpans.some(m => m.index < end && start < m.index + m[0].length) ||
        edits.some(e => e.start < end && start < e.start + e.original.length)) continue
    edits.push({ ...edit })
  }
  // Fold sentence boundaries into existing word edits so the preview has no conflicts.
  function boundary(start, original, transform, reason, closing = false) {
    if (protectedSpans.some(m => m.index <= start && start < m.index + m[0].length)) return
    const edit = edits.find(e => e.start < start + original.length && start < e.start + e.original.length)
    if (edit) {
      if (!edit.replacement) return
      if (closing ? edit.start + edit.original.length !== start + original.length : edit.start !== start) return
      const replacement = transform(edit.replacement)
      if (replacement !== edit.replacement) {
        edit.replacement = replacement
        edit.reason += ' ' + reason
      }
    } else {
      edits.push({start, original, replacement:transform(original), category:'Punctuation', reason})
    }
  }
  for (const m of text.matchAll(/(?:^|[.!?]\s+|\n\s*)([a-z][a-z']*)\b/g)) {
    const start = m.index + m[0].length - m[1].length
    if (/\b(?:e\.g|i\.e|etc|vs|Dr|Mr|Ms|Mrs)\.\s+$/i.test(text.slice(Math.max(0,start-12), start))) continue
    boundary(start, m[1], s => s.replace(/^./, c => c.toUpperCase()), 'Capitalise the start of the sentence.')
  }
  for (const m of text.matchAll(/[^\n]+/g)) {
    const line = m[0].trimEnd()
    const last = line.match(/[a-zA-Z0-9]+$/)
    if (!last || line.trim().split(/\s+/).length < 4 || /^\s*(?:[-*#]|\d+\.)\s/.test(line)) continue
    const mark = /^(?:who|what|where|when|why|how|can you|could you|do you|is it)\b/i.test(line.trim()) ? '?' : '.'
    boundary(m.index + last.index, last[0], s => /[.?!]$/.test(s) ? s : s + mark, 'Add closing punctuation.', true)
  }
  return edits.sort((a,b) => a.start - b.start)
}
