import { useEffect, useRef, useState } from "react"

/**
 * A text field whose value reaches `onCommit` once typing pauses, so a search
 * that asks the server does not ask per keystroke. The field follows `committed`
 * when something else changes it, such as clearing the filters; blank text is
 * committed as `undefined`. A new `resetToken` forgets pending text without
 * committing it, for an owner that resets the value itself.
 */
export function useDebouncedText(
  committed: string | undefined,
  onCommit: (value: string | undefined) => void,
  { resetToken = 0, delayMs = 300 }: { resetToken?: number; delayMs?: number } = {},
) {
  // `seen` is the last value this field committed or took over. The owner
  // may confirm a commit late, so only a change of `committed` that is not ours
  // replaces the text, and it does so while rendering.
  const [state, setState] = useState({
    text: committed ?? "",
    seen: committed,
    prev: committed,
    token: resetToken,
  })
  if (resetToken !== state.token) {
    setState({ text: "", seen: undefined, prev: committed, token: resetToken })
  } else if (committed !== state.prev) {
    setState(
      committed === state.seen
        ? { ...state, prev: committed }
        : { ...state, text: committed ?? "", seen: committed, prev: committed },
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
  // Commits at once, so the pause that follows typing has nothing left to send.
  const clear = () => {
    setState((current) => ({ ...current, text: "", seen: undefined }))
    latestOnCommit.current(undefined)
  }

  return { text, setText, clear }
}
