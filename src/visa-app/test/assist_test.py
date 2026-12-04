import json,base64
from playwright.sync_api import sync_playwright
AS=open('/home/claude/visaapp/android/app/src/main/assets/hk/assist.js').read()
D={'sur':'RAHMAN','giv':'MD KARIM','dob':'1995-03-12','mob':'010-1234-5678','sex':'M'}
def A(pg,cmd,**kw):
    a=dict(cmd=cmd,**kw);return json.loads(pg.evaluate('([a,d,src])=>{window.__AS=a;window.__HK_DATA=d;return eval(src)}',[a,D,AS]))
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(viewport={'width':400,'height':700});pg=ctx.new_page();pg.on('dialog',lambda d:(print('ALERT',d.message),d.dismiss()))
    pg.goto('http://localhost:8790/login.html');pg.evaluate("sessionStorage.setItem('hk_login','1')")
    # captcha on form page
    pg.goto('http://localhost:8790/form.html');pg.wait_for_timeout(300)
    r=A(pg,'captcha');print('captcha img:',r.get('ok'),r.get('len'),len(r.get('img','')))
    if r.get('ok'): open('cap_got.png','wb').write(base64.b64decode(r['img'].split(',')[1]))
    print('set_captcha:',A(pg,'set_captcha',value='4719'),pg.input_value('[name=cap]'))
    # verify page -> popup auth
    pg.goto('http://localhost:8790/verify.html');pg.wait_for_timeout(300)
    print('kind verify page:',A(pg,'page_kind'))
    with ctx.expect_page() as pop: print('click_verify:',A(pg,'click_verify'))
    au=pop.value;au.wait_for_load_state();au.on('dialog',lambda d:(print('POP ALERT',d.message),d.dismiss()))
    print('kind popup:',A(au,'page_kind'))
    f=A(au,'id_fill');print('id_fill:',f)
    print('carrier:',A(au,'set_carrier',value='KT'))
    print('otp_state:',A(au,'otp_state'))
    print('otp_request:',A(au,'otp_request'))
    print('otp_state2:',A(au,'otp_state'))
    print('values:',au.evaluate("({nm:nm.value,bd:bd.value,ph:ph.value,ag:ag.checked,tel:(document.querySelector('[name=tel]:checked')||{}).value,fg:(document.querySelector('[name=fg]:checked')||{}).value})"))
    print('set_otp:',A(au,'set_otp',value='123456'))
    pg.wait_for_timeout(800);print('main page now:',pg.url.split('/')[-1])
    # attach without showing page
    pg.goto('http://localhost:8790/attach.html');pg.wait_for_timeout(300)
    items=A(pg,'attach_list')['items'];print('attach list:',[(i['label'][:20],i['has']) for i in items])
    for i,it in enumerate(items):
        print(' arm',i,A(pg,'attach_arm',i=i)['label'][:20])
        with pg.expect_file_chooser(timeout=3000) as fc: pg.mouse.click(200,350)
        fc.value.set_files('out.pdf'); A(pg,'attach_reset')
    print('attached:',pg.evaluate("[...document.querySelectorAll('input[type=file]')].map(i=>i.files.length)"))
    b.close()
