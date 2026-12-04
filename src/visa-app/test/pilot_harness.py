"""Emulates the Android HiKorea screen: runs pilot.js on each page, does what the app would do,
and plays the applicant for the steps only a person may do (OTP, payment, review 'yes')."""
import json, sys, time, urllib.request
from playwright.sync_api import sync_playwright
A='/home/claude/visaapp/android/app/src/main/assets/hk/'
PILOT=open(A+'pilot.js').read(); FILL=open(A+'fill.js').read()
D={'sur':'RAHMAN','giv':'MD KARIM','sex':'M','dob':'1995-03-12','nat':'BANGLADESH','arc':'950312-5123456','pno':'A01234567','piss':'2021-05-21','pexp':'2031-05-20','addr':'충청남도 청양군','mob':'010-1234-5678','email':'karim@gmail.com','comp':'청양식품','bizno':'123-45-67890','ctel':'041-940-1234','inc':'2800','job':'생산직'}
CFG={'hasCreds':True,'nav':['체류자격\\s*변경\\s*허가','전자\\s*민원','민원\\s*신청']}
def run(start, pw='Pw!2345', ai_url='http://localhost:8787', user_ok=True, max_loops=60):
    log=[]; state={}
    with sync_playwright() as p:
        b=p.chromium.launch(); pg=b.new_page(); pg.on('dialog',lambda d:d.dismiss())
        pg.goto(start); history=[]
        for loop in range(max_loops):
            pg.wait_for_timeout(250)
            def pilot(cmd):
                return json.loads(pg.evaluate('([s,c,cfg,d,src])=>{window.__PILOT_IN={state:s,cmd:c};window.__PILOT_CFG=cfg;window.__HK_DATA=d;return eval(src)}',[state,cmd,CFG,D,PILOT]))
            r=pilot('step'); state=r['state']; t=r['type']
            log.append((pg.url.split('/')[-1],t,r.get('msg_bn','')[:60]))
            if t=='need_login':
                r=pilot({'type':'login','id':'sohel01','pw':pw}); state=r['state']; history.append('login')
            elif t=='run_fill':
                res=json.loads(pg.evaluate('([d,src])=>{window.__HK_DATA=d;return eval(src)}',[D,FILL])); log.append(('','fill',str(res)[:120]))
            elif t in ('clicked','acted','wait','noop'):
                history.append(r.get('msg_bn','')[:30])
            elif t=='need_ai':
                o=pilot({'type':'outline'})['outline']
                req=urllib.request.Request(ai_url+'/act',data=json.dumps({'goal':'Open the 체류자격 변경허가 e-civil form','history':history,'outline':o}).encode(),headers={'Content-Type':'application/json','X-App-Key':'labonno-visa-v1','User-Agent':'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile'})
                a=json.load(urllib.request.urlopen(req,timeout=60)); log.append(('','ai',str(a)[:120]))
                r=pilot({'type':'ai','action':a}); state=r['state']; log.append(('','ai-result',r['type']+' '+r.get('msg_bn','')[:60]))
                if r['type'] in ('stop','wait_user'): break
            elif t=='attach_hint':
                for i,inp in enumerate(pg.query_selector_all('input[type=file]')): inp.set_input_files('/home/claude/visaapp/test/out.pdf')
                log.append(('','user','attached files')); state.setdefault('ack',{})[r['ack']]=True
            elif t=='wait_user':
                if r.get('badLogin') or not user_ok: break
                u=pg.url
                if 'verify' in u: pg.click('#vb'); pg.fill('#otp','123456'); pg.click('text=확인'); log.append(('','user','did OTP'))
                elif 'pay' in u: pg.click('text=카드 결제'); log.append(('','user','paid'))
                elif r.get('ack'): log.append(('','user','did it: '+r['ack'])); state.setdefault('ack',{})[r['ack']]=True
                else: break
            elif t=='review':
                log.append(('','user','reviewed: yes')); r=pilot({'type':'submit'}); state=r['state']
            elif t in ('done','stop'): break
        log.append(('final',pg.url.split('/')[-1],''))
        vals=pg.evaluate("Object.fromEntries([...document.querySelectorAll('input,select')].filter(e=>e.value&&e.type!=='file').map(e=>[e.name||e.id,e.value]))")
        b.close()
    return log
if __name__=='__main__':
    for row in run(sys.argv[1], *(sys.argv[2:3] or [])): print(row)
