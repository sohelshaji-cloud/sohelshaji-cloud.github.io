import base64,json
from playwright.sync_api import sync_playwright
JS="""async([b64,W,from,psm,thr])=>{const blob=await (await fetch(b64)).blob();
 const im=await new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=URL.createObjectURL(blob)});
 const sc=W/im.width,H=Math.round(im.height*sc),y0=Math.round(H*from);const c=document.createElement('canvas');c.width=W;c.height=H-y0;const x=c.getContext('2d');x.filter='grayscale(1) contrast(1.6)';x.drawImage(im,0,-y0,W,H);
 if(thr){const d=x.getImageData(0,0,c.width,c.height),a=d.data;let s=0;for(let i=0;i<a.length;i+=4)s+=a[i];const m=s/(a.length/4)*0.75;for(let i=0;i<a.length;i+=4){const v=a[i]<m?0:255;a[i]=a[i+1]=a[i+2]=v}x.putImageData(d,0,0)}
 const t0=performance.now();const [t,r]=await window.__ocrRaw(c,psm);return [Math.round(performance.now()-t0),r&&r.dob,r&&r.ok]}"""
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page();pg.goto('http://localhost:8765/');pg.wait_for_timeout(300)
    d0='data:image/jpeg;base64,'+base64.b64encode(open('passport_phone.jpg','rb').read()).decode()
    pg.evaluate("window.__ocrRaw(document.createElement('canvas'),'6')")
    for W in [1400,1800,2200]:
        for thr in [0,1]:
            print('W',W,'thr',thr, pg.evaluate(JS,[d0,W,0.55,'6',thr]))
    d1='data:image/jpeg;base64,'+base64.b64encode(open('passport_fake.jpg','rb').read()).decode()
    for W in [1400,1800]:
        print('fake W',W, pg.evaluate(JS,[d1,W,0.55,'6',0]))
    b.close()
