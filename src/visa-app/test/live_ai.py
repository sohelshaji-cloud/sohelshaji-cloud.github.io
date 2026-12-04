from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':390,'height':844});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('dialog',lambda d:d.accept())
    pg.goto('https://sohelshaji-cloud.github.io/visa/');pg.evaluate("localStorage.clear();localStorage.setItem('visa_e74_v1',JSON.stringify({st:2,maxSt:7,ans:{ind:'m'},pts:{},docs:{},f:{sur:'RAHMAN',giv:'MD KARIM'},ver:{}}))")
    pg.reload(wait_until='networkidle')
    pg.set_input_files('input[data-add="pass"][multiple]','passport_fake.jpg'); pg.wait_for_timeout(800)
    pg.click('[data-ai="pass"]'); pg.wait_for_function("document.querySelector('[data-st=\"pass\"]').textContent.includes('AI')||document.querySelector('[data-air=\"pass\"]').textContent.includes('গেল না')",timeout=60000)
    print(pg.text_content('[data-st="pass"]'),'|',pg.text_content('[data-air="pass"]'));print('errs',errs);b.close()
