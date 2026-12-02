// ===================== BASE =====================
const C=document.getElementById('c'), g=C.getContext('2d'); const WD=1080, HT=1920, FPS=30, GY=1100;
const INK='#20150f';
let LINES=[], WORDS=[], W=null, ISL=null, FR=0, BOIL=0, SHAKE=0, SFX=[];
const hash=n=>{ n=Math.imul((n|0)^0x9e3779b9,0x85ebca6b); n^=n>>>13; n=Math.imul(n,0xc2b2ae35); n^=n>>>16; return (n>>>0)/4294967296; };
const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v; const lerp=(a,b,k)=>a+(b-a)*k;
const eOut=k=>1-Math.pow(1-cl(k),3), eIn=k=>Math.pow(cl(k),3), eBack=k=>{k=cl(k); const c=1.9; return 1+(c+1)*Math.pow(k-1,3)+c*Math.pow(k-1,2);};
const eEl=k=>{k=cl(k); return k===0||k===1?k:Math.pow(2,-10*k)*Math.sin((k*10-0.75)*2.094)+1;};
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');
function wt(word,after=0,end=false){ const n=norm(word); for(const w of WORDS) if(w.s>=after-0.01&&w.n===n) return end?w.e:w.s; return after; }
function bj(i,a){ return (hash(BOIL*977+i*131)-0.5)*a; }  // tremidinha do traço (muda a cada 2 quadros)
function rr(x,y,w,h,r){ g.beginPath(); g.roundRect(x,y,w,h,r); }
function txt(s,x,y,size,fill,font='Bungee',sw=null,align='center',stroke=INK){ g.font=`${font==='Nunito'?'900 ':''}${size}px ${font}`; g.textAlign=align; g.lineJoin='round'; if(sw===null) sw=Math.max(4,size*0.16); if(sw>0){ g.lineWidth=sw; g.strokeStyle=stroke; g.strokeText(s,x,y);} g.fillStyle=fill; g.fillText(s,x,y); }
function stamp(s,x,y,size,fill,t,rot=-0.06){ if(t<0) return; const k=t<0.18?lerp(2.4,1,eOut(t/0.18)):1+Math.sin(Math.min(t,0.5)*20)*0.04*(1-cl(t/0.5)); g.save(); g.translate(x,y); g.rotate(rot); g.scale(k,k); g.globalAlpha=cl(t/0.08); txt(s,0,0,size,fill); g.restore(); g.globalAlpha=1; }
function inkPath(pts,close,fill,lw=6){ g.beginPath(); pts.forEach((p,i)=>{ const x=p[0]+bj(i*3+pts.length,lw*0.5), y=p[1]+bj(i*7+1,lw*0.5); i?g.lineTo(x,y):g.moveTo(x,y); }); if(close) g.closePath(); if(fill){ g.fillStyle=fill; g.fill(); } g.lineWidth=lw; g.strokeStyle=INK; g.lineJoin='round'; g.stroke(); }
function circ(x,y,r,fill,lw=5){ g.beginPath(); g.arc(x+bj(x,lw*0.4),y+bj(y,lw*0.4),Math.max(0.5,r),0,7); if(fill){ g.fillStyle=fill; g.fill(); } if(lw){ g.lineWidth=lw; g.strokeStyle=INK; g.stroke(); } }
function sfx(type,t,v=1){ SFX.push([+t.toFixed(3),type,v]); }

// ===================== BONEQUINHO 2D =====================
// x,y = pés; h = altura; o = opções
function person(x,y,h,o={}){
  if(!o.raw) h*=1.3;
  const face=o.face||1, sil=o.sil, ph=o.ph||0, pose=o.pose||'idle', k=o.k||0, id=o.id||0;
  const lw=Math.max(2.5,h*0.024); const r=h*0.17;
  const skin=sil?'#16161c':(o.skin||'#f1c27d'), shirt=sil?'#16161c':(o.shirt||'#3498db'), pants=sil?'#16161c':(o.pants||'#34495e'), hair=sil?'#16161c':(o.hair||'#3b2314');
  g.save(); g.translate(x,y);
  let rot=o.rot||0, sq=o.sq||1, bob=0, lean=0, A=0, armA=0, sp=0;
  if(pose==='walk'){ sp=7; A=0.45; bob=Math.abs(Math.sin(ph*sp))*h*0.025; lean=0.05; }
  if(pose==='run'){ sp=13; A=0.9; bob=Math.abs(Math.sin(ph*sp))*h*0.05; lean=0.22; }
  if(pose==='idle'){ bob=Math.sin(ph*2.2+id)*h*0.008; }
  if(pose==='scared'){ g.translate(Math.sin(ph*60)*h*0.008,0); }
  if(pose==='fall'||pose==='dead'){ const kk=pose==='dead'?1:eIn(k); rot=-face*kk*1.45; }
  g.rotate(rot); g.scale(face,1); g.scale(1/Math.sqrt(sq),sq);
  g.translate(0,-bob); g.rotate(lean);
  const crouch=pose==='sneak'?0.16:0;
  const hipY=-h*(0.33-crouch*0.5), shY=-h*(0.66-crouch), headY=-h*(0.83-crouch);
  const leg=h*0.33, arm=h*0.3;
  const sw=Math.sin(ph*sp);
  // pernas
  const legL=pose==='sneak'?[0.6,-0.4]:[sw*A,-sw*A];
  g.lineCap='round';
  for(let i=0;i<2;i++){ const a=legL[i]; const kx=Math.sin(a)*leg*0.5, ky=hipY+leg*0.5; const fx=Math.sin(a)*leg+(pose==='sneak'?(i?-1:1)*h*0.06:0), fy=hipY+leg*Math.cos(a)*(pose==='sneak'?0.85:1);
    g.strokeStyle=INK; g.lineWidth=lw*3.2; g.beginPath(); g.moveTo(i?-h*0.04:h*0.04,hipY); g.lineTo(fx+bj(i+id,lw*0.6),fy); g.stroke();
    g.strokeStyle=pants; g.lineWidth=lw*1.6; g.beginPath(); g.moveTo(i?-h*0.04:h*0.04,hipY); g.lineTo(fx+bj(i+id,lw*0.6),fy); g.stroke();
    if(!sil){ g.fillStyle='#2b2b2b'; g.beginPath(); g.ellipse(fx+h*0.03,fy,h*0.05,h*0.028,0,0,7); g.fill(); } }
  // braços (traseiro)
  const armPose=(i)=>{ if(pose==='aim'||pose==='shoot') return [-1.45+(i?0.12:0),0];
    if(pose==='cheer') return [-2.6+Math.sin(ph*9+i*2)*0.35,0]; if(pose==='wave'&&i===0) return [-2.5+Math.sin(ph*10)*0.5,0];
    if(pose==='salute'&&i===0) return [-2.3,-1.4];
    if(pose==='scared') return [-2.2+i*0.3,-1.0];
    if(pose==='fall'||pose==='dead') return [-2.4+i*0.4,0];
    if(pose==='sneak') return [-0.9,0.4];
    return [(i?-1:1)*sw*A*0.9+0.08,0]; };
  const drawArm=(i)=>{ const [a,b2]=armPose(i); const ex=Math.sin(-a)*arm*0.55*(-1), ey=shY+Math.cos(a)*arm*0.55; const hx=-Math.sin(a+b2)*arm+ (i?-h*0.02:0), hy=shY+Math.cos(a+b2)*arm;
    const mx=(Math.sin(-a)*arm*0.5)*-1; g.strokeStyle=INK; g.lineWidth=lw*2.9; g.beginPath(); g.moveTo(0,shY); g.lineTo(hx+bj(i*5+id,lw*0.6),hy); g.stroke(); g.strokeStyle=shirt; g.lineWidth=lw*1.4; g.beginPath(); g.moveTo(0,shY); g.lineTo(hx+bj(i*5+id,lw*0.6),hy); g.stroke();
    circ(hx,hy,h*0.03,skin,lw*0.7); return [hx,hy]; };
  drawArm(1);
  // corpo
  g.fillStyle=shirt; g.strokeStyle=INK; g.lineWidth=lw; g.beginPath(); g.roundRect(-h*0.13+bj(id,lw*0.5),shY-h*0.04,h*0.26,hipY-shY+h*0.07,h*0.09); g.fill(); g.stroke();
  if(o.acc&&o.acc.cross&&!sil){ g.fillStyle='#e53935'; g.fillRect(-h*0.025,shY+h*0.05,h*0.05,h*0.13); g.fillRect(-h*0.065,shY+h*0.095,h*0.13,h*0.045); }
  if(o.acc&&o.acc.camo&&!sil){ g.fillStyle='rgba(30,50,20,.6)'; for(let i=0;i<5;i++) circ(-h*0.08+hash(i*3)*h*0.16,shY+hash(i*7)*h*0.25,h*0.025,'rgba(40,60,25,.8)',0); }
  if(o.team&&!sil){ g.fillStyle=o.team; g.fillRect(-h*0.13,shY+h*0.02,h*0.26,h*0.05); }
  // cabeça
  const hx=h*0.01, hy=headY;
  circ(hx,hy,r,skin,lw);
  if(!sil){
    // cabelo
    g.fillStyle=hair; g.beginPath(); g.arc(hx-r*0.1,hy-r*0.15,r*1.02,Math.PI*1.05,Math.PI*1.95); g.fill();
    if(o.long){ g.fillRect(hx-r*1.0,hy-r*0.3,r*0.35,r*1.4); }
    if(o.acc&&o.acc.bun){ circ(hx-r*0.7,hy-r*0.85,r*0.42,'#d9d9d9',lw*0.7); }
    if(o.acc&&o.acc.gray){ g.fillStyle='#dedede'; g.beginPath(); g.arc(hx-r*0.1,hy-r*0.15,r*1.04,Math.PI*1.0,Math.PI*1.98); g.fill(); g.lineWidth=lw*0.7; g.strokeStyle=INK; g.stroke(); }
    // olhos
    const blink=((ph*0.7+id*0.37)%3.1)<0.12; const ex=hx+r*0.42, ey=hy-r*0.05;
    if(o.eyes==='x'||pose==='dead'){ g.strokeStyle=INK; g.lineWidth=lw*0.9; for(const dx of [0,r*0.5]){ g.beginPath(); g.moveTo(ex-dx-r*0.12,ey-r*0.12); g.lineTo(ex-dx+r*0.12,ey+r*0.12); g.moveTo(ex-dx+r*0.12,ey-r*0.12); g.lineTo(ex-dx-r*0.12,ey+r*0.12); g.stroke(); } }
    else if(blink){ g.strokeStyle=INK; g.lineWidth=lw*0.8; g.beginPath(); g.moveTo(ex-r*0.15,ey); g.lineTo(ex+r*0.05,ey); g.moveTo(ex-r*0.65,ey); g.lineTo(ex-r*0.45,ey); g.stroke(); }
    else { const big=o.eyes==='wide'?1.5:1; for(const dx of [0,r*0.5]){ g.fillStyle=INK; g.beginPath(); g.ellipse(ex-dx,ey,r*0.09*big,r*0.14*big,0,0,7); g.fill(); g.fillStyle='#fff'; g.beginPath(); g.arc(ex-dx+r*0.03,ey-r*0.05,r*0.035*big,0,7); g.fill(); } if(o.eyes==='angry'){ g.strokeStyle=INK; g.lineWidth=lw*0.8; g.beginPath(); g.moveTo(ex-r*0.7,ey-r*0.32); g.lineTo(ex-r*0.35,ey-r*0.2); g.moveTo(ex+r*0.12,ey-r*0.32); g.lineTo(ex-r*0.18,ey-r*0.2); g.stroke(); } }
    if(o.acc&&o.acc.glasses){ g.strokeStyle=INK; g.lineWidth=lw*0.6; g.beginPath(); g.arc(ex,ey,r*0.17,0,7); g.moveTo(ex-r*0.33,ey); g.arc(ex-r*0.5,ey,r*0.17,0,7); g.stroke(); }
    // boca
    const m=o.mouth||(pose==='scared'||pose==='fall'?'o':'smile'); const mx=hx+r*0.45, my=hy+r*0.42; g.strokeStyle=INK; g.lineWidth=lw*0.8; g.beginPath();
    if(m==='o'){ g.fillStyle=INK; g.ellipse(mx,my,r*0.1,r*0.14,0,0,7); g.fill(); } else if(m==='frown'){ g.arc(mx,my+r*0.12,r*0.16,Math.PI*1.15,Math.PI*1.85); g.stroke(); } else if(m==='grin'){ g.fillStyle='#fff'; g.arc(mx,my-r*0.05,r*0.2,0.1,Math.PI-0.1); g.closePath(); g.fill(); g.stroke(); } else { g.arc(mx,my-r*0.1,r*0.15,0.3,Math.PI-0.3); g.stroke(); }
    if(o.acc&&o.acc.mustache){ g.fillStyle=INK; g.beginPath(); g.ellipse(mx-r*0.05,my-r*0.16,r*0.2,r*0.06,0,0,7); g.fill(); }
    // acessórios da cabeça
    if(o.acc&&o.acc.helmet){ inkPath([[hx-r*1.1,hy-r*0.1],[hx-r*0.9,hy-r*0.9],[hx,hy-r*1.2],[hx+r*0.9,hy-r*0.9],[hx+r*1.15,hy-r*0.1]],true,'#55663a',lw*0.8); }
    if(o.acc&&o.acc.nurse){ inkPath([[hx-r*0.7,hy-r*0.75],[hx-r*0.55,hy-r*1.25],[hx+r*0.55,hy-r*1.25],[hx+r*0.7,hy-r*0.75]],true,'#ffffff',lw*0.7); g.fillStyle='#e53935'; g.fillRect(hx-r*0.07,hy-r*1.17,r*0.14,r*0.36); g.fillRect(hx-r*0.18,hy-r*1.06,r*0.36,r*0.14); }
    if(o.acc&&o.acc.cap){ inkPath([[hx-r*1.0,hy-r*0.45],[hx-r*0.8,hy-r*1.05],[hx+r*0.7,hy-r*1.05],[hx+r*0.95,hy-r*0.45]],true,o.acc.cap,lw*0.8); inkPath([[hx-r*1.0,hy-r*0.45],[hx-r*1.6,hy-r*0.35],[hx-r*1.0,hy-r*0.6]],true,o.acc.cap,lw*0.7); }
    if(o.acc&&o.acc.headset){ g.strokeStyle=INK; g.lineWidth=lw*1.1; g.beginPath(); g.arc(hx,hy,r*1.08,Math.PI*1.1,Math.PI*1.9); g.stroke(); circ(hx-r*0.95,hy,r*0.22,'#222',lw*0.6); }
    if(o.acc&&o.acc.crown){ inkPath([[hx-r*0.7,hy-r*0.9],[hx-r*0.7,hy-r*1.6],[hx-r*0.35,hy-r*1.25],[hx,hy-r*1.75],[hx+r*0.35,hy-r*1.25],[hx+r*0.7,hy-r*1.6],[hx+r*0.7,hy-r*0.9]],true,'#ffd23f',lw*0.8); }
  } else if(o.q){ g.fillStyle='#ffffff'; g.font=`${Math.round(r*1.2)}px Bungee`; g.textAlign='center'; g.fillText('?',hx,hy+r*0.42); }
  // braço da frente + arma/bengala
  const [ax,ay]=drawArm(0);
  if((pose==='aim'||pose==='shoot'||o.gun)&&!sil){ g.fillStyle='#333'; g.strokeStyle=INK; g.lineWidth=lw*0.7; g.fillRect(ax-h*0.02,ay-h*0.03,h*0.2,h*0.05); g.strokeRect(ax-h*0.02,ay-h*0.03,h*0.2,h*0.05); g.fillRect(ax-h*0.01,ay,h*0.04,h*0.07); }
  if(o.acc&&o.acc.cane&&pose!=='aim'&&!sil){ g.strokeStyle='#7b4a1f'; g.lineWidth=lw*1.3; g.beginPath(); g.moveTo(ax,ay); g.lineTo(ax+h*0.05,0+(hipY*0)); g.stroke(); }
  g.restore();
  return {hx:x+face*hx, hy:y+headY, gx:x+face*(h*0.3), gy:y+shY+arm*0.05};
}
const CH={
  juliana:{shirt:'#ffffff',pants:'#7fb3d5',skin:'#f1c27d',hair:'#5a3825',long:true,acc:{nurse:1,cross:1},h:1},
  marcos:{shirt:'#4b6b3a',pants:'#2f3d24',skin:'#c68642',hair:'#1a1a1a',acc:{helmet:1,camo:1,mustache:1},h:1.04},
  valdir:{shirt:'#ff4081',pants:'#263238',skin:'#e0ac69',hair:'#2b1b10',acc:{cap:'#212121',headset:1},h:0.86},
  neide:{shirt:'#f4d03f',pants:'#6d4c41',skin:'#ffdbac',hair:'#d9d9d9',acc:{gray:1,bun:1,glasses:1,cane:1},h:0.88},
  olivia:{shirt:'#7fd3ff',pants:'#455a64',skin:'#f0c8a0',hair:'#cfcfcf',acc:{gray:1,glasses:1,cane:1},h:0.9},
  ronaldo:{shirt:'#ffa726',pants:'#3e2723',skin:'#a1694b',hair:'#111',acc:{cap:'#e65100'},h:1},
  raimundo:{shirt:'#d32f2f',pants:'#212121',skin:'#8d5524',hair:'#111',acc:{mustache:1},h:1.02},
  beatriz:{shirt:'#2e7d32',pants:'#1b5e20',skin:'#e0ac69',hair:'#4e342e',long:true,h:0.95},
  henrique:{shirt:'#7e57c2',pants:'#311b92',skin:'#f1c27d',hair:'#6d4c41',h:1},
  fernanda:{shirt:'#00897b',pants:'#004d40',skin:'#c68642',hair:'#1a1a1a',long:true,h:0.95},
  fabio:{shirt:'#8d6e63',pants:'#3e2723',skin:'#e0ac69',hair:'#3e2723',acc:{mustache:1},h:1},
};
const SHIRTS=['#e74c3c','#3498db','#2ecc71','#f1c40f','#9b59b6','#e67e22','#1abc9c','#ecf0f1','#ff6b9d','#00b894','#6c5ce7','#fdcb6e','#0984e3','#b2bec3','#fab1a0'];
const SKINS=['#ffdbac','#f1c27d','#e0ac69','#c68642','#8d5524','#5c3a1e'];
function npc(i){ return {shirt:SHIRTS[Math.floor(hash(i*5)*SHIRTS.length)],skin:SKINS[Math.floor(hash(i*9)*SKINS.length)],pants:['#34495e','#2c3e50','#5d4037','#37474f'][i%4],hair:['#1a1a1a','#3b2314','#6b4423','#a0522d','#d4a017'][i%5],long:hash(i*13)<0.45,id:i}; }
function P(name,x,y,h,o){ const c=CH[name]; return person(x,y,h*(c.h||1),{...c,...o}); }

// ===================== CENÁRIOS =====================
function sky(t,mode='day'){
  const G=g.createLinearGradient(0,0,0,GY); const top={day:'#5ec4f2',dusk:'#ff8a50',night:'#0e1a3d',storm:'#4a2a6e',west:'#ff9a3c'}[mode], bot={day:'#c9ecfb',dusk:'#ffd59e',night:'#2a3f7a',storm:'#9a6ab5',west:'#ffd27a'}[mode];
  G.addColorStop(0,top); G.addColorStop(1,bot); g.fillStyle=G; g.fillRect(0,0,WD,GY+5);
  if(mode==='night'){ for(let i=0;i<60;i++){ const a=0.5+0.5*Math.sin(t*3+i); g.fillStyle=`rgba(255,255,255,${a*0.8})`; g.fillRect(hash(i)*WD,hash(i+50)*GY*0.7,3,3); } circ(820,250,70,'#fff6d5',6); }
  else if(mode==='west'){ circ(540,820,190,'#ffcf5a',0); }
  else if(mode!=='storm') circ(860,260,80,'#ffe066',6);
  for(let i=0;i<4;i++){ const x=((hash(i*3)*WD+t*(18+i*8))%(WD+400))-200, y=180+i*110; cloud(x,y,0.7+hash(i)*0.6,mode==='night'?'#5a6aa0':mode==='storm'?'#6d4a8c':'#ffffff'); }
  // morros
  g.fillStyle=mode==='night'?'#1f3b4f':mode==='west'?'#c96f3b':'#7ab86a'; g.beginPath(); g.moveTo(0,GY); for(let x=0;x<=WD;x+=60) g.lineTo(x,GY-120-60*Math.sin(x*0.008+1)-30*Math.sin(x*0.02)); g.lineTo(WD,GY); g.fill(); g.lineWidth=5; g.strokeStyle=INK; g.stroke();
}
function cloud(x,y,s,c){ for(const [dx,dy,r] of [[0,0,50],[55,-20,60],[115,0,48],[60,15,50]]) circ(x+dx*s,y+dy*s,r*s,c,0); g.lineWidth=5; g.strokeStyle=INK; g.beginPath(); g.ellipse(x+57*s,y+5*s,120*s,48*s,0,0,7); g.globalAlpha=0.15; g.stroke(); g.globalAlpha=1; }
function ground(mode='grass'){
  const c={grass:['#5aa64a','#8a6a3f'],town:['#9e9e9e','#6d5d4b'],night:['#2c5a3a','#3b2e22'],west:['#d9a066','#a86b3c'],storm:['#5b4a6e','#3b2f4a'],stage:['#2a2f45','#1b1e2c']}[mode];
  g.fillStyle=c[1]; g.fillRect(0,GY,WD,HT-GY); g.fillStyle=c[0]; g.fillRect(0,GY,WD,46);
  g.lineWidth=6; g.strokeStyle=INK; g.beginPath(); g.moveTo(0,GY+bj(1,3)); g.lineTo(WD,GY+bj(2,3)); g.stroke();
  g.fillStyle='rgba(0,0,0,.12)'; for(let i=0;i<40;i++) g.fillRect(hash(i*7)*WD,GY+70+hash(i*3)*(HT-GY-80),18,6);
}
function tree(x,s=1,c='#2e7d32'){ g.fillStyle='#6d4c41'; g.fillRect(x-14*s,GY-150*s,28*s,150*s); g.lineWidth=5; g.strokeStyle=INK; g.strokeRect(x-14*s,GY-150*s,28*s,150*s); circ(x,GY-220*s,95*s,c,6); circ(x-50*s,GY-170*s,60*s,c,6); circ(x+55*s,GY-175*s,62*s,c,6); }
function bush(x,s=1){ circ(x-50*s,GY-40*s,55*s,'#388e3c',6); circ(x+40*s,GY-45*s,60*s,'#43a047',6); circ(x,GY-75*s,62*s,'#4caf50',6); }
function building(x,w,h,c){ inkPath([[x,GY],[x,GY-h],[x+w,GY-h],[x+w,GY]],true,c,6); g.fillStyle='#2c3e50'; for(let i=0;i<Math.floor(w/55);i++) for(let j=0;j<Math.floor(h/70);j++) g.fillRect(x+18+i*55,GY-h+20+j*70,28,36); }
function town(t){ sky(t,'day'); building(-20,250,430,'#c97b4a'); building(260,200,560,'#8fa3b8'); building(490,260,380,'#e8c26a'); building(780,320,500,'#b05d5d'); ground('town'); }
function crate(x,y,s=1,open=false){ inkPath([[x-50*s,y],[x-50*s,y-90*s],[x+50*s,y-90*s],[x+50*s,y]],true,'#a0662f',6); g.fillStyle='#ffd23f'; g.fillRect(x-50*s,y-55*s,100*s,18*s); g.lineWidth=4; g.strokeStyle=INK; g.strokeRect(x-50*s,y-55*s,100*s,18*s); }
function chute(x,y,s,c='#ff5252'){ inkPath([[x-120*s,y-190*s],[x-60*s,y-260*s],[x,y-280*s],[x+60*s,y-260*s],[x+120*s,y-190*s]],true,c,6); g.lineWidth=3; g.strokeStyle=INK; g.beginPath(); for(const dx of [-120,-40,40,120]){ g.moveTo(x+dx*s,y-190*s); g.lineTo(x,y-90*s); } g.stroke(); }

// ===================== EFEITOS =====================
function flash(x,y,s){ g.save(); g.translate(x,y); const n=8; g.beginPath(); for(let i=0;i<n*2;i++){ const a=i/(n*2)*Math.PI*2, r=(i%2?0.35:1)*s*(0.8+hash(BOIL+i)*0.4); g.lineTo(Math.cos(a)*r,Math.sin(a)*r); } g.closePath(); g.fillStyle='#ffe600'; g.fill(); g.lineWidth=4; g.strokeStyle=INK; g.stroke(); circ(0,0,s*0.3,'#fff',0); g.restore(); }
function tracer(x1,y1,x2,y2,k){ g.strokeStyle=`rgba(255,240,120,${1-k})`; g.lineWidth=7; g.beginPath(); g.moveTo(lerp(x1,x2,k*0.6),lerp(y1,y2,k*0.6)); g.lineTo(lerp(x1,x2,Math.min(1,k*1.6)),lerp(y1,y2,Math.min(1,k*1.6))); g.stroke(); }
function dust(x,y,t,n=7,s=1){ if(t<0||t>0.9) return; for(let i=0;i<n;i++){ const a=Math.PI+ (i/(n-1))*Math.PI, d=t*160*s*(0.6+hash(i)*0.6); circ(x+Math.cos(a)*d,y+Math.sin(a)*d*0.35-10,(30-t*25)*s,`rgba(230,215,190,${1-t})`,0); } }
function stars(x,y,t,r=60){ for(let i=0;i<4;i++){ const a=t*6+i*Math.PI/2; txt('★',x+Math.cos(a)*r,y+Math.sin(a)*r*0.4,40,'#ffe600','Bungee',4); } }
function speedLines(dir,t,y0=200,y1=GY){ g.strokeStyle='rgba(255,255,255,.75)'; g.lineWidth=5; for(let i=0;i<14;i++){ const y=y0+hash(i*3)*(y1-y0), L=150+hash(i)*200, x=((hash(i*7)*WD - dir*t*2200)%(WD+400)+WD+400)%(WD+400)-200; g.beginPath(); g.moveTo(x,y); g.lineTo(x+dir*L,y); g.stroke(); } }
function confetti(t,n=90){ for(let i=0;i<n;i++){ const x=hash(i)*WD+Math.sin(t*3+i)*40, y=((hash(i+9)*-HT)+t*(380+hash(i*2)*300))%(HT+200); g.save(); g.translate(x,y<0?y+HT:y); g.rotate(t*5+i); g.fillStyle=SHIRTS[i%SHIRTS.length]; g.fillRect(-10,-6,20,12); g.restore(); } }
function impactFrame(){ g.globalCompositeOperation='difference'; g.fillStyle='#fff'; g.fillRect(0,0,WD,HT); g.globalCompositeOperation='source-over'; }
function radial(x,y,a=0.5){ g.save(); g.globalAlpha=a; g.strokeStyle='#fff'; g.lineWidth=6; for(let i=0;i<36;i++){ const an=i/36*Math.PI*2+BOIL*0.05; g.beginPath(); g.moveTo(x+Math.cos(an)*260,y+Math.sin(an)*260); g.lineTo(x+Math.cos(an)*1400,y+Math.sin(an)*1400); g.stroke(); } g.restore(); }
function ghost(x,y,t){ g.globalAlpha=cl(1-t*0.6); txt('👻',x,y-t*220,110,'#fff','sans-serif',0); g.globalAlpha=1; }
function badge(s,sub,x,y,t,col='#ffd23f'){ if(t<0) return; const k=eBack(t/0.35); g.save(); g.translate(x,y); g.scale(k,k); g.rotate(-0.05+Math.sin(t*3)*0.02); rr(-260,-90,520,180,40); g.fillStyle=col; g.fill(); g.lineWidth=9; g.strokeStyle=INK; g.stroke(); txt(s,0,sub?14:28,82,'#fff'); if(sub) txt(sub,0,62,34,INK,'Nunito',0); g.restore(); }
function feed(s,t,col='#ff5252'){ if(t<0||t>3) return; const a=t<0.2?eOut(t/0.2):t>2.6?1-(t-2.6)/0.4:1; g.globalAlpha=a; g.font='38px Bungee'; const w=g.measureText(s).width+60; rr(WD/2-w/2,200,w,76,22); g.fillStyle='rgba(15,15,20,.88)'; g.fill(); g.lineWidth=5; g.strokeStyle=col; g.stroke(); txt(s,WD/2,252,38,col,'Bungee',0); g.globalAlpha=1; }
function dayStamp(d,t){ stamp('DIA '+d,WD/2,420,120,'#ffe600',t,-0.05); }
function vignette(a=0.5){ const G=g.createRadialGradient(WD/2,HT*0.45,300,WD/2,HT*0.45,1250); G.addColorStop(0,'rgba(0,0,0,0)'); G.addColorStop(1,`rgba(0,0,0,${a})`); g.fillStyle=G; g.fillRect(0,0,WD,HT); }

function captions(vt){
  const li=curLine(vt); const l=L(li); if(!l||vt>l.e+0.35) return;
  const ws=[]; for(const w of l.words){ if(w[0].startsWith('-')&&ws.length){ ws[ws.length-1][0]+=w[0]; ws[ws.length-1][2]=w[2]; } else ws.push([...w]); }
  const chunks=[]; let cur=[]; for(const w of ws){ cur.push(w); if(cur.length>=5||/[.?!,]$/.test(w[0])&&cur.length>=2){ chunks.push(cur); cur=[]; } } if(cur.length) chunks.push(cur);
  let ch=chunks[0]; for(const c of chunks) if(vt>=c[0][1]-0.05) ch=c;
  g.font='900 74px Nunito'; const sp=g.measureText(' ').width; const widths=ch.map(w=>g.measureText(w[0]).width); let lines=[[]], lw=0; ch.forEach((w,i)=>{ if(lw+widths[i]>960&&lines[lines.length-1].length){ lines.push([]); lw=0; } lines[lines.length-1].push(i); lw+=widths[i]+sp; });
  let y=1270-(lines.length-1)*46;
  for(const ln of lines){ const tw=ln.reduce((s,i)=>s+widths[i]+sp,-sp); let x=WD/2-tw/2;
    for(const i of ln){ const w=ch[i]; const on=vt>=w[1]-0.03&&vt<w[2]+0.12; const pop=on?1+0.14*Math.max(0,1-(vt-w[1])/0.12):1; g.save(); g.translate(x+widths[i]/2,y); g.scale(pop,pop); txt(w[0],0,0,74,on?'#ffe600':'#ffffff','Nunito',16); g.restore(); x+=widths[i]+sp; }
    y+=92; }
}
function curLine(vt){ let li=0; for(const l of LINES) if(vt>=l.s-0.15) li=l.i; return li; }
