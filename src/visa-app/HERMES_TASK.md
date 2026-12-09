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
