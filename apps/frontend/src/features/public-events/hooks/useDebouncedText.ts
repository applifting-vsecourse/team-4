import { useEffect, useRef, useState } from "react"

/**
 * A text field whose value reaches `onCommit` once typing pauses, so a search
 * that asks the server does not ask per keystroke. The field follows `committed`
 * when something else changes it, such as clearing the filters; blank text is
 * committed as `undefined`. `discard` forgets pending text without committing it.
 */
export function useDebouncedText(
  committed: string | undefined,
  onCommit: (value: string | undefined) => void,
  delayMs = 300,
) {
  // `seen` is the last value this field committed or took over. The owner
  // may confirm a commit late, so only a change of `committed` that is not ours
  // replaces the text, and it does so while rendering.
  const [state, setState] = useState({ text: committed ?? "", seen: committed, prev: committed })
  if (committed !== state.prev) {
    setState(
      committed === state.seen
        ? { ...state, prev: committed }
        : { text: committed ?? "", seen: committed, prev: committed },
    )
  }

  const latestOnCommit = useRef(onCommit)
  useEffect(() => {
    latestOnCommit.current = onCommit
  })

  const { text, seen } = state
  useEffect(() => {
    const next = text.trim() ? text : undefined
    if (next === seen) return
    const timer = setTimeout(() => {
      setState((current) => ({ ...current, seen: next }))
      latestOnCommit.current(next)
    }, delayMs)
    return () => clearTimeout(timer)
  }, [text, seen, delayMs])

  const setText = (value: string) => setState((current) => ({ ...current, text: value }))
  // Drops what was typed and the commit that was waiting for a pause, for the
  // owner that clears the value itself.
  const discard = () => setState((current) => ({ ...current, text: "", seen: undefined }))
  // Commits at once, so the pause that follows typing has nothing left to send.
  const clear = () => {
    discard()
    latestOnCommit.current(undefined)
  }

  return { text, setText, clear, discard }
}
