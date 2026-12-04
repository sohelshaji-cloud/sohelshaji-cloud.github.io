# ভিসা সহায়ক (Visa Sohayok) — project rules

Android + web app that helps foreign workers in Korea (mostly Bangladeshi) do their own immigration and
Bangladesh paperwork. Owner: Sohel (GitHub `sohelshaji-cloud`). Package `com.labonnogroup.visa`.

## Talking to the owner
- Always answer in Bengali. Explain any Korean text in Bengali.
- He works from his phone and cannot run Terminal commands. Do installs and builds yourself; deliver apps/links, not commands.
- Discuss first when he says "আলোচনা করো"; build only after he agrees.
- Batch changes; don't rebuild the APK for every tiny edit.

## Where things live
- This folder is the source. Published copy: repo `sohelshaji-cloud/sohelshaji-cloud.github.io`
  - `src/visa-app/` = this source
  - `visa/` = web app (copy of `www/`, `visa/sw.js` holds the cache version `visa-vX.Y.Z`)
  - `visa/app/VisaSohayok.apk` = signed APK download
- Web: https://sohelshaji-cloud.github.io/visa/
- Signing key: `../VisaSohayok-keys/` (NOT in git). `android/keystore.properties` points to it.
  Cert SHA-256 `847e44bd49c71546691fe8544f1f0a28bb071945f0a273eeb7b873c28aeb77c3`. Losing it = updates won't install.
- AI server: Cloudflare Worker `https://visa-ai.sohelshaji.workers.dev` (code in `server/worker.js`,
  model via OpenRouter, deployed by his Hermes agent from `~/visa-ai`). Never print or set the OpenRouter key.

## Stack
- Capacitor 8 (Node 22 is fine; Capacitor 9 needs Node 24). `www/index.html` is the whole UI.
- Native: `HiKoreaPlugin.java` (open, saveLogin, visaCheck, readText = ML Kit OCR), `HiKoreaActivity.java`
  (hidden WebView autopilot), `CredStore.java` (Keystore AES-GCM password).
- Site scripts in `android/app/src/main/assets/hk/`: pilot.js (autopilot), fill.js, report.js, vc.js
  (체류만료일조회), assist.js (captcha/OTP/identity pages/attach on any site), popwatch.js (in-page pop-ups).
- Recipes: `www/js/recipes/e74.js` (docs list + flow). New applications = new recipe files.
- Build: `npx cap sync android && cd android && ./gradlew assembleRelease`
  Then bump `VERSION` in www/index.html, versionCode/versionName in android/app/build.gradle, and `visa/sw.js`.
- Tests: `test/` (playwright). Mock HiKorea in `test/site/`.

## Hard safety rules (never break)
- Picture codes (보안문자/captcha) are typed by the user; never auto-solve them.
- OTP / 본인인증, fee payment and card details are done by the user only.
- Final submit only after the user's "হ্যাঁ, জমা দিন".
- HiKorea password lives only in Android Keystore; never in JS storage, logs, or sent anywhere.
- Strip full ARC/passport numbers from AI results shown or stored; never put ID numbers in memory.
- Never fill signature or official-use boxes on forms.
- Don't bypass site protections. Don't call AI translations "certified".
- Paid filing for others may need 행정사 registration — the app is self-service only.

## Hidden-site rule
Every website (HiKorea, identity popups, others) stays behind the app's own screen. Show only:
captcha/OTP input, carrier choice, yes/no questions (in Bengali with the Korean text), and the real page
only for card payment, when stuck, or when the user taps "পাতা দেখুন". Show a ⏱ timer on long steps.

## Plan agreed (Dec 2026)
1. New home: 🇰🇷 Korea / 🇧🇩 Bangladesh tabs, menu, notices, less text. Every application uses the same
   5 steps: eligibility → document checklist in big text (own / company / app-made) → upload own then company
   → app makes forms → submit. Shared "আমার কাগজ". E-7-4 fully working first.
2. Permanent passport reading: live camera MRZ scan (ML Kit) → AI fallback → confirm screen. ⏳ seconds chip
   on every document/AI read.
3. Then HiKorea online items (extension, address change, passport update, ARC fact certificate), then F-2/F-3/C-3,
   re-entry, then Bangladesh (e-passport, birth registration, POA, NID, BOESL), then exams/tax guides.

## Open items
- Live AI server is still the old version; needs Hermes redeploy of `server/worker.js` (version 3).
- Nothing tested yet on a real phone against real HiKorea.
