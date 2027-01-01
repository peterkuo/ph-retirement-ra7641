# ph-retirement-ra7641 專案知識庫

> 最後壓縮日期：2026-12-27
> 本檔為 `ph-retirement-ra7641` 專案專屬知識（純標準 Markdown、隨專案 Git 保存；壓縮後維持 ≤ 150 行）。完整規則見 `../webapp-kit/docs/KNOWLEDGE.md`。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

### 專案願景與「為什麼要做」
- 為菲律賓私部門員工與 HR 提供 100% 本機離線、零上傳且免查表的 **RA 7641（Labor Code Art. 302）法定退休金試算與 A4 證明表單工具**，消除 22.5 天組成拆解、月薪轉日薪 DOLE 除數與 6 個月進位條件的計算誤差。

### 🏛️ 不可動憲法原則
- 屬 **(A) 類硬法規地區限定 App（`data-region="PH"`）**，核心公式必採**整數 Centavos（1 PHP = 100 centavos）**運算並嚴守 `15 天 + 5 天 SIL + 2.5 天 13th-month === 22.5 天總額` 零尾差守恆；起訖日期年資計算必採 `Date.UTC()` 免疫 DST 誤差。
- 結果區與「？」說明內必含免責三要素（本機參考／非正式法律或 DOLE/BIR 意見／法規年度與主管機關來源），且超過 `LAW_META.reviewDue` 時顯示低調黃條提醒但維持開放試算（R130）。
- 個人薪資／姓名屬於敏感資料，嚴禁上傳與寫入網址分享參數；`#share` 置於「？」頂端（R053）、`#moreApps` 僅放「？」底部（R110）。

### 🗣️ 真人關鍵原話摘錄
- 2026-12-27（最高原則）：「**真人比評審團更貴。減少真人的介入**」——出廠前須在 AI 內部完成「硬防線全綠 ⇄ 獨立唯讀評審團 2.1 雙端截圖 ≥ 90 分且零 P0/P1」閉環。

## 💡 第二層：給人看的技術真相與決策依據

- 2026-12-27｜**為什麼 `Beta` 期採單語英文且隱藏 `#language`**｜菲律賓勞動法典、DOLE 薪資換算因子與 BIR 稅法實務皆以英文為主；依 R127，支援語系 ≤ 1 種時直接移除 `<select id="language">`，避免手機頂列超過 56px。待未來轉正式版前再補齊 18 語 UI。
- 2026-12-27｜**為什麼預先載入範例數字，但不預填姓名／公司**｜打開首屏即直接算出 ₱35,000/月、60 歲、12 年 7 個月（進位 13 年）的 22.5 天明細，展現工具價值；同時提供 3 組情境膠囊＋Reset（含 4.5s Undo），而姓名與公司欄預設空白且只用於本機 A4 列印。

## ⭐ 第三層：核心決策與踩坑解法

### 關鍵決策
- 2026-12-27｜**手機端採 2 分頁＋非黏性摘要條**｜`Calculator` 頂端放 `#mobileSummaryBar` 即時同步總額（免切頁即可調數看結果），切至 `Breakdown & Print` 時自動隱藏摘要條以避免與 `.hero-card` 重複並將整頁壓入 `shRatio=1.00`。

### 踩坑與解法（防重踩）
- 2026-12-27｜**`oninput` 即時夾緊搶寫聚焦中 `<input>`**｜在 `oninput` 直接透過 `syncControlsFromState()` 回寫 `node.value`，會導致如 `min=22.5` 時打 `30` 的第一個字元 `3` 立即被改回 `22.5`。解法：改用 `setValueIfUnfocused` 僅在 `document.activeElement !== node` 或 `onblur` 時才正規化回寫，讓打字流暢又維持即時重算。`[promote:global]`
- 2026-12-27｜**`@media screen` 限縮 `[hidden]` 反而使列印滲出隱藏列**｜因 `.bd-row { display: flex }` 特異性高於瀏覽器預設 `[hidden]`，若僅在 `@media screen` 宣告 `[hidden] { display: none !important; }`，列印時 `#bdCompanyRow[hidden]` 會印出 `₱0.00` 空白列。解法：本專案僅以 `.print-only` 顯露列印區塊（無 `[hidden]` 需於列印翻盤），改回全域 `[hidden] { display: none !important; }` 即可完全阻絕滲漏。
- 2026-12-27｜**手機端 sticky 摘要條觸發 `SCROLL_UNDER_TOP_STICKY`**｜在 `390×844` 設 `#mobileSummaryBar { position: sticky }` 會在捲動到底檢查時遮擋 `#resetBtn`；改為靜態摘要卡配合 2×2 `.preset-bar` 收斂頁面高度至 `shRatio=1.23`，`stability-smoke` 降至 0 warn。

### 🚫 故意不做／已否決方案
- 2026-12-27｜不在 v001 加入離職金（Separation Pay Art. 298/299）或 SSS 老年年金混算｜聚焦 RA 7641 退休金公式，避免名詞與適用法條混淆。

## 📥 第四層：近期討論收件區（待壓縮）

- 2026-12-27｜v001 Beta 初版開發完成：通過 `verify.mjs` 21/21、`stability-lint --strict` 0 err / 0 warn、`stability-smoke` 8/8 0 warn、評審團 2.1 複驗 94/100 PASS；已清理暫存截圖，完成本機提交並交由 GH 發布員統一建倉。
- 2027-01-01｜**A 軌 `calculator-kit` v1.1.0 同位取代完成（v002）**：以 `tools/calculator-kit/descriptor.json`＋`tools/oracles/index.json` 作為單一真實來源編譯產出 `calc-kit.js`/`calc-descriptor.js`；三方對拍 1,626 筆（0 regression / 0 unresolved）並揪出 22 筆舊版隱藏缺陷（閏日 `2000-02-29→2005-02-28` 舊版少算成 4y11m30d 誤判失格 PHP 0、`2019-03-31→2024-09-30` 舊版 5y5m30d 少算 PHP 22,500、以及 `months=12` 靜默夾緊 `PH-RETIREMENT-RA7641-P2-001`）。`LAW_META.reviewDue` 收緊對齊 `docs/LAW-SPEC.md` 之 `2027-01-15`。`verify-calc-app --require-law-spec --smoke` 全綠、自評 96/100（0 P0/P1）。
- 2027-01-01｜**母版踩坑待回報共用規範（`ph-retirement-ra7641` 未 enroll 於 `audit.mjs`，故記錄備查）**：`webapp-kit/tools/calculator-kit/runtime/engine.mjs` 第 525 行 `parsedInputs` 只設 `field` 未設 `errorField`，使 `logic.if(isDatesMode, dateTenure, $in.months)` 在 `required:false` 的 `months=12` 失敗時，第 556 行誤將 `errorField` 覆寫為條件來源 `tenureMode`。繞開解法：於 `descriptor.json` 將分支輸入包入獨立 `round.clamp(args:[$in.months], errorField:"months")` 再餵給 `logic.if`。`[promote:global]`
- 2027-01-01｜**錯誤狀態視覺防呆經驗**：`.grid-2` 未設 `align-items: start` 時，右側欄位長出 `.field-error` 會把左側 `<input>` 拉高變形；撤回結果時須同步清空 `#tenureSummaryText`、重設 `#bdTotalLabel`（去除殘留 `× 13 yr`）並將檢核項轉為 `is-pending` 灰字，避免誤顯示綠勾。
