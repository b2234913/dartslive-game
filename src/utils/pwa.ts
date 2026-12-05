export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export interface PwaDiagnostics {
  isSecureContext: boolean
  swSupported: boolean
  swControlled: boolean
  hasNativePrompt: boolean
  isAndroid: boolean
  isInAppBrowser: boolean
}

type Listener = () => void

let deferredPrompt: BeforeInstallPromptEvent | null = null
let initialized = false
const listeners = new Set<Listener>()

function notify() {
  for (const fn of listeners) {
    fn()
  }
}

export function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone,
  )
  return (
    iosStandalone ||
    window.matchMedia?.('(display-mode: standalone)').matches === true
  )
}

export function getPwaDiagnostics(): PwaDiagnostics {
  if (typeof window === 'undefined') {
    return {
      isSecureContext: false,
      swSupported: false,
      swControlled: false,
      hasNativePrompt: false,
      isAndroid: false,
      isInAppBrowser: false,
    }
  }
  const ua = window.navigator.userAgent || ''
  const isAndroid = /Android/i.test(ua)
  const isInAppBrowser =
    /Line\/|FBAN|FBAV|Instagram|MicroMessenger|; wv\)/i.test(ua)
  const swSupported = 'serviceWorker' in window.navigator
  const swControlled = Boolean(
    swSupported && window.navigator.serviceWorker.controller,
  )

  return {
    isSecureContext: window.isSecureContext,
    swSupported,
    swControlled,
    hasNativePrompt: deferredPrompt !== null,
    isAndroid,
    isInAppBrowser,
  }
}

export function initPwaInstallListener(): void {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e as BeforeInstallPromptEvent
    notify()
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    notify()
  })

  if ('serviceWorker' in window.navigator) {
    window.navigator.serviceWorker.addEventListener('controllerchange', () => {
      notify()
    })
  }
}

export function getDeferredInstallPrompt(): BeforeInstallPromptEvent | null {
  return deferredPrompt
}

export function subscribePwaInstall(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export async function triggerNativeInstallPrompt(): Promise<
  'accepted' | 'dismissed' | 'unavailable' | 'error'
> {
  if (!deferredPrompt) return 'unavailable'
  // Always consume the prompt event immediately: Chromium forbids calling prompt() twice
  const promptEvent = deferredPrompt
  deferredPrompt = null
  notify()

  try {
    await promptEvent.prompt()
    const choice = await promptEvent.userChoice
    return choice.outcome === 'accepted' ? 'accepted' : 'dismissed'
  } catch {
    return 'error'
  }
}

export async function forceRefreshPwaAssets(): Promise<void> {
  if (typeof window === 'undefined') return
  try {
    if ('caches' in window) {
      const keys = await window.caches.keys()
      await Promise.all(keys.map((k) => window.caches.delete(k)))
    }
    if ('serviceWorker' in window.navigator) {
      const regs = await window.navigator.serviceWorker.getRegistrations()
      await Promise.all(regs.map((r) => r.update()))
    }
  } catch {
    // Proceed to reload regardless
  }
  window.location.reload()
}
