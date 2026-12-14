# 系統架構與多人連線技術文件 (Architecture & Multiplayer Guide)

本文件說明 **DARTSLIVE Home Web** 的整體分層架構、實體電子靶通訊、線上 1v1 即時連線原理（Supabase Realtime）與雙分支 CI/CD 部署流程。

---

## 1. 整體分層架構

本專案是一個**純靜態前端單頁應用（SPA）**，所有遊戲規則都在瀏覽器端以純函數 TypeScript 執行，透過統一的 `BoardEvent` 抽象層支援多種實體靶與模擬靶，並透過 **Supabase Realtime** 完成跨裝置即時對戰同步。

```mermaid
flowchart TB
    subgraph L1["1. 硬體與輸入抽象層 (src/board/)"]
        B1["webBluetoothAdapter.ts\nDARTSLIVE Home BLE GATT"]
        B2["hid200sAdapter.ts\nDARTSLIVE-200S 藍牙鍵盤 HID"]
        B3["InteractiveDartboard.tsx\nSVG 互動式 LED 虛擬靶盤"]
        P1["dartsliveProtocol.ts\n封包解碼 → 標準 BoardEvent / DartHit"]
        B1 --> P1
        B2 --> P1
        B3 --> P1
    end

    subgraph L2["2. 應用狀態與事件路由 (src/App.tsx)"]
        ROUTER["handleBoardEvent()\n模式分流 / 回合靶機鎖定 (Turn-Gating)"]
        UNDO["Undo Stack\n快照堆疊 (最多 40 步)"]
        AUTO["Auto-Advance Timer\n3 鏢後自動倒數換輪"]
    end

    subgraph L3["3. 純函數遊戲引擎層 (src/game/)"]
        M["matchEngine.ts\n多局賽制 / 換輪 / 勝負結算"]
        E01["zeroOneEngine.ts\n301/501/701 + Bust + Checkout"]
        ECR["cricketEngine.ts\nStandard / Cut-Throat / No Score"]
        EPR["practiceEngine.ts\nCount-Up / Shoot Out / Half-It / Clock(5模式)"]
        EPA["partyEngine.ts\n海盜船 / 物理打磚塊 / 搶地盤 / 爆彈"]
        EAW["awards.ts & rating.ts\nAwards 判定 + DARTSLIVE Rating"]
        M --> E01 & ECR & EPR & EPA
        M --> EAW
    end

    subgraph L4["4. 線上 1v1 同步層 (src/multiplayer/)"]
        MP_P["protocol.ts\n房號 / 邀請連結 / Turn-Gating / Message Schema"]
        MP_S["supabaseRoom.ts\nSupabase Realtime Broadcast + Presence"]
        MP_A["avatarSync.ts\n頭像 96x96 JPEG 壓縮"]
        MP_P --> MP_S
        MP_A --> MP_S
    end

    subgraph L5["5. 視覺、音效與本機儲存層"]
        VIEW["GamePlayView / GameLobby / OnlineRoomView / DailyRecordsView"]
        VFX["LED 靶面特效 + AwardOverlay (3D 隧道 / 霓虹扇形)"]
        SFX["sound.ts (Web Audio) + announcer.ts (英文報分 + You require)"]
        LS["userRecords.ts (localStorage 80%/100% 統計 & All-Time)"]
    end

    P1 --> ROUTER
    ROUTER --> M
    ROUTER <--> MP_S
    M --> UNDO & AUTO
    M --> VIEW & VFX & SFX & LS
```

---

## 2. 線上 1v1 多人連線原理（Supabase Realtime）

### 2.1 為什麼選用 Supabase Realtime？
- 本專案託管於 **GitHub Pages**（無後端伺服器），若使用純 P2P（WebRTC）在台灣 4G/5G 行動網路或社區 NAT 環境下容易穿透失敗。
- **Supabase Realtime** 提供全球託管的加密 WebSocket（`wss://`）中繼服務，我們只使用它的兩個輕量能力，**完全不需要建立任何資料庫表，也不會在雲端儲存玩家個資**：
  1. **Broadcast（廣播）**：同一房間頻道的裝置之間毫秒級互傳 JSON 封包。
  2. **Presence（在線狀態）**：即時追蹤雙方在線／離線狀態，用來顯示綠燈與「對手斷線重連中…」提示。

### 2.2 房主權威（Host-Authoritative）同步時序圖

所有遊戲計算（包含海盜船隨機攻擊格、打磚塊炸彈位置、爆彈門檻）皆由 **房主（Host • Player 1）** 單點計算，再廣播權威狀態快照 `MATCH_SYNC` 給 **訪客（Guest • Player 2）**，確保雙方畫面永遠 100% 一致：

```mermaid
sequenceDiagram
    autonumber
    participant H as 房主裝置 (Host • P1)
    participant SB as Supabase Realtime<br/>(dartslive-room:XXXXXX)
    participant G as 訪客裝置 (Guest • P2)

    H->>SB: subscribe() + track(Presence: host)
    Note over H: 產生 6 碼房號與邀請連結 ?room=XXXXXX

    G->>SB: subscribe() + track(Presence: guest)
    G->>SB: broadcast(GUEST_HELLO + SYNC_REQUEST)
    SB-->>H: 轉發 GUEST_HELLO（帶暱稱、壓縮頭像、Rating、靶機狀態）
    H->>SB: broadcast(ROOM_STATE: host, guest, config)
    SB-->>G: 同步雙方卡片與即時對戰規則

    G->>SB: broadcast(GUEST_HELLO ready=true)
    SB-->>H: 顯示訪客 READY 已就緒

    H->>H: createMatchState(config)
    H->>SB: broadcast(MATCH_SYNC seq=1, eventKind='start', match)
    SB-->>G: 雙方同時進入對戰畫面並播放開場 Rating Splash

    rect rgb(35, 18, 22)
        Note over H,G: Player 1 (Host) 回合 — Guest 本機靶自動鎖定 (Turn-Gating)
        H->>H: 本機實靶感應 T20 → applyMatchDart()
        H->>SB: broadcast(MATCH_SYNC seq=2, eventKind='throw', lastHit=T20)
        SB-->>G: Guest 同步扣分 + 播放 LED 靶面特效 + 音效 + 報分
        H->>H: 按下 CHANGE 或倒數結束 → advanceMatchTurn()
        H->>SB: broadcast(MATCH_SYNC seq=3, eventKind='advance', turnTransition)
        SB-->>G: 雙方同步播放換人過場 + 若在結鏢範圍播報 You require
    end

    rect rgb(18, 26, 42)
        Note over H,G: Player 2 (Guest) 回合 — Host 本機靶自動鎖定 (Turn-Gating)
        G->>SB: 本機實靶感應 D-BULL → broadcast(ACTION_THROW, actionId)
        SB-->>H: Host 驗證輪到 P2 且 actionId 未重複 → applyMatchDart()
        H->>SB: broadcast(MATCH_SYNC seq=4, eventKind='throw', lastHit=D-BULL)
        SB-->>G: Guest 收到權威確認並同步更新畫面與特效
    end
```

### 2.3 通訊協定（`RoomMessage`）

定義於 [src/multiplayer/protocol.ts](../src/multiplayer/protocol.ts)：

| 訊息類型 | 方向 | 用途 |
| :--- | :---: | :--- |
| `GUEST_HELLO` | Guest → Host | 訪客加入、更新準備狀態（Ready）或靶機資訊 |
| `ROOM_STATE` | Host → Guest | 同步雙方成員資料與房主設定的對戰規則 |
| `ROOM_FULL` | Host → 第三方 | 1v1 房間已滿（已有 2 人在線）時拒絕第 3 人進入 |
| `SYNC_REQUEST` | Guest → Host | 請求補發最新房間與對戰快照（斷線重連用） |
| `ACTION_THROW` | Guest → Host | 訪客投鏢請求（帶唯一 `actionId` 防重複扣分） |
| `ACTION_NEXT_TURN` | Guest → Host | 訪客換輪／按下實體 `CHANGE` 鍵請求 |
| `ACTION_UNDO` | Guest → Host | 訪客於自己回合請求悔鏢 |
| `ACTION_NEXT_LEG` / `ACTION_DECIDER_CHOICE` / `ACTION_REMATCH` | Guest → Host | 多局賽制進入下一局、決勝局自選或再戰一場請求 |
| `MATCH_SYNC` | Host → Guest | 權威狀態廣播（帶單調遞增 `seq`、`MatchState`、命中與過場資訊） |
| `MATCH_EXIT` | 雙向 | 通知對方結束對戰並退回線上房間 |

### 2.4 關鍵防呆與同步保護機制
1. **回合靶機鎖定（Turn-Gating）**：透過 `canClientThrowInMatch()` 與 `canClientAdvanceTurnInMatch()` 嚴格控管，非自己回合時本機 BLE / 200S / 虛擬靶訊號會被自動忽略並顯示鎖定提示，防止誤觸影響對手。
2. **序號與去重保護**：
   - `MATCH_SYNC` 附帶單調遞增 `seq`，訪客會丟棄亂序的舊封包。
   - 訪客操作附帶唯一 `actionId`，房主維護已處理集合避免重複套用同一鏢。
3. **跨機型混打**：所有輸入在進入對戰前都標準化為 `DartHit`，因此 DARTSLIVE Home（Android 平板）、DARTSLIVE-200S（iPad Safari）與虛擬靶盤可直接跨裝置對戰。
4. **各自獨立戰績寫入**：完賽時，房主只將索引 `0` 寫入房主本機 `localStorage`，訪客只將索引 `1` 寫入訪客本機 `localStorage`，不會互相汙染個人數據。
5. **頭像輕量化**：[avatarSync.ts](../src/multiplayer/avatarSync.ts) 會自動將大頭貼透過離屏 `<canvas>` 壓縮為 `96×96` JPEG（約 6–12 KB）再透過 Realtime 傳送，保持封包輕巧。

---

## 3. 雙分支 CI/CD 自動部署流程

本專案使用 GitHub Actions（[.github/workflows/deploy.yml](../.github/workflows/deploy.yml)）同時維護正式版與測試版：

```mermaid
flowchart LR
    PUSH_MAIN["git push origin main"] --> GHA
    PUSH_TEST["git push origin test"] --> GHA

    subgraph GHA["GitHub Actions: Deploy to GitHub Pages"]
        B_MAIN["Checkout main\nnpm ci → test → lint → build\n(注入 VITE_SUPABASE_*)"]
        B_TEST["Checkout test\nnpm ci → test → lint → build\n(注入 VITE_SUPABASE_*)"]
        STAGE["合併打包至 ./site/\n• ./site/ ← main/dist\n• ./site/test/ ← test/dist"]
        B_MAIN --> STAGE
        B_TEST --> STAGE
    end

    STAGE --> PAGES["GitHub Pages"]
    PAGES --> PROD["正式版\n/dartslive-game/"]
    PAGES --> STAGING["測試版\n/dartslive-game/test/"]
```

- **為什麼兩個路徑不會互相干擾？**
  - [vite.config.ts](../vite.config.ts) 使用相對路徑 `base: './'`。
  - [src/main.tsx](../src/main.tsx) 以 `{ scope: './' }` 註冊 Network-First Service Worker（[public/sw.js](../public/sw.js)），因此 `/dartslive-game/` 與 `/dartslive-game/test/` 各自擁有獨立的 SW scope 與資源路徑。

---

## 4. 專案目錄結構

```text
dartslive-game/
├── .github/workflows/deploy.yml   # main + test 雙分支自動測試、建置與 GitHub Pages 部署
├── docs/ARCHITECTURE.md           # 本技術架構與多人連線說明文件
├── public/                        # PWA manifest、Service Worker、圖示
└── src/
    ├── App.tsx                    # 主殼層、藍牙/200S/線上事件路由與狀態管理
    ├── board/                     # 硬體連線與封包解碼
    │   ├── dartsliveProtocol.ts   # DARTSLIVE Home BLE UUID & 封包解碼
    │   ├── webBluetoothAdapter.ts # Web Bluetooth 掃描、記憶裝置過濾與重連
    │   ├── hid200sAdapter.ts      # DARTSLIVE-200S 藍牙 HID 鍵盤模式與防連發
    │   └── types.ts               # 標準 BoardEvent / DartHit 型別
    ├── game/                      # 純函數飛鏢規則引擎（含完整 Vitest 單元測試）
    │   ├── matchEngine.ts         # 多局賽制 / 換輪 / 勝負協調
    │   ├── zeroOneEngine.ts       # 01 減分賽與 Bust 還原
    │   ├── cricketEngine.ts       # Standard / Cut-Throat / No Score Cricket
    │   ├── practiceEngine.ts      # 5 種練習模式（含 Around the Clock 5 選項）
    │   ├── partyEngine.ts         # 4 種派對模式（含物理打磚塊結構垮塌與補磚）
    │   ├── checkout.ts            # 結鏢建議演算法
    │   ├── awards.ts              # DARTSLIVE Awards 判定
    │   └── rating.ts              # DARTSLIVE Rating (1.00–18.00) 計算公式
    ├── multiplayer/               # Supabase Realtime 1v1 線上對戰模組
    │   ├── protocol.ts            # 房號、邀請連結解析、Turn-Gating 與訊息型別
    │   ├── supabaseRoom.ts        # Supabase Realtime Broadcast + Presence 客戶端
    │   └── avatarSync.ts          # 跨端頭像壓縮
    ├── storage/
    │   └── userRecords.ts         # 玩家檔案、80%/100% 統計、每日與全部累計數據
    ├── utils/
    │   ├── sound.ts               # Web Audio 合成音效、自訂音檔與獨立特效音量
    │   ├── announcer.ts           # Web Speech 英文報分（含 You require 停頓點）
    │   ├── fullscreen.ts          # 瀏覽器全螢幕切換
    │   ├── wakeLock.ts            # 螢幕常亮（Screen Wake Lock）
    │   └── pwa.ts                 # PWA 安裝事件與診斷
    └── components/                # UI 元件（DARTSLIVE 官方機台風格）
        ├── GameLobby.tsx          # 本地遊戲大廳
        ├── OnlineRoomView.tsx     # 線上 1v1 開房／入房／準備大廳
        ├── GamePlayView.tsx       # 100dvh 零捲動大字體對戰機台舞台
        ├── InteractiveDartboard.tsx # LED 背光靶面與 3D 插針飛鏢
        ├── AwardOverlay.tsx       # 3D 紅白方塊隧道 & 霓虹扇形 Award 大動畫
        ├── PartyCabinetStage.tsx  # 派對模式專屬圓形靶互動舞台
        ├── DailyRecordsView.tsx   # Rating 儀表板、月曆與 All-Time 數據
        └── Hid200sKeymapEditor.tsx # 200S 單格獨立編輯與匯出匯入
```

---

## 5. Supabase 維運備忘

- **免費額度**：每月 200 萬則 Realtime 訊息、最高 200 同時在線連線；一場 1v1 對戰僅消耗約 30–50 則訊息。
- **7 天閒置休眠提醒**：Supabase 免費方案若連續 7 天完全無任何連線流量會自動進入 `Paused` 狀態；若線上房間突然連不上，登入 [Supabase Dashboard](https://supabase.com/dashboard) 對專案點擊 **Restore** 即可於數分鐘內恢復運作。
- **金鑰安全性**：前端僅使用公開的 `Publishable / Anon Key`（搭配 `VITE_SUPABASE_URL`），專案未開放任何資料庫寫入權限，所有個人數據僅存放於使用者瀏覽器本機。
