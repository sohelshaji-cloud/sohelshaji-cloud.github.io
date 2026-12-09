# realtest — run the app's own reader on the REAL e-passport pages

The real site refuses this Mac's `curl`/headless browser (Akamai "Access Denied"), but it opens
normally in the desktop app's own browser (Korean IP). So the real-page test is run there, and this
folder gives one file to run on each real page and one place to paste the JSON back.

## What to do

1. Build the probe from the app's CURRENT readers (do this after every change to `agent.js`/`assist.js`):

   ```bash
   python3 tools/realtest/build.py      # writes tools/realtest/probe.js
   ```

2. Open the real page in the desktop app's browser.
3. Evaluate `tools/realtest/probe.js` in the page — this is the same `eval` the app does
   (`window.__AG`/`window.__AS` + the file). It runs the app's own reader and prints one JSON report.
4. Paste that report back here (or into `HANDOFF.md`, newest log entry).

## Pages to probe, in order

- `https://www.epassport.gov.bd/landing`
- `https://www.epassport.gov.bd/onboarding`
- `https://www.epassport.gov.bd/authorization/enter-email`
- `https://www.epassport.gov.bd/authorization/sign-up`  ← behind hCaptcha; tick it by hand, never solve it
- `https://www.epassport.gov.bd/authorization/login`

## What each field of the report tells us

| field | meaning |
|-------|---------|
| `page_kind` | `signup` / `login` / `hasPassword` / `pwCount` / `existing` / `mailverify` / `widget` / `captcha` |
| `cred_form` | `users`, `pw`, `confirm`, `phoneId` — can the app find the id box and the password boxes? |
| `captcha_visible`, `captcha_len` | is a picture code on the page (the app only ever SHOWS it to the person) |
| `seen` | the page outline at the moment of a stop (**J4**): field labels + types, button texts, the site's own error lines |
| `outline` | headings + links + inputs (the shape the AI reads) |

## Rules (unchanged)

- **Never solve the hCaptcha.** The app's job is to detect it and ask the person to tick it.
- The probe is **read-only** — it types nothing. `__VISA_FILL()` (optional, call it yourself) fills
  dummy values (`TEST TEST`, `test@example.com`, `01712345678`); only use it on a page you do not mind
  overwriting.
- Never write to the site's own storage; the outline never carries a typed value or a password.

`probe.js` is generated — regenerate it after any reader change; do not edit it by hand.
