import {
  createClient,
  type RealtimeChannel,
  type SupabaseClient,
} from '@supabase/supabase-js'
import {
  normalizeRoomCode,
  type OnlineRole,
  type RoomMessage,
} from './protocol'

const LS_SUPABASE_URL = 'dartslive_supabase_url'
const LS_SUPABASE_ANON_KEY = 'dartslive_supabase_anon_key'

export interface SupabaseRuntimeConfig {
  url: string
  anonKey: string
  source: 'env' | 'local'
}

export type RoomConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error'

export interface RoomPresenceEntry {
  clientId: string
  role: OnlineRole
  name: string
  joinedAt: number
}

export function normalizeSupabaseProjectUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  try {
    const parsed = new URL(trimmed)
    return parsed.origin
  } catch {
    return trimmed.replace(/\/+$/, '')
  }
}

export function hasBuiltInSupabaseConfig(): boolean {
  const envUrl = normalizeSupabaseProjectUrl(
    import.meta.env.VITE_SUPABASE_URL ?? '',
  )
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()
  return Boolean(envUrl && envKey)
}

export function getSupabaseConfig(): SupabaseRuntimeConfig | null {
  const envUrl = normalizeSupabaseProjectUrl(
    import.meta.env.VITE_SUPABASE_URL ?? '',
  )
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()
  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey, source: 'env' }
  }

  try {
    const localUrl = normalizeSupabaseProjectUrl(
      localStorage.getItem(LS_SUPABASE_URL) ?? '',
    )
    const localKey = (localStorage.getItem(LS_SUPABASE_ANON_KEY) ?? '').trim()
    if (localUrl && localKey) {
      return { url: localUrl, anonKey: localKey, source: 'local' }
    }
  } catch {
    // Ignore storage access failures
  }
  return null
}

export function saveSupabaseRuntimeConfig(url: string, anonKey: string): void {
  try {
    localStorage.setItem(LS_SUPABASE_URL, normalizeSupabaseProjectUrl(url))
    localStorage.setItem(LS_SUPABASE_ANON_KEY, anonKey.trim())
  } catch {
    // Ignore storage access failures
  }
}

export function clearSupabaseRuntimeConfig(): void {
  try {
    localStorage.removeItem(LS_SUPABASE_URL)
    localStorage.removeItem(LS_SUPABASE_ANON_KEY)
  } catch {
    // Ignore storage access failures
  }
}

let cachedClientKey = ''
let cachedClient: SupabaseClient | null = null

function getOrCreateSupabaseClient(
  url: string,
  anonKey: string,
): SupabaseClient {
  const key = `${url}::${anonKey}`
  if (cachedClient && cachedClientKey === key) {
    return cachedClient
  }
  cachedClient = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    realtime: {
      params: {
        eventsPerSecond: 12,
      },
    },
  })
  cachedClientKey = key
  return cachedClient
}

export interface SupabaseRoomCallbacks {
  onStatusChange: (status: RoomConnectionStatus, detail?: string) => void
  onPresenceChange: (entries: RoomPresenceEntry[]) => void
  onMessage: (msg: RoomMessage) => void
}

/**
 * Lightweight Supabase Realtime Broadcast + Presence room channel client.
 * Requires zero database tables or backend code — works straight from GitHub Pages.
 */
export class SupabaseRoomClient {
  private supabase: SupabaseClient | null = null
  private channel: RealtimeChannel | null = null
  private callbacks: SupabaseRoomCallbacks
  private currentPresence: RoomPresenceEntry | null = null

  constructor(callbacks: SupabaseRoomCallbacks) {
    this.callbacks = callbacks
  }

  async connect(options: {
    roomCode: string
    clientId: string
    role: OnlineRole
    name: string
  }): Promise<boolean> {
    await this.disconnect()

    const cfg = getSupabaseConfig()
    if (!cfg) {
      this.callbacks.onStatusChange(
        'error',
        '尚未設定 Supabase 連線金鑰，請先輸入 Supabase URL 與 Publishable/Anon Key。',
      )
      return false
    }

    const code = normalizeRoomCode(options.roomCode)
    if (code.length !== 6) {
      this.callbacks.onStatusChange('error', '房號格式不正確（需為 6 碼英數字）。')
      return false
    }

    this.callbacks.onStatusChange('connecting', `正在連線房間 ${code}…`)

    const supabase = getOrCreateSupabaseClient(cfg.url, cfg.anonKey)
    this.supabase = supabase

    const presencePayload: RoomPresenceEntry = {
      clientId: options.clientId,
      role: options.role,
      name: options.name,
      joinedAt: Date.now(),
    }
    this.currentPresence = presencePayload

    const channel = supabase.channel(`dartslive-room:${code}`, {
      config: {
        broadcast: {
          self: false,
          ack: false,
        },
        presence: {
          key: options.clientId,
        },
      },
    })
    this.channel = channel

    const emitPresence = () => {
      const state = channel.presenceState<RoomPresenceEntry>()
      const entries: RoomPresenceEntry[] = []
      for (const list of Object.values(state)) {
        for (const item of list) {
          if (item && typeof item.clientId === 'string') {
            entries.push({
              clientId: item.clientId,
              role: item.role,
              name: item.name,
              joinedAt: item.joinedAt ?? 0,
            })
          }
        }
      }
      this.callbacks.onPresenceChange(entries)
    }

    channel
      .on('broadcast', { event: 'msg' }, (payload) => {
        const msg = payload?.payload as RoomMessage | undefined
        if (msg && typeof msg.type === 'string') {
          this.callbacks.onMessage(msg)
        }
      })
      .on('presence', { event: 'sync' }, emitPresence)
      .on('presence', { event: 'join' }, emitPresence)
      .on('presence', { event: 'leave' }, emitPresence)

    return new Promise<boolean>((resolve) => {
      let settled = false
      const timeoutId = window.setTimeout(() => {
        if (!settled) {
          settled = true
          this.callbacks.onStatusChange(
            'error',
            '連線逾時，請檢查網路或確認 Supabase URL / Key 是否正確。',
          )
          resolve(false)
        }
      }, 12_000)

      channel.subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          window.clearTimeout(timeoutId)
          void channel.track(presencePayload)
          this.callbacks.onStatusChange('connected', `已連線房間 ${code}`)
          if (!settled) {
            settled = true
            resolve(true)
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          window.clearTimeout(timeoutId)
          const msg =
            err?.message ||
            (status === 'TIMED_OUT'
              ? 'Supabase Realtime 連線逾時'
              : '無法加入房間，請確認 Supabase 專案設定正確')
          this.callbacks.onStatusChange('error', msg)
          if (!settled) {
            settled = true
            resolve(false)
          }
        } else if (status === 'CLOSED') {
          if (!settled) {
            window.clearTimeout(timeoutId)
            settled = true
            resolve(false)
          }
        }
      })
    })
  }

  async updatePresenceName(name: string): Promise<void> {
    if (!this.channel || !this.currentPresence) return
    this.currentPresence = { ...this.currentPresence, name }
    await this.channel.track(this.currentPresence)
  }

  async send(msg: RoomMessage): Promise<void> {
    if (!this.channel) return
    await this.channel.send({
      type: 'broadcast',
      event: 'msg',
      payload: msg,
    })
  }

  async disconnect(): Promise<void> {
    const ch = this.channel
    const sb = this.supabase
    this.channel = null
    this.currentPresence = null
    if (ch && sb) {
      try {
        await sb.removeChannel(ch)
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
