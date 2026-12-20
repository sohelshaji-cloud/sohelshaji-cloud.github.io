/* Labonno Visa AI server (Cloudflare Worker "visa-ai") — version 10, the code that is LIVE.
   Copied back from Cloudflare on 2026-12-08 (it is the bundled form Cloudflare keeps; logic unchanged).
   Endpoints: /health  /check (one document vs E-7-4 rules)  /act (next step on a hidden site)
              /why (why the hidden autopilot stopped, in Bengali)  /doc (read one paper once, for 📁 কাগজপত্র)
   Secrets (Cloudflare → Worker → Settings): OPENROUTER_API_KEY (never print it), optional APP_KEY, MODEL, ACT_MODEL, DOC_MODEL.
   Deploy: Hermes deploys from ~/visa-ai — keep that copy and this file identical (see HANDOFF.md). */
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

var DEFAULT_MODEL = "google/gemini-3.5-flash-lite";
var MAX_BYTES = 12 * 1024 * 1024;
var RULES = {
  passport: "Passport photo page. Check: it is a passport data page; all four corners and the two MRZ lines are readable; not blurry or cut; the expiry date is at least 6 months after TODAY (else problem: renew passport first); the name matches APPLICANT_NAME if given.",
  arc: "Korean Residence Card (외국인등록증). Front and back should both be present. Check readability, that the registration number area is visible, that the card is not expired, and that the name matches APPLICANT_NAME if given.",
  photo: "ID photo for Korean immigration: 3.5x4.5cm style, plain white or very light background, face straight to camera, no hat, no strong shadow, not blurry, taken recently. Report if the background is not white or face is not clear.",
  income: "소득금액증명원 (Korean income certificate from the tax office). It must cover the last 2 years. Read the annual income for each year in 만원 (KRW/10,000). Industry INDUSTRY: income points need an average of at least 2,500만원 (2,400만원 for agriculture/fishery). Report the two yearly amounts and the average in the summary. Check the issue date is recent (within about 1 month of TODAY).",
  taxclear: "납세증명서 or 지방세 납세증명서 (tax clearance certificate). Check it says there are no tax arrears (체납액 없음), whose name it is, and that it is still valid (it has a 유효기간; compare with TODAY).",
  korean: "Korean language proof: TOPIK score report or 사회통합프로그램 (KIIP) certificate. Read the level/stage. Level 2 or higher is needed for full Korean points.",
  cert: "A Korean national technical qualification or license. Read its name and holder name.",
  recommend: "고용기업 추천서 (employer recommendation for E-7-4) plus a copy of the recommender ID. Check: company name, representative name, it recommends this worker (APPLICANT_NAME) for 숙련기능인력 E-7-4, there is a signature or company seal (직인), a date, and the recommender ID copy is included.",
  contract: "표준근로계약서 for E-7-4. Check: worker name matches APPLICANT_NAME; contract period is at least 2 years; annual salary is at least 2,600만원 (2,500만원 for agriculture/fishery, industry INDUSTRY) — if it shows monthly pay, multiply by 12 and include fixed allowances; both employer and worker sign; workplace address. Report period and annual salary in the summary.",
  bizreg: "사업자등록증 (business registration certificate) or 농업경영체 등록확인서. Read company name, business number (사업자등록번호) and business type. Check readability.",
  insur: "4대보험 사업장 가입자 명부 / 고용보험 가입자 명부 (list of insured employees). Check the company name and that it lists employees; count roughly how many Korean nationals are listed if visible."
};
function cors(req) {
  const o = req.headers.get("Origin") || "";
  const ok = /^https:\/\/sohelshaji-cloud\.github\.io$/.test(o) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o) || o === "capacitor://localhost";
  return { "Access-Control-Allow-Origin": ok ? o : "https://sohelshaji-cloud.github.io", "Access-Control-Allow-Methods": "POST, GET, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, X-App-Key", "Vary": "Origin" };
}
__name(cors, "cors");
function json(req, body, status) {
  return new Response(JSON.stringify(body), { status: status || 200, headers: { "Content-Type": "application/json; charset=utf-8", ...cors(req) } });
}
__name(json, "json");
function prompt(p) {
  const rule = (RULES[p.kind] || "Check that the document is readable and is the document named DOC_NAME.").replace(/APPLICANT_NAME/g, p.ctx && p.ctx.name ? '"' + p.ctx.name + '"' : "(not given)").replace(/INDUSTRY/g, p.ctx && p.ctx.industry || "unknown").replace(/TODAY/g, p.ctx && p.ctx.today || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)).replace(/DOC_NAME/g, p.ko || "");
  return `You check documents for a foreign worker in Korea who is preparing an E-9 to E-7-4 (숙련기능인력) status change application.
The expected document is: ${p.ko || p.doc}.
${rule}
Rules:
- Look only at what is in the files. Never guess or invent values. If something cannot be read, say so.
- If the file is a different document from the expected one, status is "problem".
- Write summary_bn and EVERY item of problems_bn in simple Bengali (বাংলা script) for a factory worker — never in Korean or English sentences. Only Korean document names may stay in Korean.
- summary_bn: one or two short sentences. problems_bn: short list of what must be fixed, empty if none.
- status: "ok" (usable), "problem" (must fix), or "unclear" (cannot tell from the image).
- "found" must always contain these keys (use YYYY-MM-DD for dates, null when not visible on the document):
  "doc_type" (what the document really is), "name", "visa_status" (stay status code such as E-9, E-7-4, H-2; only from a residence card or visa),
  "issue_date", "expiry_date" (the document's own validity end, e.g. passport date of expiry),
  "stay_expiry" (Korean residence card: the latest permitted period of stay end date, 체류기간 / 체류만료일 — look at the back side, the newest extension stamp or sticker wins),
  "number_last4" (last 4 characters of the document number only, never the full number).
Reply with JSON only: {"status":"ok|problem|unclear","summary_bn":"...","problems_bn":["..."],"found":{"doc_type":null,"name":null,"visa_status":null,"issue_date":null,"expiry_date":null,"stay_expiry":null,"number_last4":null}}`;
}
__name(prompt, "prompt");
function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch (e) {
  }
  const m = String(text).match(/\{[\s\S]*\}/);
  if (m) {
    try {
      return JSON.parse(m[0]);
    } catch (e) {
    }
  }
  return null;
}
__name(parseJson, "parseJson");
async function check(req, env) {
  let p;
  try {
    p = await req.json();
  } catch (e) {
    return json(req, { error: "bad json" }, 400);
  }
  if (!p || !Array.isArray(p.files) || !p.files.length) return json(req, { error: "no files" }, 400);
  let size = 0;
  const content = [{ type: "text", text: prompt(p) }];
  for (const f2 of p.files.slice(0, 4)) {
    const data = String(f2.data || "");
    size += data.length * 0.75;
    if (!/^data:(image\/(jpeg|png|webp)|application\/pdf);base64,/.test(data)) return json(req, { error: "unsupported file" }, 400);
    if (data.startsWith("data:application/pdf")) content.push({ type: "file", file: { filename: "document.pdf", file_data: data } });
    else content.push({ type: "image_url", image_url: { url: data } });
  }
  if (size > MAX_BYTES) return json(req, { error: "files too large" }, 413);
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + env.OPENROUTER_API_KEY, "Content-Type": "application/json", "HTTP-Referer": "https://sohelshaji-cloud.github.io/visa/", "X-Title": "Labonno Visa Helper" },
    body: JSON.stringify({ model: env.MODEL || DEFAULT_MODEL, temperature: 0, max_tokens: 900, response_format: { type: "json_object" }, messages: [{ role: "user", content }] })
  });
  if (!r.ok) {
    const t = await r.text();
    return json(req, { error: "AI server error " + r.status, detail: t.slice(0, 300) }, 502);
  }
  const j = await r.json();
  const text = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
  const out = parseJson(text);
  if (!out || !/^(ok|problem|unclear)$/.test(out.status)) return json(req, { status: "unclear", summary_bn: "AI উত্তরটা বোঝা যায়নি। আবার চেষ্টা করুন।", problems_bn: [] });
  const f = out.found || {}, found = {};
  const dateOk = /* @__PURE__ */ __name((v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null, "dateOk");
  found.doc_type = f.doc_type ? String(f.doc_type).slice(0, 60) : null;
  found.name = f.name ? String(f.name).slice(0, 80) : null;
  found.visa_status = f.visa_status ? String(f.visa_status).slice(0, 12) : null;
  for (const k of ["issue_date", "expiry_date", "stay_expiry"]) found[k] = dateOk(f[k]);
  found.number_last4 = f.number_last4 ? String(f.number_last4).replace(/[^0-9A-Za-z]/g, "").slice(-4) : null;
  return json(req, { status: out.status, summary_bn: String(out.summary_bn || ""), problems_bn: (out.problems_bn || []).map(String).slice(0, 8), found });
}
__name(check, "check");
async function act(req, env) {
  let p;
  try {
    p = await req.json();
  } catch (e) {
    return json(req, { error: "bad json" }, 400);
  }
  const o = p && p.outline;
  if (!o || !Array.isArray(o.links)) return json(req, { error: "no outline" }, 400);
  if (p.site && p.site !== "hikorea") return actAny(req, env, p, o);
  const links = o.links.slice(0, 120).map((l) => `${l.i}: [${String(l.tag).slice(0, 8)}] ${String(l.t).slice(0, 80)}`).join("\n");
  const inputs = (o.inputs || []).slice(0, 60).map((x) => `- ${x.tag}/${x.type}: ${String(x.label).slice(0, 60)}`).join("\n");
  const text = `You guide an app that is operating the Korean immigration website HiKorea (www.hikorea.go.kr) for a foreign worker who is already logged in.
GOAL: ${String(p.goal || "Open the e-civil (전자민원) application form for 체류자격 변경허가 (change of status of stay).").slice(0, 300)}
Steps already taken: ${(p.history || []).slice(-8).map(String).join(" > ").slice(0, 600) || "none"}
Current page path: ${String(o.path || "").slice(0, 120)}
Title: ${String(o.title || "").slice(0, 120)}
Headings: ${(o.headings || []).slice(0, 15).map(String).join(" | ").slice(0, 600)}
Clickable items (index: [tag] text):
${links}
Form fields on page:
${inputs || "(none)"}

Choose the single next step toward the GOAL.
Rules:
- Only choose an index from the list. Prefer menu items such as 전자민원, 민원신청, 체류자격 변경허가.
- Never choose logout, delete, cancel, payment, submit/신청하기, identity verification, password, download or print items, or links to other websites.
- If the page needs the person to do something themselves (identity verification, captcha, payment, reading an error), or the form for the GOAL is already open, answer wait_user and explain in simple Bengali.
- If nothing fits, answer unknown.
Reply with JSON only: {"do":"click","i":<index>,"why":"short English"} or {"do":"wait_user","reason_bn":"..."} or {"do":"unknown"}`;
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + env.OPENROUTER_API_KEY, "Content-Type": "application/json", "HTTP-Referer": "https://sohelshaji-cloud.github.io/visa/", "X-Title": "Labonno Visa Helper" },
    body: JSON.stringify({ model: env.ACT_MODEL || env.MODEL || DEFAULT_MODEL, temperature: 0, max_tokens: 300, response_format: { type: "json_object" }, messages: [{ role: "user", content: text }] })
  });
  if (!r.ok) return json(req, { error: "AI server error " + r.status }, 502);
  const j = await r.json();
  const outp = parseJson(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || {};
  if (outp.do === "click" && Number.isInteger(outp.i) && outp.i >= 0 && outp.i < o.links.length) return json(req, { do: "click", i: outp.i, why: String(outp.why || "").slice(0, 200) });
  if (outp.do === "wait_user") return json(req, { do: "wait_user", reason_bn: String(outp.reason_bn || "").slice(0, 300) });
  return json(req, { do: "unknown" });
}
__name(act, "act");
async function actAny(req, env, p, o) {
  const links = o.links.slice(0, 150).map((l) => `${l.i}: [${String(l.tag).slice(0, 8)}] ${String(l.t).slice(0, 80)}`).join("\n");
  const inputs = (o.inputs || []).slice(0, 60).map((x) => `${x.i}: ${x.tag}/${x.type} "${String(x.label).slice(0, 60)}"${x.options ? " options=" + x.options.slice(0, 15).join("|") : ""}${"checked" in x ? " checked=" + x.checked : ""}${"filled" in x ? " filled=" + x.filled : ""}`).join("\n");
  const mode = p.mode === "signup" ? "signup" : "fetch";
  const text = `You guide a phone app that operates a Korean government website for a foreign worker. The page is hidden from the person; you choose the next action.
SITE: ${String(o.host || p.site).slice(0, 60)}
LEARNED FROM THE INTERNET (researched earlier for this service — follow this first, it is the site's real flow):
${String(p.learn || "(nothing learned yet)").slice(0, 1800)}
GOAL: ${String(p.goal || "").slice(0, 2000)}
Steps already taken: ${(p.history || []).slice(-10).map(String).join(" > ").slice(0, 800) || "none"}
Page path: ${String(o.path || "").slice(0, 120)} \xB7 Title: ${String(o.title || "").slice(0, 120)}
Headings: ${(o.headings || []).slice(0, 15).map(String).join(" | ").slice(0, 500)}
Page text (start): ${String(o.text || "").slice(0, 600)}
Clickable items (index: [tag] text):
${links}
Form fields (index: tag/type "label"):
${inputs || "(none)"}
Password field on page: ${o.hasPassword ? "yes" : "no"}

Choose ONE next action toward the GOAL. Reply with JSON only, one of:
{"do":"click","i":<clickable index>,"why":"..."}
{"do":"choose","f":<field index>,"value":"<option text, or anything for radio/checkbox>","why":"..."}
{"do":"text","f":<field index>,"key":"name|sur|giv|father|mother|spouse|dob|dob6|mob|email|id|purpose|arc|arc6|arc7|nid|brc|pno|addr_bd|addr_kr","why":"..."}   (the phone fills the real value; arc = 13-digit Korean registration number, arc6/arc7 = its two parts; nid = Bangladesh NID, brc = 17-digit birth registration, pno = old passport number, addr_bd = permanent address in Bangladesh, addr_kr = present address in Korea)
{"do":"wait_user","reason_bn":"<simple Bengali>"}
{"do":"done"}
{"do":"unknown"}
Rules:
- Logging in: prefer 간편인증 (simple authentication) and choose 카카오톡 when asked which app. Never choose 공동인증서/금융인증서. The app itself fills name / birth date / phone on identity forms and shows SMS codes and picture codes to the person, so do not wait_user for those forms; just pick the next button.
- When the person must approve on their phone (Kakao/PASS push), answer wait_user and say so in Bengali.
${mode === "fetch" ? "- This is a free certificate. You MAY click 신청/신청하기/발급/조회/출력/인쇄/PDF/열람 for it. When the certificate itself is shown or the print/PDF button for it was already clicked, answer done." : '- This is creating a new HiKorea member ID for a registered foreigner (등록외국인). Click 회원가입, choose 등록외국인, tick required 동의 boxes, use 중복확인. Put the ID with key "id". The app fills passwords itself. For the FINAL join/finish button add "final":true. When the page says membership is complete (회원가입 완료), answer done.'}
- Never click payment, logout, delete/withdrawal, or links to unrelated websites. Do not repeat an action that already failed twice.
- If the GOAL allows submitting an application, add "final":true to the click on the FINAL submit button (the phone asks the person first).`;
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + env.OPENROUTER_API_KEY, "Content-Type": "application/json", "HTTP-Referer": "https://sohelshaji-cloud.github.io/visa/", "X-Title": "Labonno Visa Helper" },
    body: JSON.stringify({ model: env.ACT_MODEL || env.MODEL || DEFAULT_MODEL, temperature: 0, max_tokens: 300, response_format: { type: "json_object" }, messages: [{ role: "user", content: text }] })
  });
  if (!r.ok) return json(req, { error: "AI server error " + r.status }, 502);
  const j = await r.json();
  const raw = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
  const a = parseJson(raw) || {};
  const nf = (o.inputs || []).length, nl = o.links.length;
  /* the model often writes indices as strings ("2") — accept both, or good answers are lost as "unknown" */
  const idx = (v, n) => {
    const k = typeof v === "number" ? v : parseInt(String(v).trim(), 10);
    return Number.isInteger(k) && k >= 0 && k < n ? k : null;
  };
  if (a.do === "click") {
    const i = idx(a.i, nl);
    if (i !== null) return json(req, { do: "click", i, final: a.final === true || a.final === "true", why: String(a.why || "").slice(0, 200) });
  }
  if (a.do === "choose") {
    const f2 = idx(a.f, nf);
    if (f2 !== null) return json(req, { do: "choose", f: f2, value: String(a.value || "").slice(0, 40), why: String(a.why || "").slice(0, 200) });
  }
  if (a.do === "text") {
    const f2 = idx(a.f, nf);
    if (f2 !== null && /^(name|sur|giv|father|mother|spouse|dob|dob6|mob|email|id|purpose|arc|arc6|arc7|nid|brc|pno|addr_bd|addr_kr)$/.test(String(a.key || ""))) return json(req, { do: "text", f: f2, key: String(a.key), why: String(a.why || "").slice(0, 200) });
  }
  if (a.do === "wait_user") return json(req, { do: "wait_user", reason_bn: String(a.reason_bn || "").slice(0, 300) });
  if (a.do === "done") return json(req, { do: "done" });
  /* keep the model's own words, so a wrong answer can be seen instead of guessed at */
  return json(req, { do: "unknown", raw: String(raw).slice(0, 400) });
}
__name(actAny, "actAny");
async function why(req, env) {
  let p;
  try {
    p = await req.json();
  } catch (e) {
    return json(req, { error: "bad json" }, 400);
  }
  const o = p && p.outline;
  if (!o) return json(req, { error: "no outline" }, 400);
  const links = (o.links || []).slice(0, 120).map((l) => `${l.i}: [${String(l.tag).slice(0, 8)}] ${String(l.t).slice(0, 80)}`).join("\n");
  const inputs = (o.inputs || []).slice(0, 50).map((x) => `${x.tag}/${x.type}: ${String(x.label).slice(0, 60)}`).join("\n");
  const text = `An app is driving a government website (${String(o.host || p.site || "").slice(0, 60)}) for a Bangladeshi worker in Korea. The page is hidden from him; he only sees the app's Bengali panel. The app has stopped and cannot go on.

What the app was trying to do: ${String(p.goal || "").slice(0, 400)}
What it had already done: ${(p.history || []).slice(-10).map(String).join(" > ").slice(0, 700) || "nothing"}
The app's own last words: ${String(p.failed || "").slice(0, 200)}
Page path: ${String(o.path || "").slice(0, 150)}
Page title: ${String(o.title || "").slice(0, 150)}
Screen text at the top of the page: ${String(o.text || "").slice(0, 700)}
Headings: ${(o.headings || []).slice(0, 12).map(String).join(" | ").slice(0, 500)}
Buttons and links (index: [tag] text):
${links || "(none)"}
Form fields: ${inputs || "(none)"}
Password field on page: ${o.hasPassword ? "yes" : "no"}

Say WHY it stopped and WHAT to do, for the person himself, in very simple Bengali (a factory worker must understand). Look for the real cause: a login or sign-up that has to happen first, a Korean identity check (본인인증 / 카카오 / PASS), an SMS or picture code, a captcha, a required document that is missing, a field the app has no value for, a page that changed, or the site blocking an automated browser. HARD RULE: the applicant NEVER sees the website — not its address, not its pages. Never tell him to "open the site in your browser", "go to the website", or "use a laptop/PC". Everything must be solvable inside the app on this phone.
So "fix_bn" must be a step the APP can take next (try again, try another way, wait, or fill in something the app is missing) — or, only if the app truly cannot do it, one short Bengali sentence naming the exact single thing he must do himself, such as typing an SMS code, ticking a robot box, or visiting an office in person. Do not mention the website at all.
Reply with JSON only: {"cause_bn":"<one short sentence: why it stopped>","fix_bn":"<one short sentence: what the app tries next, or the one thing he must do>","manual":true|false}
Set "manual":true only when no app on this phone can finish this step (he must go somewhere in person, or the site refuses automated browsers) — never just because a login or a code is needed.`;
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + env.OPENROUTER_API_KEY, "Content-Type": "application/json", "HTTP-Referer": "https://sohelshaji-cloud.github.io/visa/", "X-Title": "Labonno Visa Helper" },
    body: JSON.stringify({ model: env.ACT_MODEL || env.MODEL || DEFAULT_MODEL, temperature: 0, max_tokens: 300, response_format: { type: "json_object" }, messages: [{ role: "user", content: text }] })
  });
  if (!r.ok) return json(req, { error: "AI server error " + r.status }, 502);
  const j = await r.json();
  const a = parseJson(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || {};
  return json(req, {
    ok: true,
    cause_bn: String(a.cause_bn || "").slice(0, 300),
    fix_bn: String(a.fix_bn || "").slice(0, 300),
    manual: !!a.manual
  });
}
__name(why, "why");
var DOC_FIELDS = [
  "name",
  "father",
  "mother",
  "dob",
  "sex",
  "nationality",
  "address_kr",
  "address_bd",
  "phone",
  "email",
  "issue_date",
  "expiry_date",
  "employer",
  "workplace",
  "nid",
  "brc",
  "passport_no",
  "arc",
  "id_number"
];
function docPrompt(p) {
  const want = (Array.isArray(p.want) && p.want.length ? p.want : DOC_FIELDS).filter((k) => DOC_FIELDS.includes(k));
  return `You read ONE document that a foreign worker in Korea keeps in his phone, so the app can remember the values and never have to read the paper again.
The person says this document is: ${String(p.ko || "").slice(0, 60) || "(he did not say)"}
Extra hint typed by the person: ${String(p.text || "").slice(0, 300) || "(none)"}
Rules:
- Copy only what you can actually SEE on the document. Never guess, never invent, never fill in a value because it is what such a document usually says. If a value is not visible, use null.
- If the document has two scripts (e.g. Latin and Korean), read both and prefer the exact spelling printed on the paper.
- Dates must be YYYY-MM-DD. Names, nationality, address: keep the original spelling, upper case if the paper is upper case.
- Write type_bn and summary_bn in simple বাংলা script (Bengali) for a factory worker. summary_bn = one or two short sentences saying what you read. Only Korean document names may stay in Korean.
- PRIVACY: this is the person's OWN document and it stays only on his own phone, so you MAY return the full identity number. Give each one its own field: "nid" (National ID, 10/13/17 digits), "brc" (17-digit online birth registration), "passport_no", "arc" (Korean alien registration number), "id_number" (any other ID number on the paper). Also put the last 4 characters of the main number in "number_last4". Never invent or complete a digit you cannot read — if any digit is unclear, return null for that whole number.
- Also choose which folder this paper belongs to and return it in "cat". Use exactly one of: "id" (identity — passport, ID card, Korean residence card, NID, driving licence, birth certificate), "study" (certificates, transcripts, language test results), "home" (utility bills, lease or rent contract, proof of address), "work" (employment contract, payslip, tax papers), "money" (bank, remittance, insurance), "etc" (anything else).
Reply with JSON only, exactly this shape:
{"doc_type":"<what the document really is — Korean name if it is a Korean paper, else English>","type_bn":"<same in simple বাংলা>","cat":"id|study|home|work|money|etc","summary_bn":"<one or two short Bengali sentences>","number_last4":null,"fields":{"name":null,"father":null,"mother":null,"dob":null,"sex":null,"nationality":null,"address_kr":null,"address_bd":null,"phone":null,"email":null,"issue_date":null,"expiry_date":null,"employer":null,"workplace":null,"nid":null,"brc":null,"passport_no":null,"arc":null,"id_number":null}}
Only fill these keys: ${want.join(", ")}`;
}
__name(docPrompt, "docPrompt");
async function doc(req, env) {
  let p;
  try {
    p = await req.json();
  } catch (e) {
    return json(req, { error: "bad json" }, 400);
  }
  const files = Array.isArray(p && p.files) ? p.files.slice(0, 3) : [];
  if (!files.length && !String(p && p.text || "").trim()) return json(req, { error: "no files" }, 400);
  let size = 0;
  const content = [{ type: "text", text: docPrompt(p) }];
  for (const f2 of files) {
    const data = String(f2 && f2.data || "");
    size += data.length * 0.75;
    if (!/^data:(image\/(jpeg|png|webp)|application\/pdf);base64,/.test(data)) return json(req, { error: "unsupported file" }, 400);
    if (data.startsWith("data:application/pdf")) content.push({ type: "file", file: { filename: "document.pdf", file_data: data } });
    else content.push({ type: "image_url", image_url: { url: data } });
  }
  if (size > MAX_BYTES) return json(req, { error: "files too large" }, 413);
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + env.OPENROUTER_API_KEY, "Content-Type": "application/json", "HTTP-Referer": "https://sohelshaji-cloud.github.io/visa/", "X-Title": "Labonno Visa Helper" },
    body: JSON.stringify({ model: env.DOC_MODEL || env.MODEL || DEFAULT_MODEL, temperature: 0, max_tokens: 900, response_format: { type: "json_object" }, messages: [{ role: "user", content }] })
  });
  if (!r.ok) {
    const t = await r.text();
    return json(req, { error: "AI server error " + r.status, detail: t.slice(0, 300) }, 502);
  }
  const j = await r.json();
  const text = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
  const out = parseJson(text);
  if (!out) return json(req, { error: "could not read the answer" }, 502);
  const src = out.fields || {}, f = {};
  const dateOk = /* @__PURE__ */ __name((v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null, "dateOk");
  for (const k of DOC_FIELDS) {
    const v = src[k];
    if (v === void 0 || v === null || v === "") {
      f[k] = null;
      continue;
    }
    f[k] = /^(dob|issue_date|expiry_date)$/.test(k) ? dateOk(v) : k === "nid" || k === "brc" || k === "passport_no" || k === "arc" || k === "id_number" ? String(v).replace(/[^0-9A-Za-z-]/g, "").slice(0, 24) || null : String(v).replace(/\s+/g, " ").trim().slice(0, 120) || null;
  }
  let last4 = out.number_last4 ? String(out.number_last4).replace(/[^0-9A-Za-z]/g, "").slice(-4) : null;
  if (!last4) {
    for (const k of ["nid", "brc", "passport_no", "arc", "id_number"]) {
      if (f[k]) {
        last4 = String(f[k]).replace(/[^0-9A-Za-z]/g, "").slice(-4);
        break;
      }
    }
  }
  return json(req, {
    ok: true,
    doc_type: out.doc_type ? String(out.doc_type).slice(0, 60) : null,
    type_bn: out.type_bn ? String(out.type_bn).slice(0, 60) : null,
    cat: /^(id|study|home|work|money|etc)$/.test(String(out.cat || "")) ? String(out.cat) : null,
    summary_bn: String(out.summary_bn || "").slice(0, 400),
    number_last4: last4,
    fields: f
  });
}
__name(doc, "doc");

/* ---------- /learn : read the internet once, turn it into a plan the phone can replay ---------- */
async function grab(url, ms) {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    const r = await fetch(url, {
      signal: ctl.signal, redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36",
        "Accept": "text/html,application/xhtml+xml", "Accept-Language": "en-US,en;q=0.9,bn;q=0.8"
      }
    });
    clearTimeout(t);
    if (!r.ok) return { url, ok: false, status: r.status, text: "" };
    const ct = r.headers.get("content-type") || "";
    if (!/text\/html|text\/plain|text\/markdown|application\/xhtml|application\/json/.test(ct)) return { url, ok: false, status: r.status, text: "" };
    const html = (await r.text()).slice(0, 300000);
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<nav[\s\S]*?<\/nav>/gi, " ").replace(/<footer[\s\S]*?<\/footer>/gi, " ")
      .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
      .replace(/&#\d+;/g, " ").replace(/\s+/g, " ").trim();
    return { url, ok: !!text, status: r.status, text: text.slice(0, 7000) };
  } catch (e) {
    return { url, ok: false, status: 0, text: "" };
  }
}
__name(grab, "grab");
async function findPages(q) {
  const tries = [
    "https://lite.duckduckgo.com/lite/?q=" + encodeURIComponent(q),
    "https://html.duckduckgo.com/html/?q=" + encodeURIComponent(q),
    "https://search.marcia.cc/search?q=" + encodeURIComponent(q)
  ];
  for (const t of tries) {
    const r = await grab(t, 12000);
    if (!r.ok) continue;
    const out = [];
    const re = /href="(https?:\/\/[^"&<>]+)"/g;
    let m;
    while ((m = re.exec(r.text)) && out.length < 8) {
      const u = m[1];
      if (/duckduckgo|google|bing|facebook|twitter|youtube|pinterest|instagram|marcia/.test(u)) continue;
      if (/\.(css|js|png|jpg|jpeg|svg|ico|webp|gif|woff2?)($|\?)/i.test(u)) continue;
      if (!out.includes(u)) out.push(u);
    }
    if (out.length) return out;
  }
  return [];
}
__name(findPages, "findPages");
async function learn(req, env) {
  let p;
  try { p = await req.json(); } catch (e) { return json(req, { error: "bad json" }, 400); }
  const service = String(p.service || "").slice(0, 200);
  const host = String(p.host || "").slice(0, 80);
  const siteUrl = String(p.url || "").slice(0, 300);
  if (!service && !siteUrl) return json(req, { error: "nothing to learn" }, 400);

  /* 1. READ THE INTERNET. Most government sites refuse our own IPs (Akamai/AWS "Access Denied"),
     so we read them through the reader proxy r.jina.ai, which fetches from its own addresses and
     hands back plain text. First the page we were given, then that page's OWN help / instruction
     pages — the site's own words beat anything else. */
  const sources = [];
  const parts = [];
  const origin = (() => { try { return new URL(siteUrl).origin; } catch (e) { return host ? "https://" + host : ""; } })();
  const readVia = async (u, ms) => {
    let via = { ok: false, status: 0, text: "" };
    for (let a = 0; a < 3; a++) {
      via = await grab("https://r.jina.ai/" + u, ms || 15000);
      if (via.ok) break;
      if (via.status !== 429 && via.status !== 0 && via.status < 500) break;
      await new Promise((r) => setTimeout(r, 700 * (a + 1)));
    }
    sources.push({ url: u, via: "reader", ok: via.ok, status: via.status, chars: via.text.length });
    if (via.ok && via.text) parts.push("--- " + u + " ---\n" + via.text.slice(0, 4000));
    return via;
  };
  let main = { ok: false, text: "" };
  if (siteUrl) {
    main = await readVia(siteUrl, 18000);
    if (!main.ok) { const direct = await grab(siteUrl, 12000); sources.push({ url: siteUrl, via: "direct", ok: direct.ok, status: direct.status, chars: direct.text.length }); if (direct.ok) { main = direct; parts.push("--- " + siteUrl + " ---\n" + direct.text.slice(0, 4000)); } }
  }
  if (main.ok && origin) {
    const help = [];
    const re = /\[([^\]]{0,90})\]\((https?:\/\/[^)\s]+)\)/g;
    let m;
    while ((m = re.exec(main.text)) && help.length < 6) {
      const u = m[2].split("#")[0];
      if (!u.startsWith(origin) || u === siteUrl) continue;
      if (/\.(svg|png|jpe?g|gif|webp|ico|css|js|woff2?|mp4|zip)($|\?)/i.test(u)) continue;
      if (/\/assets?\//i.test(u)) continue;
      if (!/instruction|guide|how|step|fee|document|require|faq|help|manual|process|applic|eligib|prerequisit/i.test(m[1] + " " + u)) continue;
      if (help.includes(u)) continue;
      /* the site's own instruction pages are the best source — keep them at the front */
      if (/instruction/i.test(u)) help.unshift(u); else help.push(u);
    }
    if (help.length) await Promise.all(help.slice(0, 3).map((u) => readVia(u, 15000)));
  }
  /* still nothing? fall back to a public encyclopedia, then to the model's own knowledge */
  let material = parts.join("\n\n");
  if (!material) {
    const title = (service.match(/[A-Za-z][A-Za-z -]{3,40}/) || ["E-passport"])[0].trim().replace(/\s+/g, "_");
    const wiki = await grab("https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(title), 8000);
    sources.push({ url: "en.wikipedia.org/" + title, via: "summary", ok: wiki.ok, status: wiki.status, chars: wiki.text.length });
    if (wiki.ok && wiki.text) material = "--- wikipedia ---\n" + wiki.text.slice(0, 2500);
  }

  /* 2. turn what was found into a plan the phone can follow — the app's rules cannot be broken */
  const text = `You are the research brain of a phone app that does government paperwork FOR a Bangladeshi worker in Korea. He never sees any website; the app acts behind the scenes and shows him only its own Bengali screens.
SERVICE THE PERSON WANTS: ${service || "(see the site)"}
OFFICIAL SITE: ${siteUrl || host || "(unknown)"}
Whether he is in Korea or Bangladesh: ${String(p.where || "South Korea").slice(0, 40)}
What he has on the phone: passport photo page, Korean residence card (ARC), Bangladesh NID or 17-digit birth registration, phone number, e-mail, addresses in both countries.

BELOW is real material read from the internet just now. Use it as your main source of truth. If it is empty or useless, fall back to what you know about this service, and say so honestly in notes_bn.
${material ? material.slice(0, 12000) : "(NO page could be read — the internet was not reachable from our server just now. Say so honestly in notes_bn and use only what you already know.)"}

Write the plan in the exact JSON below.
RULES you must respect:
- The person NEVER sees the website. Never write "open the site", "visit the link", or "use a computer" anywhere.
- Robot-picture codes, SMS codes, identity approval, fee payment and the final submit are done by the PERSON. Everything else is done by the APP.
- Prefer free/online routes; never invent steps that need money without saying so.
- Be concrete about what the site's own pages ask for, in the order they come (account, then form parts, then options, then review, then submit, then print).
Reply with JSON only:
{"title_bn":"<service name in Bengali>","steps":[{"n":1,"title_bn":"<short Bengali>","what_bn":"<one Bengali sentence: what happens here>","who":"app|you"}],"hints":[{"match":"<a word or path fragment that appears in that page's address or title>","hint":"PAGE HINT: <one or two English sentences telling the app exactly what to click or fill on that page>"}],"docs":[{"name_bn":"<Bengali document name>","note_bn":"<why it is needed>","have":"app|you"}],"notes_bn":"<one or two Bengali sentences of honest advice>","manual":false}`;

  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + env.OPENROUTER_API_KEY, "Content-Type": "application/json", "HTTP-Referer": "https://sohelshaji-cloud.github.io/visa/", "X-Title": "Labonno Visa Helper" },
    body: JSON.stringify({ model: env.ACT_MODEL || env.MODEL || DEFAULT_MODEL, temperature: 0.2, max_tokens: 1600, response_format: { type: "json_object" }, messages: [{ role: "user", content: text }] })
  });
  if (!r.ok) return json(req, { error: "AI server error " + r.status, sources }, 502);
  const j = await r.json();
  const out = parseJson(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || {};
  if (!out || !Array.isArray(out.steps)) return json(req, { error: "could not read the plan", sources }, 502);
  const steps = out.steps.slice(0, 20).map((x, i) => ({
    n: Number(x && x.n) || i + 1,
    title_bn: String(x && x.title_bn || "").slice(0, 120),
    what_bn: String(x && x.what_bn || "").slice(0, 300),
    who: (x && x.who) === "you" ? "you" : "app"
  }));
  const hints = (Array.isArray(out.hints) ? out.hints : []).slice(0, 40).map((h) => ({
    match: String(h && h.match || "").toLowerCase().slice(0, 60),
    hint: String(h && h.hint || "").slice(0, 600)
  })).filter((h) => h.match && h.hint);
  const docs = (Array.isArray(out.docs) ? out.docs : []).slice(0, 20).map((d) => ({
    name_bn: String(d && d.name_bn || "").slice(0, 120),
    note_bn: String(d && d.note_bn || "").slice(0, 300),
    have: (d && d.have) === "you" ? "you" : "app"
  }));
  return json(req, {
    ok: true,
    title_bn: String(out.title_bn || service).slice(0, 120),
    steps, hints, docs,
    notes_bn: String(out.notes_bn || "").slice(0, 600),
    manual: !!out.manual,
    sources
  });
}
__name(learn, "learn");


/* ---------- /report : the phone leaves a note whenever it gets stuck, so it can be read from here ----------
   The app sends its own state (which page, what it saw, what it tried). Nothing personal is added by the
   server, and the note expires by itself after 60 days. */
async function reportPost(req, env) {
  let p;
  try { p = await req.json(); } catch (e) { return json(req, { error: "bad json" }, 400); }
  const at = new Date().toISOString();
  const key = "r:" + at.replace(/[-:.]/g, "") + "-" + Math.random().toString(36).slice(2, 6);
  const rec = {
    at,
    ver: String(p.version || p.ver || "").slice(0, 24),
    site: String(p.site || "").slice(0, 160),
    goal: String(p.goal || "").slice(0, 500),
    where: String(p.where || "").slice(0, 240),
    why: String(p.why || "").slice(0, 1500),
    history: String(p.history || "").slice(0, 2500),
    url: String(p.url || "").slice(0, 300),
    seen: p.seen && typeof p.seen === "object" ? p.seen : null
  };
  if (!env.VISA_REPORTS) return json(req, { ok: false, error: "no store" }, 500);
  try { await env.VISA_REPORTS.put(key, JSON.stringify(rec), { expirationTtl: 60 * 60 * 24 * 60 }); }
  catch (e) { return json(req, { ok: false, error: "store failed" }, 500); }
  return json(req, { ok: true, key });
}
__name(reportPost, "reportPost");
async function reportsList(req, env) {
  if (!env.VISA_REPORTS) return json(req, { error: "no store" }, 500);
  /* KV lists keys oldest-first ("r:" + time), 1000 at a time: read every page, then keep the newest 25,
     or a phone's newest reports never show once more than one page is stored */
  let names = [], cursor;
  for (let i = 0; i < 20; i++) {
    const l = await env.VISA_REPORTS.list({ prefix: "r:", cursor });
    names = names.concat((l.keys || []).map((k) => k.name));
    if (l.list_complete || !l.cursor) break;
    cursor = l.cursor;
  }
  const keys = names.sort().reverse().slice(0, 25);
  const out = [];
  for (const k of keys) {
    const v = await env.VISA_REPORTS.get(k);
    if (v) { try { out.push(JSON.parse(v)); } catch (e) { } }
  }
  return json(req, { ok: true, count: out.length, reports: out });
}
__name(reportsList, "reportsList");

var worker_default = {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
    if (url.pathname === "/" || url.pathname === "/health") return json(req, { ok: true, version: 10, service: "labonno-visa-ai", model: env.MODEL || DEFAULT_MODEL, key: !!env.OPENROUTER_API_KEY });
    if (req.headers.get("X-App-Key") !== (env.APP_KEY || "labonno-visa-v1")) return json(req, { error: "not allowed" }, 403);
    /* the stuck-notes do not need the AI key or the model */
    if (req.method === "POST" && url.pathname === "/report") return reportPost(req, env);
    if (url.pathname === "/reports") return reportsList(req, env);
    if (!env.OPENROUTER_API_KEY) return json(req, { error: "OPENROUTER_API_KEY is not set" }, 500);
    if (req.method === "POST" && url.pathname === "/check") return check(req, env);
    if (req.method === "POST" && url.pathname === "/act") return act(req, env);
    if (req.method === "POST" && url.pathname === "/why") return why(req, env);
    if (req.method === "POST" && url.pathname === "/doc") return doc(req, env);
    if (req.method === "POST" && url.pathname === "/learn") return learn(req, env);
    return json(req, { error: "not found" }, 404);
  }
};
export {
  worker_default as default
};
