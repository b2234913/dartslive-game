# DARTSLIVE Home Web

專為 **DARTSLIVE Home** 家用電子飛鏢靶打造的跨裝置網頁平台，支援 **Web Bluetooth 直連**、**桌機 BLE-to-WebSocket 橋接（支援 iOS Safari + Tailscale）**，以及完整飛鏢遊戲與 **DARTSLIVE Rating 練鏢紀錄系統**。

## 主要功能
- **硬體連線與偵錯**
  - Web Bluetooth 直連 DARTSLIVE Home（Android Chrome / PC Chrome / Edge / iOS Bluefy），支援開頁背景自動重連（`getDevices()`）
  - Python BLE → WebSocket 橋接伺服器（`bridge/server.py`），讓 iOS Safari / 多裝置透過區網或 Tailscale 同步收訊
  - 互動式 SVG 虛擬靶盤（含飛鏢飛入釘靶動畫、衝擊波、火花粒子與落點浮動分數）
- **遊戲模式**
  - **01 Games**：`301` / `501` / `701`（Open / Double / Master In & Out、Fat/Separate Bull、Bust 爆分還原、結鏢建議、PPD / 3-Dart Avg）
  - **Cricket**：`Standard` / `Cut-Throat` / `No Score`（經典 `/` `✕` `⊗` 矩陣與即時 MPR）
  - **Match 賽制**：`3 Legs (BO3)` / `5 Legs (BO5)`（支援 DARTSLIVE Medley 混合賽制、決勝局 Choice、自動輪流先攻）
  - **Practice 練習模式**：`Count-Up`、`Cricket Count-Up`、`Shoot Out`、`Half-It`、`Around the Clock`
- **音效與報分體驗**
  - 內建 `叮叮叮` / `啾啾啾` / `重低音衝擊` 音效風格與自訂 MP3/WAV 音效槽
  - 3 鏢英文語音報分 & DARTSLIVE Awards 彈出動畫（`Nice One`、`Low Ton`、`High Ton`、`Hat Trick`、`Ton 80`、`White Horse`、`Three in a Bed`、`Three in the Black`）
  - 3 鏢投完自動倒數下一輪（可調 `3s / 5s / 8s / 10s / 關閉`）+ 換人過場音效 + 多步 Undo 悔鏢
- **DARTSLIVE Rating 與每日練鏢紀錄**
  - 官方 DARTSLIVE Rating（Rt. 1.00–18.00）與 Flight 等級（`C` ~ `SA`）環形儀表板
  - 月曆每日 Rating 檢視、當日 AWARDS 明細（含 `S-BULL` / `D-BULL` / `5–9 COUNT`）
  - 對戰開場即時玩家 Rating 過場卡、JSON 匯出備份與還原

---

## 快速啟動

### 1. 啟動網頁前端
```powershell
npm install
npm run dev
```

### 2. （選配）啟動桌機 BLE 橋接服務（給 iOS Safari / 多螢幕用）
```powershell
python -m venv bridge\.venv
bridge\.venv\Scripts\pip install -r bridge\requirements.txt
bridge\.venv\Scripts\python bridge\server.py
```

### 3. 測試、Lint 與建置（支援 GitHub Pages）
```powershell
npm test
npm run lint
npm run build
```
