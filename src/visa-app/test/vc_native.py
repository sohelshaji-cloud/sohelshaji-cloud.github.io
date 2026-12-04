from playwright.sync_api import sync_playwright
import json
MOCK="""window.__calls=[];const rec=n=>new Proxy({},{get:(t,m)=>async(a)=>{__calls.push(n+'.'+m);if(m==='requestPermissions')return {display:'granted'};return {}}});
window.Capacitor={isNativePlatform:()=>true,Plugins:{HiKorea:{visaCheck:async a=>{__calls.push('visaCheck:'+JSON.stringify(a.data));return {ok:true,date:'2027-02-20',excerpt:'체류만료일 2027.02.20'}},loginStatus:async()=>({has:false})},Browser:rec('Browser'),Filesystem:rec('Filesystem'),Share:rec('Share'),LocalNotifications:rec('LocalNotifications'),App:rec('App')}};"""
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':360,'height':780});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('dialog',lambda d:d.accept());pg.add_init_script(MOCK)
    pg.goto('http://localhost:8765/');pg.evaluate("localStorage.clear();localStorage.setItem('visa_e74_v1',JSON.stringify({st:0,maxSt:0,ans:{},pts:{},docs:{},f:{pno:'A01234567',dob:'1993-10-02',nat:'BANGLADESH'},ver:{}}))");pg.reload(wait_until='networkidle')
    pg.click('#expBtn');pg.wait_for_timeout(400);pg.click('#vcGo');pg.wait_for_timeout(800)
    print(pg.text_content('#vcSt'));print(pg.inner_text('#vcRes')[:300])
    print(pg.evaluate('__calls'))
    pg.locator('#vcRes').screenshot(path='vcres.png')
    print('errs',errs);b.close()
# vc.js result parsing on mock result pages
V=open('/home/claude/visaapp/android/app/src/main/assets/hk/vc.js').read()
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page()
    for html in ['<h3>체류만료일 조회</h3><table><tr><th>성명</th><td>RAHMAN</td></tr><tr><th>체류만료일</th><td>2027.02.20</td></tr></table>',
                 '<h3>조회 결과</h3><table><tr><th>여권번호</th><th>국적</th><th>체류만료일</th></tr><tr><td>A01234567</td><td>방글라데시</td><td>2027-02-20</td></tr></table>',
                 '<p>입력하신 정보와 일치하는 정보가 없습니다.</p>']:
        pg.set_content(html);print(pg.evaluate('([d,src])=>{window.__HK_DATA=d;return eval(src)}',[{'dob':'1993-10-02'},V]))
    b.close()
