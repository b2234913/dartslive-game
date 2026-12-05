# DARTSLIVE Home Web App — 開發藍圖 (ROADMAP)

本文件記錄目前已完成的里程碑，以及接下來預計開發的 **自訂主題系統（Custom Theme System）** 與後續規劃。

---

## ✅ 已完成階段 (v1.0 – v1.4)

- **硬體連線與協議**：Web Bluetooth 直連 DARTSLIVE Home（支援自動重連）、可選 Python BLE-to-WebSocket 橋接伺服器、完整 82 分區 + CHANGE 鍵解碼。
- **遊戲模式引擎**：
  - `01 GAME`（301 / 501 / 701、Open / Double / Master In & Out、Fat / Separate Bull、結鏢建議）
  - `CRICKET`（Standard / Cut-Throat / No Score、MPR 與 5–9 Count 統計）
  - `MATCH`（3 Legs / 5 Legs 綜合與純項賽制、2 人擲硬幣 + 比紅心決定先後手、決勝局比紅心選先後手與項目）
  - `PRACTICE`（COUNT-UP、CRICKET COUNT-UP、SHOOT OUT、HALF-IT、AROUND THE CLOCK）
- **對戰機台介面與聲光體驗**：
  - 100dvh 滿版自適應對戰視窗（免下拉捲動）
  - 1.1 秒命中區塊局部特寫放大動畫
  - 右上角長按 Undo 悔鏢、右下角換下一位與自動倒數換輪
  - 3 鏢英文自然語音報分、3 種內建音效風格、螢幕常亮（Screen Wake Lock）
- **玩家數據與個人化 (v1.4)**：
  - 集中式「玩家數據」管理（新增 / 改名 / 刪除 / JSON 匯出匯入）
  - 官方 DARTSLIVE Rating（近 30 局即時評分、Flight 等級、月曆趨勢與每日 Awards 統計）
  - 記錄玩家 vs 暫時玩家（TMP）切換與上次玩家記憶
  - **玩家自訂大頭貼**（自動裁切壓縮，於大廳、開場 Rating 畫面、對戰底部玩家列與獲勝畫面顯示）
  - **By-User 專屬自訂音效**（同場比賽中依目前投鏢玩家自動切換各自設定的音效風格與自訂 MP3/WAV）

---

## 🚀 Phase 2（下一階段重點）：By-User 自訂主題系統 & 主題管理分頁

打造類似街機 **DARTSLIVE LIVE THEME** 的高自由度主題系統，讓每位玩家在同場比賽中都能展現自己專屬的畫面風格、音效與大獎特效！

### 2.1 新增「主題管理 (Theme Studio)」獨立分頁
- 在頂部導覽列新增 **`主題管理`** 分頁，集中管理內建主題與玩家自行製作／上傳的主題包。
- 支援功能：
  - **建立 / 編輯 / 複製 / 刪除主題**，並提供即時預覽視窗（可一鍵模擬 01、Cricket、命中與 Award 彈出效果）。
  - **主題包匯出 / 匯入（`.dltheme.json` 或 `.zip`）**：方便與朋友分享自製主題，或在手機、平板、電腦之間同步。
  - **內建示範主題包**：預載 2–3 套不同風格的免費範例主題（如霓虹賽博、極簡街機、日系和風），讓玩家直接套用或當作客製範本。

### 2.2 單一主題包的完整內容結構
每套主題可自由配置以下元素（未設定項目自動沿用預設樣式）：
1. **舞台視覺（Stage Visuals）**
   - 自訂背景圖（JPG / PNG / WebP）或動態循環背景（GIF / APNG / 短循環 MP4 / WebM）。
   - 背景暗化遮罩透明度（確保分數與文字永遠清晰易讀）。
   - 主色調與輔助色（影響比分發光、回合標籤、Cricket 標記外框與玩家指示條）。
   - 分數字體與風格選項（立體 3D、霓虹發光、復古像素等）。
2. **主題專屬命中音效（Bundled Hit SFX）**
   - 支援綁定各分區命中音效（`D-BULL` / `S-BULL` / `TRIPLE` / `DOUBLE` / `SINGLE` / `MISS` / `CHANGE`）。
   - 優先序設計：**玩家個人單獨覆蓋音檔 > 玩家套用主題內附音效 > 玩家內建音效風格 > 全域音效設定**。
3. **Award 大獎專屬動畫 / 圖片（Custom Award Cut-ins）**
   - 針對每個大獎類型個別上傳專屬彈出圖片、GIF 動圖或短影片（WebM / MP4），並可搭配專屬大獎音效：
     - `LOW TON` / `HIGH TON` / `TON 80`
     - `HAT TRICK` / `THREE IN THE BLACK`
     - `WHITE HORSE` / `THREE IN A BED`
     - `ONE BULL (NICE ONE)` / `GAME SHOT (獲勝過場)`
   - 可選擇彈出動效模式（全螢幕衝擊、中央卡片放大、橫幅滑入）與顯示秒數。

### 2.3 By-User 主題綁定與同場比賽動態切換
- 在 `UserProfile` 新增 `themeId?: string` 欄位，玩家可在 **「玩家數據」** 或 **「主題管理」** 頁面一鍵為指定玩家綁定主題。
- **同場比賽即時切換**：
  - 例如 Player A 綁定「動漫主題」、Player B 綁定「賽博霓虹主題」。
  - 比賽中每次換人（`CHANGE`）時，對戰舞台背景、主色系、命中音效與 Award 動畫會平滑轉場（CSS crossfade）為**當前投鏢玩家**的專屬主題！
  - 暫時玩家（TMP）或未綁定主題的玩家則使用預設機台主題。

### 2.4 技術架構升級：IndexedDB 媒體儲存引擎
- 因主題背景圖、GIF 動圖、Award 短影片與多套音效體積較大（超過 `localStorage` 的 5 MB 上限），Phase 2 將引入輕量 **IndexedDB** 資產庫（`src/storage/themeDb.ts`）：
  - `IndexedDB`：存放所有圖片、GIF、MP4/WebM 與音訊 `Blob`，可輕鬆支援數百 MB 本機素材且不阻塞主執行緒。
  - `localStorage`：維持輕量索引與玩家設定資料，確保開頁速度。
  - 開局預載（Preload）：進入比賽時將參賽玩家主題所需之 `ObjectURL` 與 `AudioBuffer` 預先載入記憶體，確保投鏢與 Award 觸發零延遲。

---

## 🔮 Phase 3（長期構想）

- **自訂語音報分包**：支援玩家上傳或切換不同語音風格（日文 / 英文 / 自錄人聲）。
- **多人賽事模式（Tournament / Round Robin）**：支援 4–8 人淘汰賽或循環賽自動排程與戰績看板。
- **雲端同步與遠端對戰**：可選帳號同步數據／主題，以及透過 WebRTC / WebSocket 實現異地實靶連線對戰。
- **進階數據分析**：落點熱區圖（Heatmap）、各分區命中率統計與長期 Rating 折線圖。
