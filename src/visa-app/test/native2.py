from playwright.sync_api import sync_playwright
MOCK="""
window.__calls=[];let saved=null;
const H={open:async a=>{__calls.push('open:'+JSON.stringify({auto:a.auto,aiUrl:a.aiUrl,flow:a.flow,sur:a.data.sur}))},
 loginStatus:async()=>saved?{has:true,hint:'so***1'}:{has:false},saveLogin:async a=>{__calls.push('saveLogin:'+a.id+':'+(a.pw?'***':''));saved=a;return {has:true}},clearLogin:async()=>{saved=null}};
const rec=n=>new Proxy({},{get:(t,m)=>async(a)=>{__calls.push(n+'.'+m);if(m==='requestPermissions')return {display:'granted'};return {}}});
window.Capacitor={isNativePlatform:()=>true,Plugins:{HiKorea:H,Browser:rec('Browser'),Filesystem:rec('Filesystem'),Share:rec('Share'),LocalNotifications:rec('LocalNotifications'),App:rec('App')}};
"""
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':390,'height':844});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('dialog',lambda d:d.accept());pg.add_init_script(MOCK)
    pg.goto('http://localhost:8766/');pg.evaluate("localStorage.setItem('visa_e74_v1',JSON.stringify({st:6,maxSt:7,ans:{ind:'m'},pts:{},docs:{},f:{sur:'RAHMAN'},ver:{0:1,1:1,2:1,3:1}}))");pg.reload(wait_until='networkidle')
    pg.fill('#lgId','sohel01');pg.fill('#lgPw','secret');pg.click('#lgSave');pg.wait_for_timeout(400)
    print('after save:',pg.text_content('#loginBox')[:60])
    pg.click('#autoGo');pg.wait_for_timeout(300)
    pg.screenshot(path='auto6.png',full_page=True)
    for c in pg.evaluate('__calls'): print(' ',c)
    print('pw in localStorage?', 'secret' in pg.evaluate('JSON.stringify(localStorage)'));print('errs',errs);b.close()
