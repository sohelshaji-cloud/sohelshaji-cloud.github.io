import json,re
from playwright.sync_api import sync_playwright
P=open('/home/claude/visaapp/android/app/src/main/assets/hk/pilot.js').read()
NAV=['체류자격\\s*변경\\s*허가','전자\\s*민원','민원\\s*신청']
UA={'mobile':'Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36','pc':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'}
with sync_playwright() as p:
    b=p.chromium.launch()
    for k,ua in UA.items():
        ctx=b.new_context(user_agent=ua,viewport={'width':390,'height':844} if k=='mobile' else {'width':1280,'height':900},is_mobile=(k=='mobile'))
        pg=ctx.new_page()
        try:
            pg.goto('https://www.hikorea.go.kr',timeout=45000,wait_until='domcontentloaded');pg.wait_for_timeout(4000)
        except Exception as e: print(k,'load fail',str(e)[:100]);continue
        o=json.loads(pg.evaluate('(src)=>{window.__PILOT_IN={state:{},cmd:{type:"outline"}};window.__PILOT_CFG={};return eval(src)}',P))['outline']
        print('==',k,pg.url,'| title:',o['title'],'| links:',len(o['links']))
        for n in NAV:
            hits=[l['t'] for l in o['links'] if re.search(n,l['t'])]
            print('  nav',n,'->',hits[:5])
        menu=[l['t'] for l in o['links'] if re.search(r'메뉴|menu|로그인',l['t'],re.I)]
        print('  menu/login:',menu[:8])
        print('  sample:',[l['t'] for l in o['links']][:30])
        ctx.close()
    b.close()
