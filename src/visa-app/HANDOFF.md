# HANDOFF.md — ভিসা সহায়ক কাজের হাতবদলের খাতা

এই অ্যাপে দুইজন কাজ করে: **Claude** (Sohel-এর ফোনের চ্যাট / Claude Code) আর **Hermes Agent** (ম্যাকবুকে)।
Sohel যখন যাকে খুশি কাজ দেন। তাই যে-ই কাজ শুরু করুক, **এই খাতা থেকেই শুরু করবে, আর শেষে এই খাতাতেই লিখে যাবে।**
Two agents (Claude and Hermes) work on this folder in turns. This file is the single source of truth between them.

## ১. শুরু করার নিয়ম (START — every session, before touching any file)
1. Read this whole file, then CLAUDE.md (rules + architecture).
2. Open `WORKING.lock`.
   - If it says `free` (or is missing) → write your own lock:
     `who: <Claude|Hermes>` / `since: <UTC time>` / `task: <one line>`.
   - If it names the OTHER agent and `since` is less than 3 hours old → STOP. Tell Sohel in Bengali:
     "এখন <নাম> এই ফোল্ডারে কাজ করছে, শেষ হলে আমি শুরু করব।" Do not edit anything.
   - If it is older than 3 hours → the other agent probably forgot. Note that in the log below and continue.
3. Take the next task from "## ৩. পরের কাজ" unless Sohel gave a different one.

## ২. শেষ করার নিয়ম (FINISH — every session, even if the work is half done)
1. Update "## ৩. পরের কাজ" (tick finished items, add new ones, put blockers in plain words).
2. Add a new entry at the TOP of "## ৪. কাজের খাতা (log)" with: date (KST), who, version, what changed (files), how it was tested, what is NOT done / blocked.
3. If version changed: bump `VERSION` (www/index.html), cache name (www/sw.js), versionCode/versionName (android/app/build.gradle).
4. If the server changed: copy the deployed code into `server/worker.js` (Hermes deploys from ~/visa-ai — both copies must be the same).
5. Write `free` into `WORKING.lock`.
6. Tell Sohel in short Bengali what was done and what is next.

## ৩. পরের কাজ (NEXT TASKS — in order)
- [ ] **A. আসল ফোনে ৪.৭.২ পরীক্ষা** — Sohel installs `_transfer/VisaSohayok-4.7.2.apk`; test 📁 কাগজপত্র, 🔑 লগইন, ⚡ সব তথ্য, 🗺️ ট্র্যাকিং, ই-পাসপোর্ট, E-7-4 আয়ের সনদ (홈택스) and TOPIK. Write results in the log.
- [x] **B. ই-পাসপোর্ট পুরো পথ (4.8.0, Claude)** — sign-up → e-mail activation → login → form → "হ্যাঁ, জমা দিন" → PDF. Code done, NOT yet tested on a real phone (the site blocks server/datacenter IPs with "Access Denied", so only a phone can test it).
- [x] **B2. Hermes: server deploy — DONE (2026-12-08 19:45 KST, worker v7).** `server/worker.js` copied to ~/visa-ai and deployed (Version `8b4a8665-b083-44e5-a70e-ca7b74e6c9c5`). `/health` → `version:7`. The new value keys (sur, giv, father, mother, spouse, nid, brc, pno, addr_bd, addr_kr), the `"final":true` rule and the `/why` prompt fix are live. Old copy kept as `~/visa-ai/worker.js.bak-*`.
- [ ] **B3. ই-পাসপোর্ট আসল ফোনে পরীক্ষা (4.8.1)** — Sohel runs `_transfer/VisaSohayok-4.8.1.apk`; fix exactly the screen where it stops. Tested live on epassport.gov.bd (Mac built-in browser, Korean IP) up to the hCaptcha box on "Step 2: e-mail"; beyond it only a human can go.
- [ ] **B4. Hermes: server /act (needs deploy)** — (1) the goal is cut to 500 letters (`p.goal.slice(0, 500)`): raise to 2000; (2) /act answered `unknown` 3 times out of 8 on the same page (cause not visible from outside — possibly the model sends "f":"2" as a string or another shape the server rejects): log the raw model reply and accept numeric strings. The app now works around both (page hints first + page plans), but the server should still be fixed.
- [ ] **C. হাইকোরিয়া ফি** — HiKoreaActivity.showPage() still shows the real fee page (the last exception to "আসল পাতা দেখাবেই না"). Goal: open the card/pay app directly; the app never takes card details.
- [ ] **D. E-7-4 TOPIK / 홈택스** — real-phone runs of FETCH income/tax/ko (www/index.html FETCH map) and fix what stalls.
- [x] **E. সার্ভার /why — DONE (Hermes, worker v7).** The prompt now forbids telling the person to open the site ("never say open the site in your browser / use a PC"); `fix_bn` must be a step the app takes next, and `manual:true` is only for "no app on this phone can finish this" (go somewhere in person, or the site refuses automated browsers). Test: `/why` on a login page → "অ্যাপে আপনার ইমেইল এবং নতুন পাসওয়ার্ড দিয়ে 'নিবন্ধন করুন' বোতামে চাপ দিন", `manual:false`.
- Later: record & replay, 정부24 batch, more recipes.

## ৪. কাজের খাতা (log — newest first)

### 2026-12-08 22:10 KST · Claude · 4.8.1 (versionCode 31) — e-passport tested on the REAL site
- How: the Mac's built-in browser (Korean IP, the site opens there), the app's own scripts injected into the live pages, the live AI server called with the real page outlines.
- Found and fixed:
  1. **The 13% stall**: every page has a "Sign in" link in the header → page_kind.login = true on the landing page and on Step 1 → siteStep → "no password box" → stuck. Now only a page with a real password box is a sign-in/sign-up page (FetchActivity.pageStep).
  2. **ng-select drop-downs** (country, mission, gender, district … all of them): agent.js could not read their labels nor pick from them. agent.js now treats `ng-select` as one field (label from the wrapper's <label>, options read by opening it), `choose`/`text` pick the option, formfields gives the full option list to the in-app form screen.
  3. **North Korea risk**: "Korea" typed into the country list → first hit is "KOREA, DEMOCRATIC PEOPLE'S REPUBLIC". New bestOption(): aliases (South Korea → "KOREA, REPUBLIC OF"), exact, whole words, refuses when 2 fit. Also used for normal <select>.
  4. **AI sees only 500 letters of the goal** → the long goal's account/form/submit/payment rules never reached it. Recipe now has a short goal + one `hints` line per page (put FIRST) + `plans` (sure steps the app does itself: Step 1 = radio No, KOREA, REPUBLIC OF, SEOUL, Continue; Step 2 = e-mail, Continue; form pages = fill all known + ask the rest in-app; face image = "I will be present in BM").
  5. Login page with no saved login: asks in-app "do you have an account?" → password box (saved to Keystore) / ❓ forgot password / ➕ new account. "Account already exists" text → asks the password directly.
  6. Activation e-mail: after "লিংকে চেপেছি" the app opens the login page (`_loginUrl`), not the start again. Login error "Activate your account using link…" also shows the e-mail screen.
  7. Sign-up: phone country code drop-down (010… → +82, 013–019… → +880), "+82" prefix kept in the number box.
  8. Privacy: saveContact() no longer writes phone/e-mail into the SITE's localStorage. idFill (Korean identity filler) runs only on *.kr sites.
- Verified live: popup sweep closes the warning image box; Step 1 plan runs in ONE pass and reaches Step 2; Step 2 e-mail box + hCaptcha detected; login form: scoped "Sign In" button, "Forgot Password?" link.
- NOT verified (needs a human tick on hCaptcha + a real account): sign-up form, activation, the 16 application-form pages, submit, PDF.

### 2026-12-08 19:45 KST · Hermes · 4.8.0 (versionCode 30) — the worker is deployed at last
- **I first broke the rule**: Sohel sent a tracker screenshot, I started fixing the same login/sign-up path
  Claude had just finished, and I never read HANDOFF.md / AGENTS.md first. Claude had already put every
  "show the real page" path out and I re-added one; his next edit overwrote mine, so the file ended up
  right — but only by luck. Read this file BEFORE touching anything.
- **B2 done — the server is deployed** (worker v7, Version `8b4a8665-b083-44e5-a70e-ca7b74e6c9c5`).
  `server/worker.js` (the folder copy, 360 lines, had `addr_kr`) → `~/visa-ai`, `wrangler deploy`,
  `/health` → `version:7`. The old deployed copy had none of the new value keys, so the app's unknown-box
  filling was dead until now.
- **E done — `/why` may not send him to the website.** Prompt rewritten: the applicant never sees the
  site, `fix_bn` must be an in-app next step, `manual:true` only when nothing on the phone can finish it.
- Kept Claude's 4.8.0 sign-up → activation → login → form → "হ্যাঁ, জমা দিন" route; added on top of it:
  - `askForContact()` (FetchActivity): signing up needs a phone/e-mail and the app used to send the person
    to another screen — it now asks in two boxes and writes them into the phone profile
    (`localStorage visa_e74_v1`), so the OTP step finds the number too.
  - A missing-detail block before ▶ was a passing toast ("আগে এগুলো দিন…"), which reads as "nothing
    happens" from the phone. It is now a ⚠️ card in the tracker listing the missing items, with a
    "✍️ তথ্য পূরণ করুন" button in the tracker footer.
  - `assist.js` cred helpers work inside ONE form: signup = the form with an empty repeat-password box,
    login = the first; the phone fill can no longer land in a sign-in user-id box. Verified in a real
    browser against login + signup + OTP + captcha pages.
- **Published API 4.8.0** (sha256 `6111b580d99fdaf5eef120655a28ec656cbe55edafab62345a2e2ecd8a30fdd0`) →
  https://sohelshaji-cloud.github.io/visa/app/VisaSohayok.apk?v=4.8.0 — verified live. CI run
  `48041486542` failed with Maven `429 Too Many Requests` (infrastructure, not code); a rerun passed.
- NOT done: still no real-phone run (A, B3). epassport.gov.bd blocks datacenter IPs with "Access Denied",
  so only Sohel's phone can test the whole route.

### 2026-12-08 19:30 KST · Claude · 4.8.0 (versionCode 30)
- Bangladesh e-passport, whole route inside the app (owner's request):
  - FetchActivity: no saved login → clicks the site's own "Sign up / Register" link, then makeAccount (password made by the app, kept in Keystore, shown once in the confirm dialog). Sign-up form also gets e-mail, phone, name (assist.js cred_fill).
  - New Bengali screens: 📧 e-mail activation (open mail app / paste link → opened only if same site), 🧩 robot-check box (only the box is shown with a Bengali banner, page hides again when ticked), 📮 final submit asks "হ্যাঁ, জমা দিন" (AI "final":true OR the button text looks like Submit).
  - Progress on the app's own panel: "ধাপ ৩/৭ · …" + bar + list (phases come from the recipe → plugin extra "phases").
  - known(): English form labels (father, mother, NID, given name, surname, permanent/present address …) filled from the app's data; unknown boxes → the in-app form screen.
  - Card/wallet page → stops with a Bengali fee message (person pays).
  - www/index.html: before starting, the app asks for any missing item (name, dob, parents, NID, phone, e-mail, both addresses) on its own screen.
  - recipes/epassport.js: new goal (whole route incl. final submit after yes) + phases.
- server/worker.js (folder only, NOT deployed): extra keys + final rule → task B2 for Hermes.
- Built + signed → _transfer/VisaSohayok-4.8.0.apk. Live site test impossible from the server (Akamai "Access Denied").

### 2026-12-08 18:10 KST · Claude · 4.7.2 (versionCode 29)
- Made this handoff system: HANDOFF.md (this file), WORKING.lock, AGENTS.md (Hermes reads it), pointer at top of CLAUDE.md.
- Owner rule "আসল পাতা দেখাবেই না": removed every "🌐 নিজে সাইটে যান / আমি নিজে করে দিচ্ছি / না, আমি নিজে করব / পাতা দেখে নিজে শেষ করুন" path.
  - FetchActivity.java: stuck screen's 3rd button is now "📨 সমস্যা জানান" (report()); account question's "no" → "✋ না, এখন না" (stuck screen, page stays hidden); fixHint() texts; several reveal() texts.
  - HiKoreaActivity.java: tracker hint text. (Fee page showPage() still remains → task C.)
  - www/js/track.js: actions now `{report:true}` → www/index.html opens an e-mail to sohelshaji@gmail.com instead of the site.
- ID masking: www/index.html `maskId()` — in reading lists (⚡ সব তথ্য, 📁 কাগজপত্র) nid/brc/passport/arc/id numbers show only `•••• 1234`. Form inputs still hold the full value (needed for filling).
- Server: copied LIVE worker v5 (from Cloudflare, has /check /act /why /doc) into server/worker.js; old v4 kept as server/worker.v4-old.js.
- Kept Hermes's 4.7.1 changes (whereNow(), password-field login detection).
- Built + signed with the real key → `_transfer/VisaSohayok-4.7.2.apk`. Not yet tested on a real phone.

### 2026-12-08 09:40–17:54 KST · Hermes · 4.0.0 → 4.7.1 (written down later by Claude; Hermes left no notes)
- New: 📁 আমার প্রয়োজনীয় কাগজপত্র (bag.js, AI /doc reads each paper once), 🔑 লগইন ও নাম্বার (cred.js + CredStore Keystore AES-GCM), ⚡ সব তথ্য একসাথে (gather.js), 🇧🇩 ই-পাসপোর্ট (recipes/epassport.js), 🗺️ ট্র্যাকিং (track.js + RunLog.java), server v5 (/doc, /why).
- 4.7.1: stall reports say WHERE (whereNow()); login step also detected by password fields.
- Tested only in a browser with dummy data. e-passport stuck at the login step (13%).

### 2026-12-05 · Claude · 4.0.0
- One-click engine: hidden FetchActivity autopilot, Bengali stuck screen, identity-method buttons, form mirror + OCR, report().
