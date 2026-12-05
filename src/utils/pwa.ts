export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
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
  'accepted' | 'dismissed' | 'unavailable'
> {
  if (!deferredPrompt) return 'unavailable'
  const promptEvent = deferredPrompt
  await promptEvent.prompt()
  const choice = await promptEvent.userChoice
  if (choice.outcome === 'accepted') {
    deferredPrompt = null
    notify()
    return 'accepted'
  }
  return 'dismissed'
}
