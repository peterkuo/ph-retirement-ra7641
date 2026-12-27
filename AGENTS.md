# ph-retirement-ra7641 協作規範

- 本專案為 **(A) 類硬法規地區限定 App**，適用國家／地區：**Philippines (`data-region="PH"`)**。
- 使用繁體中文（台灣）撰寫開發與交接文件；App 內文與公開 `README.md` 使用英文（`v001 · Beta` 期採單語 `[en]`，轉正式版前必補齊全 18 語系 UI）。
- 純邏輯引擎 `calc.js` 必須導出 `LAW_META`（`region: 'PH'`、`taxYear`、`effectiveFrom`、`reviewDue`、`authority`、`officialUrl`），所有金額採整數 Centavos（`1 PHP = 100 centavos`）計算確保零尾差守恆，日期與年資採 `Date.UTC()` 免疫 DST 誤差。
- 嚴守 R127（單語隱藏 `#language`，手機頂列 `≤ 56px`）、R130（跨過 `reviewDue` 顯示低調黃條但維持試算＋免責三要素）、R110（`#moreApps` 僅放「？」底部）、R053（個人敏感財務試算，分享鍵放「？」頂端）、R161（`@media screen { [hidden] }`＋A4 直印表單）與 R170（`minmax(0, 1fr)`＋`input[size="1"]`）。
- 未經當次指令授權，禁止執行 `gh repo create`、`git push` 或呼叫 `gh-throttle.mjs`。
