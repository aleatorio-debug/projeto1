// ===================== RENDER 2D =====================
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
let DPR = Math.min(2, window.devicePixelRatio||1);
const cam = {x:40,y:30,z:12, follow:-1};
let mapCanvas=null;
let bubbles=[], parts=[], shakeT=0, flashC=null, flashT=0, lastTalkT=0;
let viewMode='normal', selId=-1, selB=-1, tool=null, toolArg=null;
const POOL_MAX=300;

function resize(){ DPR=Math.min(2,window.devicePixelRatio||1); cv.width=Math.floor(cv.clientWidth*DPR); cv.height=Math.floor(cv.clientHeight*DPR); }
window.addEventListener('resize',resize);

const TCOL = ['#5a9e4b','#4a4a52','#2b7bb9','#e8d595','#8d7b5a','#2f6b31','#cfc6b6','#3b3b46','#8a6f4d'];
function renderMap(){
  const m=S.map; const c=document.createElement('canvas'); c.width=m.W*TILE; c.height=m.H*TILE; const g=c.getContext('2d');
  g.imageSmoothingEnabled=false;
  const R2 = mulberry(S.seed^0x55); const r2=()=>R2.next();
  for(let y=0;y<m.H;y++) for(let x=0;x<m.W;x++){
    const t=m.t[y*m.W+x]; g.fillStyle=TCOL[t]; g.fillRect(x*TILE,y*TILE,TILE,TILE);
    if(t===0||t===4){ g.fillStyle=t===0?'#66ab55':'#9a8866'; for(let i=0;i<3;i++) g.fillRect(x*TILE+Math.floor(r2()*14),y*TILE+Math.floor(r2()*14),2,2); }
    if(t===1){ if(x%8===0&&y%8!==0&&y%2===0){ g.fillStyle='#bdb76b'; g.fillRect(x*TILE+7,y*TILE+4,2,8);} if(y%8===0&&x%8!==0&&x%2===0){ g.fillStyle='#bdb76b'; g.fillRect(x*TILE+4,y*TILE+7,8,2);} }
    if(t===2){ g.fillStyle='#3a8fd0'; if(r2()<0.3) g.fillRect(x*TILE+Math.floor(r2()*10),y*TILE+Math.floor(r2()*12),5,1); }
    if(t===3){ g.fillStyle='#d9c483'; if(r2()<0.4) g.fillRect(x*TILE+Math.floor(r2()*14),y*TILE+Math.floor(r2()*14),2,2); }
    if(t===5){ g.fillStyle='#1f4f22'; g.beginPath(); g.arc(x*TILE+8,y*TILE+8,7,0,7); g.fill(); g.strokeStyle='#000'; g.lineWidth=1; g.stroke(); g.fillStyle='#3c8a3f'; g.beginPath(); g.arc(x*TILE+6,y*TILE+6,3,0,7); g.fill(); }
    if(t===6){ g.fillStyle=(x+y)%2?'#d6cebf':'#c9c0b0'; g.fillRect(x*TILE,y*TILE,TILE,TILE); }
  }
  if(m.hill){ g.fillStyle='rgba(0,0,0,0.12)'; g.fillRect(m.hill.x0*TILE,0,(m.W-m.hill.x0)*TILE,(m.hill.y1+1)*TILE); g.font='bold 22px sans-serif'; g.fillStyle='rgba(255,255,255,0.35)'; g.fillText('⛰ MORRO',(m.hill.x0+8)*TILE,9*TILE); }
  if(m.type==='cidade'||m.type==='vila'){ g.font='bold 22px sans-serif'; g.fillStyle='rgba(255,255,255,0.4)'; g.fillText('🏖 PRAIA',(m.W/2-3)*TILE,(m.landRows+4.5)*TILE); }
  for(const b of S.bld) drawBuilding(g,b);
  mapCanvas=c; mapDirty=false;
}
function drawBuilding(g,b){
  const d=BT[b.type]; const X=b.x*TILE, Y=b.y*TILE, W=b.w*TILE, H=b.h*TILE;
  if(d.kind==='open'){
    g.fillStyle=d.col; g.fillRect(X,Y,W,H);
    if(b.type==='praca'||b.type==='praca_alim'){ g.fillStyle='#c8b98f'; g.fillRect(X+W*0.15,Y+H*0.15,W*0.7,H*0.7); g.fillStyle='#4caf50'; g.fillRect(X+W*0.3,Y+H*0.3,W*0.4,H*0.4); g.fillStyle='#4fc3f7'; g.beginPath(); g.arc(X+W/2,Y+H/2,Math.min(W,H)*0.12,0,7); g.fill(); g.strokeStyle='#000'; g.lineWidth=2; g.stroke(); }
    if(b.type==='parque'){ for(let i=0;i<9;i++){ const tx=X+10+((i*37)%(W-20)), ty=Y+10+((i*53)%(H-20)); g.fillStyle='#1b5e20'; g.beginPath(); g.arc(tx,ty,8,0,7); g.fill(); g.strokeStyle='#000'; g.lineWidth=1.5; g.stroke(); } }
    g.strokeStyle='#000'; g.lineWidth=2; g.strokeRect(X+1,Y+1,W-2,H-2);
    if(b.n){ g.font='bold 12px sans-serif'; g.fillStyle='#000a'; g.fillText(b.n,X+4,Y+14); }
    return;
  }
  if(d.kind==='empty'){ g.fillStyle=d.col; g.fillRect(X+2,Y+2,W-4,H-4); g.strokeStyle='#00000055'; g.setLineDash([4,3]); g.strokeRect(X+3,Y+3,W-6,H-6); g.setLineDash([]); if(b.type==='ruina'){ g.fillStyle='#777'; for(let i=0;i<6;i++) g.fillRect(X+6+(i*13)%(W-12),Y+6+(i*7)%(H-12),6,4);} return; }
  // sombra
  g.fillStyle='rgba(0,0,0,0.25)'; g.fillRect(X+5,Y+5,W-4,H-4);
  g.fillStyle=d.col; g.fillRect(X+2,Y+2,W-5,H-5);
  // telhado
  g.fillStyle=d.roof; g.fillRect(X+2,Y+2,W-5,Math.max(6,(H-5)*0.38));
  // janelas
  g.fillStyle='#2c3e50';
  const cols=Math.max(1,Math.floor((W-10)/9)), rows=Math.max(1,Math.floor((H*0.55-6)/9));
  for(let i=0;i<cols;i++) for(let j=0;j<rows;j++) g.fillRect(X+6+i*9,Y+(H*0.42)+j*9,5,5);
  g.strokeStyle='#000'; g.lineWidth=2.5; g.strokeRect(X+2,Y+2,W-5,H-5);
  // ícone
  const icons={casa:'🏠',predio:'🏢',barraco:'🛖',cabana:'⛺',fabrica:'🏭',escritorio:'💼',fazenda:'🌾',laboratorio:'🔬',loja:'🛒',mercado:'🥬',restaurante:'🍽️',bar:'🍺',cassino:'🎰',banco:'🏦',hospital:'🏥',escola:'🏫',prefeitura:'🏛️',delegacia:'🚓',igreja:'⛪',templo:'🕯️',honra:'🧺',torre:'🗼',abrigo:'🛡️',loja_s:'🛍️',horta:'🥕'};
  if(icons[b.type]){ g.font=`${Math.min(W,H)*0.42}px sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText(icons[b.type],X+W/2,Y+H*0.22+4); g.textAlign='left'; g.textBaseline='alphabetic'; }
}

// ---------- efeitos ----------
function fx(type,x,y){ if(!S||S.headless) return; if(parts.length>=POOL_MAX) parts.shift();
  const n = type==='boom'?40:type==='confetti'?30:type==='coin'?8:6;
  for(let i=0;i<n&&parts.length<POOL_MAX;i++){
    const a=Math.random()*Math.PI*2, s=type==='boom'?Math.random()*0.25:Math.random()*0.08;
    parts.push({type,x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-(type==='coin'?0.06:0),life:0,max:type==='boom'?60:type==='ghost'?70:45,col:type==='confetti'?pick(SHIRTS):null});
    if(type==='ghost'||type==='boat'||type==='bite'||type==='hit') break;
  }
}
function fxAt(a,type){ fx(type,a.x,a.y); }
function flash(c){ if(!S||S.headless) return; flashC=c; flashT=1; }
function shake(k){ shakeT=Math.min(1,shakeT+k); }
function bubble(a,text){ if(!S||S.headless||speedIsTurbo()) return; bubbles=bubbles.filter(b=>b.id!==a.id); if(bubbles.length>=12) bubbles.shift(); bubbles.push({id:a.id,text,t:performance.now()}); a.thought=text; }

function visualTalk(){
  const now=performance.now(); if(now-lastTalkT<220) return; lastTalkT=now;
  const W=cv.width/DPR, H=cv.height/DPR;
  const vis=[]; for(const a of S.agents){ if(!a.alive||a.gone||a.st==='in') continue; const sx=(a.x-cam.x)*cam.z+W/2, sy=(a.y-cam.y)*cam.z+H/2; if(sx>0&&sy>0&&sx<W&&sy<H) vis.push(a); }
  if(vis.length<2) return;
  for(let k=0;k<3;k++){
    const a=vis[Math.floor(Math.random()*vis.length)];
    let b=null; for(const o of vis){ if(o!==a&&dist2(a.x,a.y,o.x,o.y)<4){ b=o; break; } }
    if(!b&&!a.flags.zombie) continue;
    const tp=topicFor(a,b); bubble(a, speak(a,tp,b));
    if(b&&!a.flags.zombie){ a.lastTalk={w:b.id,d:S.day}; }
    break;
  }
}

// ---------- cores por modo ----------
function agentColor(a){
  switch(viewMode){
    case 'riqueza': { const v=clamp(Math.log10(Math.max(1,a.money-a.debt))/6.5); return `hsl(${v*120},85%,50%)`; }
    case 'felicidade': return `hsl(${a.happy*120},85%,50%)`;
    case 'saude': return `hsl(${a.health*120},80%,50%)`;
    case 'inteligencia': return `hsl(${220-a.t.int*220},85%,${40+a.t.int*25}%)`;
    case 'arquetipo': return ARCH_BY[a.arch[0]].c;
    case 'crenca': { const tp=Object.keys(TOPICS)[0]; const b=tp?a.beliefs[tp]:undefined; if(b===undefined) return '#777'; return `hsl(${b*0+ (b>0.5?0:210)},85%,${30+Math.abs(b-0.5)*60}%)`; }
    case 'grupo': { if(a.flags.cult) return '#ab47bc'; if(a.group>=0&&S.groups[a.group]) return S.groups[a.group].col; if(a.team) return a.team==='Gênio'?'#4fc3f7':'#ffd54f'; return '#888'; }
    case 'emprego': return a.age<18?'#90caf9':a.age>=65?'#bdbdbd':a.job?'#66bb6a':'#ef5350';
  }
  return a.shirt;
}

// ---------- quadro ----------
function draw(){
  if(!S) return;
  if(mapDirty||!mapCanvas) renderMap();
  const W=cv.width/DPR, H=cv.height/DPR;
  ctx.setTransform(DPR,0,0,DPR,0,0);
  ctx.fillStyle='#0b3a5c'; ctx.fillRect(0,0,W,H);
  if(cam.follow>=0){ const f=S.agents[cam.follow]; if(f&&f.alive){ let fx_=f.x,fy_=f.y; if(f.st==='in'){ const B=S.bld[f.inB]; if(B){fx_=B.dx;fy_=B.dy;} } cam.x+=(fx_-cam.x)*0.15; cam.y+=(fy_-cam.y)*0.15; } }
  let ox=0,oy=0; if(shakeT>0){ const s=shakeT*shakeT*12; ox=(Math.random()-0.5)*s; oy=(Math.random()-0.5)*s; shakeT=Math.max(0,shakeT-0.02); }
  const z=cam.z; const tx=W/2-cam.x*z+ox, ty=H/2-cam.y*z+oy;
  const wx=(sx)=> (sx-tx)/z, wy=(sy)=>(sy-ty)/z;
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(mapCanvas, tx, ty, S.map.W*z, S.map.H*z);
  const x0=wx(0)-2,x1=wx(W)+2,y0=wy(0)-2,y1=wy(H)+2;
  const P=(x,y)=>[tx+x*z,ty+y*z];
  const h=hourNow(); const night = h<5.5?0.55:h<7?0.55*(7-h)/1.5:h<18?0:h<20?0.55*(h-18)/2:0.55;
  // recursos da ilha
  for(const r of S.res){ if(r.x<x0||r.x>x1||r.y<y0||r.y>y1) continue; const [sx,sy]=P(r.x,r.y); const k=0.4+0.6*r.amt/r.max;
    if(r.type==='fruta'){ ctx.fillStyle='#2e7d32'; ctx.beginPath(); ctx.arc(sx,sy,z*0.9*k+2,0,7); ctx.fill(); ctx.strokeStyle='#000'; ctx.lineWidth=1.5; ctx.stroke(); ctx.fillStyle='#e53935'; for(let i=0;i<Math.round(r.amt/6);i++){ ctx.fillRect(sx-z*0.5+((i*7)%10)/10*z,sy-z*0.4+((i*3)%7)/7*z*0.8,Math.max(2,z*0.18),Math.max(2,z*0.18)); } }
    else { ctx.strokeStyle='rgba(255,255,255,'+(0.3+0.5*k)+')'; ctx.lineWidth=1.5; const t=performance.now()/600; ctx.beginPath(); ctx.arc(sx,sy,z*(0.5+0.3*Math.sin(t+r.x)),0,7); ctx.stroke(); ctx.font=`${Math.max(8,z*0.8)}px sans-serif`; ctx.fillText('🐟',sx-z*0.4,sy+z*0.3); }
  }
  // camadas dinâmicas dos prédios
  ctx.font=`bold ${Math.max(9,z*0.55)}px sans-serif`;
  for(const b of S.bld){
    if(b.x+b.w<x0||b.x>x1||b.y+b.h<y0||b.y>y1) continue;
    const [sx,sy]=P(b.x,b.y); const d=BT[b.type];
    if(b.closed&&d.kind!=='open'){ ctx.strokeStyle='#ff1744'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(sx+4,sy+4); ctx.lineTo(sx+b.w*z-4,sy+b.h*z-4); ctx.moveTo(sx+b.w*z-4,sy+4); ctx.lineTo(sx+4,sy+b.h*z-4); ctx.stroke(); }
    if(b.fire>0){ const t=performance.now()/120; for(let i=0;i<5;i++){ ctx.fillStyle=i%2?'#ff9100':'#ffea00'; const fx2=sx+((i*31)%Math.max(1,b.w*z)), fy2=sy+b.h*z*0.3-Math.abs(Math.sin(t+i))*z; ctx.beginPath(); ctx.arc(fx2,fy2,z*0.5,0,7); ctx.fill(); } }
    if(night>0.15&&d.kind!=='open'&&d.kind!=='empty'&&b.occ>0&&!b.closed){ ctx.fillStyle=`rgba(255,220,120,${night*0.9})`; const n=Math.min(6,b.occ); for(let i=0;i<n;i++) ctx.fillRect(sx+z*0.35+(i%3)*z*0.8,sy+b.h*z*0.45+Math.floor(i/3)*z*0.6,z*0.35,z*0.3); }
    if(z>=14 && d.kind!=='open' && d.kind!=='empty'){ const inside=countInside(b.id); if(inside>0){ ctx.fillStyle='#000c'; const tw=ctx.measureText(inside).width+6; ctx.fillRect(sx+b.w*z-tw-2,sy+2,tw,z*0.7); ctx.fillStyle='#fff'; ctx.fillText(inside,sx+b.w*z-tw+1,sy+z*0.55); } }
    if(b.id===selB){ ctx.strokeStyle='#ffeb3b'; ctx.lineWidth=3; ctx.strokeRect(sx,sy,b.w*z,b.h*z); }
  }
  // relógio do tsunami
  if(S.exp.clock&&S.expId==='tsunami'){ const [sx,sy]=P(S.exp.clock.x,S.exp.clock.y); const left=Math.max(0,S.exp.wave-S.day); const yrs=Math.floor(left/DPY), dd=left%DPY;
    ctx.fillStyle='#212121'; ctx.fillRect(sx-z*1.4,sy-z*2.6,z*2.8,z*2.2); ctx.strokeStyle='#ffeb3b'; ctx.lineWidth=2; ctx.strokeRect(sx-z*1.4,sy-z*2.6,z*2.8,z*2.2);
    ctx.fillStyle='#ff1744'; ctx.font=`bold ${Math.max(8,z*0.62)}px monospace`; ctx.textAlign='center'; ctx.fillText(`${yrs}a ${dd}d`,sx,sy-z*1.25); ctx.textAlign='left';
    ctx.fillStyle='#455a64'; ctx.fillRect(sx-z*0.2,sy-z*0.4,z*0.4,z*0.9); }
  // carteiras
  for(const w of S.wallets){ if(w.taken) continue; const [sx,sy]=P(w.x,w.y); ctx.fillStyle='#6d4c41'; ctx.fillRect(sx-z*0.25,sy-z*0.15,z*0.5,z*0.32); ctx.strokeStyle='#000'; ctx.lineWidth=1; ctx.strokeRect(sx-z*0.25,sy-z*0.15,z*0.5,z*0.32); }
  // pessoas
  const big = z>=11;
  const sel = selId>=0?S.agents[selId]:null;
  if(sel&&sel.alive&&sel.st==='walk'&&sel.path.length){ ctx.strokeStyle='#ffeb3b88'; ctx.lineWidth=2; ctx.setLineDash([4,4]); ctx.beginPath(); let [px,py]=P(sel.x,sel.y); ctx.moveTo(px,py); for(const p of sel.path){ const [qx,qy]=P(p[0],p[1]); ctx.lineTo(qx,qy); } ctx.stroke(); ctx.setLineDash([]); }
  for(const a of S.agents){
    if(!a.alive||a.gone||a.st==='in') continue;
    if(a.x<x0||a.x>x1||a.y<y0||a.y>y1) continue;
    const [sx,sy]=P(a.x,a.y);
    const col=agentColor(a);
    const kid=a.age<14; const s = big? z*(kid?0.32:0.42) : Math.max(2.2,z*0.35);
    if(!big){ ctx.fillStyle=a.flags.zombie?'#76ff03':col; ctx.fillRect(sx-s/2,sy-s/2,s,s); if(z>6){ ctx.strokeStyle='#000'; ctx.lineWidth=1; ctx.strokeRect(sx-s/2,sy-s/2,s,s);} continue; }
    const bob = a.st==='walk'? Math.sin(performance.now()/90+a.id)*s*0.12:0;
    ctx.lineWidth=Math.max(1,z*0.08); ctx.strokeStyle='#000';
    // sombra
    ctx.fillStyle='rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(sx,sy+s*0.95,s*0.7,s*0.25,0,0,7); ctx.fill();
    // corpo
    ctx.fillStyle=a.flags.zombie?'#558b2f':col; ctx.beginPath(); ctx.roundRect? ctx.roundRect(sx-s*0.6,sy-s*0.2+bob,s*1.2,s*1.15,s*0.3):ctx.rect(sx-s*0.6,sy-s*0.2+bob,s*1.2,s*1.15); ctx.fill(); ctx.stroke();
    // cabeça
    ctx.fillStyle=a.flags.zombie?'#9ccc65':a.skin; ctx.beginPath(); ctx.arc(sx,sy-s*0.65+bob,s*0.55,0,7); ctx.fill(); ctx.stroke();
    // cabelo
    if(a.age>4&&!a.flags.zombie){ ctx.fillStyle=a.age>65?'#e0e0e0':a.hair; ctx.beginPath(); ctx.arc(sx,sy-s*0.8+bob,s*0.5,Math.PI,0); ctx.fill(); if(a.sex==='F'){ ctx.fillRect(sx-s*0.55,sy-s*0.8+bob,s*0.2,s*0.6); ctx.fillRect(sx+s*0.35,sy-s*0.8+bob,s*0.2,s*0.6);} }
    if(z>=20){ ctx.fillStyle='#000'; ctx.fillRect(sx-s*0.22,sy-s*0.7+bob,s*0.1,s*0.12); ctx.fillRect(sx+s*0.12,sy-s*0.7+bob,s*0.1,s*0.12); }
    if(a.flags.sick&&!a.flags.zombie){ ctx.fillStyle='#76ff03'; ctx.font=`${s*0.8}px sans-serif`; ctx.fillText('🤢',sx+s*0.4,sy-s*1.2); }
    if(a.flags.cult){ ctx.fillStyle='#4a148c'; ctx.fillRect(sx-s*0.6,sy-s*0.2+bob,s*1.2,s*0.25); }
    if(isProtag(a)){ ctx.fillStyle='#ffeb3b'; ctx.font=`${s*0.9}px sans-serif`; ctx.fillText('★',sx-s*0.3,sy-s*1.4+bob); }
    if(a.id===S.mayor){ ctx.font=`${s*0.8}px sans-serif`; ctx.fillText('🎩',sx-s*0.4,sy-s*1.15+bob); }
  }
  if(sel&&sel.alive){ let sx,sy; if(sel.st==='in'){ const B=S.bld[sel.inB]; [sx,sy]=P(B?B.dx:sel.x,B?B.dy:sel.y); } else [sx,sy]=P(sel.x,sel.y); ctx.strokeStyle='#ffeb3b'; ctx.lineWidth=2.5; ctx.beginPath(); ctx.arc(sx,sy,Math.max(8,z*0.9)+Math.sin(performance.now()/200)*2,0,7); ctx.stroke(); }
  // inundação
  if(S.flood>0){
    S.flood=Math.min(1,S.flood+0.006); const line=S.floodLine; const top=S.map.landRows+8-(S.map.landRows+8-line)*Math.min(1,S.flood*2)*(S.flood>0.6?Math.max(0,(1-S.flood)/0.4):1);
    const [,syTop]=P(0,top); ctx.fillStyle='rgba(30,110,200,0.7)'; ctx.fillRect(0,syTop,W,H-syTop);
    ctx.fillStyle='rgba(255,255,255,0.7)'; for(let i=0;i<W;i+=14){ ctx.fillRect(i,syTop-3+Math.sin(i/20+performance.now()/150)*3,10,4); }
    if(S.flood>=1) S.flood=0;
  }
  // noite
  if(night>0){ ctx.fillStyle=`rgba(10,15,50,${night})`; ctx.fillRect(0,0,W,H); }
  // partículas
  for(let i=parts.length-1;i>=0;i--){ const p=parts[i]; p.life++; p.x+=p.vx; p.y+=p.vy; if(p.type==='coin'||p.type==='confetti') p.vy+=0.004; if(p.life>p.max){ parts.splice(i,1); continue; }
    const [sx,sy]=P(p.x,p.y); const al=1-p.life/p.max; ctx.globalAlpha=al;
    if(p.type==='coin'){ ctx.fillStyle='#ffd600'; ctx.beginPath(); ctx.arc(sx,sy,Math.max(2,z*0.22),0,7); ctx.fill(); ctx.strokeStyle='#000'; ctx.lineWidth=1; ctx.stroke(); }
    else if(p.type==='confetti'){ ctx.fillStyle=p.col; ctx.fillRect(sx,sy,Math.max(2,z*0.25),Math.max(2,z*0.15)); }
    else if(p.type==='boom'){ ctx.fillStyle=p.life<15?'#ffeb3b':p.life<30?'#ff6d00':'#555'; ctx.beginPath(); ctx.arc(sx,sy,z*(0.4+p.life/30),0,7); ctx.fill(); }
    else { const em={ghost:'👻',boat:'🚣',bite:'🩸',hit:'💥'}[p.type]||'✨'; ctx.font=`${Math.max(12,z*1.2)}px sans-serif`; ctx.fillText(em,sx-z*0.5,sy-p.life*0.6); }
    ctx.globalAlpha=1; }
  // balões de fala
  const now=performance.now(); bubbles=bubbles.filter(b=>now-b.t<3200);
  ctx.font='12px system-ui,sans-serif';
  for(const bb of bubbles){ const a=S.agents[bb.id]; if(!a||!a.alive||a.st==='in') continue; if(a.x<x0||a.x>x1||a.y<y0||a.y>y1) continue;
    const [sx,sy]=P(a.x,a.y); const txt=bb.text.length>46?bb.text.slice(0,45)+'…':bb.text; const tw=Math.min(220,ctx.measureText(txt).width)+12; const bx=sx-tw/2, by=sy-Math.max(20,z*1.4)-22;
    ctx.globalAlpha=Math.min(1,(3200-(now-bb.t))/400);
    ctx.fillStyle=a.flags.zombie?'#ccff90':'#fff'; ctx.strokeStyle='#000'; ctx.lineWidth=2; ctx.beginPath(); ctx.roundRect?ctx.roundRect(bx,by,tw,20,8):ctx.rect(bx,by,tw,20); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx-4,by+20); ctx.lineTo(sx,by+27); ctx.lineTo(sx+4,by+20); ctx.fill(); ctx.stroke();
    ctx.fillStyle='#111'; ctx.fillText(txt,bx+6,by+14,tw-10); ctx.globalAlpha=1; }
  if(flashT>0){ ctx.fillStyle=flashC; ctx.globalAlpha=flashT*0.45; ctx.fillRect(0,0,W,H); ctx.globalAlpha=1; flashT=Math.max(0,flashT-0.03); }
  if(tool){ ctx.fillStyle='#000a'; ctx.fillRect(0,H-30,W,30); ctx.fillStyle='#fff'; ctx.font='bold 13px system-ui'; ctx.fillText(`${TOOLS[tool].e} ${TOOLS[tool].n}${toolArg&&TOOLS[tool].pickType?' ('+BT[toolArg].n+')':''}: toque no mapa  ·  ✖ para cancelar`,10,H-11); }
}
let insideCache={d:-1,m:-1,map:{}};
function countInside(id){ if(insideCache.m!==Math.floor(S.min/30)){ insideCache.m=Math.floor(S.min/30); insideCache.map={}; for(const a of S.agents){ if(a.alive&&!a.gone&&a.st==='in') insideCache.map[a.inB]=(insideCache.map[a.inB]||0)+1; } } return insideCache.map[id]||0; }

// ---------- entrada (toque, mouse, pinça) ----------
const ptrs=new Map(); let pinch0=null, drag0=null, moved=false;
cv.addEventListener('pointerdown',e=>{ cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY}); moved=false;
  if(ptrs.size===1) drag0={x:e.clientX,y:e.clientY,cx:cam.x,cy:cam.y};
  if(ptrs.size===2){ const [p,q]=[...ptrs.values()]; pinch0={d:Math.hypot(p.x-q.x,p.y-q.y),z:cam.z}; } });
cv.addEventListener('pointermove',e=>{ if(!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptrs.size===2&&pinch0){ const [p,q]=[...ptrs.values()]; const d=Math.hypot(p.x-q.x,p.y-q.y); cam.z=clamp(pinch0.z*d/pinch0.d,3,48); moved=true; }
  else if(ptrs.size===1&&drag0){ const dx=e.clientX-drag0.x, dy=e.clientY-drag0.y; if(Math.abs(dx)+Math.abs(dy)>6){ moved=true; cam.follow=-1; } if(moved){ cam.x=drag0.cx-dx/cam.z; cam.y=drag0.cy-dy/cam.z; } } });
const endPtr=e=>{ const had=ptrs.has(e.pointerId); ptrs.delete(e.pointerId); if(ptrs.size<2) pinch0=null; if(ptrs.size===0){ if(had&&!moved) tapAt(e.clientX,e.clientY); drag0=null; } else if(ptrs.size===1){ const p=[...ptrs.values()][0]; drag0={x:p.x,y:p.y,cx:cam.x,cy:cam.y}; } };
cv.addEventListener('pointerup',endPtr); cv.addEventListener('pointercancel',e=>{ptrs.delete(e.pointerId);pinch0=null;drag0=null;});
cv.addEventListener('wheel',e=>{ e.preventDefault(); const r=cv.getBoundingClientRect(); const mx=e.clientX-r.left, my=e.clientY-r.top; const W=cv.width/DPR,H=cv.height/DPR;
  const wx=(mx-W/2)/cam.z+cam.x, wy=(my-H/2)/cam.z+cam.y; cam.z=clamp(cam.z*(e.deltaY<0?1.15:1/1.15),3,48); cam.x=wx-(mx-W/2)/cam.z; cam.y=wy-(my-H/2)/cam.z; },{passive:false});
function screenToWorld(cx,cy){ const r=cv.getBoundingClientRect(); const W=cv.width/DPR,H=cv.height/DPR; return [(cx-r.left-W/2)/cam.z+cam.x,(cy-r.top-H/2)/cam.z+cam.y]; }
function tapAt(cx,cy){
  if(!S) return; const [x,y]=screenToWorld(cx,cy);
  if(tool){ const T=TOOLS[tool]; T.fn(x,y,toolArg); if(typeof refreshUI==='function') refreshUI(); return; }
  let best=null,bd=(Math.max(14,cam.z*0.9)/cam.z)**2;
  for(const a of S.agents){ if(!a.alive||a.gone||a.st==='in') continue; const d=dist2(a.x,a.y,x,y); if(d<bd){bd=d;best=a;} }
  if(best){ selectAgent(best.id); return; }
  const b=bldAt(x,y); if(b) selectBuilding(b.id); else { selId=-1; selB=-1; if(typeof closeSheet==='function') closeSheet(); }
}
