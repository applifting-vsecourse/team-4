/** Hands generated content to the browser as a file to save. */
export function downloadFile(content: BlobPart, fileName: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = fileName
  anchor.click()
  // Revoked later: some browsers read the URL only after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
