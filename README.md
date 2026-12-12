# Rebound

**You have 30 minutes until your ride arrives. The quiz takes 15 minutes and closes in 22. Can you wait another 15 minutes to start?**

Rebound helps students returning after an absence make that decision. It turns screenshots, PDFs or selected classwork into a study session that accounts for deadlines, missing information and prerequisites. The **What if I start later?** preview shows what a delay would cost without changing your plan.

<p align="center"><img src="verification/plan.png" width="255" alt="Today's catch-up plan with time control"> <img src="verification/journey/07-compare.png" width="255" alt="A 15 minute delay puts the quiz beyond its deadline"> <img src="verification/focus.png" width="255" alt="Single task focus timer"></p>

Rebound runs as a Chrome side panel and Capacitor mobile app. The default workflow runs offline without an account or paid API. Optional device sync uses a private relay that you control. All sample coursework is fictional.

## Build from this repository

Use Node 22.21+ with npm, curl and a network connection for the first build. Run these commands in the project folder. The build downloads the pinned MiniLM weights and vocabulary, verifies both hashes, then bundles them with the app.

```sh
npm ci
npm run build
```

Open Chrome's extensions page, enable Developer mode, click **Load unpacked** and choose the generated **extension** folder. Click Rebound's toolbar icon. The sample plan is ready immediately. No school credentials are needed. To reproduce the comparison above, set a 15-minute task due approximately 22 minutes from now.

This repository contains source. Release files described below are generated locally. For mobile projects, run `npm run sync` and follow the platform steps below.

## Try it

- **Chrome on desktop** — Open `chrome://extensions`, switch on Developer mode, choose **Load unpacked** and select the **extension** folder beside this file. If using the release ZIP, unzip first and select the folder containing manifest.json. Pin Rebound and click its icon. Use the plus button to import a visible tab or screenshot. You can also highlight classwork on an ordinary page and right-click **Add selection to Rebound**.
- **Android** — Transfer the debug APK in **release** to your Android device. Open it with a file manager, follow the device’s installer prompts, then launch Rebound. This is a locally signed test build. Keep Android System WebView current.
- **iPhone** — The Xcode project is in **ios/App**. On a Mac with recent Xcode, run the build instructions below and open App.xcodeproj. Choose your signing team and a unique bundle identifier, select a connected iPhone and run the App scheme. There is no signed IPA.
- **Moving between devices** — Use [optional encrypted sync](SYNC.md) or export a snapshot in Settings. Import saved plan replaces the plan on the receiving device after confirmation. Exported JSON contains assignment text, dates, notes and progress in plain text. Keep it private.

## Two-minute demo

1. Start with the labeled sample. The student was away five days and has a quiz, a lesson that unlocks a worksheet, and a lab awaiting data. Slide 90 minutes down to 30. Check what still fits. Change energy to Low for shorter sessions.
2. Open Tasks → Blocked. Inspect the lab and draft a message. No message is sent. Use **I have what I need** to release the task. Open the overdue notes and change the policy if the teacher accepts late work.
3. In Plan, start focus, pause and mark a task done. Watch the next action change. In Progress, compare a 30-minute day with a two-hour day. The forecast assumes the same start time on future days.
4. Use **Start my plan** to replace the sample with your own work. Paste the lines below together or upload sample-classwork.txt. Review the dates and suggested link, expand a row to correct any fields, and save.

```text
Algebra: Review quadratic equations, 15 min
Algebra: Quadratic equations worksheet due tomorrow, 30 min
History: Chapter 7 quiz due tonight, 15 min
Chemistry: Lab report due tomorrow, 45 min · requires measurements from lab partner
```

## How planning works

The local reader uses English OCR for images and scans, PDF.js for digital text, and date parsing for English assignment lines. It supports files up to 20 MB and PDFs up to 15 pages. Split large pastes into batches of 50 lines. Review imported facts before saving. Relative dates are interpreted when imported. A screenshot of an old announcement may need a corrected date. The absence dates record context and do not filter out other assignments.

A bundled quantized MiniLM text encoder compares candidate assignments and active work. Topic similarity plus assignment type can suggest a prerequisite. Exact “requires” lines also work. You can remove any suggestion before saving. The engine falls back to text rules if WebAssembly is unavailable. In supported desktop Chrome profiles with the built-in language model already available, **Extract with Chrome AI** offers an additional local generative extraction path. The mobile apps use the local encoder and rules. The app does not send course material to hosted AI services.

The planner considers deadlines within the longer of two hours and today's session. It builds a shortlist of up to 12 urgent tasks and their prerequisites. A subset search checks feasible orders, including five-minute breaks. It prioritizes the number of timely completions, then grade impact and urgency. For 12 candidates there are at most 4,096 subsets. Remaining work uses a heuristic that considers inherited urgency, time fit, progress and impact. This is a bounded search, not a guarantee that every possible schedule is optimal.

Blocked, closed and unconfirmed overdue tasks wait for a decision. Raw points are for reference because grading weights differ. The slider represents today's remaining budget and resets to 90 minutes on a new day. Ending a timed task logs elapsed work. Checking off a task outside the timer does not deduct time. The forecast uses the same start time each day. Estimates do not guarantee grades or successful submission.

Plans are saved locally in app preferences or browser storage. Only explicitly paired clients exchange encrypted plan data with the configured relay. There is no live school account connection or automated teacher email delivery. Removing the extension or app can remove saved work. Camera access depends on device support. Use the image picker if direct capture is unavailable.

## Build and verify

Use Node 22.21 or newer, npm and curl. Run from the Rebound folder. The first build fetches two pinned model files from Hugging Face and verifies their SHA-256 hashes. Fonts, OCR, PDF workers, model weights and runtime are packaged locally.

```sh
npm ci
npm test
npm run sync
npm run qa
node tests/mobile.mjs
node tests/journey.mjs
```

The Chromium checks use a temporary profile. Set CHROME_BIN to a Chromium for Testing executable or install the matching Chromium with `npx playwright install chromium`. The mobile check runs the Android bundle in a touch viewport. It cannot test native camera, storage or file sharing bridges.

- **Chrome only** — `npm run build` produces the unpacked extension in **extension**.
- **Android** — Set JAVA_HOME to JDK 21 and ANDROID_HOME to an Android SDK with platform 36 and build tools. After sync, run `gradlew.bat assembleDebug` inside android on Windows, or `./gradlew assembleDebug` on macOS. Output is android/app/build/outputs/apk/debug/app-debug.apk.
- **iOS** — After sync, `npx cap open ios` opens the Swift Package Manager project in Xcode on macOS.

## What the tests show

On [500 reproducible synthetic sessions](tests/benchmark.ts), Rebound fit 1,415 assignments before their deadlines. A simple earliest-deadline-first schedule fit 1,364. The plans tied in 450 sessions. Rebound fit more in 50. An exhaustive subset check confirmed the achievable count for every fixture.

These examples deliberately isolate one scheduling question. Each has six independent tasks and a 30–60 minute study window without a required break. These are software benchmarks, not changes in real grades or student outcomes. [Testing details and limitations](TESTING.md)

## Credits and disclosure

Created with Codex assistance for planning, code, illustrations and tests. Original vector landscape, launcher mark and interface. See [MiniLM](https://huggingface.co/Xenova/all-MiniLM-L6-v2), [ONNX Runtime](https://onnxruntime.ai/), [Tesseract.js](https://github.com/naptha/tesseract.js), [PDF.js](https://mozilla.github.io/pdf.js/), [Chrono](https://github.com/wanasit/chrono), [Lucide](https://lucide.dev/), [Capacitor](https://capacitorjs.com/) and [Fontsource](https://fontsource.org/). Bricolage Grotesque and DM Sans are bundled under the SIL Open Font License. Additional license texts ship in THIRD-PARTY.txt. No real school records are included.
