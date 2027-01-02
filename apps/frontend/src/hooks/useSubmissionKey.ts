import { useState } from "react"

/**
 * The key of a create request, one per opening of its dialog. It stays when the
 * values change: after a lost answer only the server knows whether the first
 * attempt was saved, and the same key makes it refuse a second record instead
 * of adding one. Opening the dialog again starts a new record.
 */
export function useSubmissionKey(isOpen = true): string {
  const [key, setKey] = useState(() => crypto.randomUUID())
  const [isOpenBefore, setIsOpenBefore] = useState(isOpen)
  if (isOpen !== isOpenBefore) {
    setIsOpenBefore(isOpen)
    // Not on closing: a late click while the dialog fades repeats the same record.
    if (isOpen) setKey(crypto.randomUUID())
  }
  return key
}
