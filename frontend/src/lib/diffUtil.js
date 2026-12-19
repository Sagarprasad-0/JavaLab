import { diffLines } from 'diff'
import { parseNotebook } from './notebook.js'

/** Turns file content into plain text so jsdiff can compare it line by line. */
export function textForDiff(kind, content) {
  if (kind === 'java') return content || ''
  const nb = parseNotebook(content || '')
  return nb.cells
    .map((c, i) => `# ── cell ${i + 1} [${c.cell_type}] ─────────────\n${c.source.replace(/\n+$/, '')}\n`)
    .join('\n')
}

export function summarize(kind, oldContent, newContent) {
  const parts = diffLines(textForDiff(kind, oldContent), textForDiff(kind, newContent))
  let added = 0
  let removed = 0
  parts.forEach((p) => {
    const n = p.count ?? p.value.split('\n').length - 1
    if (p.added) added += n
    else if (p.removed) removed += n
  })
  const out = { added, removed, parts, cells: null }
  if (kind === 'ijnb') {
    const a = parseNotebook(oldContent || '').cells
    const b = parseNotebook(newContent || '').cells
    const am = new Map(a.map((c) => [c.id, c]))
    const bm = new Map(b.map((c) => [c.id, c]))
    out.cells = {
      added: b.filter((c) => !am.has(c.id)).length,
      removed: a.filter((c) => !bm.has(c.id)).length,
      modified: b.filter((c) => am.has(c.id) && am.get(c.id).source !== c.source).length,
    }
  }
  return out
}
