# DARTSLIVE Home Web

專為 **DARTSLIVE Home** 家用電子飛鏢靶打造的跨裝置網頁平台（支援 PWA 安裝），提供 **Web Bluetooth 直連**、完整 01 / Cricket / Match / Practice / Party 飛鏢遊戲，以及 **DARTSLIVE Rating 玩家數據系統**。

## 主要功能
- **硬體連線與偵錯**
  - Web Bluetooth 直連 DARTSLIVE Home（Android Chrome / PC Chrome / Edge / iOS Bluefy），支援開頁背景自動重連（`getDevices()`）
  - 互動式 SVG 虛擬靶盤（含飛鏢飛入釘靶動畫、局部特寫放大、衝擊波、火花粒子與落點浮動分數）
- **遊戲模式**
  - **01 Games**：`301` / `501` / `701`（Open / Double / Master In & Out、Fat/Separate Bull、Bust 爆分還原、結鏢建議、PPD / PPR）
  - **Cricket**：`Standard` / `Cut-Throat` / `No Score`（經典 `/` `✕` `⊗` 矩陣、OPEN/CLOSE 標示與即時 MPR）
  - **Match 賽制**：`3 Legs (BO3)` / `5 Legs (BO5)`（支援 DARTSLIVE Medley 混合賽制、2 人擲硬幣比紅心、決勝局比紅心選先後手與項目）
  - **Practice 練習模式**：`Count-Up`、`Cricket Count-Up`、`Shoot Out`、`Half-It`、`Around the Clock`
  - **Party 派對模式**：`海盜船危機一髮`、`霓虹射磚塊`、`搶地盤大作戰`、`定時爆彈傳遞`
- **音效、頭貼與報分體驗**
  - 內建 `叮叮叮` / `啾啾啾` / `重低音衝擊` 音效風格與 By-User 個人大頭貼／專屬自訂音檔
  - 3 鏢英文語音報分、DARTSLIVE Awards 彈出動畫、金屬擲硬幣音效、換人 1.45 秒過場與最後一回合專屬警示音
  - 3 鏢投完自動倒數下一輪（可調 `3s / 5s / 8s / 10s / 關閉`）+ 螢幕常亮（Screen Wake Lock）+ PWA 獨立全螢幕安裝
- **DARTSLIVE Rating 與玩家數據**
  - 官方 DARTSLIVE Rating（Rt. 1.00–18.00）與 Flight 等級（`C` ~ `SA`）環形儀表板
  - 月曆每日 Rating 檢視、當日 AWARDS 明細（含 `S-BULL` / `D-BULL` / `5–9 COUNT`）
  - 記錄玩家 vs 暫時玩家（TMP）切換、JSON 匯出備份與還原

---

## 快速啟動

### 1. 啟動網頁前端
```powershell
npm install
npm run dev
```

### 2. 測試、Lint 與建置（支援 GitHub Pages）
```powershell
npm test
npm run lint
npm run build
```
