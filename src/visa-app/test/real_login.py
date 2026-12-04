import json
from playwright.sync_api import sync_playwright
UA='Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(user_agent=UA,viewport={'width':390,'height':844},is_mobile=True,has_touch=True);pg=ctx.new_page()
    pg.goto('https://www.hikorea.go.kr/mobile/mLoginR.pt',timeout=45000);pg.wait_for_timeout(3000)
    info=pg.evaluate("""()=>[...document.querySelectorAll('input,button,a')].map(e=>{const r=e.getBoundingClientRect();return [e.tagName,e.type||'',e.name||'',e.id||'',(e.innerText||e.value||e.placeholder||'').trim().slice(0,40),r.width>1&&r.height>1&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden']}).filter(x=>x[5]||x[1]==='password'||/id|pw|pass/i.test(x[2]+x[3]))""")
    for i in info: print(i)
    t=pg.evaluate("document.body.innerText");print('---text---');print(t[:1500])
    pg.screenshot(path='real_login.png',full_page=True)
    b.close()
