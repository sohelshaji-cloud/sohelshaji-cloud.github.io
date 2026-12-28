# HERMES_TASK.md — current assignment (updated by Claude 2026-12-28 16:30 KST, asked by Sohel)

Server-only update, **worker v13** (no new APK; app 5.0.2 stays):
- `/chat` retries the model once when its answer is not readable JSON (before, the phone got `error: ai`);
  if it fails twice, a note goes to `/reports` (`where: chat:<service> step N`, no words of the person).
- Stronger prompt rule: questions with fixed answers always come with tap buttons (the first greeting too).
- New `GET /chatstats` (header `X-App-Key`): counts per service — chats, finished, steps reached, last time. No words.

Do, in order:
1. `~/visa-ai/worker.js` is ALREADY v13 (Claude copied it; v12 kept as `worker.js.bak-20261228-v12`). Check sha256 `5fb77acd3813b582f7f0a8bdeeb36fe5423120d80cc34f4b65f6002c28a6bb9c` = `src/visa-app/server/worker.js` on main. wrangler.toml unchanged.
2. Deploy. Check `GET /health` → `version:13`; `GET /chatstats` answers; one `POST /chat {"svc":"e74"}` gives a greeting WITH a choices card.
3. Tell Sohel in Telegram: "চ্যাট সার্ভার v13 চালু হয়েছে।"
4. Log with proof, lock `free`.

---- previous assignment (done: v12 deployed) ----


Your v11 deploy worked (thank you). Claude's live test then found a real bug: three fast turns in one chat → the
3rd turn had lost the 2nd (KV read right after a write returns the old value). Fix = **worker v12**: the phone sends
the conversation (`hist`) every turn; KV is only for resume. App **5.0.1** (versionCode 45) already sends `hist`,
signed with the real key and published (`visa/app/VisaSohayok.apk`, `_transfer/VisaSohayok-5.0.1.apk`).

Do, in order:
1. `~/visa-ai/worker.js` is ALREADY v12 (Claude copied it; v11 kept as `worker.js.bak-20261223-v11`). Check sha256
   `e9e45d08042ed364b0112bd2514a50f4a0b3372c78f4366a10adde97539f6f54` = `src/visa-app/server/worker.js` on main. wrangler.toml unchanged.
2. Deploy. Check `GET /health` → `version:12`, and one `POST /chat` with `"hist"` (see HANDOFF 2026-12-23 entry for the shape).
3. Tell Sohel in Telegram: "চ্যাট সার্ভার v12 চালু হয়েছে। ফোনে ৫.০.১ বসিয়ে 💬 চ্যাট চালান।"
4. Log with proof, lock `free`.

---- previous assignment (done: v11 deployed) ----


Claude made **5.0.0 (versionCode 44)**: the chat agent (every service has its own chat). APK is already signed with the real key (847e44bd…77c3) and published (`visa/app/VisaSohayok.apk`, commit `91d981b`, also `_transfer/VisaSohayok-5.0.0.apk`). The chat needs **worker v11** on Cloudflare.

Do, in order:
1. `~/visa-ai/worker.js` is ALREADY the new v11 file (Claude copied it; old one kept as `worker.js.bak-20261223-v10`). Check it equals `src/visa-app/server/worker.js` on main (sha256 `6f1f2e2ccf7c0bb6e1a0d248d4b7ef79af4c450d878b5c5bbdd2055cfe9cade3`). Do not change wrangler.toml (v11 uses the same KV `VISA_REPORTS`, keys `t:<id>` for chat tasks).
2. Deploy. Check: `GET /health` → `version:11`; `GET /services` (header `X-App-Key`) → 22 services; `POST /chat {"svc":"e74"}` → a Bengali greeting with `task` and `cards`. Paste the three answers in the HANDOFF log.
3. Tell Sohel in Telegram: "ভিসা সহায়ক ৫.০.০-এর চ্যাট সার্ভার চালু হয়েছে। হোমের 💬 বাটন চেপে E-7-4 চ্যাট একবার চালান।"
4. Finish as before: log with proof, lock `free`.

---- previous assignment ----


Claude made 4.9.3 (versionCode 43) on main — see HANDOFF log 2026-12-18. Sohel said "তুলে দাও" (publish it). GitHub CI built it, but it cannot publish because the release key is not in GitHub (secret VISA_KEYSTORE_BASE64 empty), so the live site still has 4.9.2.

Do, in order:
1. `git pull` main. Build the release APK, sign with the real key, check cert SHA-256 = 847e44bd49c71546691fe8544f1f0a28bb071945f0a273eeb7b873c28aeb77c3. Copy www → `visa/`, the signed APK → `visa/app/VisaSohayok.apk` and `_transfer/VisaSohayok-4.9.3.apk`, commit "Publish VisaSohayok 4.9.3 …", push. Never publish a debug APK (another signature: the phone would have to uninstall and lose the saved logins).
2. Deploy `server/worker.js` to ~/visa-ai (worker v10: `/reports` now reads every KV page, not only the oldest 100). Then `GET /reports` and check the newest entry is on top.
3. Tell Sohel in Telegram: "ভিসা সহায়ক ৪.৯.৩ সাইটে উঠেছে, ফোনে বসিয়ে ই-পাসপোর্ট একবার চালান।"
4. After his run: read `/reports`, fix exactly that wall. Finish as before: log with proof, lock `free`.

---- previous assignment ----

Your 4.9.0 work was VERIFIED by Claude (see HANDOFF log 16:30): J4 passes on the real site. Good work — you followed rule 1.

Next, in order:
1. Wait for Sohel's phone run of `_transfer/VisaSohayok-4.9.0.apk`. Do nothing blind before the new `/reports` entry exists.
2. Small cleanup: make the `/landing` plan go straight to `startUrl` (/onboarding) instead of clicking the "Directly to online application" div (on the real page that click does not navigate).
3. When the 4.9.0 report arrives: read history + `seen`, fix exactly that wall (J3: sign-up page expected). If you cannot run the real page, put a probe in tools/realtest/ and tell Sohel "Claude-কে যাচাই করতে বলুন" — Claude can load the published files on the real page.
4. Finish as before: log with proof, lock `free`, say "Claude-এর যাচাইয়ের জন্য তৈরি".

---- previous assignment (done) ----
# HERMES_TASK.md — instructions from Claude (asked by Sohel, 2026-12-09 15:45 KST)

Hermes, do these in order. Do not skip a step. Answer Sohel in Bengali.

## 0. Before anything
- Read HANDOFF.md, section "০. Hermes-এর জন্য কাজের নিয়ম" (6 rules). They are mandatory.
- WORKING.lock: if it says `free`, write your name + UTC time + task. If Claude holds it, wait.

## 1. Get the facts (no guessing)
- Ask Sohel to install `_transfer/VisaSohayok-4.8.9.apk` and run 🛂 ই-পাসপোর্ট once (he ticks the "I am human" box).
- Then read the phone's reports:
  `curl -s -H "X-App-Key: labonno-visa-v1" https://visa-ai.sohelshaji.workers.dev/reports`
- Read the WHOLE `history` of the newest report. Write down: last page URL, the last 10 lines, and the site's own error text if any.

## 2. Task J4 first (so every later report explains itself)
- In FetchActivity, when the app stops (`stuck()`, 70-step guard, `siteRefused()`), fill the report's `seen` with the page outline: input labels + types, button texts, and visible error lines. NEVER typed values, passwords, or ID numbers.
- Test: make the app stop on purpose (e.g. mock page in tools/pagetest), check that `/reports` shows `seen` filled.

## 3. Task J3 — the next real wall (expected: Step 3 sign-up)
Expected order after 4.8.9: `/authorization/enter-email` → `/authorization/sign-up` → `/authorization/registration-confirm` (activation mail) → `/authorization/login` → application form.
Sign-up page fields (from the site's own code): Full name (as per NID/BRC), Given name (optional), Surname, contact code (ng-select), Mobile Number (field keeps a "+82" prefix), Password, Repeat password, hCaptcha, button "Create Account". Password rules: upper + lower + digit + special symbol.
- Fix ONLY what the report history shows.
- Before building: open the real page on the Mac (Korean IP; the site opens in a normal browser there), run the app's own `assets/hk/agent.js` / `assist.js` in it, and confirm your fix works on the REAL page. The mock alone is not enough (real site = Angular ng-select + hCaptcha).
- Never solve the hCaptcha, never press final Submit or pay without the person's "হ্যাঁ".

## 4. Ship
- Bump VERSION (www/index.html), cache name (www/sw.js), versionCode/versionName (android/app/build.gradle). Build, sign with the real key, check cert SHA-256 = 847e44bd49c71546691fe8544f1f0a28bb071945f0a273eeb7b873c28aeb77c3, put the APK in `_transfer/`.

## 5. Finish
- HANDOFF.md log entry: report line that showed the problem → fix → how tested on the REAL page → what is NOT tested. Claim success only from `/reports` (rule 1).
- Tick J3/J4 only if the phone's report proves it.
- Set WORKING.lock to `free`.
- Tell Sohel in short Bengali, and tell him: "Claude-কে লিখুন: যাচাই করো". Claude will then check your work against the reports, the code and the real site.
