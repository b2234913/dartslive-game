# DARTSLIVE Home Web

> ⚠️ **非官方研究性質專案 — 禁止商業用途**  
> 本專案僅供個人技術研究、學習 Web Bluetooth / HID / WebSocket 即時同步協議與居家休閒練鏢使用，與 DARTSLIVE Co., Ltd. 無任何官方關聯或授權關係，**請勿用於任何商業營利用途**。詳見下方 [免責聲明](#-免責聲明與非商業使用條款-disclaimer)。

專為 **DARTSLIVE Home**（BLE 藍牙）與 **DARTSLIVE-200S**（藍牙鍵盤 HID）家用電子飛鏢靶打造的跨裝置網頁平台（支援 PWA 與真全螢幕模式），提供 **線上 1v1 即時連線對戰**、完整 01 / Cricket / Match / Practice / Party 飛鏢遊戲、LED 靶面＋3D 幾何 Award 特效，以及 **DARTSLIVE Rating（80% / 100%）玩家數據系統**。

- **正式版（`main` 分支）**：https://b2234913.github.io/dartslive-game/
- **測試版（`test` 分支）**：https://b2234913.github.io/dartslive-game/test/
- **完整技術架構與連線原理文件**：[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)

---

## 系統總覽架構圖

```mermaid
flowchart LR
    subgraph HW["硬體輸入層 (統一標準化為 BoardEvent)"]
        BLE["DARTSLIVE Home\nWeb Bluetooth (BLE)"]
        HID["DARTSLIVE-200S\nBluetooth HID 鍵盤模式"]
        MOCK["互動式 LED 虛擬靶盤\n(觸控 / 滑鼠模擬)"]
    end

    subgraph CORE["純前端核心 (React 19 + TypeScript)"]
        ENG["純函數遊戲引擎\n01 / Cricket / Match / Practice / Party"]
        UI["DARTSLIVE 機台 UI + 特效\nLED 靶面 / 3D 插針 / 3D Award 隧道"]
        MEDIA["音效與語音\nWeb Audio 合成 + 英文報分 + 獨立音量"]
        STORE["本機儲存 (localStorage)\n玩家檔案 / Rating / 200S 對應表"]
    end

    subgraph NET["線上 1v1 即時同步層"]
        SB["Supabase Realtime\nBroadcast + Presence (wss://)"]
        PEER["好友裝置\n(Home BLE / 200S HID / 虛擬靶)"]
    end

    BLE --> ENG
    HID --> ENG
    MOCK --> ENG
    ENG --> UI
    ENG --> MEDIA
    ENG --> STORE
    ENG <-->|"Host-Authoritative 狀態同步"| SB
    SB <-->|"6 碼房號 / 邀請連結"| PEER
```

> 詳細的線上 1v1 同步時序圖、通訊協定、防誤觸鎖定機制與 CI/CD 雙分支部署流程，請見 [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)。

---

## 主要功能

- **多機型硬體連線**
  - **DARTSLIVE Home（Web Bluetooth / BLE）**：支援 Android Chrome / PC Chrome / Edge / iOS Bluefy，內建目標靶機過濾、已記憶靶機快捷選單（`getDevices()`）與背景自動重連。
  - **DARTSLIVE-200S（Bluetooth HID 鍵盤模式）**：直接於 iPad / 手機 / 電腦系統藍牙配對即可使用（支援 iPad 原生 Safari），提供 63 格依序校正、補綁未完成、單格獨立編輯／解除綁定、三重防長按連發保護與 JSON 匯出匯入。
  - **互動式 LED 虛擬靶盤**：具軟式電子靶孔洞質感、命中 LED 背光漣漪、3D 實體飛鏢插針動畫與白色爆閃火花。
- **線上 1v1 連線對戰（Supabase Realtime）**
  - 透過 Supabase Realtime **Broadcast + Presence** 運作（純中繼 WebSocket，免後端伺服器、免資料庫表、跨台灣 4G/5G/Wi-Fi 網路高穿透率）。
  - 支援 **6 碼房號** 與 **一鍵邀請連結（`?room=XXXXXX`）** 加入、跨機型混打（Home BLE vs 200S HID vs 虛擬靶）、**回合靶機鎖定（Turn-Gating 防誤觸）**、雙方同步 LED 特效／3D Award／英文報分、斷線快照恢復與各自獨立本機紀錄。
- **完整遊戲模式**
  - **01 Games**：`301` / `501` / `701`（Open / Double / Master In & Out、Fat/Separate Bull、Bust 爆分還原、結鏢大字提示 `REQUIRE CHECKOUT`、開局語音 `You require ... XXX`、PPD / PPR）。
  - **Cricket**：`Standard` / `Cut-Throat` / `No Score`（經典 `/` `✕` `⊗` 矩陣、OPEN/CLOSE 標示與即時 MPR）。
  - **Match 賽制**：`3 Legs (BO3)` / `5 Legs (BO5)`（支援 DARTSLIVE Medley、純 01、純 Cricket 與**客製化每局對戰內容**、2 人擲硬幣／比紅心、決勝局自選）。
  - **Practice 練習模式**：`Count-Up`、`Cricket Count-Up`、`Shoot Out`、`Half-It`、**`Around the Clock`（5 種繞靶選項：1~20+紅心、純雙倍、純三倍、單倍+紅心、雙倍+紅心）**。
  - **Party 派對模式**：`海盜船砲戰（300 HP，每輪 3 攻擊 1 補血）`、`物理打磚塊（城堡磚牆、炸彈磚、鋼樑與低於 D20 由下往上補磚動畫）`、`搶地盤大作戰`、`定時爆彈傳遞`。
- **DARTSLIVE 機台視覺、音效與數據**
  - 專為平板遠距離閱讀優化的 `100dvh` 零捲動機台版面、粗斜體右側 3 鏢欄、高亮過去回合紀錄、DARTSLIVE3 紅白 3D 幾何方塊隧道與霓虹扇形 Award 大動畫。
  - 獨立調節 **播報人聲音量** 與 **區塊特效音量**、By-User 個人大頭貼／專屬音效、自動換輪倒數、螢幕常亮（Screen Wake Lock）與一鍵真全螢幕模式。
  - **DARTSLIVE Rating（Rt. 1.00–18.00）**：支援 **80% 官方標準** 與 **100% 全程統計** 切換，提供月曆每日數據與 **全部累計數據（All-Time）** 檢視、JSON 匯出備份與還原。

---

## 快速啟動與開發指南

### 1. 本機開發
```powershell
npm install
npm run dev
```

### 2. 設定線上對戰（Supabase Realtime，選配）
本專案僅使用 Supabase 的 **Realtime Broadcast + Presence**（不需要建立任何資料表）：
1. 至 [supabase.com](https://supabase.com) 建立免費專案。
2. 於 `Project Settings → API / Data API` 取得 **Project URL**（例如 `https://xxxx.supabase.co`）與公開的 **Publishable / Anon Key**（`sb_publishable_...` 或 `eyJ...`）。
3. 在本機專案根目錄建立 `.env.local`（已被 `.gitignore` 忽略，不會提交到 Git）：
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
   ```
4. 若部署至 GitHub Pages，請將上述兩個值設進 GitHub Repo 的 `Settings → Secrets and variables → Actions → Variables`（`VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`），所有使用者開網頁即可免設定直接開房。

### 3. 測試、Lint 與建置
```powershell
npm test
npm run lint
npm run build
```

### 4. 分支與自動部署（GitHub Pages）
本專案在 [.github/workflows/deploy.yml](./.github/workflows/deploy.yml) 採用雙分支合併打包部署：
- 推送至 **`test` 分支** → 自動跑完測試／Lint／建置後更新至 **`/dartslive-game/test/`** 測試頁（不影響正式版）。
- 驗證完成合併並推送至 **`main` 分支** → 更新至 **`/dartslive-game/`** 正式版（同時保留 `/test/`）。

---

## ⚠️ 免責聲明與非商業使用條款 (Disclaimer)

1. **個人研究與學習用途**：本專案為個人興趣開發之技術研究作品，僅供學習 Web Bluetooth、Web Audio、PWA 及個人居家休閒練鏢交流使用。
2. **禁止商業用途（Non-Commercial Use Only）**：本專案**嚴禁使用於任何商業用途**，包括但不限於商業營業場所之飛鏢機台替代、付費對戰服務、收費販售、商業廣告或任何形式之營利行為。
3. **非官方專案與商標聲明**：本專案為獨立非官方專案，與 **DARTSLIVE Co., Ltd.** 及其任何關聯企業均無官方合作、背書、贊助或授權關係。本專案所提及之「DARTSLIVE」、「DARTSLIVE Home」、「DARTSLIVE-200S」等名稱、術語與商標均歸原權利人所有，僅用於說明硬體相容性。
4. **無擔保與使用風險自負**：本軟體依「現況（AS-IS）」提供，作者不對其穩定性、正確性、特定用途適用性或資料保存提供任何明示或默示之擔保。使用者因使用本專案所產生之任何直接或間接損失（包含硬體相容性、瀏覽器本機資料遺失、或居家投鏢安全等），均由使用者自行承擔。
5. **使用者自訂素材責任**：透過本專案上傳之個人大頭貼、自訂音效或未來主題素材均僅存放於使用者裝置本機瀏覽器中，使用者應自行確保所上傳素材不侵害第三方著作權或其他合法權益。

> **English Notice:** This is an independent, unofficial, non-commercial hobby & technical research project for personal home practice and Web Bluetooth study. It is **not affiliated with, endorsed by, or sponsored by DARTSLIVE Co., Ltd.** All trademarks belong to their respective owners and are used solely to indicate hardware compatibility. **Commercial use is strictly prohibited.** Provided "AS-IS" without warranty of any kind.
