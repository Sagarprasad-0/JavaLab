// Helpers to convert between .ijnb (nbformat v4 JSON) and the in-memory cell model.

export const newId = () => Math.random().toString(36).slice(2, 10)

export function srcToString(src) {
  if (Array.isArray(src)) return src.join('')
  return typeof src === 'string' ? src : ''
}

export function stringToSrc(s) {
  if (!s) return []
  const parts = s.split('\n')
  return parts.map((p, i) => (i < parts.length - 1 ? p + '\n' : p))
}

export function parseNotebook(content) {
  let json
  try { json = JSON.parse(content) } catch { json = null }
  if (!json || !Array.isArray(json.cells)) json = { cells: [], metadata: {} }
  const cells = json.cells.map((c) => ({
    id: c.id || newId(),
    cell_type: c.cell_type === 'markdown' ? 'markdown' : 'code',
    source: srcToString(c.source),
    outputs: Array.isArray(c.outputs) ? c.outputs : [],
    execution_count: c.execution_count ?? null,
  }))
  return { cells, metadata: json.metadata || {} }
}

export const DEFAULT_META = {
  kernelspec: { display_name: 'Java (JShell)', language: 'java', name: 'java' },
  language_info: { name: 'java', file_extension: '.java', mimetype: 'text/x-java-source' },
}

export function serializeNotebook(cells, metadata) {
  const nb = {
    cells: cells.map((c) => {
      const base = { cell_type: c.cell_type, id: c.id, metadata: {}, source: stringToSrc(c.source) }
      if (c.cell_type === 'code') {
        base.execution_count = c.execution_count ?? null
        base.outputs = c.outputs || []
      }
      return base
    }),
    metadata: { ...DEFAULT_META, ...(metadata || {}) },
    nbformat: 4,
    nbformat_minor: 5,
  }
  return JSON.stringify(nb, null, 2)
}

/** Converts a JShell result into nbformat-style outputs. */
export function resultToOutputs(res, count) {
  const outs = []
  if (res.stdout) outs.push({ output_type: 'stream', name: 'stdout', text: res.stdout })
  if (res.stderr) outs.push({ output_type: 'stream', name: 'stderr', text: res.stderr })
  if (res.status === 'ok') {
    if (res.value != null) outs.push({ output_type: 'execute_result', execution_count: count, data: { 'text/plain': res.value } })
  } else {
    outs.push({
      output_type: 'error',
      ename: res.ename || 'Error',
      evalue: res.evalue || '',
      traceback: res.traceback || [],
      errors: res.errors || [],
      status: res.status,
    })
  }
  if (res.durationMs != null) outs.push({ output_type: 'meta', durationMs: res.durationMs })
  return outs
}

/** Same for standalone .java runs (REST result). */
export function javaResultToOutputs(res) {
  const outs = []
  if (res.stdout) outs.push({ output_type: 'stream', name: 'stdout', text: res.stdout })
  if (res.status === 'compile_error') {
    outs.push({ output_type: 'error', ename: 'CompilationError', evalue: `${(res.errors || []).filter((e) => e.severity === 'error').length || 1} compiler error(s)`, traceback: [res.stderr || ''], errors: res.errors || [], status: 'error' })
  } else if (res.status === 'runtime_error') {
    outs.push({ output_type: 'error', ename: 'RuntimeError', evalue: `Process exited with code ${res.exitCode}`, traceback: [res.stderr || ''], errors: res.errors || [], status: 'error' })
  } else if (res.status === 'timeout') {
    outs.push({ output_type: 'error', ename: 'TimeoutException', evalue: res.stderr || 'Time limit exceeded', traceback: [], errors: [], status: 'timeout' })
  } else if (res.stderr) {
    outs.push({ output_type: 'stream', name: 'stderr', text: res.stderr })
  }
  if (res.durationMs != null) outs.push({ output_type: 'meta', durationMs: res.durationMs })
  return outs
}

export function errorToText(out) {
  if (!out) return ''
  const lines = [`${out.ename}: ${out.evalue}`]
  ;(out.errors || []).forEach((e) => lines.push(`  line ${e.line}: ${e.message}`))
  ;(out.traceback || []).forEach((t) => lines.push(t))
  return lines.join('\n')
}
