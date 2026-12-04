from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':390,'height':844});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('dialog',lambda d:d.accept())
    pg.goto('http://localhost:8765/');pg.evaluate("localStorage.setItem('visa_ai_url','http://localhost:8787');localStorage.setItem('visa_e74_v1',JSON.stringify({st:2,maxSt:7,ans:{ind:'m'},pts:{},docs:{},f:{sur:'RAHMAN',giv:'MD KARIM'},ver:{}}))")
    pg.reload(wait_until='networkidle')
    pg.set_input_files('input[data-add="pass"][multiple]','passport_fake.jpg'); pg.wait_for_timeout(800)
    pg.set_input_files('input[data-add="contract"][multiple]','out.pdf'); pg.wait_for_timeout(800)
    print('count:',pg.text_content('#dcount'),'| pass:',pg.text_content('[data-st="pass"]'),'| contract:',pg.text_content('[data-st="contract"]'))
    pg.click('[data-ai="pass"]'); pg.wait_for_function("document.querySelector('[data-st=\"pass\"]').textContent.includes('AI')",timeout=20000)
    pg.click('[data-ai="contract"]'); pg.wait_for_function("document.querySelector('[data-st=\"contract\"]').textContent.includes('AI')",timeout=20000)
    print('pass:',pg.text_content('[data-st="pass"]'),pg.text_content('[data-air="pass"]'))
    print('contract:',pg.text_content('[data-st="contract"]'),pg.text_content('[data-air="contract"]'))
    pg.screenshot(path='bag.png',full_page=True)
    pg.click('[data-th="pass"] button'); pg.wait_for_timeout(500); print('after delete pass:',pg.text_content('[data-st="pass"]'))
    pg.evaluate("(()=>{const s=JSON.parse(localStorage.getItem('visa_e74_v1'));s.st=5;localStorage.setItem('visa_e74_v1',JSON.stringify(s))})()");pg.reload(wait_until='networkidle')
    print(pg.text_content('pre.msg'))
    pg.screenshot(path='boss.png',full_page=True)
    print('errs',errs);b.close()
