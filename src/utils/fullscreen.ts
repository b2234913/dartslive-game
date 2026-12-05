interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null
  webkitFullscreenEnabled?: boolean
  webkitExitFullscreen?: () => Promise<void> | void
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void
}

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false
  const doc = document as FullscreenDocument
  const root = document.documentElement as FullscreenElement
  const enabled =
    doc.fullscreenEnabled === true || doc.webkitFullscreenEnabled === true
  const hasRequest =
    typeof root.requestFullscreen === 'function' ||
    typeof root.webkitRequestFullscreen === 'function'
  return enabled && hasRequest
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false
  const doc = document as FullscreenDocument
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement)
}

export async function toggleFullscreen(): Promise<boolean> {
  if (!isFullscreenSupported()) return false
  const doc = document as FullscreenDocument
  const root = document.documentElement as FullscreenElement

  try {
    if (isFullscreenActive()) {
      if (typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen()
      } else if (typeof doc.webkitExitFullscreen === 'function') {
        await doc.webkitExitFullscreen()
      }
      return false
    }

    if (typeof root.requestFullscreen === 'function') {
      await root.requestFullscreen({ navigationUI: 'hide' })
    } else if (typeof root.webkitRequestFullscreen === 'function') {
      await root.webkitRequestFullscreen()
    }
    return isFullscreenActive()
  } catch {
    return isFullscreenActive()
  }
}

export function subscribeFullscreenChange(listener: () => void): () => void {
  if (typeof document === 'undefined') return () => {}
  document.addEventListener('fullscreenchange', listener)
  document.addEventListener('webkitfullscreenchange', listener)
  return () => {
    document.removeEventListener('fullscreenchange', listener)
    document.removeEventListener('webkitfullscreenchange', listener)
  }
}
