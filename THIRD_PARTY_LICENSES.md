# 第三方程式庫

本專案僅使用 Three.js，不包含其他第三方執行期套件。ZIP、編輯器、資料處理、幾何模型與 UI 皆為本專案程式。

| 檔案 | 版本 | 官方來源 | 授權 |
| --- | --- | --- | --- |
| libs/three.module.js | 0.170.0 / r170 | https://github.com/mrdoob/three.js/blob/r170/build/three.module.js | MIT |
| libs/OrbitControls.js | r170 | https://github.com/mrdoob/three.js/blob/r170/examples/jsm/controls/OrbitControls.js | MIT |
| libs/GLTFLoader.js | r170 | https://github.com/mrdoob/three.js/blob/r170/examples/jsm/loaders/GLTFLoader.js | MIT |
| libs/BufferGeometryUtils.js | r170 | https://github.com/mrdoob/three.js/blob/r170/examples/jsm/utils/BufferGeometryUtils.js | MIT |

完整原文授權保留於 libs/THREE-LICENSE.txt。下載於 2026-12-10，固定版本檔案隨網站封裝，不使用執行期 CDN。GLTFLoader.js 唯一在地調整為將 `../utils/BufferGeometryUtils.js` 改成 `./BufferGeometryUtils.js`，使平面 libs 目錄可正常運作。Three.js 的裸匯入由 HTML import map 指向本機 three.module.js。

用途：Three.js 渲染幾何模型、OrbitControls 滑鼠與觸控視角、GLTFLoader 載入未來 GLB / GLTF、BufferGeometryUtils 為 GLTFLoader 必要依賴。模型解析仍受瀏覽器資源限制，請只使用可信模型；V1 未啟用外部解碼器或網路 CDN。問候泡泡內附 Noto Sans TC 的 20,020-byte TrueType 子集（400 字重），含目前八句問候、台羅、解釋及角色名稱；其他文字使用作業系統字型。不在執行時連線 Google Fonts。無外部圖片、追蹤或廣告。

## 問候用本機字型

`assets/fonts/island-greeting.ttf` 為 Noto Sans TC 本次詞庫子集，由 Google Fonts 官方 text subset 下載，原作者 Adobe，授權 SIL Open Font License 1.1；原文附於 `assets/fonts/OFL-NotoSansTC.txt`。下載來源、字元集及 SHA-256 記於 `docs/greeting-font-provenance.json`。增加詞庫時需重新產生授權相容的本機子集或使用作業系統字型，勿散布系統專有字型。

`assets/fonts/island-gau.ttf` 為芫荽 Iansui 的單字「𠢕」TrueType 子集（2,964 bytes，400 字重），由 Google Fonts 官方提供。使用 SIL OFL 1.1；原文附於 `assets/fonts/OFL-Iansui.txt`。來源、SHA-256 記於 `docs/greeting-gau-font-provenance.json`。CSS unicode-range 僅讓本字使用芫荽，補足 Noto Sans TC 子集未收錄的擴充 B 字。

`assets/fonts/island-tailo.ttf` 為 Noto Sans 台羅字母／聲調子集（含結合聲調 U+030D），Google Fonts 官方提供；原文授權附於 `assets/fonts/OFL-NotoSans.txt`，下載與雜湊記於 `docs/greeting-tailo-font-provenance.json`。台羅行專用此字型，避免中文子集缺少結合聲調。
