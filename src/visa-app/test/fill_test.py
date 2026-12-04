import json
from playwright.sync_api import sync_playwright
D={'sur':'RAHMAN','giv':'MD KARIM','sex':'M','dob':'1995-03-12','nat':'BANGLADESH','arc':'950312-5123456','pno':'A01234567','piss':'2021-05-21','pexp':'2031-05-20','addr':'충청남도 청양군 비봉면 용천신원로 29','mob':'010-1234-5678','email':'karim@gmail.com','comp':'청양식품','bizno':'123-45-67890','ctel':'041-940-1234','inc':'2800','job':'생산직'}
js=open('/home/claude/visaapp/android/app/src/main/assets/hk/fill.js').read()
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page();pg.goto('file:///home/claude/visaapp/test/mock/hk.html')
    r=pg.evaluate('(d)=>{window.__HK_DATA=d;return eval('+json.dumps(js)+')}',D)
    print(r)
    vals=pg.evaluate("Object.fromEntries([...document.querySelectorAll('input,select')].map(e=>[e.name,e.type==='radio'?(e.checked?e.value:''):e.value]).filter(x=>x[1]))")
    print(vals)
    b.close()
