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
- [ ] **B2. Hermes: server deploy** — `server/worker.js` in this folder now has more value keys (sur, giv, father, mother, spouse, nid, brc, pno, addr_bd, addr_kr) and the `"final":true` rule for any site. Copy it to ~/visa-ai, deploy, check /health. Until then the app still works: unknown boxes are asked on the app's own form screen.
- [ ] **B3. ই-পাসপোর্ট আসল ফোনে পরীক্ষা** — Sohel runs 4.8.0; fix exactly the screen where it stops (he sends a screenshot).
- [ ] **C. হাইকোরিয়া ফি** — HiKoreaActivity.showPage() still shows the real fee page (the last exception to "আসল পাতা দেখাবেই না"). Goal: open the card/pay app directly; the app never takes card details.
- [ ] **D. E-7-4 TOPIK / 홈택스** — real-phone runs of FETCH income/tax/ko (www/index.html FETCH map) and fix what stalls.
- [ ] **E. সার্ভার /why** — it may answer `"manual":true` ("do it yourself on the site"). The app must never turn that into showing the page; keep it as Bengali advice + আবার চেষ্টা / অন্যভাবে চেষ্টা / সমস্যা জানান.
- Later: record & replay, 정부24 batch, more recipes.

## ৪. কাজের খাতা (log — newest first)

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
