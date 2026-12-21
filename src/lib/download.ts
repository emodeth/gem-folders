/** Saves `content` as a local file via a Blob URL and a temporary anchor. No network. */
export const downloadTextFile = (
  filename: string,
  content: string,
  mimeType = "text/plain"
): void => {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  anchor.rel = "noopener"
  anchor.style.display = "none"
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  // Revoke after the click has been handled.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export const todayStamp = (date: Date = new Date()) => date.toISOString().slice(0, 10)
