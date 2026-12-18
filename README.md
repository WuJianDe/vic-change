# 試妝鏡

繁體中文 ｜ [English](README.en.md)

在 Windows 11 的 Chrome 或 Edge 上，用示範人像或電腦鏡頭試妝。可試 20 套妝容、21 種單品與 3 款髮型。修容靠色彩和明暗呈現，不調整臉型或五官大小。

## 安裝

只需做一次。專案在 Windows 11、Node.js 24、Chrome 與 Edge 上驗證過，瀏覽器需支援 WebGL 2 與 WebAssembly。

1. 安裝 Git 與 Node.js，已經裝過可略過：

   ```powershell
   winget install Git.Git
   ```

   ```powershell
   winget install OpenJS.NodeJS.LTS
   ```

2. 下載專案並安裝套件：

   ```powershell
   git clone https://github.com/WuJianDe/vic-change.git
   ```

   ```powershell
   cd vic-change
   ```

   ```powershell
   npm.cmd ci
   ```

3. 下載臉部定位模型（約 3.7 MB）到專案的 `models` 資料夾：

   ```powershell
   New-Item -ItemType Directory -Force models
   ```

   ```powershell
   Invoke-WebRequest https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task -OutFile models\face_landmarker.task
   ```

   模型想放在其他位置（例如多個專案共用），把 `.env.example` 複製成 `.env.local`，再把 `FACE_MODEL_PATH` 改成模型的完整路徑：

   ```powershell
   Copy-Item .env.example .env.local
   ```

   也可以直接設定系統環境變數 `FACE_MODEL_PATH`，它的優先順序高於 `.env.local`。路徑建議用正斜線，例如 `D:/models/face_landmarker.task`。Vite 會檢查檔案的 SHA-256，找不到或不符時會停止建置並顯示路徑。

## 開始使用

1. 第一次使用請先完成上方「安裝」。雙擊 `start.cmd`，讓終端機保持開啟。網頁會在預設瀏覽器開啟。如果使用其他瀏覽器，可以把終端機顯示的本機網址貼到 Chrome 或 Edge。
2. 在「整套妝容」按「一鍵女裝」試完整妝髮，按「柔霧甜妹」試粉桃妝，或按「幫我配妝」快速挑一套。左上角「換人像」可切換兩張示範照，保留目前妝容。按住「按住看原畫面」可暫時隱藏所有彩妝和髮型。
3. 要看自己的臉，按「開啟鏡頭」，確認說明並允許瀏覽器使用攝影機。面向鏡頭，讓整張臉在柔和、均勻的光線下入鏡。戴眼鏡時按左上角「眼鏡模式」，再選妝。右下角按鈕可在放大置中和完整畫面間切換。
4. 在「單品彩妝」中換色、調整濃淡。按「已套用」可查看清單，點品項回到編輯畫面，按「×」卸除單品。「全部卸妝」清空所有妝效和髮型，並保留攝影機。
5. 用完後按「關閉鏡頭」，再關閉分頁。於原本的終端機按 Ctrl+C 停止伺服器。

## 懶人推薦

- 「一鍵女裝」會以 100% 整體濃淡套用「日系甜妝」，搭配鬍根校色、唇周提亮、柔弧眉、玫瑰棕眼妝、分束睫毛和豆沙唇。預設搭配空氣直髮。要只看妝效，可到「髮型」按「恢復原髮」。
- 想試柔和的粉桃妝，直接按「柔霧甜妹」。眼尾微微上揚，搭配淡榛果美瞳、臥蠶、粉桃腮紅和水潤豆沙唇。會保留手動挑選的髮型。整體濃淡會沿用目前設定，若已調至零，再次套用會恢復為 100%。
- 想依畫面配色，先選一組風格，再按「幫我配妝」。按「換一套」可在同組輪流試完六款。畫面改變時不會自動換妝。
- 想依場合選妝，選好風格後直接按「日常、上班、約會、聚餐、拍照、派對」其中一個按鈕，即可套用搭好的妝容和濃淡。例如「日常精選」搭配「日常」是 85% 的自然裸妝，「男生女裝」搭配「約會」是 86% 的初戀櫻粉。

| 風格 | 可試妝容 |
|---|---|
| 日常精選 | 自然裸妝、韓系清透、日系蜜桃、玫瑰約會、通勤大地、歐美煙燻 |
| 男生女裝 | 溫柔奶茶、清甜蜜桃、初戀櫻粉、氣質豆沙、華麗金棕、魅惑莓紫 |
| 更多風格 | 中性男妝、復古紅唇、韓系舞台、暗黑哥德、焦糖辣妹、清冷霧紫 |

只有按「幫我配妝」或「換一套」時，程式才會依原始畫面的額頭和雙頰色調推薦妝容，並依亮度設定整體濃淡。取樣結果不儲存，也不推測性別。光線過強、太暗或不均時，會以較淡的濃度試妝。找不到臉時會保留原有設定，等臉重新入鏡後可以再按一次。

## 解析度與流暢度

- 開啟鏡頭時預設選擇「裝置最高畫質」，優先要求 3840 × 2160、60 FPS。裝置若回報更高上限，會嘗試使用它能提供的最高解析度及幀率。部分鏡頭無法同時提供兩項最高規格，這時優先保留解析度。若驅動程式拒絕切換，會沿用已取得的模式。
- 如需提高流暢度，可在開啟鏡頭的對話框改選 1080p 或 720p。這兩個選項都會嘗試取得 60 FPS，實際尺寸與幀率由裝置和瀏覽器決定。程式不會因為偵測到低幀率就自行降低畫質。
- 預覽左上角顯示實際影格尺寸與每秒完成繪製的影格數，約每秒更新一次。鏡頭規格、光線、瀏覽器與電腦負載都會影響數值。預覽依視窗大小顯示，畫布保留原始解析度。
- 臉部定位使用等比例縮圖，長邊最多 768 像素。彩妝合成用同一幀的原圖，不會將定位用的小圖放大成預覽。定位時可預先擷取下一幀，只保留最新的待送畫面。追蹤送出後若持續 10 秒未回應，或合成出錯，會停止鏡頭並提示重新開啟。

## 視訊妝感

- 粉底分開處理色調和明暗。程式在本機用 288 × 288 的臉部區域估計光線和髮際，沿額頭、臉緣與下顎漸淡。眼睛、眉毛、鼻孔和嘴唇另行保護。合成時只將色差疊回原始解析度，不記錄取樣值。
- 柔焦會在明暗交界降低強度，保留輪廓與紋理。眼下遮瑕從內眼角往外暈染，腮紅從笑肌延伸到顴骨，修容和打亮隨臉部角度改變。濃度較高時，建議按住「按住看原畫面」比對前額、臉頰和下顎。
- 「眼鏡模式」由你手動開關。啟用後會依雙眼位置與角度減少鏡片附近的妝色，保留鏡片後方的底妝，腮紅稍微往下移，眼妝也會淡一些。鏡片範圍與髮際都靠估算，逆光、淺色髮絲和強烈反光仍會影響結果。取下眼鏡時再按一次即可。這個設定只在視訊中生效，並保留原本的單品數值。
- 眼線和睫毛的柔化程度會隨視訊中臉部的像素寬度調整。眼影、睫毛、臥蠶和美瞳會隨眼睛開合變化。上、下唇依各自厚度暈染，張嘴時唇角退色，唇蜜分開處理色澤與局部反光。

## 彩妝選項

| 區域 | 可搭配的單品 |
|---|---|
| 底妝 | 粉底、眼下遮瑕、柔焦 |
| 校色 | 鬍根校色、唇周提亮、分區粉底、分區遮瑕 |
| 眉眼 | 眉粉、染眉、眼影、下眼影、眼線、睫毛、臥蠶、美瞳 |
| 頰彩 | 腮紅、修容、打亮 |
| 唇妝 | 口紅、咬唇、唇蜜 |

- 「分區粉底」和「分區遮瑕」各可在雙頰、額頭、鼻翼、下巴分別選色和調整濃淡。拉到 0% 會記住色號。「卸除此區」只清除目前部位，到「已套用」按單品旁的「×」可一次清除該單品的全部區域。
- 染眉可選自然、柔弧或平眉。眼線可選自然、柔翹、延伸或微上揚。睫毛可選自然、輕翹、分束或纖長。切換色票時會保留款式。
- 柔焦直接用滑桿調整，其餘每項有六個色票，共 120 個色票，含分區底妝共用色。切換色票時沿用濃淡，調至 0% 後再次選色會恢復該單品的預設濃淡。唇妝可疊加，例如先打底，再加深唇內側，最後用唇蜜增加光澤。
- 換妝會保留手動挑選的粉底、眼下遮瑕，並替換其他單品。「整體濃淡」會等比例調整上色強度，保留各單品的設定。例如口紅設成 60%，整體濃淡調到 50%，實際上色相當於 30%。
- 示範照和鏡頭共用目前妝容，重新整理後會回到未上妝的狀態。

## 髮型試戴

- 在「髮型」選「只加瀏海」、「空氣直髮」或「八字長捲」。先對齊額頭和鬢角，再用「左右寬度」調整髮束。兩款長髮還可調整髮長。按「重設位置」會還原該款的預設位置、寬度和長度。
- 手選或微調過的髮型會跟著換妝保留。只有「一鍵女裝」自動搭配的髮型會在換妝時一起卸除。「整體濃淡」只調整彩妝。
- 髮型以透明圖層跟隨眉心、兩鬢與雙眼的角度和位置，不移除原髮。正面效果較穩定，大角度轉頭或原髮蓬鬆時可能露出原髮。找不到臉時會暫時隱藏妝髮。

**使用限制**　只追蹤一張臉。逆光、大角度側臉、手或鏡框遮住五官可能造成偏移。相機白平衡、原本膚色與螢幕會影響顯色，請把色票當作妝感參考。畫面只顯示在本網頁，不會替其他視訊軟體更換攝影機。

**無法開啟鏡頭時**　請從本機網址開啟，直接雙擊 HTML 無法啟動。確認網址列的攝影機權限、Windows 隱私權與安全性設定、硬體鏡頭開關和其他占用攝影機的程式。若定位模型無法載入，確認瀏覽器支援 WebGL 2 與 WebAssembly。

## 影像處理與連線

- 示範人像和透明髮型素材由內建 imagegen 產生。示範人像使用預先計算的定位點。開啟頁面不需要攝影機或追蹤模型。
- 使用者同意後才要求視訊，不擷取音訊。透過 [Face Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker?tab=Web) 與 Web Worker 在本機定位，Canvas 合成妝容。關閉鏡頭或離開頁面後會停止視訊與追蹤。使用者的影像和座標不寫入檔案或瀏覽器儲存空間。
- [Google 的隱私說明](https://developers.google.com/edge/mediapipe/solutions/privacy) 指出 MediaPipe 預設會提交效能與使用統計。此專案的開發及預覽伺服器在頁面和 Worker 回應都設定了 [CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy#csp_in_workers) 的 `connect-src 'self'`。主控台可能顯示統計請求遭拒，這是預期行為。自己改用其他靜態伺服器時，這組 HTTP 回應標頭不會自動跟著 `dist` 一起移轉。
- 伺服器綁定 `127.0.0.1`。網頁中的隱私說明連結只有點擊時才會另開 Google 網頁。

## 開發與驗證

修改程式後先執行 `npm.cmd run build` 更新 `dist`，或用 `npm.cmd run dev` 開啟開發環境。`start.cmd` 只在沒有 `dist` 時自動建置，改過程式碼要自己重新建置。

模型使用 [Google Face Landmarker float16 第 1 版](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task)，預設讀取 `models/face_landmarker.task`，可用 `FACE_MODEL_PATH` 改成其他位置。`models/` 與 `.env.local` 不納入版本控制。Vite 會驗證 SHA-256，開發時只提供該檔案，建置時打包至 `dist`。WebAssembly 執行檔由 npm 套件供應。

| PowerShell 指令 | 用途 |
|---|---|
| `npm.cmd run check` | TypeScript 型別檢查 |
| `npm.cmd run build` | 型別檢查及建置 |
| `npm.cmd test` | 先建置再執行此指令。使用已安裝的 Chrome 和 Edge 測試建置結果，包含模擬鏡頭生命週期、眼鏡模式、色差合成、反光處理、象牙白 91% 局部覆蓋、兩張示範照全色票比對、分區疊擦、眉眼款式與髮型追蹤 |
| `node scripts/prepare-portrait.mjs` | 更換 `public/portrait.png` 後重建 478 個定位點，並檢查測試中的取樣位置 |
| `node scripts/prepare-portrait.mjs --alt` | 更換 `public/portrait-alt.png` 後重建第二張示範照的定位點 |

重跑 Chrome 60 秒模擬測試可用以下 PowerShell 指令。為了與舊版比較，這項測試沿用原有 15 種彩妝，以 1280 × 720 畫布產生移動人像，量測每秒完成合成的幀數，以及從開始取幀到送出繪圖指令的時間。數值未含實體鏡頭曝光與螢幕更新延遲。

```powershell
$env:BENCHMARK = '1'
try { node --test tests/browser.test.mjs } finally { Remove-Item Env:\BENCHMARK }
```

測試只使用合成人像，不開啟實體攝影機。瀏覽器測試另以 3840 × 2160 模擬視訊套用一鍵女裝及髮型，比對單像素黑白線與唇妝，確認高解析度的細節和上色都有保留。`test-results` 的截圖只含測試資料。另建議在實際照明下檢查說話時的唇線、微笑露齒、眨眼、轉頭及離開後重新入鏡。

<details>
<summary>內建 imagegen 人像與髮型生成提示詞</summary>

示範照 `public/portrait.png`

```text
Use case: photorealistic-natural
一張供虛擬試妝工具使用的高品質寫實東亞女性正面素顏人像照片，接近正方形，完整單張彩色照片，不含任何介面。背景是明亮溫暖米白色攝影棚牆面，左側有微微柔和的日光陰影。人物是虛構的 29 歲台灣女性，清新知性，正面平視，臉龐居中，雙眼自然張開看鏡頭，眼神有細膩自然的窗戶光點。嘴唇自然合起，放鬆、友善、嘴角帶很輕微微笑，不露齒。自然偏淡中性裸粉唇色，可見唇紋，乾淨眼皮，少許皮膚毛孔和小雀斑，保留真實肌膚質感。無口紅、無腮紅、無眼影、無眼線、無假睫毛。深咖啡黑長髮中分微偏，清爽鬆散地往後盤起紮低髻，髮際蓬鬆，幾絲碎髮自然落在耳朵旁，五官和左右臉頰完全沒有遮擋。耳垂戴非常細小的金色耳圈，穿米白色圓領針織上衣。
平視近距離大頭照，85mm 人像鏡頭，光線從正前方稍左的大窗柔和地照亮整張臉，膚色健康自然，左右曝光均衡，背景輕微散景，日系美妝雜誌實拍質感。從頭頂上方到肩膀和上胸，髮頂幾乎貼近畫面頂端，下巴下方仍保留約 22% 影像高度以便加上按鈕。下巴、髮線、肩膀清楚可見，頭不要歪，雙眼高度一致。絕對不要任何文字、標誌、浮水印、裝飾、產品、畫框，不可塑膠磨皮。
```

表情測試照 `tests/laugh.png`，以示範照作為編輯來源，僅供測試，不包含於建置成品。

```text
Use case: identity-preserve
驗收虛擬試妝演算法用的測試照片。保留原圖同一位穿著米白圓領毛衣的成年女性，保留相同的正方形畫幅、自然素顏、髮型、肩膀構圖、背景和自然光線。只改表情和頭部角度：請讓她自然地稍微向畫面右側轉頭約 16 度，兩眼完全閉起來大笑，嘴張開，清楚露出上排白牙與口腔深色陰影，嘴唇與牙齒區分明確。臉仍然清楚，大約和原照片相同大小，膚色自然、不化妝。不出現文字、圖示或裝飾。
```

第二張示範照 `public/portrait-alt.png`

```text
Use case: photorealistic-natural
一張單獨的正方形高品質寫實素顏成年男性人像照，作為虛擬彩妝試色的原始底圖。無任何文字、框線、特效或介面。人物是虛構的 29 歲台灣男性，氣質清爽，短黑髮自然向兩旁分開、露出額頭及整道眉毛，髮絲有自然層次，雙耳略見。乾淨刮鬍，保留鬍根淡淡陰影，皮膚健康自然可見細小毛孔。無彩妝、無唇膏、沒有修容、沒有眼線，兩眼自然張開直視鏡頭，有小小的窗光點，淡淡微笑、嘴唇自然輕閉，無露齒。左右面頰、眉眼完全沒有遮擋，不戴眼鏡。身穿淺灰褐色的素面圓領 T 恤，肩膀完整。鏡頭正面平視，左右完全平衡，不歪頭不轉頭。頭肩近距離大頭照，臉部位於畫面正中央，臉寬約佔 48% 畫面寬度，雙眼在畫面高度 38% 處，下巴在畫面高度 70% 處。髮頂幾乎碰到圖片上緣，下方留肩膀和胸口。攝影棚背景為暖象牙白牆壁，輕微柔和日光和陰影，正前方大柔光窗戶，臉上沒有大片陰影也不要過曝，色溫平衡，85mm日系美妝雜誌棚拍感。不可出現多個人、對比圖、文字、標誌、任何介面裝飾或產品。
```

空氣直髮與瀏海的共用素材 `public/hair-air.png`

```text
Use case: photorealistic-natural. High-resolution vertical transparent PNG asset for a virtual hairstyle try-on app, isolated frontal hair overlay ONLY. Photorealistic dark espresso-brown, almost black, straight long East Asian salon hair with thin wispy see-through Korean air bangs, softly rounded crown, natural part, glossy strands, delicate irregular flyaways, softly feathered chest-length tips. Gentle diffuse daylight from upper front, fine real hair texture. Orthographic straight-on level camera. One full head of hair arranged as an upside-down U with a completely empty transparent through-opening from under the fringe all the way to the bottom. The two long side sections gently curve outwards on either side of that wide open face and neck space and never meet. Both sides and the entire top and tips visible with a little margin. True alpha transparency around the silhouette, BETWEEN the bangs and throughout the face, neck and chest opening. No rear curtain of hair visible through the opening. No person, no skin, no eyes, no mannequin, no scalp or lace, no props, no background, no text, no checkerboard or drop shadow.
```

八字長捲素材 `public/hair-long.png`

```text
Use case: photorealistic-natural. High-resolution vertical transparent PNG asset for a virtual hairstyle try-on app, isolated frontal hair overlay ONLY. Realistic glossy, natural dark chocolate chestnut brown East Asian salon hair, elegant long voluminous Korean blowout, long curtain bangs sweeping apart to the sides with a slightly off-centre part, broad loose S-shaped waves, layered tapered chest-length tips, delicate individual hair strands. Elegant and believable, softly rounded crown. Diffuse daylight from upper front, rich dimensional highlights. Orthographic straight-on level camera. One full head of hair arranged as an upside-down U with a fully transparent through-opening from under the parting all the way to bottom. An open forehead between the side-swept curtain bangs. Two thick side sections beautifully framing the open space for a face, curving outwards, hanging separately on both sides of a wide open face and neck area and never meeting. Both sides and the entire top and tips visible with a small margin. True alpha transparency around the silhouette and throughout the entire face, forehead, neck and chest opening. No rear curtain of hair visible through this opening. No person, no skin, no eyes, no mannequin, no scalp or lace, no props, no background, no text, no checkerboard or drop shadow.
```

</details>
