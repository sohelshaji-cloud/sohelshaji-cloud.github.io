import sys
from playwright.sync_api import sync_playwright
URL=sys.argv[1]; AI=sys.argv[2] if len(sys.argv)>2 else ''
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(viewport={'width':360,'height':780},user_agent='Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36');pg=ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('dialog',lambda d:d.accept())
    pg.goto(URL);pg.evaluate("indexedDB.deleteDatabase('visa-vault');localStorage.clear()"+(f";localStorage.setItem('visa_ai_url','{AI}')" if AI else ''));pg.reload(wait_until='networkidle')
    pg.click('#expBtn');pg.wait_for_timeout(500)
    for i,fn in [(0,'arc_fake.jpg'),(1,'arc_back_fake.jpg'),(2,'passport_fake.jpg')]:
        pg.set_input_files(f'input[data-slot="{i}"]',fn);pg.wait_for_timeout(900)
    pg.click('#eRead');pg.wait_for_function("/✓|⚠|যোগাযোগ/.test(document.getElementById('eSt').textContent)",timeout=90000)
    print('status:',pg.text_content('#eSt'))
    print(pg.inner_text('#view')[:900])
    pg.screenshot(path='vc.png',full_page=True)
    print('found:',pg.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('visa_e74_v1')).ai,(k,v)=>k==='problems'||k==='summary'?undefined:v)"))
    print('errs',errs);b.close()
