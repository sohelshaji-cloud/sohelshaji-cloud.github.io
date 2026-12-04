from playwright.sync_api import sync_playwright
MOCK="""
window.__calls=[];const rec=(n)=>new Proxy({}, {get:(t,m)=>async(a)=>{window.__calls.push(n+'.'+m+':'+JSON.stringify(a||{}).slice(0,80));if(m==='writeFile')return {uri:'file:///cache/'+a.path};if(m==='requestPermissions')return {display:'granted'};return {}}});
window.Capacitor={isNativePlatform:()=>true,Plugins:{Browser:rec('Browser'),Filesystem:rec('Filesystem'),Share:rec('Share'),LocalNotifications:rec('LocalNotifications'),App:rec('App'),HiKorea:rec('HiKorea')}};
"""
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.add_init_script(MOCK)
    pg.goto('http://localhost:8766/',wait_until='networkidle')
    pg.evaluate("""localStorage.setItem('visa_e74_v1',JSON.stringify({st:4,maxSt:7,ans:{ind:'m'},pts:{},docs:{},ver:{0:1,1:1,2:1,3:1},f:{sur:'RAHMAN',giv:'MD KARIM',sex:'M',dob:'1995-03-12',nat:'BANGLADESH',arc:'950312-5123456',pno:'A01234567',piss:'2021-05-21',pexp:'2031-05-20',addr:'충청남도 청양군',mob:'010-1234-5678',comp:'청양식품',inc:'2800'}}))""")
    pg.reload(wait_until='networkidle')
    pg.click('#mkpdf'); pg.wait_for_function("/PDF/.test(document.getElementById('pdfst').textContent)",timeout=60000); print(pg.text_content('#pdfst'))
    pg.click('#nx'); pg.click('#shm'); pg.click('#nx'); pg.click('#hk'); pg.click('#later'); pg.click('#nx'); pg.click('#rm2')
    pg.click('#menuBtn'); print('apk link shown in app?', pg.locator('a[href="app/VisaSohayok.apk"]').count())
    pg.wait_for_timeout(500)
    for c in pg.evaluate('window.__calls'): print(' ',c)
    print('errs',errs); b.close()
