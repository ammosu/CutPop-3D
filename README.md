# CutPop 3D 切圖猜謎工作室

**[線上使用 · Open CutPop](https://ammosu.github.io/CutPop-3D/)** · [離線版 · Download HTML](https://github.com/ammosu/CutPop-3D/releases/latest/download/CutPop-3D.html) · [第一刀特寫 · Close-up demo](https://github.com/ammosu/CutPop-3D/releases/download/v2.0.0/CutPop-3D-Closeup.mp4) · [完整示範 · Standard demo](https://github.com/ammosu/CutPop-3D/releases/download/v2.0.0/CutPop-3D-Demo.mp4)

## English

[Watch the jelly demo with sound](https://github.com/ammosu/CutPop-3D/releases/download/v3.0.0/CutPop-3D-Jelly.mp4). Under **Material**, choose Jelly, Pudding, Crystal jelly or Solid. The soft presets use animated mesh deformation and damped springs. Changing presets resets the material controls. Jelly is the default. The counter shows cuts only by default. The block starts in the average color of the cropped image. Enable **Cuts → Show cutting board** to add a board. **Audio → Match material** selects a sound automatically. The nine slice and bubble samples were generated with OpenAI Sound, edited and embedded in the offline app.

Create portrait or landscape 3D guessing videos from your own pictures. CutPop renders a knife slicing a block into progressively smaller colored tiles. Your pictures stay in your browser. No sign-in, server processing or watermark.

1. Open the [web app](https://ammosu.github.io/CutPop-3D/) or download the standalone HTML above. Click **English** in the top right. Your language is remembered locally. Custom text stays unchanged.
2. Under **Content**, select a sample or drop up to eight JPG, PNG, WebP, AVIF, GIF or BMP images. You can also paste image data with Ctrl+V. If a desktop shares only a local path, use the file picker. The default preserves the entire image, padding ratios outside 1:3 to 4:1. Select Image ratio to crop individual pictures, including 2:1 and 3:1 banners. Choose **Video format** above Export to switch between 9:16 portrait and [16:9 landscape](https://github.com/ammosu/CutPop-3D/releases/download/v3.1.1/CutPop-Landscape.mp4) independently of the image crop. Set the question and each answer. The browser remembers your settings and custom question locally. The current crop becomes the starting crop for new images. Reset clears preferences while keeping your language. Images, filenames and answers are never saved.
3. Use **Cuts** for speed and grid size, **Camera** for camera angle, first-cut close-up and frame rate, and **Audio** for sound. The preview can play at quarter speed without changing export speed.
4. Choose a resolution and press **Export MP4**. Multiple pictures produce a ZIP. For silent video set volume to zero.

Tested in desktop Chrome and Edge on Windows. Requires WebGL 2 and WebCodecs with H.264 and WebAssembly for the bundled [FFmpeg AAC fallback](aac-source/) on browsers without native AAC. Use Node.js 22 with `npm ci`, `npm run build` and `npm test` for development. The browser tests require Chrome. The build also writes `docs/index.html` for GitHub Pages. See [MIT license](LICENSE) and [third-party notices](THIRD-PARTY.txt).

## 繁體中文

用自己的圖片，在電腦瀏覽器製作 9:16 或 16:9 猜謎短片。網頁、3D 幾何、材質、內建圖案及音效都在本機執行，沒有帳號、上傳或浮水印。CutPop 採 MIT 授權，為獨立開發的生成器。

## 快速使用

右上角可切換繁中與 English。瀏覽器會自動記住語言、開場問題、圖片比例、裁切位置、切割、鏡頭、音效、材質、預覽與輸出設定。新圖片沿用目前的裁切設定。按「重設」會清除設定並保留介面語言。影片中的計數器和未修改的預設文字會跟著切換，自訂題目和答案保持原樣。

1. 用 Windows 桌面 Chrome 開啟隨附的 CutPop.html。單獨提供的 CutPop-3D.html 內容相同，可直接離線開啟，不需要安裝 Node.js 或 Blender。
2. 點選範例，或拖入 1 至 8 張 JPG、PNG、WebP、AVIF、GIF 或 BMP（取靜態畫面）。可用 Ctrl+V 貼上圖片。若 Ubuntu 只傳遞檔案路徑，請按「改用選檔」。預設保留原圖比例，超過 4:1 或窄於 1:3 時補白。可改選 1:1、4:3、16:9、2:1、3:1、3:4、9:16 並調整裁切位置，透明區域以白色填充。原圖在記憶體中縮至長邊不超過 2160 像素。
3. 在「圖文」輸入問題與答案。留空可隱藏。多張圖時，從選單逐張設定答案、圖片比例和裁切，其餘設定共用。改選範例、載入新圖片、按重設或重新整理頁面會清除舊批次，圖片、檔名和答案不會儲存。
4. 「切割」可改砧板配色、格數、計數器、動畫速度及答案停留時間。「鏡頭」可調整角度、方塊厚度和切開幅度。開啟第一刀特寫可近看切縫，畫面會在第二刀時拉回。切割時可關閉緩慢環繞，結尾仍會轉到俯視。
5. 「材質」可選果凍、布丁、水晶果凍或一般方塊，切換時會重設材質參數。軟材質以網格變形及阻尼彈簧模擬回彈。計數器預設只顯示刀數。預設使用果凍，起始顏色取自裁切後圖片的平均色。砧板預設隱藏，可在「切割」勾選「顯示砧板」。預覽和輸出同步套用。
6. 「音效」預設跟隨材質，也能指定切割聲或關閉。九段切割與氣泡取樣由 OpenAI Sound 生成，剪輯後內嵌於網頁。[果凍有聲示範](https://github.com/ammosu/CutPop-3D/releases/download/v3.0.0/CutPop-3D-Jelly.mp4)。揭曉提示音另有開關，音量設為 0 可移除整條音軌。播放器的靜音鍵只影響預覽。
7. 在「影片比例」選擇直式 9:16（預設）或[橫式 16:9](https://github.com/ammosu/CutPop-3D/releases/download/v3.1.1/CutPop-Landscape.mp4)，再選擇解析度並按匯出。影片比例和圖片裁切可分別調整。單張下載 H.264 MP4，多張依選取順序編號後打包 ZIP。匯出從頭開始，進度視窗可以取消。請保持分頁開啟直到完成。

## 看清楚落刀動作

- 初始預覽停在切割中途。點影片或按「從頭看」即可播放。拖曳時間軸可跳轉。
- 「上一刀」「下一刀」跳到刀刃觸板的影格。按逗號鍵和句點鍵可逐格後退或前進。文字欄位有焦點時請先點空白處。
- 0.25× 與 0.5× 慢放只影響預覽。要調整實際輸出速度，請用「切割」中的速度滑桿。
- 「鏡頭」的 60 fps 比較適合連續落刀。動態模糊模式會以每格 5 次取樣模擬曝光，預覽維持單次取樣。較慢的電腦可用 720p、30 fps。
- 方塊厚度是相對於場景單位的百分比。切開幅度會同時改變受力位移與穩定後的間距。高格數時，為避免碰撞和遺失細節，位移及間距會隨方塊寬度縮小。

## 兩組示範參數

| 設定 | 預設版 | 第一刀特寫 |
|---|---|---|
| 圖片 | 墨鏡貓 | 墨鏡貓 |
| 場景 | 隱藏砧板 · 松綠 | 胡桃木 · 霧黑 |
| 格數 | 32 × 32 | 16 × 16 |
| 動畫速度 | 100% | 75% |
| 特寫 / 環繞 | 關 / 開 | 開 / 開 |
| 俯視 / 左右 | 36° / 12° | 45° / 20° |
| 厚度 / 切開幅度 | 52% / 100% | 63% / 134% |
| 影像 | 1080p 60 fps | 1080p 60 fps 動態模糊 |
| 材質 | 果凍 | 一般方塊 |
| 音效 | 跟隨材質 | 木砧板 |

## 相容性和限制

需要 WebGL 2 及支援 H.264 的 WebCodecs，缺少原生 AAC 時會改用內建的 [FFmpeg WebAssembly 編碼器](aac-source/)，離線也能保留聲音。測試使用 Windows 和桌面 Chrome。若無法顯示 3D，請檢查硬體加速及顯示卡支援。高解析度長片和大型批次仍會使用較多記憶體，必要時可減少張數或解析度。中文字型取決於作業系統。

這是程序化 3D 動畫。由幾何位置計算刀尖與刀跟的接觸，分割預定的橫縱切線，以阻尼位移、接觸限制和輕微傾斜表現方塊受力。沒有做任意方向的網格布林切割、材料破裂求解或完整的剛體模擬。為了讓切口能露出新線索，色彩會跟著刀刃推進，像素數可能比完整落刀次數先變化。結尾方塊合攏，再顯示裁切後的清晰原圖。

## 開發

使用 Node.js 22。首次安裝需要網路。自動化測試需要已安裝的桌面 Chrome。

```sh
npm ci
npm run build
npm test
```

靜態部署時只需提供 CutPop.html，使用 HTTPS。修改來源後重跑建置即可。若要做延伸測試，下列指令僅供開發者使用。

```sh
npm run soak -- 10 playback-run
npm run matrix -- 10 decode-run
```

第一個參數為分鐘，第二個為紀錄資料夾。時間到會完成當前案例再退出。請每次使用新的紀錄資料夾。soak 量測同一分頁內的連續播放、時間軸、畫面亮度變化與 JS heap 估值。matrix 需在 PATH 中提供 ffmpeg 和 ffprobe，會實際下載程式產生的 MP4、核對檔案資訊、逐格解碼並檢查中央區域亮度範圍。測試資料夾保留首支範例和結果清單，後續暫存影片在完成驗證後清除。

| 檔案 | 用途 |
|---|---|
| studio.html / main.js | 介面、播放、裁切、批次和下載 |
| motion.js | 落刀時間表、接觸、分離、回彈。每邊 n 格需 2(n−1) 刀 |
| world.js / materials.js | Three.js 相機、實例幾何、燈光、陰影、木紋和刀刃 |
| scene.js | 範例、積分圖區塊均色、曝光合成、文字與計數器 |
| encode.js | 合成 48 kHz 單聲道聲音，依影格時間戳編碼 |
| jelly.js | 軟材質、網格變形與回彈動畫 |
| foley.js、sounds/ | 對齊刀刃動作、混音，取樣格式為 24 kHz 單聲道 PCM S16LE |
| build.cjs | 將程式和授權聲明打包成獨立 HTML |
| verify.mjs / test.cjs | 幾何與時間檢查、瀏覽器端的操作及匯出測試 |
| soak.cjs / matrix.cjs | 播放和解碼長測 |

## 授權

專案採 MIT，詳見 LICENSE。內嵌 Three.js、fflate 和 mp4-muxer 的授權列於 THIRD-PARTY.txt 及 HTML。mp4-muxer 5.2.2 已停止維護，仍使用鎖定版本，日後替換時應重做輸出驗證。上傳的圖片及作業系統字型不在授權範圍內。




