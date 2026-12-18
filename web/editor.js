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

export function localReview(text) {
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
    accomodate:'accommodate', tommorow:'tomorrow', adress:'address', writting:'writing' }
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
  return edits.sort((a,b) => a.start - b.start)
}
