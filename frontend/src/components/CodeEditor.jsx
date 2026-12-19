import { useEffect, useRef } from 'react'
import * as Y from 'yjs'
import { basicSetup, EditorView } from 'codemirror'
import { EditorState, Prec } from '@codemirror/state'
import { keymap } from '@codemirror/view'
import { java } from '@codemirror/lang-java'
import { markdown } from '@codemirror/lang-markdown'
import { oneDark } from '@codemirror/theme-one-dark'
import { yCollab } from 'y-codemirror.next'

/**
 * CodeMirror 6 editor bound to a shared Y.Text (live multi-user editing + colored cursors).
 */
export default function CodeEditor({ ytext, awareness, readOnly, dark, lang = 'java', onRun, onFocus, onBlur, autoFocus }) {
  const host = useRef(null)
  const cb = useRef({})
  cb.current = { onRun, onFocus, onBlur }

  useEffect(() => {
    if (!ytext || !host.current) return
    const undoManager = new Y.UndoManager(ytext)
    const run = () => { cb.current.onRun?.(); return true }
    const extensions = [
      yCollab(ytext, awareness, { undoManager }),
      basicSetup,
      lang === 'markdown' ? markdown() : java(),
      lang === 'markdown' ? EditorView.lineWrapping : [],
      dark ? oneDark : [],
      Prec.highest(keymap.of([{ key: 'Shift-Enter', run }, { key: 'Mod-Enter', run }])),
      EditorView.domEventHandlers({
        focus: () => { cb.current.onFocus?.() },
        blur: () => { cb.current.onBlur?.() },
      }),
      readOnly ? [EditorState.readOnly.of(true), EditorView.editable.of(false)] : [],
    ]
    const view = new EditorView({
      state: EditorState.create({ doc: ytext.toString(), extensions }),
      parent: host.current,
    })
    if (autoFocus) view.focus()
    return () => { view.destroy(); undoManager.destroy() }
  }, [ytext, awareness, readOnly, dark, lang, autoFocus])

  return <div ref={host} className="h-full min-w-0" />
}
