// Load only after there is writing to review. No draft content goes into the URLs.
let loading
async function loadEngine() {
  const base = 'https://unpkg.com/harper.js@2.4.0/dist/'
  const [{ LocalLinter }, { binaryInlined }] = await Promise.all([
    import(base + 'index.js'), import(base + 'binaryInlined.js')
  ])
  // Australian English. The enum is exported by the WASM package.
  return new LocalLinter({ binary: binaryInlined, dialect: 2 })
}

export function suggestions(text, lints) {
  const edits = []
  const offsets = [0]
  for (const char of text) offsets.push(offsets.at(-1) + char.length)
  for (const lint of lints) {
    const span = lint.span()
    const options = lint.suggestions()
    try {
      const first = options[0]
      if (!first) continue
      const original = lint.get_problem_text()
      if (!original) continue
      // Check the actual source before accepting either character or UTF-16 indices.
      const start = [offsets[span.start], span.start].find(i =>
        Number.isInteger(i) && text.startsWith(original, i))
      if (start === undefined) continue
      const kind = first.kind()
      if (![0, 1, 2].includes(kind)) continue
      const replacement = kind === 1 ? '' : (kind === 2 ? original : '') + first.get_replacement_text()
      if (original === replacement) continue
      edits.push({ start, original, replacement, category:lint.lint_kind_pretty(), reason:lint.message() })
    } finally {
      for (const option of options) option.free?.()
      span.free?.()
      lint.free?.()
    }
  }
  return edits
}

export async function checkEnglish(text) {
  try {
    const engine = await (loading ??= loadEngine())
    return suggestions(text, await engine.lint(text, { language:'plaintext' }))
  } catch (error) {
    loading = undefined
    throw error
  }
}
