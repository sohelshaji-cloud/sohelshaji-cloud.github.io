/* Labonno Visa AI server (Cloudflare Worker).
   Keeps the OpenRouter key secret and asks the AI to check one document.
   Nothing is stored: the document is sent to OpenRouter, the answer comes back, and the request ends.

   Settings (Cloudflare → Worker → Settings → Variables and Secrets):
     OPENROUTER_API_KEY  (secret)  your OpenRouter key — set a spending limit on it in OpenRouter
     APP_KEY             (text)    must match APP_KEY in the app (labonno-visa-v1)
     MODEL               (text)    optional, default google/gemini-3.5-flash-lite
*/
const DEFAULT_MODEL = 'google/gemini-3.5-flash-lite';
const MAX_BYTES = 12 * 1024 * 1024;

const RULES = {
  passport: 'Passport photo page. Check: it is a passport data page; all four corners and the two MRZ lines are readable; not blurry or cut; the expiry date is at least 6 months after TODAY (else problem: renew passport first); the name matches APPLICANT_NAME if given.',
  arc: 'Korean Residence Card (외국인등록증). Front and back should both be present. Check readability, that the registration number area is visible, that the card is not expired, and that the name matches APPLICANT_NAME if given.',
  photo: 'ID photo for Korean immigration: 3.5x4.5cm style, plain white or very light background, face straight to camera, no hat, no strong shadow, not blurry, taken recently. Report if the background is not white or face is not clear.',
  income: '소득금액증명원 (Korean income certificate from the tax office). It must cover the last 2 years. Read the annual income for each year in 만원 (KRW/10,000). Industry INDUSTRY: income points need an average of at least 2,500만원 (2,400만원 for agriculture/fishery). Report the two yearly amounts and the average in the summary. Check the issue date is recent (within about 1 month of TODAY).',
  taxclear: '납세증명서 or 지방세 납세증명서 (tax clearance certificate). Check it says there are no tax arrears (체납액 없음), whose name it is, and that it is still valid (it has a 유효기간; compare with TODAY).',
  korean: 'Korean language proof: TOPIK score report or 사회통합프로그램 (KIIP) certificate. Read the level/stage. Level 2 or higher is needed for full Korean points.',
  cert: 'A Korean national technical qualification or license. Read its name and holder name.',
  recommend: '고용기업 추천서 (employer recommendation for E-7-4) plus a copy of the recommender ID. Check: company name, representative name, it recommends this worker (APPLICANT_NAME) for 숙련기능인력 E-7-4, there is a signature or company seal (직인), a date, and the recommender ID copy is included.',
  contract: '표준근로계약서 for E-7-4. Check: worker name matches APPLICANT_NAME; contract period is at least 2 years; annual salary is at least 2,600만원 (2,500만원 for agriculture/fishery, industry INDUSTRY) — if it shows monthly pay, multiply by 12 and include fixed allowances; both employer and worker sign; workplace address. Report period and annual salary in the summary.',
  bizreg: '사업자등록증 (business registration certificate) or 농업경영체 등록확인서. Read company name, business number (사업자등록번호) and business type. Check readability.',
  insur: '4대보험 사업장 가입자 명부 / 고용보험 가입자 명부 (list of insured employees). Check the company name and that it lists employees; count roughly how many Korean nationals are listed if visible.'
};

function cors(req) {
  const o = req.headers.get('Origin') || '';
  const ok = /^https:\/\/sohelshaji-cloud\.github\.io$/.test(o) || /^https?:\/\/localhost(:\d+)?$/.test(o) || o === 'capacitor://localhost';
  return { 'Access-Control-Allow-Origin': ok ? o : 'https://sohelshaji-cloud.github.io', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-App-Key', 'Vary': 'Origin' };
}
function json(req, body, status) {
  return new Response(JSON.stringify(body), { status: status || 200, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(req) } });
}

function prompt(p) {
  const rule = (RULES[p.kind] || 'Check that the document is readable and is the document named DOC_NAME.')
    .replace(/APPLICANT_NAME/g, p.ctx && p.ctx.name ? '"' + p.ctx.name + '"' : '(not given)')
    .replace(/INDUSTRY/g, (p.ctx && p.ctx.industry) || 'unknown')
    .replace(/TODAY/g, (p.ctx && p.ctx.today) || new Date().toISOString().slice(0, 10))
    .replace(/DOC_NAME/g, p.ko || '');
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

function parseJson(text) {
  try { return JSON.parse(text); } catch (e) { }
  const m = String(text).match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch (e) { } }
  return null;
}

async function check(req, env) {
  let p;
  try { p = await req.json(); } catch (e) { return json(req, { error: 'bad json' }, 400); }
  if (!p || !Array.isArray(p.files) || !p.files.length) return json(req, { error: 'no files' }, 400);
  let size = 0;
  const content = [{ type: 'text', text: prompt(p) }];
  for (const f of p.files.slice(0, 4)) {
    const data = String(f.data || '');
    size += data.length * 0.75;
    if (!/^data:(image\/(jpeg|png|webp)|application\/pdf);base64,/.test(data)) return json(req, { error: 'unsupported file' }, 400);
    if (data.startsWith('data:application/pdf')) content.push({ type: 'file', file: { filename: 'document.pdf', file_data: data } });
    else content.push({ type: 'image_url', image_url: { url: data } });
  }
  if (size > MAX_BYTES) return json(req, { error: 'files too large' }, 413);

  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + env.OPENROUTER_API_KEY, 'Content-Type': 'application/json', 'HTTP-Referer': 'https://sohelshaji-cloud.github.io/visa/', 'X-Title': 'Labonno Visa Helper' },
    body: JSON.stringify({ model: env.MODEL || DEFAULT_MODEL, temperature: 0, max_tokens: 900, response_format: { type: 'json_object' }, messages: [{ role: 'user', content }] })
  });
  if (!r.ok) {
    const t = await r.text();
    return json(req, { error: 'AI server error ' + r.status, detail: t.slice(0, 300) }, 502);
  }
  const j = await r.json();
  const text = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
  const out = parseJson(text);
  if (!out || !/^(ok|problem|unclear)$/.test(out.status)) return json(req, { status: 'unclear', summary_bn: 'AI উত্তরটা বোঝা যায়নি। আবার চেষ্টা করুন।', problems_bn: [] });
  const f = out.found || {}, found = {};
  const dateOk = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
  found.doc_type = f.doc_type ? String(f.doc_type).slice(0, 60) : null;
  found.name = f.name ? String(f.name).slice(0, 80) : null;
  found.visa_status = f.visa_status ? String(f.visa_status).slice(0, 12) : null;
  for (const k of ['issue_date', 'expiry_date', 'stay_expiry']) found[k] = dateOk(f[k]);
  found.number_last4 = f.number_last4 ? String(f.number_last4).replace(/[^0-9A-Za-z]/g, '').slice(-4) : null;
  return json(req, { status: out.status, summary_bn: String(out.summary_bn || ''), problems_bn: (out.problems_bn || []).map(String).slice(0, 8), found });
}

/* /act: which button should be pressed next? Receives only the page outline (button texts and field labels, no personal values). */
async function act(req, env) {
  let p;
  try { p = await req.json(); } catch (e) { return json(req, { error: 'bad json' }, 400); }
  const o = p && p.outline;
  if (!o || !Array.isArray(o.links)) return json(req, { error: 'no outline' }, 400);
  if (p.site && p.site !== 'hikorea') return actAny(req, env, p, o);
  const links = o.links.slice(0, 120).map(l => `${l.i}: [${String(l.tag).slice(0, 8)}] ${String(l.t).slice(0, 80)}`).join('\n');
  const inputs = (o.inputs || []).slice(0, 60).map(x => `- ${x.tag}/${x.type}: ${String(x.label).slice(0, 60)}`).join('\n');
  const text = `You guide an app that is operating the Korean immigration website HiKorea (www.hikorea.go.kr) for a foreign worker who is already logged in.
GOAL: ${String(p.goal || 'Open the e-civil (전자민원) application form for 체류자격 변경허가 (change of status of stay).').slice(0, 300)}
Steps already taken: ${(p.history || []).slice(-8).map(String).join(' > ').slice(0, 600) || 'none'}
Current page path: ${String(o.path || '').slice(0, 120)}
Title: ${String(o.title || '').slice(0, 120)}
Headings: ${(o.headings || []).slice(0, 15).map(String).join(' | ').slice(0, 600)}
Clickable items (index: [tag] text):
${links}
Form fields on page:
${inputs || '(none)'}

Choose the single next step toward the GOAL.
Rules:
- Only choose an index from the list. Prefer menu items such as 전자민원, 민원신청, 체류자격 변경허가.
- Never choose logout, delete, cancel, payment, submit/신청하기, identity verification, password, download or print items, or links to other websites.
- If the page needs the person to do something themselves (identity verification, captcha, payment, reading an error), or the form for the GOAL is already open, answer wait_user and explain in simple Bengali.
- If nothing fits, answer unknown.
Reply with JSON only: {"do":"click","i":<index>,"why":"short English"} or {"do":"wait_user","reason_bn":"..."} or {"do":"unknown"}`;
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + env.OPENROUTER_API_KEY, 'Content-Type': 'application/json', 'HTTP-Referer': 'https://sohelshaji-cloud.github.io/visa/', 'X-Title': 'Labonno Visa Helper' },
    body: JSON.stringify({ model: env.ACT_MODEL || env.MODEL || DEFAULT_MODEL, temperature: 0, max_tokens: 300, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: text }] })
  });
  if (!r.ok) return json(req, { error: 'AI server error ' + r.status }, 502);
  const j = await r.json();
  const outp = parseJson(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || {};
  if (outp.do === 'click' && Number.isInteger(outp.i) && outp.i >= 0 && outp.i < o.links.length) return json(req, { do: 'click', i: outp.i, why: String(outp.why || '').slice(0, 200) });
  if (outp.do === 'wait_user') return json(req, { do: 'wait_user', reason_bn: String(outp.reason_bn || '').slice(0, 300) });
  return json(req, { do: 'unknown' });
}

/* /act for other government sites (홈택스, TOPIK, HiKorea sign-up …). Same privacy: only button texts and field
   labels arrive here. The AI names WHICH value goes in a field (a key), the phone puts the real value in itself. */
async function actAny(req, env, p, o) {
  const links = o.links.slice(0, 150).map(l => `${l.i}: [${String(l.tag).slice(0, 8)}] ${String(l.t).slice(0, 80)}`).join('\n');
  const inputs = (o.inputs || []).slice(0, 60).map(x => `${x.i}: ${x.tag}/${x.type} "${String(x.label).slice(0, 60)}"${x.options ? ' options=' + x.options.slice(0, 15).join('|') : ''}${'checked' in x ? ' checked=' + x.checked : ''}${'filled' in x ? ' filled=' + x.filled : ''}`).join('\n');
  const mode = p.mode === 'signup' ? 'signup' : 'fetch';
  const text = `You guide a phone app that operates a Korean government website for a foreign worker. The page is hidden from the person; you choose the next action.
SITE: ${String(o.host || p.site).slice(0, 60)}
GOAL: ${String(p.goal || '').slice(0, 500)}
Steps already taken: ${(p.history || []).slice(-10).map(String).join(' > ').slice(0, 800) || 'none'}
Page path: ${String(o.path || '').slice(0, 120)} · Title: ${String(o.title || '').slice(0, 120)}
Headings: ${(o.headings || []).slice(0, 15).map(String).join(' | ').slice(0, 500)}
Page text (start): ${String(o.text || '').slice(0, 600)}
Clickable items (index: [tag] text):
${links}
Form fields (index: tag/type "label"):
${inputs || '(none)'}
Password field on page: ${o.hasPassword ? 'yes' : 'no'}

Choose ONE next action toward the GOAL. Reply with JSON only, one of:
{"do":"click","i":<clickable index>,"why":"..."}
{"do":"choose","f":<field index>,"value":"<option text, or anything for radio/checkbox>","why":"..."}
{"do":"text","f":<field index>,"key":"name|dob|dob6|mob|email|id|purpose|arc|arc6|arc7","why":"..."}   (the phone fills the real value; arc = 13-digit registration number, arc6/arc7 = its two parts)
{"do":"wait_user","reason_bn":"<simple Bengali>"}
{"do":"done"}
{"do":"unknown"}
Rules:
- Logging in: prefer 간편인증 (simple authentication). The person chooses the identity app and the app fills the identity form itself, so never pick an identity app and never press 인증 요청 yourself. The app shows SMS codes and picture codes to the person.
- reason_bn must be short, correct Bengali (no spaces before vowel signs).
- When the person must approve on their phone (Kakao/PASS push), answer wait_user and say so in Bengali.
${mode === 'fetch' ? '- This is a free certificate. You MAY click 신청/신청하기/발급/조회/출력/인쇄/PDF/열람 for it. When the certificate itself is shown or the print/PDF button for it was already clicked, answer done.' : '- This is creating a new HiKorea member ID for a registered foreigner (등록외국인). Click 회원가입, choose 등록외국인, tick required 동의 boxes, use 중복확인. Put the ID with key "id". The app fills passwords itself. For the FINAL join/finish button add "final":true. When the page says membership is complete (회원가입 완료), answer done.'}
- Never click payment, logout, delete/withdrawal, or links to unrelated websites. Do not repeat an action that already failed twice.`;
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + env.OPENROUTER_API_KEY, 'Content-Type': 'application/json', 'HTTP-Referer': 'https://sohelshaji-cloud.github.io/visa/', 'X-Title': 'Labonno Visa Helper' },
    body: JSON.stringify({ model: env.ACT_MODEL || env.MODEL || DEFAULT_MODEL, temperature: 0, max_tokens: 300, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: text }] })
  });
  if (!r.ok) return json(req, { error: 'AI server error ' + r.status }, 502);
  const j = await r.json();
  const a = parseJson(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || {};
  const nf = (o.inputs || []).length, nl = o.links.length;
  if (typeof a.i === 'string' && /^\d+$/.test(a.i)) a.i = +a.i;
  if (typeof a.f === 'string' && /^\d+$/.test(a.f)) a.f = +a.f;
  if (!a.do && Number.isInteger(a.i)) a.do = 'click';
  if (a.do === 'click' && Number.isInteger(a.i) && a.i >= 0 && a.i < nl) return json(req, { do: 'click', i: a.i, final: !!a.final, why: String(a.why || '').slice(0, 200) });
  if (a.do === 'choose' && Number.isInteger(a.f) && a.f >= 0 && a.f < nf) return json(req, { do: 'choose', f: a.f, value: String(a.value || '').slice(0, 40), why: String(a.why || '').slice(0, 200) });
  if (a.do === 'text' && Number.isInteger(a.f) && a.f >= 0 && a.f < nf && /^(name|dob|dob6|mob|email|id|purpose|arc|arc6|arc7)$/.test(a.key)) return json(req, { do: 'text', f: a.f, key: a.key, why: String(a.why || '').slice(0, 200) });
  if (a.do === 'wait_user') return json(req, { do: 'wait_user', reason_bn: String(a.reason_bn || '').slice(0, 300) });
  if (a.do === 'done') return json(req, { do: 'done' });
  return json(req, { do: 'unknown' });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    if (url.pathname === '/' || url.pathname === '/health') return json(req, { ok: true, version: 4, service: 'labonno-visa-ai', model: env.MODEL || DEFAULT_MODEL, key: !!env.OPENROUTER_API_KEY });
    if (req.headers.get('X-App-Key') !== (env.APP_KEY || 'labonno-visa-v1')) return json(req, { error: 'not allowed' }, 403);
    if (!env.OPENROUTER_API_KEY) return json(req, { error: 'OPENROUTER_API_KEY is not set' }, 500);
    if (req.method === 'POST' && url.pathname === '/check') return check(req, env);
    if (req.method === 'POST' && url.pathname === '/act') return act(req, env);
    return json(req, { error: 'not found' }, 404);
  }
};
