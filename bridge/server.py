"""
DARTSLIVE Home BLE -> WebSocket Bridge Server

Runs on a PC (Windows / macOS / Linux / Raspberry Pi) with Bluetooth, connects
to the physical DARTSLIVE Home dartboard over BLE, and broadcasts hit packets
to any connected web client (including iOS Safari & Android over LAN/Tailscale).

Usage:
    pip install -r bridge/requirements.txt
    python bridge/server.py
"""

from __future__ import annotations

import asyncio
import json
import logging
from typing import Set

from bleak import BleakClient, BleakScanner
from bleak.backends.device import BLEDevice
import websockets
from websockets.server import ServerConnection

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("dartslive-bridge")

WS_HOST = "0.0.0.0"
WS_PORT = 8765

DARTSLIVE_SERVICE_UUIDS = {
    "6e400001-b5a3-f393-e0a9-e50e24dcca9e",
    "6e40fff0-b5a3-f393-e0a9-e50e24dcca9e",
}
DARTSLIVE_NOTIFY_UUID = "6e40fff6-b5a3-f393-e0a9-e50e24dcca9e"


class DartsliveBridge:
    def __init__(self) -> None:
        self.clients: Set[ServerConnection] = set()
        self.board_connected: bool = False
        self.device_name: str | None = None
        self.detail: str = "正在掃描 DARTSLIVE Home 藍牙裝置…"
        self._reconnect_event = asyncio.Event()
        self._manual_disconnect = False
        self._active_client: BleakClient | None = None

    async def broadcast(self, payload: dict) -> None:
        if not self.clients:
            return
        msg = json.dumps(payload, ensure_ascii=False)
        stale: list[ServerConnection] = []
        for ws in list(self.clients):
            try:
                await ws.send(msg)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.clients.discard(ws)

    def current_status_payload(self) -> dict:
        return {
            "type": "status",
            "boardConnected": self.board_connected,
            "deviceName": self.device_name,
            "detail": self.detail,
        }

    async def set_status(
        self,
        *,
        board_connected: bool,
        device_name: str | None = None,
        detail: str = "",
    ) -> None:
        self.board_connected = board_connected
        if device_name is not None:
            self.device_name = device_name
        self.detail = detail
        logger.info(detail)
        await self.broadcast(self.current_status_payload())

    async def handle_ws_client(self, ws: ServerConnection) -> None:
        self.clients.add(ws)
        logger.info("Web client connected (%d total)", len(self.clients))
        try:
            await ws.send(json.dumps(self.current_status_payload(), ensure_ascii=False))
            async for raw_msg in ws:
                try:
                    data = json.loads(raw_msg)
                except json.JSONDecodeError:
                    continue
                cmd = data.get("command")
                if cmd == "reconnect":
                    logger.info("Received reconnect command from web client")
                    self._manual_disconnect = False
                    if self._active_client and self._active_client.is_connected:
                        await self._active_client.disconnect()
                    self._reconnect_event.set()
                elif cmd == "disconnect_board":
                    logger.info("Received disconnect_board command from web client")
                    self._manual_disconnect = True
                    if self._active_client and self._active_client.is_connected:
                        await self._active_client.disconnect()
        except websockets.ConnectionClosed:
            pass
        finally:
            self.clients.discard(ws)
            logger.info("Web client disconnected (%d remaining)", len(self.clients))

    async def _find_dartslive_device(self) -> BLEDevice | None:
        devices = await BleakScanner.discover(timeout=5.0, return_adv=True)
        for device, adv in devices.values():
            name = (device.name or adv.local_name or "").upper()
            service_uuids = {u.lower() for u in (adv.service_uuids or [])}
            if "DARTSLIVE" in name or bool(service_uuids & DARTSLIVE_SERVICE_UUIDS):
                return device
        return None

    async def ble_loop(self) -> None:
        loop = asyncio.get_running_loop()

        while True:
            if self._manual_disconnect:
                await self.set_status(
                    board_connected=False,
                    detail="已手動中斷實靶連線（點擊「重掃實靶」可重新連線）",
                )
                self._reconnect_event.clear()
                await self._reconnect_event.wait()
                continue

            await self.set_status(
                board_connected=False,
                detail="正在掃描 DARTSLIVE Home（請確認靶機已開機且官方 App 已關閉）…",
            )

            try:
                device = await self._find_dartslive_device()
                if not device:
                    await self.set_status(
                        board_connected=False,
                        detail="未發現 DARTSLIVE Home，3 秒後重試…",
                    )
                    try:
                        await asyncio.wait_for(self._reconnect_event.wait(), timeout=3.0)
                    except asyncio.TimeoutError:
                        pass
                    self._reconnect_event.clear()
                    continue

                name = device.name or device.address
                await self.set_status(
                    board_connected=False,
                    device_name=name,
                    detail=f"發現裝置 {name}，正在連線…",
                )

                disconnected_future: asyncio.Future[None] = loop.create_future()

                def on_disconnect(_client: BleakClient) -> None:
                    if not disconnected_future.done():
                        loop.call_soon_threadsafe(disconnected_future.set_result, None)

                async with BleakClient(
                    device, disconnected_callback=on_disconnect
                ) as client:
                    self._active_client = client
                    notify_chars: list[str] = []

                    # Prefer the known DARTSLIVE Home notify characteristic
                    for service in client.services:
                        for char in service.characteristics:
                            if char.uuid.lower() == DARTSLIVE_NOTIFY_UUID:
                                notify_chars = [char.uuid]
                                break
                        if notify_chars:
                            break

                    # Fallback: subscribe to all notify chars in matching service
                    if not notify_chars:
                        for service in client.services:
                            if service.uuid.lower() in DARTSLIVE_SERVICE_UUIDS:
                                for char in service.characteristics:
                                    if "notify" in char.properties:
                                        notify_chars.append(char.uuid)

                    if not notify_chars:
                        raise RuntimeError(
                            "找不到可訂閱通知 (notify) 的 GATT Characteristic"
                        )

                    def handle_notify(_sender: object, data: bytearray) -> None:
                        byte_list = list(data)
                        hex_str = " ".join(f"{b:02x}" for b in byte_list)
                        logger.info("BLE RX: %s", hex_str)
                        asyncio.run_coroutine_threadsafe(
                            self.broadcast({"type": "packet", "bytes": byte_list}),
                            loop,
                        )

                    for uuid in notify_chars:
                        await client.start_notify(uuid, handle_notify)

                    await self.set_status(
                        board_connected=True,
                        device_name=name,
                        detail=f"桌機已連線實靶 {name}，即時轉發封包中",
                    )

                    await disconnected_future
                    self._active_client = None
                    await self.set_status(
                        board_connected=False,
                        device_name=name,
                        detail=f"實靶 {name} 已斷線，準備重新掃描…",
                    )
            except Exception as exc:
                self._active_client = None
                logger.warning("BLE error: %s", exc)
                await self.broadcast({"type": "error", "message": str(exc)})
                await self.set_status(
                    board_connected=False,
                    detail=f"BLE 連線發生錯誤：{exc}（3 秒後重試）",
                )
                await asyncio.sleep(3.0)


async def main() -> None:
    bridge = DartsliveBridge()
    logger.info("Starting WebSocket server on ws://%s:%d", WS_HOST, WS_PORT)
    async with websockets.serve(bridge.handle_ws_client, WS_HOST, WS_PORT):
        await bridge.ble_loop()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("Bridge stopped by user.")
