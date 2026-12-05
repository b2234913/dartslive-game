# DARTSLIVE Home Web

> ⚠️ **非官方研究性質專案 — 禁止商業用途**  
> 本專案僅供個人技術研究、學習 Web Bluetooth 協議與居家休閒練鏢使用，與 DARTSLIVE Co., Ltd. 無任何官方關聯或授權關係，**請勿用於任何商業營利用途**。詳見下方 [免責聲明](#-免責聲明與非商業使用條款-disclaimer)。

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

---

## ⚠️ 免責聲明與非商業使用條款 (Disclaimer)

1. **個人研究與學習用途**：本專案為個人興趣開發之技術研究作品，僅供學習 Web Bluetooth、Web Audio、PWA 及個人居家休閒練鏢交流使用。
2. **禁止商業用途（Non-Commercial Use Only）**：本專案**嚴禁使用於任何商業用途**，包括但不限於商業營業場所之飛鏢機台替代、付費對戰服務、收費販售、商業廣告或任何形式之營利行為。
3. **非官方專案與商標聲明**：本專案為獨立非官方專案，與 **DARTSLIVE Co., Ltd.** 及其任何關聯企業均無官方合作、背書、贊助或授權關係。本專案所提及之「DARTSLIVE」、「DARTSLIVE Home」等名稱、術語與商標均歸原權利人所有，僅用於說明硬體相容性。
4. **無擔保與使用風險自負**：本軟體依「現況（AS-IS）」提供，作者不對其穩定性、正確性、特定用途適用性或資料保存提供任何明示或默示之擔保。使用者因使用本專案所產生之任何直接或間接損失（包含硬體相容性、瀏覽器本機資料遺失、或居家投鏢安全等），均由使用者自行承擔。
5. **使用者自訂素材責任**：透過本專案上傳之個人大頭貼、自訂音效或未來主題素材均僅存放於使用者裝置本機瀏覽器中，使用者應自行確保所上傳素材不侵害第三方著作權或其他合法權益。

> **English Notice:** This is an independent, unofficial, non-commercial hobby & technical research project for personal home practice and Web Bluetooth study. It is **not affiliated with, endorsed by, or sponsored by DARTSLIVE Co., Ltd.** All trademarks belong to their respective owners and are used solely to indicate hardware compatibility. **Commercial use is strictly prohibited.** Provided "AS-IS" without warranty of any kind.
