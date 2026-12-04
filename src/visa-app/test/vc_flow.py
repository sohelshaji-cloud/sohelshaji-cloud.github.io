from playwright.sync_api import sync_playwright
MOCK="""window.__calls=[];const rec=n=>new Proxy({},{get:(t,m)=>async(a)=>{__calls.push(n+'.'+m);if(m==='requestPermissions')return {display:'granted'};return {}}});
window.Capacitor={isNativePlatform:()=>true,Plugins:{HiKorea:{visaCheck:async a=>{__calls.push('visaCheck:'+JSON.stringify(a.data));return {ok:true,date:'2027-02-20'}},loginStatus:async()=>({has:false})},Browser:rec('Browser'),Filesystem:rec('Filesystem'),Share:rec('Share'),LocalNotifications:rec('LocalNotifications'),App:rec('App')}};"""
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':360,'height':780});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('dialog',lambda d:d.accept());pg.add_init_script(MOCK)
    pg.goto('http://localhost:8765/');pg.evaluate("indexedDB.deleteDatabase('visa-vault');localStorage.clear()");pg.reload(wait_until='networkidle')
    pg.click('#expBtn');pg.wait_for_timeout(400)
    print('button disabled before photo:',pg.is_disabled('#vcGo'))
    pg.locator('#vcCard').screenshot(path='vccard.png')
    pg.set_input_files('#vcPhoto','passport_fake.jpg')
    pg.wait_for_function("document.getElementById('vcRes')",timeout=180000)
    print(pg.evaluate('__calls'));print(pg.inner_text('#vcRes')[:120].replace('\n',' | '))
    print('errs',errs);b.close()
