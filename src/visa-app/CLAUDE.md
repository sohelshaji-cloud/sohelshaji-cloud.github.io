> **FIRST: read `HANDOFF.md`.** Claude and Hermes take turns on this folder. HANDOFF.md has the last session's log, the next tasks, and the start/finish rules (`WORKING.lock`). At the end of every session, write your log entry there and set the lock to `free`.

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

## Hidden-site rule (owner's decision, 5 Dec 2026 — strictest rule after safety)
The applicant NEVER sees a real website page. Every site (HiKorea, 정부24, 홈택스, TOPIK, identity pop-ups …)
runs in a hidden WebView; the person sees only the app's own Bengali screens, exactly like the
"ভিসা চেক" feature (HiKoreaActivity vcMode + assets/hk/vc.js) — that is the model for everything.
- Identity check (인증): read the site's available methods (카카오톡, 통신사PASS, 네이버, bank certificates …) and
  show them as big Bengali buttons; the person picks one. Then an editable name / birth date / phone screen,
  then "📱 open <app>" → "✓ অনুমোদন দিয়েছি" → the app continues by itself. SMS codes and picture codes are typed
  into the app's own boxes. (FetchActivity.authStep in v3.4 is the first version of this.)
- Stuck: never reveal the page. Say in Bengali what happened + buttons "আবার চেষ্টা" / "অন্যভাবে চেষ্টা" /
  "সমস্যা জানান" (sends the page screenshot + step log to the developer; the applicant does not see the page).
  Remove the current "👁 পাতা দেখুন" / reveal() paths that show the page.
- Fee payment: the HiKorea fee page IS shown (owner, 28 Dec 2026: "ফি-র পাতা দেখাবে") — the one exception; the app never takes card details.
- Show a ⏱ timer on long steps.

## Next task: v4.0 "one-click engine" (owner wants this built next)
Goal: applicant gives only passport, registration-card photos and phone number, presses one button; the app
works out the needed papers, fetches them (정부24 / 홈택스 / TOPIK) and files the HiKorea application.
The applicant only does identity approval, SMS/picture codes, fee, and the final "হ্যাঁ, জমা দিন".
1. "আমার তথ্য" store: everything the person answers once (TOPIK exam number, site IDs …) is kept on the phone
   and never asked again (passwords only in the Keystore).
2. Form mirror: when a site asks for something the app does not have, show that form as Bengali questions
   in the app, with "📷 ছবি দিন" (OCR) and "❓ জানি না" (find the site's own 찾기 route).
3. Known page maps per site/task, like vc.js; AI (/act) only on unknown pages; record a successful route
   and replay it next time (record & replay).
4. One login per site, then all that site's papers in one run; prefer 정부24 (≈300 certificates).
   On HiKorea always tick 행정정보 공동이용 and skip papers in its 담당공무원 확인사항 list.
5. HiKorea application fully automatic from "আমার কাগজ", ending at the person's "হ্যাঁ, জমা দিন".
6. A new service = one recipe line (site + goal + what to submit), no new code.
Done when: on a real phone and real sites, all E-7-4 papers come in one click, and a second run needs
nothing from the person except identity approval.
Check first: which papers the E-7-4 form lists under 담당공무원 확인사항; whether the applicant's own
납세증명서 is needed at all (research says 납세증명서/지방세납세증명서 are the COMPANY's papers; the applicant's
own paper is 소득금액증명원, last 2 years).

## State as of 5 Dec 2026 (v3.4.0, versionCode 19)
FetchActivity.java (generic hidden autopilot for non-HiKorea sites: Bengali panel, popwatch ad sweeper,
authStep identity screens, PDF capture via android/print/PdfPrint.java), assets/hk/agent.js (outline/click/
choose/text/authapps/authform/authsubmit/authdone), server/worker.js v4 (/act with site != hikorea → actAny).
Real-phone test: 홈택스 reached the identity step; TOPIK stopped asking for exam number.

## Done in v4.0.0 (versionCode 20, 6 Dec 2026)
- Page never shown in auto mode: FetchActivity.reveal() → stuck() (Bengali: আবার চেষ্টা / অন্যভাবে চেষ্টা / সমস্যা জানান);
  HiKoreaActivity.reveal() → askButton retry; "পাতা দেখুন" buttons became "📨 সমস্যা জানান" (report(): screenshot of the
  hidden page + step log shared by email to the developer). Only exception left: HiKorea fee page via showPage()
  — still to do: mirror the card-company choice and open the card/pay app instead.
- Form mirror (step 2 of the v4 plan): agent.js formfields/findlink; FetchActivity.checkForm → showFormMirror
  (Bengali labels via KO_BN, Spinner for selects, "📷 ছবি থেকে পড়ুন" = ML Kit OCR tap-to-fill, "❓ জানি না" = site's
  찾기 link or a hint). Answers saved in SharedPreferences "my_info" (host|label); a page whose every answer is
  known is filled without asking (step 1 partly). Not yet: record & replay, planner, 정부24 batch, recipes.

## Plan agreed (Dec 2026)
1. New home: 🇰🇷 Korea / 🇧🇩 Bangladesh tabs, menu, notices, less text. Every application uses the same
   5 steps: eligibility → document checklist in big text (own / company / app-made) → upload own then company
   → app makes forms → submit. Shared "আমার কাগজ". E-7-4 fully working first.
2. Permanent passport reading: live camera MRZ scan (ML Kit) → AI fallback → confirm screen. ⏳ seconds chip
   on every document/AI read.
3. Then HiKorea online items (extension, address change, passport update, ARC fact certificate), then F-2/F-3/C-3,
   re-entry, then Bangladesh (e-passport, birth registration, POA, NID, BOESL), then exams/tax guides.

## Chat agent (5.0.0, 23 Dec 2026)
Plan: project doc `claude/chat-agent-plan.md`. Every service has its own chat: `www/js/chat.js` (screens `svcs`, `chat`) talks to worker v11 `/services`, `/chat`, `/task`. The service list, each service's checked rules, allowed cards and actions live in `SVC` in `server/worker.js` — a new service = one `SVC` entry (rules only from checked sources; never invent fees/dates). Cards: choices, doc (paper → Vault/Bag on the phone), login (→ 🔑 safe; password never in chat), run (→ existing fetchDoc / open_). The chat itself never shows a website page, so the hidden-site rule stands; the "show the stuck page to the person" idea was dropped by the owner on 28 Dec 2026 ("আগের মতোই লুকানো থাকবে").

## Open items
- Live AI server is still the old version; needs Hermes redeploy of `server/worker.js` (version 3).
- Nothing tested yet on a real phone against real HiKorea.
