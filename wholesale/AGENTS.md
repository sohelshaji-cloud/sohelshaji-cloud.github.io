# Labonno wholesale app — rules for any AI working here

Read this before changing anything in `wholesale/` or `wholesale-test/`.

The owner keeps the full index of the Labonno Cosmetics business (sheets, notes,
bots, accounts, status) in a private Google Drive folder named
"লাবণ্য কসমেটিকস — সব এক জায়গায়" (doc "০০ সূচি"). Ask him for access if you need it.
This repository is public: never put business figures, customer or shop data,
personal details, passwords, API keys or one-time codes here.

## What this is
- One link for everything: `https://sohelshaji-cloud.github.io/wholesale/`.
  With no `#` route, `index.html` sends visitors to `shop/` (the public shop page,
  no login). `#/login` opens the owner/team login. Signed-in team members see
  their work menu on top of the shop page.
- `wholesale-test/` is the test copy. It talks to the same live database, but keeps
  its own browser cache and local storage keys (`kcw-test-*`, `lbs-test-*`).
- Static site on GitHub Pages: plain JS modules, no build step.
  - `index.html`, `js/main.js` (router, shell), `js/core.js`, `js/views/*.js`
  - `css/app.css` — app design; the last block "dark premium gold, design 02" wins
  - `shop/index.html`, `shop/shop.js`, `shop/shop.css` — public shop page
  - `sw.js` — service worker; network first, phone copy only when offline
- Database: Supabase project `korean-cosmetics-wholesale` (ref `hazdusgbfnvpsaxecmbw`).
  Only the public anon key is in the code. Row level security does the guarding.

## Owner's rules (his words, Dec 2026)
1. Keep it simple: few screens, few fields, big clear buttons, plain Bengali.
2. One site link only; the customer shop page lives inside this app.
3. Settings (⚙ সেটিং) are owner-only. Only the owner creates, changes or disables
   team IDs. No public sign-up.
4. Never use the word "কর্মচারী" on team-facing pages. Use "টিম" / "টিম সদস্য".
5. Shopkeepers and customers only view the shop page and never log in.
6. One design everywhere: dark background, gold accents, "Baloo Da 2" headings,
   "Hind Siliguri" text, the gold lotus logo. The shop page uses the same colours
   as `css/app.css` (see the "dark premium gold" block at the end of `shop/shop.css`).
7. Main focus: team collects shop numbers, photos and addresses; owner sends
   WhatsApp messages by area 50 or 100 at a time (about 50 a day is the safe pace);
   wholesale and retail prices are set automatically from cost plus a percentage.

## How to ship a change
1. Make the change in `wholesale-test/` first and check it in a browser.
2. Tell the owner what changed and ask before putting it live.
3. Before copying to `wholesale/`, keep a backup of the live files (a git tag or
   a copy commit), then copy, keeping the test-only differences out:
   `sw.js` cache name, `index.html` title, local storage key prefixes.
4. Bump the cache-busting query (`?v=`) in `shop/index.html` and the `V` name in
   `sw.js` so phones load the new files.
5. Open the live link yourself and check the shop page and the login page.
6. Never touch the owner's password; never deploy database changes without his yes.

Reply to the owner in Bengali. He cannot run Terminal commands himself.
