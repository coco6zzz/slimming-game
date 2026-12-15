# 瘦身大作戰：瘦瘦針與健康的博弈（純線上多人 3D 對戰版）

本專案為**純多人即時對戰版**，已移除大螢幕與獨立手機遙控器模式：
- **所有玩家（含建立房間的房主）都開同一個網址 `index.html`**，每人各自擁有完整的 3D 棋盤、動畫特效、擲骰、出牌與 3D 場上點選目標！
- 支援 **2～6 人線上開房對戰**，同時保留「💻 單機輪流對戰」分頁供離線測試或單機同樂。

---

## 📁 專案資料夾結構與修改對照

```text
slimming-board-game/
├── package.json                  # Node.js 套件設定 (Express + Socket.IO)
├── render.yaml                   # Render.com 免費部署 Blueprint
├── server/
│   ├── index.js                  # Express + Socket.IO 即時對戰同步伺服器
│   └── roomManager.js            # 4 碼房號、2～6 人座位管理、斷線重連與清理
└── public/
    ├── index.html                # 統一 3D 對戰畫面（含線上開房/加入與單機分頁）
    ├── shared/
    │   └── gameConfig.js         # ★ 改初始肥胖、勝利門檻、24 格地塊、10 張道具卡
    ├── css/
    │   └── styles.css            # ★ 改配色、字體、玻璃擬態與 RWD 樣式
    └── js/
        ├── state.js              # 全域 GameState 狀態定義
        ├── eventsData.js         # ★ 改 18 種命運事件 / 10 種全場突發事件
        ├── soundEngine.js        # Web Audio API 音效與輕快 BGM
        ├── networkAdapter.js     # 線上多人即時狀態＋3D 動畫同步引擎
        ├── board3d.js            # Three.js 3D 沙盤、VFX、視角與 3D 選角
        ├── gameCore.js           # ★ 改回合狀態機、P0 平衡公式、PK/寶箱、勝負判定
        ├── uiController.js       # 開局大廳、HUD、同步事件彈窗、轉盤、結算報告
        ├── devTools.js           # 單機模式專用開發者除錯抽屜
        └── main.js               # 啟動入口點
```

---

## 🚀 本機測試與免費上架

### 1. 本機多開分頁測試（需要 Node.js 18+）
```bash
npm install
npm start
```
1. 瀏覽器開第 1 個分頁：`http://localhost:3000/` → 輸入暱稱 → 點「🏠 建立房間並加入」取得 4 碼房號。
2. 再開第 2 個分頁（或用手機連同一個網址）：輸入暱稱與 4 碼房號 → 點「🚀 加入對戰房間」。
3. 房主點「🚀 開始 2 人線上對戰！」，雙方即可在各自的 3D 棋盤上輪流擲骰、出卡、3D 點選對手與同步觀看事件轉盤！

### 2. 免費架設至 Render.com（推薦・免信用卡）
1. 將 `slimming-board-game` 資料夾推送至 GitHub Repository。
2. 登入 [Render.com](https://render.com) → **New +** → **Web Service** → 連結該 Repo。
3. 設定：
   - Runtime：`Node`
   - Build Command：`npm install`
   - Start Command：`npm start`
   - Instance Type：**Free**
4. 部署完畢取得 `https://xxx.onrender.com`，把連結丟進群組，所有人點開同一個網址就能一起對戰！（免費版閒置 15 分鐘會休眠，開玩前 1～2 分鐘先點開喚醒即可）

### 3. 零休眠備案：筆電開服 ＋ Cloudflare Tunnel
執行 `npm start` 後，開另一個終端機執行：
```bash
cloudflared tunnel --url http://localhost:3000
```
立即取得免費的 `https://xxxx.trycloudflare.com` 公開網址，所有人點開就能直接連線對戰！
