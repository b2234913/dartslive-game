import { parseDartslivePacket } from './dartsliveProtocol'
import type { BoardEvent, ConnectionInfo } from './types'

export interface BridgeCallbacks {
  onEvent: (event: BoardEvent) => void
  onConnectionChange: (info: ConnectionInfo) => void
  onLog: (message: string) => void
}

interface BridgeServerMessage {
  type: 'status' | 'packet' | 'log' | 'error'
  boardConnected?: boolean
  deviceName?: string
  detail?: string
  bytes?: number[]
  message?: string
}

export function getDefaultBridgeUrl(): string {
  if (typeof window === 'undefined') return 'ws://localhost:8765'
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  // When served via Vite dev server or Tailscale Serve HTTPS, use the proxied /bridge-ws path
  // so iOS Safari works seamlessly over WSS without mixed-content or extra firewall ports.
  if (
    window.location.port === '5173' ||
    window.location.hostname.endsWith('.ts.net')
  ) {
    return `${protocol}//${window.location.host}/bridge-ws`
  }
  const host = window.location.hostname || 'localhost'
  return `${protocol}//${host}:8765`
}

export class WebSocketBridgeClient {
  private ws: WebSocket | null = null
  private callbacks: BridgeCallbacks
  private currentUrl = ''

  constructor(callbacks: BridgeCallbacks) {
    this.callbacks = callbacks
  }

  connect(url: string): void {
    this.disconnect()
    this.currentUrl = url.trim()

    this.callbacks.onLog(`[Bridge] 正在連線到桌機橋接服務: ${this.currentUrl}`)
    this.callbacks.onConnectionChange({
      mode: 'bridge',
      status: 'connecting',
      detail: `連線至 ${this.currentUrl}…`,
    })

    try {
      const ws = new WebSocket(this.currentUrl)
      this.ws = ws

      ws.onopen = () => {
        this.callbacks.onLog(`[Bridge] WebSocket 已連線 (${this.currentUrl})`)
        this.callbacks.onConnectionChange({
          mode: 'bridge',
          status: 'connected',
          detail: '已連上桌機橋接服務，等待實靶狀態…',
          bridgeBoardConnected: false,
        })
      }

      ws.onmessage = (msgEvent) => {
        try {
          const data = JSON.parse(String(msgEvent.data)) as BridgeServerMessage
          if (data.type === 'packet' && Array.isArray(data.bytes)) {
            const parsed = parseDartslivePacket(data.bytes)
            this.callbacks.onEvent({
              ...parsed,
              source: 'bridge',
              timestamp: Date.now(),
            })
          } else if (data.type === 'status') {
            this.callbacks.onConnectionChange({
              mode: 'bridge',
              status: 'connected',
              deviceName: data.deviceName,
              bridgeBoardConnected: Boolean(data.boardConnected),
              detail:
                data.detail ||
                (data.boardConnected
                  ? `桌機已連線實靶 (${data.deviceName ?? 'DARTSLIVE Home'})`
                  : '桌機橋接運作中，尚未連到實體靶'),
            })
          } else if (data.type === 'log' && data.message) {
            this.callbacks.onLog(`[Bridge] ${data.message}`)
          } else if (data.type === 'error' && data.message) {
            this.callbacks.onLog(`[Bridge Error] ${data.message}`)
          }
        } catch {
          this.callbacks.onLog(`[Bridge] 收到無法解析的訊息: ${String(msgEvent.data)}`)
        }
      }

      ws.onerror = () => {
        this.callbacks.onLog(`[Bridge] 連線錯誤，請確認桌機已啟動 bridge/server.py`)
        this.callbacks.onConnectionChange({
          mode: 'bridge',
          status: 'error',
          error: `無法連線至 ${this.currentUrl}，請確認桌機已執行 BLE 橋接腳本且防火牆允許 Port 8765`,
        })
      }

      ws.onclose = () => {
        if (this.ws === ws) {
          this.ws = null
          this.callbacks.onLog('[Bridge] WebSocket 連線已關閉')
          this.callbacks.onConnectionChange({
            mode: 'bridge',
            status: 'disconnected',
            detail: '橋接連線已中斷',
          })
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      this.callbacks.onConnectionChange({
        mode: 'bridge',
        status: 'error',
        error: message,
      })
    }
  }

  sendCommand(command: 'reconnect' | 'disconnect_board'): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ command }))
      this.callbacks.onLog(`[Bridge] 已送出指令: ${command}`)
    }
  }

  disconnect(): void {
    if (this.ws) {
      const old = this.ws
      this.ws = null
      old.close()
    }
    this.callbacks.onConnectionChange({
      mode: 'bridge',
      status: 'disconnected',
      detail: '尚未連線橋接服務',
    })
  }
}
