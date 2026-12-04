import json,re
from playwright.sync_api import sync_playwright
P=open('/home/claude/visaapp/android/app/src/main/assets/hk/pilot.js').read()
UA='Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
def outline(pg): return json.loads(pg.evaluate('(src)=>{window.__PILOT_IN={state:{},cmd:{type:"outline"}};window.__PILOT_CFG={};return eval(src)}',P))['outline']
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(user_agent=UA,viewport={'width':390,'height':844},is_mobile=True,has_touch=True);pg=ctx.new_page()
    pg.goto('https://www.hikorea.go.kr/mobile/mMain.pt',timeout=45000);pg.wait_for_timeout(3000)
    pg.get_by_text('전체 메뉴').first.click();pg.wait_for_timeout(1500)
    o=outline(pg);print('== after 전체 메뉴',pg.url);print([l['t'] for l in o['links']][:80])
    pg.goto('https://www.hikorea.go.kr/mobile/mMain.pt');pg.wait_for_timeout(2500)
    pg.get_by_text('민원신청').first.click();pg.wait_for_timeout(3000)
    o=outline(pg);print('== after 민원신청',pg.url,o['title']);print('headings',o['headings']);print([l['t'] for l in o['links']][:80])
    b.close()
