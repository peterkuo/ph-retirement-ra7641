# ph-retirement-ra7641 接手紀錄

## 基本資訊與歸類（2026-12-27）

- **專案名稱**：PH RA 7641 Retirement Pay（菲律賓 RA 7641 法定退休金）
- **產品分類**：**(A) 類硬法規／硬格式地區限定 App**
- **適用地區代碼**：`data-region="PH"`（Philippines）
- **目前版本**：`v001 · Beta`（`version.js` = `'v001'`）
- **語系政策（R127）**：`Beta` 期單語 `[en]`（隱藏 `#language`，頂列高度 44px ≤ 56px）；轉正式版前必補齊全 18 語系 UI。
- **發布狀態**：已完成本機實作、硬防線、評審團 2.1 複驗（94/100 PASS）與乾淨本機提交；**待 GH 發布員統一建倉、推送、啟用 Pages 與投遞 `directory-queue`**。

## 法規常數與公式稽核（R130）

- `calc.js` 導出 `LAW_META`：`region: 'PH'`、`taxYear: '2025-2026'`、`effectiveFrom: '1993-01-07'`、`reviewDue: '2027-01-31'`、`authority: 'Department of Labor and Employment (DOLE) / Bureau of Internal Revenue (BIR)'`、`officialUrl: 'https://bwc.dole.gov.ph/'`。
- **22.5 天法定公式**：`15` 天基本工資 ＋ `5` 天服務獎勵假（SIL）＋ `2.5` 天 1/12 第 13 個月薪 ＝ `22.5` 天/核定年資。採**整數 Centavos（1 PHP = 100 centavos）**運算，確保 `base15 + sil5 + thirteenth25 === statutoryTotal` 零尾差守恆。
- **年資與日期**：支援完成年/月輸入及起訖日期（`Date.UTC()` 精確年月差與月底夾緊、免疫 DST）；滿 5 年實際服務後，滿 6 個月畸零月數進位 1 年。
- **例外與稅務**：涵蓋私部門 60 自願／65 強制、地下礦工 50/60（RA 10757）、≤10 人小規模零售/服務/農業豁免、公司自訂天數比較、NIRC Sec. 32(B)(6)(a) 免稅檢核與 A4 計算證明表列印／CSV 匯出（UTF-8 BOM ＋ 公式跳脫）。

## 硬防線與評審團 2.1 實測結果

- **單元與架構測試**：`node --test tools/verify.mjs` → **21/21 pass**
- **靜態規範檢查**：`node ../webapp-kit/tools/stability-lint.mjs . --strict` → **0 error(s), 0 warn(s)**
- **無頭混沌煙霧**：`node ../webapp-kit/tools/stability-smoke.mjs .` → **8/8 gates pass, 0 warn**
- **雙端截圖視口量測**（無頭 Edge，隔離 Context，CDP 禁下載）：
  - 桌機 `1280×800`：`topbarHeight=44px`, `shRatio=1.00`, 0 水平溢位
  - 手機 `390×844`（Calculator）：`topbarHeight=44px`, `shRatio=1.23`, 0 水平溢位
  - 手機 `390×844`（Breakdown & Print）：`topbarHeight=44px`, `shRatio=1.00`, 0 水平溢位
- **獨立唯讀「評審團 2.1」最終評分**：**94 / 100（PASS，0 P0 / 0 P1）**
  - 第一輪（80/100 REVISE）：修正 `oninput` 搶寫聚焦輸入框（P0）、桌機左欄高度收斂與手機 2×2 按鈕列及明細頁不重複摘要條（P1）、R099 4.5s Undo 與 R137 頂部安全區 Toast 及列印 `[hidden]` 防滲漏（P1）。
  - 第二輪複驗（94/100 PASS）：R105 / R110 / R099 / R053 / R127 / R130 / R161 / R170 全部 Pass。

## 公開清單 18 語系一句話自然簡介草稿（R040）

- **en**: Calculate Philippines RA 7641 statutory retirement pay (22.5 days/year), 6-month rounding, and BIR tax exemption offline.
- **zh-TW**: 離線試算菲律賓 RA 7641 法定退休金（每年 22.5 天公式）、6 個月進位與 BIR 免稅資格，並支援列印 A4 計算表。
- **zh-CN**: 离线测算菲律宾 RA 7641 法定退休金（每年 22.5 天公式）、6 个月进位与 BIR 免税资格，并支持打印 A4 计算表。
- **ja**: フィリピン RA 7641 法定退職金（年22.5日分）、6ヶ月端数切上げ、BIR非課税判定をオフラインで試算できます。
- **ko**: 필리핀 RA 7641 법정 퇴직금(연 22.5일 기준), 6개월 이상 반올림 및 BIR 비과세 여부를 오프라인으로 계산합니다.
- **es**: Calcula sin conexión la pensión legal de jubilación RA 7641 en Filipinas (22.5 días/año), redondeo de 6 meses y exención BIR.
- **pt**: Calcule offline a aposentadoria legal RA 7641 nas Filipinas (22,5 dias/ano), arredondamento de 6 meses e isenção fiscal BIR.
- **fr**: Calculez hors ligne l'indemnité légale de retraite RA 7641 aux Philippines (22,5 jours/an), l'arrondi à 6 mois et l'exonération BIR.
- **de**: Berechnen Sie offline die gesetzliche Ruhestandszahlung nach RA 7641 auf den Philippinen (22,5 Tage/Jahr) samt BIR-Steuerprüfung.
- **it**: Calcola offline la liquidazione pensionistica legale RA 7641 nelle Filippine (22,5 giorni/anno), arrotondamento a 6 mesi ed esenzione BIR.
- **ru**: Офлайн-калькулятор пенсионного пособия по закону RA 7641 на Филиппинах (22,5 дня в год) с проверкой стажа и налогов BIR.
- **tr**: Filipinler RA 7641 yasal emeklilik ödemesini (yılda 22,5 gün), 6 ay yuvarlamasını ve BIR vergi muafiyetini çevrimdışı hesaplayın.
- **ar**: احسب مكافأة التقاعد القانونية RA 7641 في الفلبين (22.5 يومًا/سنة) وتقريب 6 أشهر وإعفاء BIR دون اتصال بالإنترنت.
- **hi**: फिलीपींस के RA 7641 वैधानिक सेवानिवृत्ति वेतन (22.5 दिन/वर्ष), 6-माह राउंडिंग और BIR कर छूट की ऑफ़लाइन गणना करें।
- **bn**: ফিলিপাইনের RA 7641 বিধিবদ্ধ অবসর ভাতা (বছরে ২২.৫ দিন), ৬ মাসের রাউন্ডিং ও BIR কর ছাড় অফলাইনে হিসাব করুন।
- **id**: Hitung uang pensiun wajib RA 7641 Filipina (22,5 hari/tahun), pembulatan 6 bulan, dan status bebas pajak BIR secara luring.
- **vi**: Tính trợ cấp hưu trí luật định RA 7641 tại Philippines (22,5 ngày/năm), làm tròn từ 6 tháng và miễn thuế BIR ngoại tuyến.
- **th**: คำนวณเงินเกษียณตามกฎหมาย RA 7641 ของฟิลิปปินส์ (22.5 วันต่อปี) การปัดเศษ 6 เดือน และสิทธิยกเว้นภาษี BIR แบบออฟไลน์

## 待辦與正式版升級條件

1. 由「GH 發布員」依序完成建倉、推送 `main`、啟用 GitHub Pages 與投遞 `directory-queue`。
2. 未來摘除 `Beta` 轉正式版前：依 `languages.md` 補齊 `locales.js` 全 18 語系 UI 並執行 `PERSONA-QA.md` 驗收。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-27T14:07:23.204Z
- **GitHub 儲存庫**：https://github.com/peterkuo/ph-retirement-ra7641（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/ph-retirement-ra7641/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs ph-retirement-ra7641 --sync --queue` 投遞至 `webApps` 待合批收錄。

## v002 同位取代完成（A 軌 `calculator-kit` v1.1.0，2027-01-01）

- **發布版號**：`v002`（`version.js`、`index.html` feedback `?v=v002`、`offline.html` 皆已同步重建；`manifest.webmanifest` 維持 `scope: "./"`、`start_url: "./"` 無變動）
- **單一引擎換代**：已建立 `tools/calculator-kit/descriptor.json`、`tools/oracles/index.json`（13 筆獨立 Oracle）與 `tools/calculator-kit/legacy-calc-baseline.cjs`，並透過 `webapp-kit` 編譯產出根目錄 `calc-kit.js`、`calc-descriptor.js` 與 `tools/calculator-kit/`、`tools/batch-profile.json`、`tools/batch-probes.mjs`（零 `webapp-kit` 依賴，符合 R236）。
- **根治 `PH-RETIREMENT-RA7641-P2-001`**：`months`、`years`、`salaryPhp`、`age`、`customDays` 與起訖日期全面改由 `calculator-kit` 嚴格驗證，不再靜默夾緊（輸入 `months=12` 即時保留原值、顯示行內 `role="alert"`、撤回結果並停用複製／列印／CSV；切換至日期模式不受隱藏欄位影響）。
- **法規與 `LAW-SPEC.md` 對齊**：`LAW_META.reviewDue` 自 `2027-01-31` 收緊對齊 R0-VERIFIED `docs/LAW-SPEC.md` 之 `2027-01-15`（`effectiveFrom: '1993-01-07'`、`effectiveTo: '2026-12-31'`、`ruleSetId: 'ph-ra7641-1993-2026'`、`timeZone: 'Asia/Manila'`）。保留既有 `age: 18..100` 完整支援（`LAW-SPEC.md` 標示 18..80 為示意，避免誤擋 81+ 歲退休勞工）。
- **三方對拍抓出並修正 22 筆舊版隱藏缺陷（`legacyBugsFixed`）**：
  - 舊版 `computeServiceDates` 於閏日／月底週年漏進位（例：`2000-02-29 → 2005-02-28` 舊版誤算 4y11m30d 喪失資格 PHP 0，新引擎 `date.tenure` 正確 5y0m0d → **PHP 112,500.00**；`2019-03-31 → 2024-09-30` 舊版誤算 5y5m30d 少算 PHP 22,500，新引擎正確 5y6m0d → **PHP 135,000.00**；`1999-01-31 → 2025-09-30` 舊版 26y7m30d，新引擎正確 26y8m0d）。
  - 舊版對 `months=12` 靜默夾緊為 `11`，新引擎正確撤回結果並回報 `errorField: 'months'`。
- **Parity Matrix（零功能閹割）**：
  - `preserved`：月薪/日薪切換、DOLE 四組除數（313/261/365/30）、年齡 60/65 與 RA 10757 礦工 50/60、≤10 人小企業豁免、22.5 天整數 Centavos 守恆（15+5+2.5）、公司/CBA 自訂天數比較、BIR 免稅檢核、本機姓名/公司欄（禁分享）、3 組範例＋Reset 4.5s Undo、Copy/A4 Print/CSV（BOM＋公式跳脫）、PWA/離線單檔/歷史封存。
  - `improved`：`PH-RETIREMENT-RA7641-P2-001` 非夾緊行內驗證撤回、`.grid-2` 錯誤對齊與停用按鈕視覺、`state.v1` ↔ `state.v2` 無損雙向回退演練。
  - `corrected`：閏日／月底週年計算缺陷（22 筆對拍差異均確認新符 Oracle、舊誤算）、`reviewDue` 收緊對齊 `LAW-SPEC.md`（`2027-01-15`）。
- **驗收紀錄**：
  - 三方對拍（`node tools/differential-check.mjs`）：**1,626 / 1,626** 筆 Oracle 通過（`dualEngineMatched: 1,604`、`legacyBugsFixed: 22`、`regressions: 0`、`bothWrong: 0`、`unresolved: 0`、`invariantChecked: 4,878`、`invariantFailures: 0`、`metamorphic: PASS`、`mutationsCaught: 6/6`、`rollbackDrill: PASS`、`corruptV2Preserved: true`）。
  - 單元測試：`node --test tools/verify.mjs` → **21/21 pass**。
  - `verify-calc-app.mjs ph-retirement-ra7641 --require-law-spec --smoke` → **ok: true**（13 Oracles、8 R230 probes、`stability-lint --strict` 0 error / 0 warn / 1 info、`stability-smoke` 8/8 gates）。
  - 雙端截圖自評（評審團 2.1 標準）：**96/100（PASS，0 P0 / 0 P1）**——桌機 `1280×800` `topbar=44px, shRatio=1.00, 0 overflowX`；桌機 `months=12` 撤回狀態對齊整潔、無重複錯誤字、無殘留 `× 13 yr`、無誤亮綠勾；手機 `390×844` Calculator `shRatio=1.23` / Breakdown `shRatio=1.00`；`consoleErrors: []`。
- **待辦／跨專案回報**：
  1. `webapp-kit` `tools/calculator-kit/runtime/engine.mjs` 缺口待共用規範窗口修繕（因 `ph-retirement-ra7641` 未在 `audit.mjs` enroll，無法直接 `audit.mjs submit`；已記錄於 `docs/KNOWLEDGE.md`）：`parsedInputs` 未設 `errorField: spec.id`，導致 `logic.if` 分支失敗時第 556 行誤將 `errorField` 覆寫為條件輸入（如 `tenureMode`）；本案已於 `descriptor.json` 以獨立 `round.clamp(..., errorField)` 繞開，未改動 `webapp-kit`。
  2. `webapp-kit/tools/regional-inventory.json` 需由總控同步更新本案 `engine: "calculator-kit"`、`currentVersion: "v002"`、`reviewDue: "2027-01-15"`、`migrationStatus: "completed"`（本對話嚴禁修改 `webapp-kit`）。
