# DARTSLIVE Home Web App — 開發藍圖 (ROADMAP)

本文件記錄目前已完成的里程碑，以及接下來預計開發的 **自訂主題系統（Phase 2）**、**多人遠端連線對戰架構（Phase 3）** 與長期規劃（Phase 4）。

---

## ✅ 已完成階段 (v1.0 – v1.5)

- **硬體連線與協議**：Web Bluetooth 直連 DARTSLIVE Home（支援自動重連）、可選 Python BLE-to-WebSocket 橋接伺服器、完整 82 分區 + CHANGE 鍵解碼。
- **PWA 桌面／行動端安裝 (v1.5)**：完整 Web App Manifest、Network-First Service Worker、專屬高解析靶盤 App 圖示與一鍵「安裝 App」按鈕，支援 Chrome / Edge / Android 獨立無網址列全螢幕啟動。
- **遊戲模式引擎**：
  - `01 GAME`（301 / 501 / 701、Open / Double / Master In & Out、Fat / Separate Bull、結鏢建議）
  - `CRICKET`（Standard / Cut-Throat / No Score、MPR 與 5–9 Count 統計）
  - `MATCH`（3 Legs / 5 Legs 綜合與純項賽制、2 人擲硬幣 + 比紅心決定先後手、決勝局比紅心選先後手與項目）
  - `PRACTICE`（COUNT-UP、CRICKET COUNT-UP、SHOOT OUT、HALF-IT、AROUND THE CLOCK）
- **對戰機台介面與聲光體驗**：
  - `100dvh` 滿版自適應對戰視窗（免下拉捲動）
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

## 🚀 Phase 2：By-User 自訂主題系統 & 主題管理分頁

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

## 🌐 Phase 3：多人遠端連線對戰（Online Multiplayer）架構設計

讓身處不同地點的玩家各自連接自己的 **DARTSLIVE Home 實靶**，即時同步對戰 01 / Cricket / Match（並可選配視訊畫面互相觀看靶面與投鏢），體驗居家版 **DARTSLIVE GLOBAL MATCH**！

### 3.1 技術架構選型與推薦方案

因為現有遊戲核心（`src/game/matchEngine.ts`、`zeroOneEngine.ts`、`cricketEngine.ts`）已是**純函式（Pure Function）、不依賴瀏覽器 DOM 的 TypeScript 狀態機**，同一份規則引擎可直接共用於前端與邊緣伺服器（Edge Runtime）！

| 架構方案 | 運作方式 | 優點 | 缺點 / 限制 |
| :--- | :--- | :--- | :--- |
| **方案 A：純 WebRTC P2P**（Host 權威制） | 房主瀏覽器負責計算賽況，透過輕量 Signaling 交換連線後以 DataChannel 同步 | 幾乎零伺服器成本；天然可整合視訊鏡頭 | 企業網路/對稱型 NAT 可能穿透失敗；房主斷線整個房間中斷 |
| **方案 B：Serverless Realtime Room**（推薦 ✅） | **Cloudflare Workers + Durable Objects**（或 PartyKit / Supabase Realtime）為每間房建立獨立 WebSocket 實例，執行共用 `matchEngine.ts` | 100% 穿透防火牆、免管理主機、免費額度極充裕、天然支援斷線重連、觀戰模式與防作弊 | 需部署一個極輕量的 Serverless Worker 專案（與 GitHub Pages 前端分離） |

#### ⭐ 推薦最終架構：混合雙通道（WebSocket 同步賽況 + 可選 WebRTC 視訊）

```mermaid
flowchart LR
  subgraph P1["玩家 A 裝置 (PWA / 瀏覽器)"]
    B1["DARTSLIVE Home 實靶 (Web BLE)"] --> App1["前端 App"]
    Cam1["鏡頭 (選配)"] -. WebRTC P2P Video .-> Cam2
  end

  subgraph Edge["輕量雲端房間層 (Cloudflare Durable Objects / PartyKit)"]
    Room["Room Instance (6 碼房號)\n• 共用 matchEngine.ts 權威狀態機\n• Turn Lock 驗證 & 序號廣播\n• WebRTC Signaling 中繼"]
  end

  subgraph P2["玩家 B 裝置 (PWA / 瀏覽器)"]
    B2["DARTSLIVE Home 實靶 (Web BLE)"] --> App2["前端 App"]
    Cam2["鏡頭 (選配)"]
  end

  App1 <== "WebSocket (HIT / CHANGE / STATE)" ==> Room
  App2 <== "WebSocket (HIT / CHANGE / STATE)" ==> Room
```

- **資料通道走 WebSocket Room**：保證 100% 連線穩定、順序一致、重整頁面可秒速重連回座位。
- **視訊／語音通道走可選 WebRTC**：由同一個 Room 兼任 Signaling Server 交換 SDP/ICE；不開鏡頭也能流暢打，開鏡頭即可拍靶面或人像增加臨場感與公信力。

### 3.2 核心對戰規則與防呆機制設計

1. **回合鎖定（Turn Lock）防誤觸**
   - 遠端對戰時，雙方各自連著實體靶盤；系統只接受「**當前輪次座位（`activeSeatIndex`）**」送出的 `DART_THROW` 與 `TURN_CHANGE`。
   - 非自己回合時，本地實靶即便拔鏢晃動或練習投擲，也會被安全攔截並顯示「等待對手投鏢中…」，絕不干擾正式比分。
2. **遠端比紅心（Online Bull-Off）雙模式**
   - 遠端雙方無法用肉眼比同一顆靶的紅心距離，因此提供兩種房規：
     - **硬體分區比紅心（預設）**：雙方各投 1 鏢，系統依 `D-BULL > S-BULL > 其他` 自動判定，平手進入下一輪 Sudden Death。
     - **視訊裁決 / 系統擲硬幣**：若開啟鏡頭由雙方目視確認，或直接由房間伺服器公平隨機擲硬幣決定先後手。
3. **遠端悔鏢（Undo）協商機制**
   - 防止單方面隨意改分，房間建立時可選擇：
     - **同意制（預設）**：發起 Undo 請求 → 對手畫面彈出 10 秒確認（一鍵同意／拒絕）。
     - **自由制（親友友善房）**：僅限本回合未按 `CHANGE` 前，當前投鏢者可直接撤銷誤感應的鏢。
4. **個人化檔案跨端點同步**
   - 進房時交換輕量 `PlayerBadge`（玩家名稱、即時 Live Rating / Flight、壓縮後 ~12 KB 大頭貼、所選內建音效風格與公開主題 ID），對手畫面會同步呈現你的頭貼與評分！
   - 大型自訂音檔／主題預設僅本地播放（避免消耗流量），未來可選配開關透過 P2P 傳送限額自訂素材。
5. **個人數據與 Rating 隔離**
   - 遠端對戰結束後，**各自只將「自己座位」的該局表現寫入本機「玩家數據」與 Rating**，不會將對手的數據混入本機紀錄。

### 3.3 通訊協議（WebSocket Message Schema 草案）

```ts
// Client -> Room Server
type ClientMsg =
  | { type: 'JOIN_ROOM'; roomCode: string; seatToken?: string; profile: OnlinePlayerProfile }
  | { type: 'UPDATE_CONFIG'; config: GameConfig } // Host only
  | { type: 'SET_READY'; ready: boolean }
  | { type: 'START_MATCH' } // Host only
  | { type: 'BULL_OFF_THROW'; hit: DartHit }
  | { type: 'DECIDER_CHOOSE_ORDER'; firstPlayerSeat: number }
  | { type: 'DECIDER_CHOOSE_GAME'; gameType: LegGameType }
  | { type: 'DART_THROW'; seq: number; hit: DartHit }
  | { type: 'TURN_CHANGE'; seq: number }
  | { type: 'UNDO_REQUEST' }
  | { type: 'UNDO_RESPONSE'; approved: boolean }
  | { type: 'SEND_REACTION'; emoji: string }
  | { type: 'RTC_SIGNAL'; targetSeat: number; payload: unknown }
  | { type: 'PING'; ts: number }

// Room Server -> All Clients
type ServerMsg =
  | { type: 'ROOM_SNAPSHOT'; seq: number; room: OnlineRoomState; match: MatchState | null }
  | { type: 'MATCH_EVENT'; seq: number; actorSeat: number; hit?: DartHit; effect?: unknown }
  | { type: 'UNDO_PROMPT'; fromSeat: number }
  | { type: 'REACTION_BROADCAST'; fromSeat: number; emoji: string }
  | { type: 'PLAYER_PRESENCE'; seat: number; status: 'online' | 'reconnecting' | 'offline' }
  | { type: 'RTC_SIGNAL'; fromSeat: number; payload: unknown }
  | { type: 'ERROR'; code: string; message: string }
```

### 3.4 斷線重連與異常保護
- 進房時由伺服器核發 `seatToken` 並暫存於 `sessionStorage`。
- 網路瞬斷或手機切換 App 重新整理時，自動以 `roomCode + seatToken` 重連，伺服器保留座位 **60 秒** 並立刻補發最新 `ROOM_SNAPSHOT` 無縫續打。
- 畫面頂部顯示即時延遲（ms）與對手連線狀態燈號。

### 3.5 分階段實作里程碑
- **Phase 3.1 — 房間大廳與 Serverless 房間服務**：新增「連線對戰」分頁、6 碼房號／邀請連結／QR Code、實靶狀態同步與 Ready 機制。
- **Phase 3.2 — 權威同步引擎與完整賽制**：串接 `matchEngine.ts`、Turn Lock、遠端比紅心與決勝局流程、Undo 協商、60 秒斷線重連。
- **Phase 3.3 — 臨場互動升級**：可選配 WebRTC 鏡頭（拍靶面或玩家臉部畫中畫）、快捷表情／歡呼貼圖（Nice! / Good Darts!）、觀戰模式連結（Spectator）。
- **Phase 3.4 — 公開大廳與社群配對（選配）**：Rating 分級快速配對（如 Flight B / A 相近段位優先）與好友房間清單。

---

## 🔮 Phase 4（長期構想）

- **自訂語音報分包**：支援玩家上傳或切換不同語音風格（日文 / 英文 / 自錄人聲）。
- **多人賽事模式（Tournament / Round Robin）**：支援 4–8 人淘汰賽或循環賽自動排程與戰績看板。
- **可選雲端帳號同步**：跨裝置同步每日練鏢數據、大頭貼與自製主題包。
- **進階數據分析**：落點熱區圖（Heatmap）、各分區命中率統計與長期 Rating 折線圖。
