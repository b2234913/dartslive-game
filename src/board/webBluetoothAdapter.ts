import {
  DARTSLIVE_NOTIFY_CHARACTERISTIC_UUID,
  DARTSLIVE_SERVICE_UUIDS,
  parseDartslivePacket,
} from './dartsliveProtocol'
import type { BoardEvent, ConnectionInfo } from './types'

export interface WebBluetoothCallbacks {
  onEvent: (event: BoardEvent) => void
  onConnectionChange: (info: ConnectionInfo) => void
  onLog: (message: string) => void
}

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator
}

export function isSecureContextForBluetooth(): boolean {
  if (typeof window === 'undefined') return false
  return window.isSecureContext
}

type BluetoothWithGetDevices = Bluetooth & {
  getDevices?: () => Promise<BluetoothDevice[]>
}

type DeviceWithWatchAdv = BluetoothDevice & {
  watchAdvertisements?: (options?: { signal?: AbortSignal }) => Promise<void>
}

export class WebBluetoothBoardClient {
  private device: BluetoothDevice | null = null
  private subscribedCharacteristics: BluetoothRemoteGATTCharacteristic[] = []
  private callbacks: WebBluetoothCallbacks

  constructor(callbacks: WebBluetoothCallbacks) {
    this.callbacks = callbacks
  }

  private handleCharacteristicValueChanged = (event: Event) => {
    const target = event.target as BluetoothRemoteGATTCharacteristic | null
    const value = target?.value
    if (!value) return

    const bytes = new Uint8Array(
      value.buffer,
      value.byteOffset,
      value.byteLength,
    )
    const parsed = parseDartslivePacket(bytes)
    this.callbacks.onEvent({
      ...parsed,
      source: 'bluetooth',
      timestamp: Date.now(),
    })
  }

  private handleDisconnected = () => {
    const name = this.device?.name ?? 'DARTSLIVE Home'
    this.callbacks.onLog(`[BLE] 裝置已斷線: ${name}`)
    this.cleanupCharacteristics()
    this.callbacks.onConnectionChange({
      mode: 'bluetooth',
      status: 'disconnected',
      deviceName: name,
      detail: '藍牙連線已中斷，請重新連線',
    })
  }

  private cleanupCharacteristics() {
    for (const char of this.subscribedCharacteristics) {
      char.removeEventListener(
        'characteristicvaluechanged',
        this.handleCharacteristicValueChanged,
      )
    }
    this.subscribedCharacteristics = []
  }

  private async connectToDevice(device: BluetoothDevice): Promise<void> {
    this.device = device
    device.addEventListener('gattserverdisconnected', this.handleDisconnected)

    const deviceName = device.name || device.id
    this.callbacks.onLog(
      `[BLE] 已選擇裝置: ${deviceName}，正在連接 GATT Server…`,
    )
    this.callbacks.onConnectionChange({
      mode: 'bluetooth',
      status: 'connecting',
      deviceName,
      detail: '正在連接 GATT 服務…',
    })

    const server = await device.gatt?.connect()
    if (!server) {
      throw new Error('無法取得 GATT Server 連線')
    }

    // Discover matching service
    let matchedService: BluetoothRemoteGATTService | null = null
    for (const uuid of DARTSLIVE_SERVICE_UUIDS) {
      try {
        matchedService = await server.getPrimaryService(uuid)
        this.callbacks.onLog(`[BLE] 找到 Service UUID: ${uuid}`)
        break
      } catch {
        // Try next known UUID
      }
    }

    if (!matchedService) {
      const services = await server.getPrimaryServices()
      this.callbacks.onLog(
        `[BLE] 裝置所有可用 Services: ${services.map((s) => s.uuid).join(', ')}`,
      )
      matchedService = services[0] ?? null
    }

    if (!matchedService) {
      throw new Error(
        '找不到可用的 GATT Service，請確認已開啟靶機電源且未被官方 App 佔用',
      )
    }

    const characteristics = await matchedService.getCharacteristics()
    this.callbacks.onLog(
      `[BLE] Service Characteristics: ${characteristics
        .map((c) => `${c.uuid} (notify=${c.properties.notify})`)
        .join(', ')}`,
    )

    const exactNotify = characteristics.find(
      (c) => c.uuid.toLowerCase() === DARTSLIVE_NOTIFY_CHARACTERISTIC_UUID,
    )
    const targets = exactNotify
      ? [exactNotify]
      : characteristics.filter(
          (c) => c.properties.notify || c.properties.indicate,
        )

    if (targets.length === 0) {
      throw new Error('找不到可訂閱通知 (Notify) 的 Characteristic')
    }

    for (const char of targets) {
      await char.startNotifications()
      char.addEventListener(
        'characteristicvaluechanged',
        this.handleCharacteristicValueChanged,
      )
      this.subscribedCharacteristics.push(char)
      this.callbacks.onLog(`[BLE] 已訂閱通知: ${char.uuid}`)
    }

    this.callbacks.onConnectionChange({
      mode: 'bluetooth',
      status: 'connected',
      deviceName,
      detail: `已連線並監聽 ${targets.map((c) => c.uuid.slice(0, 8)).join(', ')}`,
    })
  }

  /**
   * Attempts silent auto-reconnect to a previously granted DARTSLIVE Home board
   * on page load using `navigator.bluetooth.getDevices()`.
   * Returns true if reconnected, false if user tap is required.
   */
  async tryAutoReconnect(): Promise<boolean> {
    if (!isWebBluetoothSupported() || !isSecureContextForBluetooth()) {
      return false
    }

    const bt = navigator.bluetooth as BluetoothWithGetDevices
    if (typeof bt.getDevices !== 'function') {
      this.callbacks.onLog(
        '[BLE] 此瀏覽器尚未開啟免點擊自動重連 (getDevices)，請點一下按鈕連線',
      )
      return false
    }

    try {
      const devices = await bt.getDevices()
      const target =
        devices.find((d) => (d.name || '').toUpperCase().includes('DARTSLIVE')) ??
        devices[0]

      if (!target) {
        this.callbacks.onLog('[BLE] 尚未有記憶的 DARTSLIVE 裝置，等待首次配對')
        return false
      }

      const name = target.name || target.id
      this.callbacks.onLog(`[BLE] 發現曾配對的裝置 ${name}，嘗試自動重連…`)
      this.callbacks.onConnectionChange({
        mode: 'bluetooth',
        status: 'connecting',
        deviceName: name,
        detail: `正在自動重連 ${name}…`,
      })

      // Try direct GATT connect first; if board needs an advertisement packet first, wait briefly
      try {
        await this.connectToDevice(target)
        return true
      } catch {
        const advTarget = target as DeviceWithWatchAdv
        if (typeof advTarget.watchAdvertisements === 'function') {
          this.callbacks.onLog(`[BLE] 等待 ${name} 藍牙廣播訊號中（6 秒）…`)
          const ac = new AbortController()
          const found = await new Promise<boolean>((resolve) => {
            const timer = window.setTimeout(() => {
              ac.abort()
              resolve(false)
            }, 6000)

            const onAdv = () => {
              window.clearTimeout(timer)
              ac.abort()
              resolve(true)
            }

            target.addEventListener('advertisementreceived', onAdv, {
              once: true,
            })
            void advTarget
              .watchAdvertisements?.({ signal: ac.signal })
              .catch(() => {
                window.clearTimeout(timer)
                resolve(false)
              })
          })

          if (found) {
            await this.connectToDevice(target)
            return true
          }
        }
      }

      this.callbacks.onLog('[BLE] 自動重連逾時，請確認靶機已開機並點擊按鈕連線')
      this.callbacks.onConnectionChange({
        mode: 'bluetooth',
        status: 'disconnected',
        detail: '自動重連未偵測到靶機，請點上方按鈕手動掃描連線',
      })
      return false
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      this.callbacks.onLog(`[BLE] 自動重連略過: ${message}`)
      return false
    }
  }

  async connect(options: { scanAll?: boolean } = {}): Promise<void> {
    if (!isWebBluetoothSupported()) {
      const error =
        '此瀏覽器不支援 Web Bluetooth API（若使用 iPhone/iPad，請改用「桌機橋接模式」或 Bluefy 瀏覽器）'
      this.callbacks.onConnectionChange({
        mode: 'bluetooth',
        status: 'error',
        error,
      })
      return
    }

    if (!isSecureContextForBluetooth()) {
      const error =
        'Web Bluetooth 必須在 HTTPS 或 localhost 下才能使用。若透過 Tailscale 連線，請改用「桌機橋接模式」或使用 tailscale serve 開啟 HTTPS。'
      this.callbacks.onConnectionChange({
        mode: 'bluetooth',
        status: 'error',
        error,
      })
      return
    }

    this.disconnect()

    this.callbacks.onConnectionChange({
      mode: 'bluetooth',
      status: 'connecting',
      detail: '正在開啟瀏覽器藍牙裝置選擇器…',
    })

    try {
      const requestOptions: RequestDeviceOptions = options.scanAll
        ? {
            acceptAllDevices: true,
            optionalServices: [...DARTSLIVE_SERVICE_UUIDS],
          }
        : {
            filters: [
              { namePrefix: 'DARTSLIVE' },
              { services: [DARTSLIVE_SERVICE_UUIDS[0]] },
            ],
            optionalServices: [...DARTSLIVE_SERVICE_UUIDS],
          }

      this.callbacks.onLog(
        `[BLE] 啟動掃描 (${options.scanAll ? '顯示全部藍牙裝置' : '篩選 DARTSLIVE'})`,
      )
      const device = await navigator.bluetooth.requestDevice(requestOptions)
      await this.connectToDevice(device)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      if (message.includes('cancelled') || message.includes('User cancelled')) {
        this.callbacks.onLog('[BLE] 使用者取消選擇裝置')
        this.callbacks.onConnectionChange({
          mode: 'bluetooth',
          status: 'disconnected',
          detail: '已取消連線',
        })
        return
      }
      this.callbacks.onLog(`[BLE] 連線失敗: ${message}`)
      this.callbacks.onConnectionChange({
        mode: 'bluetooth',
        status: 'error',
        error: message,
      })
    }
  }

  disconnect(): void {
    this.cleanupCharacteristics()
    if (this.device) {
      this.device.removeEventListener(
        'gattserverdisconnected',
        this.handleDisconnected,
      )
      if (this.device.gatt?.connected) {
        this.device.gatt.disconnect()
      }
      this.device = null
    }
    this.callbacks.onConnectionChange({
      mode: 'bluetooth',
      status: 'disconnected',
      detail: '尚未連線',
    })
  }
}
