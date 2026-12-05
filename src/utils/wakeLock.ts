/**
 * Screen Wake Lock manager for keeping Android tablets & iOS devices awake
 * while throwing darts without touching the screen.
 *
 * Uses the W3C Screen Wake Lock API (`navigator.wakeLock.request('screen')`),
 * supported on Android Chrome 84+, iOS Safari 16.4+, and desktop Chrome/Edge
 * under HTTPS.
 */

export function isWakeLockSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'wakeLock' in navigator &&
    typeof navigator.wakeLock?.request === 'function'
  )
}

export class ScreenWakeLockManager {
  private sentinel: WakeLockSentinel | null = null
  private enabled = false
  private onStateChange?: (active: boolean) => void

  constructor(onStateChange?: (active: boolean) => void) {
    this.onStateChange = onStateChange
  }

  private handleRelease = () => {
    this.sentinel = null
    this.onStateChange?.(false)
  }

  private handleVisibilityChange = () => {
    if (
      this.enabled &&
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible' &&
      !this.sentinel
    ) {
      void this.acquire()
    }
  }

  private handleUserGesture = () => {
    if (this.enabled && !this.sentinel) {
      void this.acquire()
    }
  }

  async acquire(): Promise<boolean> {
    if (!isWakeLockSupported()) return false
    if (
      typeof document !== 'undefined' &&
      document.visibilityState !== 'visible'
    ) {
      return false
    }
    if (this.sentinel && !this.sentinel.released) {
      return true
    }

    try {
      const sentinel = await navigator.wakeLock.request('screen')
      this.sentinel = sentinel
      sentinel.addEventListener('release', this.handleRelease)
      this.onStateChange?.(true)
      return true
    } catch {
      this.sentinel = null
      this.onStateChange?.(false)
      return false
    }
  }

  async enable(): Promise<boolean> {
    this.enabled = true
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange)
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this.handleUserGesture, {
        passive: true,
      })
    }
    return this.acquire()
  }

  async disable(): Promise<void> {
    this.enabled = false
    if (typeof document !== 'undefined') {
      document.removeEventListener(
        'visibilitychange',
        this.handleVisibilityChange,
      )
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.handleUserGesture)
    }
    if (this.sentinel) {
      const current = this.sentinel
      this.sentinel = null
      current.removeEventListener('release', this.handleRelease)
      try {
        await current.release()
      } catch {
        // Ignore release error
      }
    }
    this.onStateChange?.(false)
  }
}
