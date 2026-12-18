# pagetest — a fake e-passport to test the autopilot without the real site

The real site (epassport.gov.bd) refuses datacenter IPs with Akamai "Access Denied", so the sign-up/sign-in
logic can never be exercised from the Mac. `mock/` is a small stand-in with the same shapes: a landing page
with links, a sign-in page with one password box *and* a "Create an account" link, an account form with two
password boxes, a "registration complete" page, and an "e-mail already registered" page.

Run it:

```bash
cd tools/pagetest/mock && python3 -m http.server 8791 --bind 127.0.0.1
```

Then, in a browser pointed at http://127.0.0.1:8791/, for any page evaluate the app's own reader with the
command under test (this is exactly what `FetchActivity.assist()` does — it sets `window.__AS` and evals the
file):

```js
var x=new XMLHttpRequest(); x.open('GET','/assist.js',false); x.send();
window.__AS={cmd:'page_kind'}; window.__HK_DATA={}; eval(x.responseText)
```

`tools/pagetest/mock/assist.js` is a copy — refresh it from
`android/app/src/main/assets/hk/assist.js` after changing the reader.

## What each page must produce

| page | must say | what the app then does |
|------|----------|------------------------|
| `landing.html` | no password box | **the recipe clicks "Directly to online application" itself** (never the AI) |
| `onboarding.html` | — | radio "No", country KOREA, mission SEOUL, Continue |
| `login.html` | `hasPassword`, `pwCount 1`, `login:true`, `signup:false` | sign in with the saved login |
| `signup.html` | `pwCount 2`, `signup:true` | make the account |
| `signup-angular.html` | `pwCount 2`, `signup:true`; `cred_form` gives `phoneId:false`; `cred_fill` puts the e-mail as login, the phone only in Phone Number, every name box, and picks KOREA, REPUBLIC OF (+82) from a list opened at the end of the page | the real e-passport sign-up shape |
| `confirm.html` | `mailverify:true` | ask the person for the activation link |
| `taken.html` | `existing:true` | e-mail is taken — ask for the password |

A sign-in page that merely *offers* a "Create an account" link must still count as sign-in. That was a real
bug: the flags were read from the whole page text, so the app tried to open a new account for someone who
already had one.

## The plans (run before the AI, at most 3x per page)

```js
// landing: the real page has <a href="./onboarding"><div>Directly to online application</div></a>
{"cmd":"plan", "ops":[{"click":"Directly to online application"}]}     // -> navigates to onboarding
// onboarding
{"cmd":"plan", "ops":[{"radio":"^\\s*No\\b"},{"choose":"Country","value":"KOREA, REPUBLIC OF"},
                      {"choose":"Mission","value":"SEOUL"},{"click":"^Continue$"}]}
```

Drive `plan` through `agent.js` the same way (`window.__AG` + eval). Both were checked against these
mocks: the click really navigates, and the three onboarding fields really end up filled.

**Never leave a page the recipe knows to the AI.** The landing page was handed to the model, which
stalled there three times in a row and stopped the run — even though simply clicking the link works.
