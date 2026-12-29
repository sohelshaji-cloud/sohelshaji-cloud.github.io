/* সুস্থ শরীর: ৩D জিম আর কোচ রাফি (কোডে গড়া, বিনা খরচে) */
import * as THREE from 'three';
import {OrbitControls} from './lib/OrbitControls.js';

const D=Math.PI/180;
const L={th:0.44,sh:0.43,ua:0.29,fa:0.27};
const STAND=[0,0.955],ANK=[0,0.055];

/* ---------- প্রতিটা ব্যায়ামের ভঙ্গি (মিটারে: [সামনে, ওপরে]) ---------- */
const P=(o)=>Object.assign({hip:STAND,t:2,an:ANK,an2:null,fp:0,fp2:null,hand:[0.06,0.9],hand2:null},o);
const A={
 sq:{props:['chair'],cam:'side',loop:1,frames:[
  {p:P({}),d:900,c:'সোজা দাঁড়ান, পা কাঁধ বরাবর',s:'সোজা দাঁড়ান'},
  {p:P({hand:[0.58,1.42]}),d:800,c:'দুই হাত সামনে সোজা',s:'হাত সামনে'},
  {p:P({hip:[-0.30,0.62],t:38,hand:[0.55,1.05]}),d:2600,c:'৩ গুনে ধীরে বসুন, পিঠ সোজা',s:'এক, দুই, তিন, বসুন'},
  {p:P({hip:[-0.30,0.62],t:38,hand:[0.55,1.05]}),d:500,c:'চেয়ার ছুঁয়ে থামুন',s:'থামুন'},
  {p:P({hand:[0.58,1.42]}),d:1500,c:'গোড়ালিতে চাপ দিয়ে উঠুন, শ্বাস ছাড়ুন',s:'উঠুন'}]},
 pu:{props:['wall'],wall:0.95,cam:'wall',loop:0,frames:[
  {p:P({hip:[0.25,0.92],t:17,hand:[0.92,1.42]}),d:900,c:'হাত দেয়ালে, শরীর মাথা থেকে পা সোজা',s:'হাত দেয়ালে'},
  {p:P({hip:[0.36,0.86],t:25,hand:[0.92,1.42]}),d:2000,c:'কনুই ভাঁজ করে ধীরে দেয়ালের দিকে নামুন',s:'ধীরে নামুন'},
  {p:P({hip:[0.36,0.86],t:25,hand:[0.92,1.42]}),d:300,c:'থামুন',s:'থামুন'},
  {p:P({hip:[0.25,0.92],t:17,hand:[0.92,1.42]}),d:1400,c:'ঠেলে ফিরে আসুন, কোমর ঝুলবে না',s:'ঠেলে উঠুন'}]},
 rw:{props:['dumb'],cam:'side',loop:0,frames:[
  {p:P({hip:[-0.14,0.86],t:58,hand:[0.30,0.63]}),d:900,c:'হাঁটু একটু ভাঁজ, সামনে ঝুঁকুন, পিঠ সোজা',s:'সামনে ঝুঁকুন'},
  {p:P({hip:[-0.14,0.86],t:58,hand:[0.12,0.95]}),d:1400,c:'ডাম্বেল বা বোতল পেটের দিকে টানুন',s:'টানুন'},
  {p:P({hip:[-0.14,0.86],t:58,hand:[0.12,0.95]}),d:500,c:'কাঁধের হাড় পেছনে চাপুন',s:'চাপুন'},
  {p:P({hip:[-0.14,0.86],t:58,hand:[0.30,0.63]}),d:1700,c:'ধীরে নামান',s:'ধীরে নামান'}]},
 br:{props:[],cam:'low',loop:0,frames:[
  {p:P({hip:[0,0.14],t:-94,an:[0.36,0.055],hand:[-0.05,0.04]}),d:900,c:'চিত হয়ে শুয়ে হাঁটু ভাঁজ, পায়ের পাতা মাটিতে',s:'চিত হয়ে শোন'},
  {p:P({hip:[-0.08,0.38],t:-127,an:[0.36,0.055],hand:[-0.05,0.04]}),d:1500,c:'পায়ের পাতায় চাপ দিয়ে কোমর তুলুন',s:'কোমর তুলুন'},
  {p:P({hip:[-0.08,0.38],t:-127,an:[0.36,0.055],hand:[-0.05,0.04]}),d:800,c:'ওপরে থামুন, কোমর শক্ত',s:'থামুন'},
  {p:P({hip:[0,0.14],t:-94,an:[0.36,0.055],hand:[-0.05,0.04]}),d:1700,c:'ধীরে নামান',s:'ধীরে নামান'}]},
 pr:{props:['dumb'],cam:'side',loop:0,frames:[
  {p:P({hand:[0.12,1.50]}),d:900,c:'ডাম্বেল বা বোতল কাঁধের কাছে',s:'কাঁধের কাছে'},
  {p:P({hand:[0.06,2.03]}),d:1400,c:'মাথার ওপর সোজা তুলুন',s:'ওপরে তুলুন'},
  {p:P({hand:[0.06,2.03]}),d:300,c:'থামুন',s:'থামুন'},
  {p:P({hand:[0.12,1.50]}),d:1700,c:'ধীরে নামান, পিঠ বাঁকাবেন না',s:'ধীরে নামান'}]},
 cf:{props:['wall'],wall:0.62,cam:'wall',loop:0,frames:[
  {p:P({hip:[0.02,0.955],t:3,hand:[0.55,1.30]}),d:700,c:'দেয়াল ধরে সোজা দাঁড়ান',s:'দেয়াল ধরুন'},
  {p:P({hip:[0.06,1.025],t:3,an:[0.05,0.125],fp:28,hand:[0.55,1.32]}),d:1200,c:'আঙুলে ভর দিয়ে গোড়ালি তুলুন',s:'গোড়ালি তুলুন'},
  {p:P({hip:[0.06,1.025],t:3,an:[0.05,0.125],fp:28,hand:[0.55,1.32]}),d:700,c:'১ সেকেন্ড থামুন',s:'থামুন'},
  {p:P({hip:[0.02,0.955],t:3,hand:[0.55,1.30]}),d:1400,c:'ধীরে নামান',s:'ধীরে নামান'}]},
 pl:{props:[],cam:'low',hold:true,loop:0,frames:[
  {p:P({hip:[-0.11,0.228],t:79.4,an:[-0.95,0.12],fp:80,hand:[0.62,0.05]}),d:1800,c:'কনুই কাঁধের নিচে, শরীর মাথা থেকে পা সোজা',s:'শরীর সোজা রাখুন'},
  {p:P({hip:[-0.11,0.235],t:79.4,an:[-0.95,0.12],fp:80,hand:[0.62,0.05]}),d:1800,c:'শ্বাস নিন, শ্বাস ছাড়ুন, আটকাবেন না',s:'শ্বাস নিন, শ্বাস ছাড়ুন'}]},
 warm:{props:[],cam:'front',loop:0,frames:[
  {p:P({an:[0.12,0.30],an2:ANK,hand:[-0.15,0.98],hand2:[0.25,1.05]}),d:550,c:'এক জায়গায় হাঁটুন, হাঁটু তুলুন',s:'এক জায়গায় হাঁটুন'},
  {p:P({hand:[0.05,0.95],hand2:[0.05,0.95]}),d:350,c:'এক জায়গায় হাঁটুন, হাঁটু তুলুন',s:''},
  {p:P({an2:[0.12,0.30],hand:[0.25,1.05],hand2:[-0.15,0.98]}),d:550,c:'হাত সামনে-পেছনে দোলান',s:'হাত দোলান'},
  {p:P({hand:[0.05,0.95],hand2:[0.05,0.95]}),d:350,c:'হাত সামনে-পেছনে দোলান',s:''}]}
};

/* ---------- দৃশ্য ---------- */
function woodTex(){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
  for(let i=0;i<8;i++){g.fillStyle=`hsl(${30+(i%3)*4},${34+(i%2)*6}%,${44+(i*7)%10}%)`;g.fillRect(0,i*32,256,32);
    g.strokeStyle='rgba(60,30,10,.35)';g.lineWidth=1.5;g.beginPath();g.moveTo(0,i*32);g.lineTo(256,i*32);g.stroke();
    for(let k=0;k<4;k++){g.strokeStyle='rgba(90,50,20,.08)';g.beginPath();g.moveTo(0,i*32+6+k*6);g.bezierCurveTo(85,i*32+3+k*6,170,i*32+9+k*6,256,i*32+5+k*6);g.stroke();}
    const x=(i*89)%256;g.fillStyle='rgba(60,30,10,.4)';g.fillRect(x,i*32,2,32);}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,5);t.colorSpace=THREE.SRGBColorSpace;return t;}
function signTex(){const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.fillStyle='#5eead4';g.font='bold 64px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('SUSTHO GYM',256,64);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}

function build(S){
  S.background=new THREE.Color(0x2b3a52);S.fog=new THREE.Fog(0x2b3a52,10,22);
  S.add(new THREE.HemisphereLight(0xeff6ff,0x475569,1.5));
  const sun=new THREE.DirectionalLight(0xffffff,2.2);sun.position.set(3,6,4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:1,far:15});sun.shadow.bias=-0.0005;S.add(sun);
  const fill=new THREE.DirectionalLight(0xfff7ed,1.1);fill.position.set(-1,2.5,5);S.add(fill);
  const spot=new THREE.SpotLight(0x5eead4,14,12,0.5,0.6);spot.position.set(-2.5,4,1);S.add(spot,spot.target);
  const M=(c,o)=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.7},o||{}));
  const box=(w,h,d,m,x,y,z,par)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.position.set(x,y,z);b.castShadow=b.receiveShadow=true;(par||S).add(b);return b;};
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(16,16),M(0xffffff,{map:woodTex()}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;S.add(floor);
  const mat=box(1.3,0.02,2.4,M(0x0f766e,{roughness:.95}),0,0.01,0);mat.castShadow=false;
  const wallM=M(0x4a6582,{roughness:.95});
  const back=new THREE.Mesh(new THREE.PlaneGeometry(16,6),wallM);back.position.set(0,3,-3.2);back.receiveShadow=true;S.add(back);
  const side=new THREE.Mesh(new THREE.PlaneGeometry(16,6),wallM);side.position.set(-4,3,0);side.rotation.y=Math.PI/2;S.add(side);
  box(5.12,2.32,0.04,M(0x111827),0.3,1.5,-3.21);
  const mir=new THREE.Mesh(new THREE.PlaneGeometry(5,2.2),M(0x9db4c8,{metalness:.25,roughness:.12,emissive:0x1e3a5f,emissiveIntensity:.35}));mir.position.set(0.3,1.5,-3.18);S.add(mir);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(3,0.75),new THREE.MeshBasicMaterial({map:signTex(),transparent:true}));sign.position.set(0.3,3.2,-3.15);S.add(sign);
  for(let i=-1;i<=1;i++){const l=new THREE.Mesh(new THREE.BoxGeometry(2.2,0.04,0.12),new THREE.MeshBasicMaterial({color:0xe0f2fe}));l.position.set(i*2.6,4.2,-1);S.add(l);}
  const steel=M(0x9ca3af,{metalness:.9,roughness:.3}),black=M(0x111827,{roughness:.5}),teal=M(0x14b8a6,{roughness:.4});
  const rack=new THREE.Group();rack.position.set(-3.2,0,-1.2);rack.rotation.y=Math.PI/2;S.add(rack);
  box(2.2,0.04,0.32,black,0,0.45,0,rack);box(2.2,0.04,0.32,black,0,0.85,0,rack);
  box(0.05,0.9,0.3,black,-1.05,0.45,0,rack);box(0.05,0.9,0.3,black,1.05,0.45,0,rack);
  for(let i=0;i<6;i++){const d=dumbbell(0.9+i*0.12,i%2?teal:black,steel);d.position.set(-0.85+i*0.34,0.53,0);d.rotation.y=Math.PI/2;rack.add(d);
    const d2=dumbbell(1.4+i*0.08,black,steel);d2.position.set(-0.85+i*0.34,0.95,0);d2.rotation.y=Math.PI/2;rack.add(d2);}
  const bench=new THREE.Group();bench.position.set(2.4,0,-1.8);bench.rotation.y=0.4;S.add(bench);
  box(0.32,0.08,1.2,M(0x0f172a),0,0.45,0,bench);[-0.45,0.45].forEach(z=>{box(0.06,0.42,0.06,steel,0,0.21,z,bench);box(0.4,0.04,0.06,steel,0,0.02,z,bench);});
  const ball=new THREE.Mesh(new THREE.SphereGeometry(0.32,32,20),M(0xf59e0b,{roughness:.5}));ball.position.set(2.6,0.32,-0.4);ball.castShadow=true;S.add(ball);
  /* ব্যায়ামের জিনিস */
  const wood=M(0x92400e);const chair=new THREE.Group();S.add(chair);chair.position.set(0,0,-0.42);
  box(0.44,0.04,0.42,wood,0,0.45,0,chair);[[-0.2,-0.18],[0.2,-0.18],[-0.2,0.18],[0.2,0.18]].forEach(([x,z])=>box(0.035,0.45,0.035,wood,x,0.225,z,chair));box(0.44,0.42,0.03,wood,0,0.68,-0.2,chair);
  const wall=new THREE.Group();S.add(wall);
  box(1.3,2.1,0.08,M(0xcbd5e1,{roughness:.8}),0,1.05,0.04,wall);box(1.3,0.06,0.12,teal,0,1.42,0.0,wall);box(0.12,0.04,0.3,steel,-0.6,0.02,0.1,wall);box(0.12,0.04,0.3,steel,0.6,0.02,0.1,wall);
  return {chair,wall,steel,black,teal};
}
function dumbbell(s,m,steel){const g=new THREE.Group();const bar=new THREE.Mesh(new THREE.CylinderGeometry(0.018,0.018,0.32*s,12),steel);bar.rotation.z=Math.PI/2;g.add(bar);
  [-1,1].forEach(k=>{const p=new THREE.Mesh(new THREE.CylinderGeometry(0.06*s,0.06*s,0.07*s,6),m);p.rotation.z=Math.PI/2;p.position.x=k*0.13*s;p.castShadow=true;g.add(p);});return g;}

/* ---------- কোচ রাফি ---------- */
function coach(S,props){
  const M=(c)=>new THREE.MeshStandardMaterial({color:c,roughness:.6});
  const skin=M(0xc68a5a),shirt=M(0x0d9488),shorts=M(0x1e293b),shoe=M(0xf8fafc),hairM=M(0x1c1917),black=M(0x111827);
  const cap=(r,len,m)=>{const g=new THREE.CapsuleGeometry(r,len,6,14);g.translate(0,-len/2-r*0.2,0);const me=new THREE.Mesh(g,m);me.castShadow=true;return me;};
  const J=(p,x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);return g;};
  const T={};T.hips=J(S,0,0.95,0);
  const pel=new THREE.Mesh(new THREE.CapsuleGeometry(0.13,0.12,6,14),shorts);pel.rotation.z=Math.PI/2;pel.scale.set(1,1,0.8);pel.castShadow=true;T.hips.add(pel);
  T.spine=J(T.hips,0,0.05,0);
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(0.16,0.3,8,16),shirt);torso.position.y=0.25;torso.scale.set(1.05,1,0.72);torso.castShadow=true;T.spine.add(torso);
  const chest=new THREE.Mesh(new THREE.SphereGeometry(0.2,20,14),shirt);chest.position.y=0.4;chest.scale.set(1.15,0.7,0.75);chest.castShadow=true;T.spine.add(chest);
  T.neck=J(T.spine,0,0.55,0);
  const nk=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.055,0.1,12),skin);nk.position.y=0.03;T.neck.add(nk);
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.115,24,18),skin);head.position.y=0.2;head.scale.set(0.92,1.08,1);head.castShadow=true;T.neck.add(head);
  const hair=new THREE.Mesh(new THREE.SphereGeometry(0.12,24,12,0,Math.PI*2,0,Math.PI*0.55),hairM);hair.position.y=0.215;hair.rotation.x=-0.25;hair.scale.set(0.95,1.05,1.05);T.neck.add(hair);
  [-1,1].forEach(k=>{const e=new THREE.Mesh(new THREE.SphereGeometry(0.014,8,8),black);e.position.set(k*0.04,0.215,0.105);T.neck.add(e);});
  const nose=new THREE.Mesh(new THREE.ConeGeometry(0.018,0.04,8),skin);nose.position.set(0,0.19,0.115);nose.rotation.x=Math.PI/2;T.neck.add(nose);
  const smile=new THREE.Mesh(new THREE.TorusGeometry(0.03,0.006,6,12,Math.PI),new THREE.MeshStandardMaterial({color:0x7f1d1d}));smile.position.set(0,0.155,0.105);smile.rotation.z=Math.PI;T.neck.add(smile);
  T.dumbs=[];
  ['L','R'].forEach((s,i)=>{const k=i?1:-1;
    const shJ=J(T.spine,k*0.21,0.5,0);const sl=new THREE.Mesh(new THREE.SphereGeometry(0.066,14,12),shirt);sl.position.y=-0.02;sl.castShadow=true;shJ.add(sl);
    shJ.add(cap(0.052,L.ua-0.05,skin));
    const el=J(shJ,0,-L.ua,0);el.add(cap(0.045,L.fa-0.06,skin));
    const hd=new THREE.Mesh(new THREE.SphereGeometry(0.048,12,10),skin);hd.position.y=-L.fa;hd.scale.set(0.9,1.1,0.7);hd.castShadow=true;el.add(hd);
    const db=dumbbell(0.75,props.teal,props.steel);db.position.y=-L.fa;db.visible=false;el.add(db);T.dumbs.push(db);
    const hp=J(T.hips,k*0.1,-0.04,0);hp.add(cap(0.075,L.th-0.08,shorts));
    const kn=J(hp,0,-L.th,0);kn.add(cap(0.058,L.sh-0.08,skin));
    const an=J(kn,0,-L.sh,0);const ft=new THREE.Mesh(new THREE.BoxGeometry(0.1,0.07,0.24),shoe);ft.position.set(0,-0.02,0.05);ft.castShadow=true;an.add(ft);
    T['sh'+s]=shJ;T['el'+s]=el;T['hp'+s]=hp;T['kn'+s]=kn;T['an'+s]=an;});
  return T;
}
/* দুই হাড়ের হিসাব: কোণ নিচ থেকে সামনের দিকে মাপা */
function ik(a,b,l1,l2,bend){let dz=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dz,dy);d=Math.min(Math.max(d,0.05),l1+l2-0.001);
  const phi=Math.atan2(dz,-dy),cl=x=>Math.max(-1,Math.min(1,x));
  const al=Math.acos(cl((l1*l1+d*d-l2*l2)/(2*l1*d))),be=Math.acos(cl((l2*l2+d*d-l1*l1)/(2*l2*d)));
  return [phi+bend*al,phi-bend*be];}
function pose(T,p){
  const t=p.t*D;T.hips.position.set(0,p.hip[1],p.hip[0]);T.spine.rotation.x=t;
  T.neck.rotation.x=Math.abs(p.t)<65?-0.5*t:0;
  const hj=[p.hip[0],p.hip[1]-0.04],pv=[p.hip[0],p.hip[1]+0.05],sh=[pv[0]+0.5*Math.sin(t),pv[1]+0.5*Math.cos(t)];
  [['R',p.an,p.fp,p.hand],['L',p.an2||p.an,p.fp2==null?p.fp:p.fp2,p.hand2||p.hand]].forEach(([s,an,fp,hand])=>{
    const [th,shn]=ik(hj,an,L.th,L.sh,1);T['hp'+s].rotation.x=-th;T['kn'+s].rotation.x=th-shn;T['an'+s].rotation.x=shn+fp*D;
    const [up,fo]=ik(sh,hand,L.ua,L.fa,1);T['sh'+s].rotation.x=-up-t;T['el'+s].rotation.x=up-fo;
    T['sh'+s].rotation.z=(s==='R'?1:-1)*6*D;});
}
function lerpP(a,b,k){const o={};for(const x in b){const va=a[x],vb=b[x];if(Array.isArray(vb)){const aa=Array.isArray(va)?va:vb;o[x]=vb.map((v,i)=>aa[i]+(v-aa[i])*k);}else if(typeof vb==='number'){o[x]=(typeof va==='number'?va:vb)+(vb-(typeof va==='number'?va:vb))*k;}else o[x]=vb;}return o;}
const ez=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
const CAMS={wall:[[3.0,1.35,0.5],[0,0.95,0.35]],side:[[2.5,1.4,2.3],[0,0.85,0.15]],low:[[2.1,1.15,1.7],[0,0.35,-0.1]],front:[[1.2,1.45,3.2],[0,0.9,0]]};
const VIEWS=[[1,1,1],[1.35,0.9,0.1],[0.25,1.05,1.45],[-0.8,1.1,1.1]];

function mount(el,id,opt){
  opt=opt||{};const A0=A[id]||A.warm;
  const S=new THREE.Scene();const props=build(S);const T=coach(S,props);
  props.chair.visible=A0.props.indexOf('chair')>=0;props.wall.visible=A0.props.indexOf('wall')>=0;if(A0.wall)props.wall.position.z=A0.wall;
  T.dumbs.forEach(d=>d.visible=A0.props.indexOf('dumb')>=0);
  const cv=document.createElement('canvas');cv.className='g3c';el.innerHTML='';el.appendChild(cv);el.classList.add('g3');
  const ui=document.createElement('div');ui.className='g3ui';
  ui.innerHTML='<div class="g3top"><span class="g3coach">🏋️ কোচ রাফি</span><b class="g3cnt"></b></div><div class="g3cap"></div><div class="g3btn"><button data-a="v" aria-label="ক্যামেরা">🎥</button><button data-a="s" aria-label="গতি">🐢</button><button data-a="t" aria-label="কণ্ঠ">🔈</button><button data-a="f" aria-label="বড় করে">⛶</button></div><div class="g3hint">আঙুল দিয়ে ঘুরিয়ে দেখুন</div>';
  el.appendChild(ui);
  const R=new THREE.WebGLRenderer({canvas:cv,antialias:true});R.setPixelRatio(Math.min(devicePixelRatio||1,2));
  R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.15;
  const cam=new THREE.PerspectiveCamera(50,1,.1,60);const ctl=new OrbitControls(cam,cv);ctl.enableDamping=true;ctl.enablePan=false;ctl.minDistance=1.6;ctl.maxDistance=8;ctl.maxPolarAngle=Math.PI*0.49;
  const base=CAMS[A0.cam]||CAMS.side;let vi=0;
  function setView(i){const p=base[0],r=Math.hypot(p[0],p[2]);const V=[p,[r,p[1]*0.9,base[1][2]+0.05],[0.6,p[1]*1.05,r],[-p[0]*0.8,p[1]*1.1,p[2]*1.1]];cam.position.set(...V[i]);ctl.target.set(...base[1]);ctl.update();}
  setView(0);
  const capEl=ui.querySelector('.g3cap'),cntEl=ui.querySelector('.g3cnt');
  let fi=0,ft=0,paused=false,speed=1,voice=false,reps=0,alive=true,raf=0,last=performance.now(),full=false;
  const F=A0.frames;
  function say(s){if(!voice||!s||!('speechSynthesis' in window))return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(s);u.lang='bn-BD';u.rate=0.95;speechSynthesis.speak(u);}catch(e){}}
  function cap(i){const c=F[i].c;capEl.textContent=c;capEl.classList.remove('pop');void capEl.offsetWidth;capEl.classList.add('pop');if(opt.onCap)opt.onCap(c);say(F[i].s);}
  function size(){const w=el.clientWidth||300,h=el.clientHeight||300;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?58:46;cam.updateProjectionMatrix();}
  const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(size):null;if(ro)ro.observe(el);size();
  pose(T,F[0].p);cap(0);
  function frame(now){if(!alive)return;
    if(!document.body.contains(el)){destroy();return;}
    const dt=Math.min(60,now-last);last=now;
    if(!paused){ft+=dt*speed;
      while(ft>=F[fi].d){ft-=F[fi].d;fi++;if(fi>=F.length){fi=A0.loop||0;reps++;if(!A0.hold&&opt.onRep)opt.onRep(reps);}cap(fi);}
      const pi=(fi===0||(fi===(A0.loop||0)&&reps>0))?(reps===0&&fi===0?0:F.length-1):fi-1;const prev=F[pi].p;pose(T,lerpP(prev,F[fi].p,ez(ft/F[fi].d)));
      T.spine.scale.setScalar(1+Math.sin(now/600)*0.006);}
    ctl.update();R.render(S,cam);raf=requestAnimationFrame(frame);}
  raf=requestAnimationFrame(frame);
  ui.querySelector('.g3btn').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
    if(a==='v'){vi=(vi+1)%VIEWS.length;setView(vi);}
    if(a==='s'){speed=speed===1?0.5:1;b.textContent=speed===1?'🐢':'⚡';}
    if(a==='t'){voice=!voice;b.textContent=voice?'🔊':'🔈';if(voice)say(F[fi].s||F[fi].c);else try{speechSynthesis.cancel();}catch(e){}}
    if(a==='f'){full=!full;el.classList.toggle('full',full);b.textContent=full?'✕':'⛶';setTimeout(size,30);}});
  setTimeout(()=>{const h=ui.querySelector('.g3hint');if(h)h.style.opacity=0;},4000);
  function destroy(){if(!alive)return;alive=false;cancelAnimationFrame(raf);if(ro)ro.disconnect();try{speechSynthesis.cancel();}catch(e){}
    ctl.dispose();S.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose();}});
    R.dispose();try{R.forceContextLoss();}catch(e){}el.classList.remove('g3','full');}
  return {destroy,pause(){paused=!paused;last=performance.now();this.paused=paused;return paused;},paused:false,
    setCount(t){cntEl.textContent=t||'';},get reps(){return reps;},_api:{R,S,cam,T,ctl}};
}
const G3={mount,A,ok:true};
export default G3;
