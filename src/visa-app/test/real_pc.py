import json,re
from playwright.sync_api import sync_playwright
P=open('/home/claude/visaapp/android/app/src/main/assets/hk/pilot.js').read()
UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
def outline(pg): return json.loads(pg.evaluate('(src)=>{window.__PILOT_IN={state:{},cmd:{type:"outline"}};window.__PILOT_CFG={};return eval(src)}',P))['outline']
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(user_agent=UA,viewport={'width':1280,'height':900});pg=ctx.new_page()
    pg.goto('https://www.hikorea.go.kr/Main.pt',timeout=45000);pg.wait_for_timeout(3500)
    o=outline(pg);print('==',pg.url,o['title'],len(o['links']))
    L=[l['t'] for l in o['links']]
    print([t for t in L if re.search('민원|체류|로그인|메뉴',t)][:60])
    # find href of 전자민원 items
    hrefs=pg.evaluate("[...document.querySelectorAll('a')].filter(a=>/전자\\s*민원|체류자격\\s*변경/.test(a.innerText)).map(a=>[a.innerText.trim().slice(0,30),a.getAttribute('href'),a.getAttribute('onclick'),a.getBoundingClientRect().width>1])")
    for h in hrefs[:30]: print(h)
    b.close()
