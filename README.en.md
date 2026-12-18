# Makeup Mirror (試妝鏡)

[繁體中文](README.md) ｜ English

Try on makeup in Chrome or Edge on Windows 11, using a sample portrait or your own webcam. It includes 20 full looks, 21 individual products and 3 hairstyles. Contouring is done with color and shading only; face shape and feature size are never altered.

The interface is in Traditional Chinese. Button names below are given in English with the on-screen label in parentheses.

## Installation

You only need to do this once. The project has been verified on Windows 11 with Node.js 24, Chrome and Edge. The browser must support WebGL 2 and WebAssembly.

1. Install Git and Node.js (skip if you already have them):

   ```powershell
   winget install Git.Git
   ```

   ```powershell
   winget install OpenJS.NodeJS.LTS
   ```

2. Clone the project and install packages:

   ```powershell
   git clone https://github.com/WuJianDe/vic-change.git
   ```

   ```powershell
   cd vic-change
   ```

   ```powershell
   npm.cmd ci
   ```

3. Download the face landmark model (about 3.7 MB) into the project's `models` folder:

   ```powershell
   New-Item -ItemType Directory -Force models
   ```

   ```powershell
   Invoke-WebRequest https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task -OutFile models\face_landmarker.task
   ```

   To keep the model somewhere else (for example, shared by several projects), copy `.env.example` to `.env.local` and set `FACE_MODEL_PATH` to the model's full path:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   You can also set a system environment variable `FACE_MODEL_PATH`, which takes priority over `.env.local`. Forward slashes are recommended, for example `D:/models/face_landmarker.task`. Vite checks the file's SHA-256 and stops the build, showing the path, if the file is missing or does not match.

## Getting started

1. Complete the installation above first. Double-click `start.cmd` and leave the terminal open. The page opens in your default browser. If that is not Chrome or Edge, paste the local URL shown in the terminal into one of them.
2. Under Full looks (整套妝容), press One-tap feminine (一鍵女裝) for a complete makeup-and-hair look, Soft-matte sweet (柔霧甜妹) for a peachy look, or Match my makeup (幫我配妝) to pick one quickly. Switch portrait (換人像) in the top-left swaps between the two sample photos and keeps the current makeup. Hold Show original (按住看原畫面) to hide all makeup and hair temporarily.
3. To see your own face, press Open camera (開啟鏡頭), read the notice and allow camera access. Face the camera with your whole face in soft, even light. If you wear glasses, turn on Glasses mode (眼鏡模式) in the top-left before choosing makeup. The button in the bottom-right toggles between a zoomed, centered view and the full frame.
4. Under Products (單品彩妝), change shades and intensity. Applied (已套用) lists what you are wearing; tap an item to edit it, or × to remove it. Remove all (全部卸妝) clears every effect and hairstyle and keeps the camera running.
5. When you are done, press Close camera (關閉鏡頭) and close the tab. Press Ctrl+C in the terminal to stop the server.

## Quick picks

- One-tap feminine applies the Japanese sweet look at 100% overall intensity, with beard-shadow color correction, brightening around the lips, soft-arch brows, rose-brown eyes, clumped lashes and a dusty-rose lip. It pairs with the airy straight hairstyle by default. To see makeup only, go to Hairstyle (髮型) and press Restore my hair (恢復原髮).
- Soft-matte sweet gives a gentle peach look: slightly lifted eye ends, light hazel lenses, aegyo-sal, peach blush and a glossy dusty-rose lip. It keeps any hairstyle you picked yourself. It reuses the current overall intensity; if that is at zero, applying the look again resets it to 100%.
- To match the colors on screen, choose a style set and press Match my makeup. Try another (換一套) cycles through the six looks in the set. Makeup never changes on its own when the picture changes.
- To pick by occasion, choose a style set, then press Everyday, Work, Date, Dinner, Photo or Party (日常、上班、約會、聚餐、拍照、派對). The matching look and intensity are applied. For example, Daily picks + Everyday gives the natural nude look at 85%; Crossdress + Date gives the first-love pink look at 86%.

| Style set | Looks |
|---|---|
| Daily picks (日常精選) | Natural nude, Korean clear, Japanese peach, Rose date, Commuter earth, Western smoky |
| Crossdress (男生女裝) | Soft milk tea, Sweet peach, First-love pink, Elegant dusty rose, Glam gold-brown, Seductive berry |
| More styles (更多風格) | Neutral men's, Retro red lip, Korean stage, Dark gothic, Caramel hot girl, Cool misty purple |

Only Match my makeup and Try another sample the forehead and cheek tones of the original frame to recommend a look and set intensity from brightness. Samples are not stored, and gender is not inferred. In very bright, dark or uneven light, a lighter intensity is used. If no face is found, the current settings stay and you can press the button again once your face is back in view.

## Resolution and frame rate

- When opening the camera, Highest device quality (裝置最高畫質) is selected by default and requests 3840 × 2160 at 60 FPS first. If the device reports higher limits, the highest resolution and frame rate it offers are tried. Some cameras cannot provide both maximums at once; resolution is kept in that case. If the driver refuses to switch, the mode already obtained is kept.
- For smoother video, choose 1080p or 720p in the camera dialog. Both try for 60 FPS; the actual size and frame rate depend on the device and browser. The app never lowers quality by itself when the frame rate drops.
- The top-left corner of the preview shows the actual frame size and frames drawn per second, updated about once a second. Camera specs, lighting, browser and system load all affect these numbers. The preview scales to the window; the canvas keeps the source resolution.
- Face tracking uses a proportionally scaled frame with a long side of at most 768 px. Makeup is composited onto the full-resolution frame, never an upscaled tracking image. The next frame can be captured while tracking runs, and only the newest pending frame is kept. If tracking does not respond for 10 seconds, or compositing fails, the camera stops and asks you to reopen it.

## Makeup on video

- Foundation handles tone and brightness separately. Lighting and hairline are estimated locally from a 288 × 288 face region, fading out along the forehead, face edge and jaw. Eyes, brows, nostrils and lips are protected. Only the color difference is applied back at full resolution, and sample values are not recorded.
- Soft focus weakens at light-dark edges to keep contours and texture. Under-eye concealer blends outward from the inner corner, blush runs from the cheek apples to the cheekbones, and contour and highlight follow head angle. At higher intensity, hold Show original to compare the forehead, cheeks and jaw.
- Glasses mode is switched on and off by you. When on, makeup near the lenses is reduced based on eye position and angle, foundation behind the lenses is kept, blush moves slightly lower and eye makeup is lighter. Lens area and hairline are estimates, so backlight, light-colored hair and strong reflections can still affect the result. Press it again when you take your glasses off. The setting only affects video and keeps your product values.
- Eyeliner and lash softening adapts to the face's pixel width in the video. Eyeshadow, lashes, aegyo-sal and colored lenses follow how open the eyes are. Upper and lower lips blend by their own thickness, lip corners fade when the mouth opens, and gloss handles color and local shine separately.

## Products

| Area | Products |
|---|---|
| Base | Foundation, under-eye concealer, soft focus |
| Correction | Beard-shadow corrector, lip-area brightener, zoned foundation, zoned concealer |
| Brows and eyes | Brow powder, brow tint, eyeshadow, lower eyeshadow, eyeliner, lashes, aegyo-sal, colored lenses |
| Cheeks | Blush, contour, highlight |
| Lips | Lipstick, gradient lip, gloss |

- Zoned foundation and zoned concealer can each have their own shade and intensity on the cheeks, forehead, sides of the nose and chin. Setting a zone to 0% remembers its shade. Remove this zone (卸除此區) clears only the current zone; × next to the product in Applied clears all its zones.
- Brow tint comes in natural, soft-arch and straight. Eyeliner comes in natural, soft-wing, extended and lifted. Lashes come in natural, curled, clumped and long. Changing shade keeps the style.
- Soft focus uses a slider. Every other product has six shades, 120 in total including the shades shared by zoned base products. Changing shade keeps the intensity; picking a shade after setting 0% restores that product's default intensity. Lip products stack, for example a base color, then a deeper inner lip, then gloss for shine.
- Changing looks keeps the foundation and under-eye concealer you picked yourself and replaces the other products. Overall intensity (整體濃淡) scales all products proportionally while keeping each product's own setting. For example, lipstick at 60% with overall intensity at 50% applies like 30%.
- The sample portraits and the camera share the current makeup. Reloading the page starts with no makeup.

## Hairstyles

- Under Hairstyle, choose Bangs only (只加瀏海), Airy straight (空氣直髮) or Long curtain waves (八字長捲). Align the forehead and temples first, then use Width (左右寬度) to adjust the sides. Both long styles also have a length setting. Reset position (重設位置) restores that style's default position, width and length.
- Hairstyles you pick or adjust yourself stay when you change looks. Only the hairstyle added automatically by One-tap feminine is removed with the look. Overall intensity affects makeup only.
- Hairstyles are transparent layers that follow the angle and position of the brow center, temples and eyes; your own hair is not removed. Results are steadiest facing forward; at large head turns or with voluminous hair, your own hair may show. Makeup and hair are hidden while no face is found.

**Limitations**　Only one face is tracked. Backlight, strong side angles, or hands and frames covering features can cause drift. Camera white balance, your skin tone and your monitor affect color, so treat shades as a guide. The result appears only in this web page; it does not replace the camera for other video apps.

**If the camera will not open**　Open the page from the local URL; double-clicking the HTML file does not work. Check the camera permission in the address bar, Windows Privacy & security settings, any hardware camera switch, and other programs using the camera. If the face model fails to load, make sure the browser supports WebGL 2 and WebAssembly.

## Privacy and network

- The sample portraits and transparent hair assets were generated with the built-in imagegen. Sample portraits use precomputed landmarks, so opening the page needs neither a camera nor the tracking model.
- Video is requested only after you agree, and audio is never captured. Landmarks are computed locally with [Face Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker?tab=Web) in a Web Worker, and makeup is composited on a Canvas. Video and tracking stop when you close the camera or leave the page. Your images and coordinates are never written to files or browser storage.
- [Google's privacy notice](https://developers.google.com/edge/mediapipe/solutions/privacy) states that MediaPipe submits performance and usage statistics by default. This project's dev and preview servers send a [CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy#csp_in_workers) of `connect-src 'self'` on both page and Worker responses. The console may show blocked statistics requests; this is expected. If you serve `dist` with another static server, these HTTP headers do not come with it.
- The server binds to `127.0.0.1`. The privacy-notice link in the page only opens Google's site when you click it.

## Development and testing

After changing code, run `npm.cmd run build` to update `dist`, or `npm.cmd run dev` for the dev server. `start.cmd` only builds automatically when `dist` is missing, so rebuild yourself after editing code.

The model is [Google Face Landmarker float16, version 1](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task), read from `models/face_landmarker.task` by default; set `FACE_MODEL_PATH` to use another location. `models/` and `.env.local` are not committed. Vite verifies its SHA-256, serves only that file during development and bundles it into `dist` at build time. The WebAssembly runtime comes from the npm package.

| PowerShell command | Purpose |
|---|---|
| `npm.cmd run check` | TypeScript type check |
| `npm.cmd run build` | Type check and build |
| `npm.cmd test` | Run after building. Tests the build in your installed Chrome and Edge: simulated camera lifecycle, glasses mode, color-difference compositing, reflection handling, local coverage of Ivory at 91%, every shade on both sample portraits, zoned layering, brow and eye styles, and hairstyle tracking |
| `node scripts/prepare-portrait.mjs` | After replacing `public/portrait.png`, rebuild its 478 landmarks and check the sampling positions used in tests |
| `node scripts/prepare-portrait.mjs --alt` | After replacing `public/portrait-alt.png`, rebuild the second portrait's landmarks |

To rerun the 60-second Chrome benchmark, use the PowerShell commands below. For comparison with earlier versions it keeps the original 15 products, renders a moving portrait on a 1280 × 720 canvas, and measures composited frames per second and the time from frame capture to issuing draw calls. It does not include camera exposure or display latency.

```powershell
$env:BENCHMARK = '1'
try { node --test tests/browser.test.mjs } finally { Remove-Item Env:\BENCHMARK }
```

Tests use synthetic portraits only and never open a real camera. The browser tests also apply One-tap feminine with a hairstyle to a simulated 3840 × 2160 video and compare single-pixel black-and-white lines and lip color, confirming that high-resolution detail and color are preserved. Screenshots in `test-results` contain test data only. Also check real lighting yourself: lip edges while talking, smiling with teeth, blinking, turning your head, and leaving and re-entering the frame.

The exact imagegen prompts for the sample portraits, the test photo `tests/laugh.png` and the hair assets are listed, in their original language, at the end of the [Chinese README](README.md).
