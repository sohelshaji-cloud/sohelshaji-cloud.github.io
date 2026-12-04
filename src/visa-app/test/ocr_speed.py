import time,base64,json
from playwright.sync_api import sync_playwright
OLD="""async(b64)=>{const blob=await (await fetch(b64)).blob();const file=new File([blob],'p.jpg',{type:'image/jpeg'});const t0=performance.now();
 await new Promise((r,j)=>{if(window.Tesseract)return r();const s=document.createElement('script');s.src='lib/tess/tesseract.min.js';s.onload=r;document.head.appendChild(s)});
 const base=new URL('lib/tess/',location.href).href;const w=await Tesseract.createWorker('eng',1,{workerPath:base+'worker.min.js',corePath:base+'core',langPath:base+'lang',gzip:true,cacheMethod:'none'});
 const im=await new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=URL.createObjectURL(file)});const sc=Math.min(1,2000/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=im.width*sc;c.height=im.height*sc;const x=c.getContext('2d');x.filter='grayscale(1) contrast(1.4)';x.drawImage(im,0,0,c.width,c.height);
 await w.setParameters({tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<'});const {data}=await w.recognize(c);await w.terminate();return Math.round(performance.now()-t0)}"""
NEW="""async(b64)=>{const blob=await (await fetch(b64)).blob();const file=new File([blob],'p.jpg',{type:'image/jpeg'});const t0=performance.now();const r=await window.__ocrTest(file);return [Math.round(performance.now()-t0),r&&r.pno,r&&r.dob,r&&r.ok]}"""
with sync_playwright() as p:
    b=p.chromium.launch()
    for fn in ['passport_fake.jpg','passport_phone.jpg']:
        d='data:image/jpeg;base64,'+base64.b64encode(open(fn,'rb').read()).decode()
        pg=b.new_page();pg.goto('http://localhost:8080/');pg.wait_for_timeout(300)
        print(fn,'OLD ms:',pg.evaluate(OLD,d));pg.close()
        pg=b.new_page();pg.goto('http://localhost:8080/');pg.wait_for_timeout(300)
        print(fn,'NEW 1st (cold) :',pg.evaluate(NEW,d))
        print(fn,'NEW 2nd (warm) :',pg.evaluate(NEW,d));pg.close()
    b.close()
