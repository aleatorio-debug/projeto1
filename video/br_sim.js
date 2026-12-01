// Simulação determinística de Battle Royale (roda no Node e no navegador)
(function(G){
function rng(seed){ let s=seed>>>0; return ()=>{ s=(s+0x6D2B79F5)|0; let t=s; t=Math.imul(t^t>>>15,1|t); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const NM=['Miguel','Arthur','Heitor','Davi','Gabriel','Pedro','Lucas','Rafael','Bruno','Thiago','Diego','Paulo','Carlos','José','Fernando','Ricardo','Caio','Enzo','Jonas','Júlio','Wesley','Cleiton','Edson','Raimundo','Joaquim','Anderson','Renato','Sérgio','Fábio','André','Igor','Kauã','Ryan','Henrique','Bento','Wagner','Ronaldo','Geraldo','Robson','Tião'];
const NF=['Helena','Alice','Laura','Maria','Valentina','Sophia','Isabela','Manuela','Júlia','Larissa','Letícia','Olívia','Francisca','Elisa','Ana','Beatriz','Camila','Fernanda','Patrícia','Aline','Bruna','Carla','Gabriela','Luana','Mariana','Priscila','Renata','Sandra','Vanessa','Josefa','Rosa','Lúcia','Marta','Tereza','Cláudia','Regina','Sônia','Kelly','Yasmin','Cecília'];
const SH=['#e74c3c','#3498db','#2ecc71','#f1c40f','#9b59b6','#e67e22','#1abc9c','#ecf0f1','#ff6b9d','#00b894','#6c5ce7','#fdcb6e','#0984e3','#b2bec3','#fab1a0'];
const POIS=[['Centro',500,470,1.0],['Porto',230,700,0.6],['Mansão',760,250,0.7],['Fazenda',250,280,0.45],['Usina',780,720,0.55],['Shopping',560,760,0.65],['Escola',380,560,0.5],['Floresta',650,520,0.25]];
function create(seed, N, protag){
  const r=rng(seed); const R=(a,b)=>a+(b-a)*r(); const g=()=>{ let u=0,v=0; while(!u)u=r(); while(!v)v=r(); return Math.sqrt(-2*Math.log(u))*Math.cos(6.2832*v); };
  const cl=v=>v<0?0:v>1?1:v;
  const W={seed,N,t:0,agents:[],pois:POIS.map(p=>({n:p[0],x:p[1],y:p[2],loot:Math.round(p[3]*160),hot:p[3]})),events:[],teams:{},nextTeam:1,
    zone:{x:500,y:500,r:560,tx:500,ty:500,tr:560,stage:0}, alive:N, r, kills:{}, bigTeam:0, bigTeamT:0, firstMinDeaths:0, crates:[], nextCrate:12, starved:0, nightKills:0, firstStarve:-1};
  const FOOD={Centro:150,Porto:120,'Mansão':90,Fazenda:520,Usina:60,Shopping:260,Escola:110,Floresta:380};
  for(const p of W.pois){ p.food=FOOD[p.n]||80; p.regen=(p.n==='Fazenda'||p.n==='Floresta')?4:0.5; }
  for(let i=0;i<N;i++){
    const sex=r()<0.5?'M':'F';
    const a={id:i,name:(sex==='M'?NM:NF)[Math.floor(r()*40)],sex,shirt:SH[Math.floor(r()*SH.length)],
      aggr:cl(0.5+g()*0.22),fea:cl(0.5+g()*0.22),loyal:cl(0.5+g()*0.2),emp:cl(0.5+g()*0.2),int:cl(0.5+g()*0.2),skill:cl(0.35+g()*0.2),age:Math.round(18+Math.pow(r(),1.3)*62),
      x:0,y:0,lx:0,ly:0,hp:1,wep:0,alive:true,team:0,kills:0,landT:R(6,20),dieT:-1,cause:'',hidden:false,tx:0,ty:0,place:'',heal:0,food:R(1.5,4)};
    a.fea=cl(a.fea-(a.aggr-0.5)*0.4);
    if(a.age>60){ a.skill*=0.6; }
    W.agents.push(a);
  }
  if(protag) protag.forEach((p,i)=>Object.assign(W.agents[i],p));
  // onde cai: agressivos no centro quente, medrosos nas bordas
  for(const a of W.agents){
    let x,y;
    if(r()<a.aggr*0.9-a.fea*0.3+0.15){ const p=pickPoi(W,r,a.aggr); x=p.x+g()*35; y=p.y+g()*35; a.place=p.n; }
    else { const ang=r()*6.2832, d=R(260,420)*(0.7+a.fea*0.4); x=500+Math.cos(ang)*d; y=500+Math.sin(ang)*d; a.place='borda'; }
    const d=Math.hypot(x-500,y-500); if(d>440){ x=500+(x-500)*440/d; y=500+(y-500)*440/d; }
    a.lx=x; a.ly=y; a.x=500+(r()-0.5)*900; a.y=-60;
  }
  return W;
}
function pickPoi(W,r,aggr){ let tot=0; const w=W.pois.map(p=>{ const v=Math.pow(p.hot,1+aggr*2); tot+=v; return v; }); let x=r()*tot; for(let i=0;i<w.length;i++){ x-=w[i]; if(x<=0) return W.pois[i]; } return W.pois[0]; }
const STAGES=[[60,110,300],[150,190,170],[215,245,80],[265,285,25],[295,315,0]];
const DAY=3.15; const dayOf=t=>Math.floor(t/DAY)+1; const isNight=t=>{ const f=(t/DAY)%1; return f>0.7||f<0.06; };
function ev(W,type,o){ W.events.push({t:W.t,type,...o}); }
function kill(W,a,by,cause){
  if(!a.alive) return; a.alive=false; a.dieT=W.t; a.cause=cause; W.alive--; if(W.t<80) W.firstMinDeaths++;
  if(by){ by.kills++; if(a.wep>by.wep){ by.wep=a.wep; } by.hp=Math.max(0.05,by.hp); }
  ev(W,'kill',{a:a.id,by:by?by.id:-1,cause,x:a.x,y:a.y,alive:W.alive});
  if(a.team){ const T=W.teams[a.team]; if(T){ T.m=T.m.filter(id=>id!==a.id); if(T.leader===a.id) T.leader=T.m[0]??-1; } }
}
function step(W,dt){
  const r=W.r; W.t+=dt; const t=W.t; const A=W.agents; const Z=W.zone;
  // zona
  for(let i=0;i<STAGES.length;i++){ const [s,e,rad]=STAGES[i];
    if(t>=s-20&&Z.stage===i){ Z.stage=i+1; const ang=r()*6.2832, d=r()*(Z.r-rad)*0.6; Z.sx=Z.x;Z.sy=Z.y;Z.sr=Z.r; Z.tx=Z.x+Math.cos(ang)*d; Z.ty=Z.y+Math.sin(ang)*d; Z.tr=rad; Z.s=s;Z.e=e; ev(W,'zone',{stage:i+1}); }
  }
  if(Z.s!==undefined&&t>=Z.s){ const k=Math.min(1,(t-Z.s)/(Z.e-Z.s)); Z.x=Z.sx+(Z.tx-Z.sx)*k; Z.y=Z.sy+(Z.ty-Z.sy)*k; Z.r=Z.sr+(Z.tr-Z.sr)*k; }
  const night=isNight(t);
  for(const p of W.pois) p.food=Math.min(p.food+p.regen*dt/DAY,600);
  if(dayOf(t)>=W.nextCrate&&t>40){ W.nextCrate+=8; const ang=r()*6.2832, d=r()*Z.r*0.55; const c={id:W.crates.length,x:Z.x+Math.cos(ang)*d,y:Z.y+Math.sin(ang)*d,t,open:false}; W.crates.push(c); ev(W,'crate',{c:c.id,x:c.x,y:c.y}); }
  // grade espacial
  const grid=new Map(); const key=(x,y)=>((x/40)|0)*1000+((y/40)|0);
  for(const a of A){ if(!a.alive||t<a.landT) continue; const k=key(a.x,a.y); let c=grid.get(k); if(!c) grid.set(k,c=[]); c.push(a); }
  const near=(a,rad)=>{ const out=[]; const gx=(a.x/40)|0, gy=(a.y/40)|0, n=Math.ceil(rad/40); for(let i=-n;i<=n;i++) for(let j=-n;j<=n;j++){ const c=grid.get((gx+i)*1000+gy+j); if(c) for(const b of c) if(b!==a&&b.alive){ const d=Math.hypot(b.x-a.x,b.y-a.y); if(d<rad) out.push([b,d]); } } return out; };
  const few=W.alive<40;
  for(const a of A){
    if(!a.alive) continue;
    if(t<a.landT){ // caindo de paraquedas
      const k=Math.min(1,t/a.landT); a.x=a.x+(a.lx-a.x)*Math.min(1,dt*1.8/(a.landT-t+0.3)); a.y=-60+(a.ly+60)*Math.pow(k,0.8); continue;
    }
    if(a.y<a.ly-1&&t<a.landT+1){ a.x=a.lx; a.y=a.ly; ev(W,'land',{a:a.id}); }
    a.food-=dt/DAY*(a.age<16?0.8:1);
    if(a.food<0){ a.food=0; a.hp-=0.06*dt/DAY; if(a.hp<=0){ if(W.firstStarve<0) W.firstStarve=t; W.starved++; kill(W,a,null,'fome'); continue; } }
    for(const p of W.pois){ if(a.food<4&&p.food>1&&Math.abs(p.x-a.x)<32&&Math.abs(p.y-a.y)<32&&r()<0.25){ const g=Math.min(2,p.food); p.food-=g; a.food+=g; } }
    for(const c of W.crates){ if(!c.open&&Math.hypot(c.x-a.x,c.y-a.y)<10){ c.open=true; c.by=a.id; a.wep=3; a.food+=8; ev(W,'crateopen',{c:c.id,a:a.id}); } }
    // alvo
    let tx=a.x,ty=a.y, spd=7+a.int*3;
    const dz=Math.hypot(a.x-Z.x,a.y-Z.y);
    const T=a.team?W.teams[a.team]:null; const L=T&&T.leader>=0&&T.leader!==a.id?A[T.leader]:null;
    const nb=near(a,90);
    const enemies=nb.filter(([b])=>!(a.team&&b.team===a.team)&&t>=b.landT);
    const safeR=(Z.tr!==undefined?Math.min(Z.r,Z.tr+ (Z.r-Z.tr)*0.3):Z.r);
    if(dz>Z.r*0.92 || (a.int>0.55&&Math.hypot(a.x-Z.tx,a.y-Z.ty)>Z.tr*0.9&&t>Z.s-25)){ tx=Z.tr!==undefined&&t>Z.s-25?Z.tx:Z.x; ty=Z.tr!==undefined&&t>Z.s-25?Z.ty:Z.y; }
    else if(night&&a.aggr<0.7&&!L){ tx=a.x; ty=a.y; a.hidden=a.fea>0.4; }
    else if(a.food<1.2&&!L){ let best=null,bd=1e9; for(const p of W.pois){ if(p.food<3) continue; const d=Math.hypot(p.x-a.x,p.y-a.y)*(1.3-a.int*0.6)+(Math.hypot(p.x-Z.x,p.y-Z.y)>Z.r?400:0); if(d<bd){bd=d;best=p;} } if(best){ tx=best.x; ty=best.y; } }
    else if(W.crates.some(c=>!c.open&&Math.hypot(c.x-a.x,c.y-a.y)<170)&&(a.aggr>0.45||a.food<2)){ const c=W.crates.filter(c=>!c.open).sort((p,q)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(q.x-a.x,q.y-a.y))[0]; tx=c.x; ty=c.y; }
    else if(L){ tx=L.x+((a.id%7)-3)*4; ty=L.y+((a.id%5)-2)*4; }
    else if(a.wep<1){ let best=null,bd=1e9; for(const p of W.pois){ if(p.loot<=0) continue; const d=Math.hypot(p.x-a.x,p.y-a.y); if(d<bd){bd=d;best=p;} } if(best&&bd<220){ tx=best.x; ty=best.y; if(bd<30&&r()<0.2){ best.loot--; a.wep=Math.min(3,a.wep+1+(r()<0.3?1:0)); } } else if(r()<0.01) a.wep=Math.max(a.wep,0.5); }
    else if(enemies.length && a.aggr>0.55){ const [b]=enemies.sort((x,y)=>x[1]-y[1])[0]; tx=b.x; ty=b.y; }
    else if(enemies.length && a.fea>0.55){ const [b]=enemies.sort((x,y)=>x[1]-y[1])[0]; tx=a.x+(a.x-b.x); ty=a.y+(a.y-b.y); spd*=1.15; }
    else if(a.fea>0.6){ a.hidden=true; tx=a.x; ty=a.y; }
    else { if(!a.tx||r()<0.01||Math.hypot(a.tx-a.x,a.ty-a.y)<5){ const ang=r()*6.2832, d=r()*Math.min(Z.r,300)*0.7; a.tx=Z.x+Math.cos(ang)*d; a.ty=Z.y+Math.sin(ang)*d; } tx=a.tx; ty=a.ty; }
    if(Math.hypot(tx-a.x,ty-a.y)>2) a.hidden=false;
    if(a.age>60) spd*=0.75;
    if(night) spd*=a.aggr>0.7?0.9:0.35;
    const dx=tx-a.x, dy=ty-a.y, d=Math.hypot(dx,dy)||1; const mv=Math.min(d,spd*dt); a.x+=dx/d*mv; a.y+=dy/d*mv;
    // fora da zona
    if(Math.hypot(a.x-Z.x,a.y-Z.y)>Z.r-(Z.r<12?12:0)){ a.hp-=0.012*Z.stage*dt*4; if(a.hp<=0){ kill(W,a,null,'zona'); continue; } }
    if(T&&a.food>3){ for(const [b,dd] of nb) if(b.team===a.team&&dd<20&&b.food<1){ a.food-=1; b.food+=1; break; } }
    // cura do time
    const inZone=Math.hypot(a.x-Z.x,a.y-Z.y)<=Z.r-(Z.r<12?12:0);
    if(T&&a.emp>0.68&&inZone){ for(const [b,dd] of nb) if(b.team===a.team&&dd<20&&b.hp<1){ b.hp=Math.min(1,b.hp+0.03*dt*4); a.heal+=0.03*dt*4; } }
    else if(a.hp<1&&inZone) a.hp=Math.min(1,a.hp+0.004*dt);
    // encontros
    let met=0;
    for(const [b,dd] of nb.sort((x,y)=>x[1]-y[1])){
      if(met>=1) break;
      if(dd>16||!b.alive||!a.alive||b.id<a.id||t<b.landT) continue;
      met++;
      const same=a.team&&a.team===b.team;
      if(same){ // traição no fim
        if((W.alive<=60||W.zone.stage>=4) && r()<(1-Math.min(a.loyal,b.loyal))*0.02*dt*4){ const tr=a.loyal<b.loyal?a:b, vi=tr===a?b:a; ev(W,'betray',{a:tr.id,b:vi.id}); leave(W,tr); duel(W,tr,vi,r,true); }
        continue;
      }
      const hidden=(a.hidden||b.hidden)&&r()<0.85;
      if(hidden) continue;
      const hung=(a.food<=0.01||b.food<=0.01)?0.35:0; const wantFight=Math.max(0.05,(Math.max(a.aggr,b.aggr)+hung)*(few?1.6:1)*(t<90?1.3:1)*(night?(Math.max(a.aggr,b.aggr)>0.7?1.4:0.4):1)-(a.wep+b.wep===0?0.35:0));
      const ally=(a.aggr<0.6&&b.aggr<0.6&&(a.loyal+b.loyal+a.emp+b.emp)/4>0.48&&W.alive>60);
      if(ally&&r()<0.25*dt*4){ join(W,a,b); continue; }
      if(r()<wantFight*0.012*dt*4*(few?4:1)*(Z.stage>=4?2.5:1)) duel(W,a,b,r,false);
    }
  }
  // maior time
  for(const k in W.teams){ const T=W.teams[k]; const n=T.m.filter(id=>A[id].alive).length; if(n>W.bigTeam){ W.bigTeam=n; W.bigTeamT=t; W.bigTeamId=+k; } }
  if(W.alive<=60) for(const k in W.teams){ const T=W.teams[k]; if(T.m.length>1&&!T.split&&(W.alive<=12||W.zone.stage>=5)){ T.split=true; for(const id of T.m) A[id].team=0; ev(W,'teamend',{team:+k}); } }
}
function join(W,a,b){
  let ta=a.team?W.teams[a.team]:null, tb=b.team?W.teams[b.team]:null;
  if(ta&&tb&&ta!==tb){ const [big,small]=ta.m.length>=tb.m.length?[ta,tb]:[tb,ta]; if(big.m.length+small.m.length>70) return; for(const id of small.m){ W.agents[id].team=big.id; big.m.push(id);} delete W.teams[small.id]; return; }
  if(!ta&&!tb){ const id=W.nextTeam++; const lead=a.loyal+a.int>b.loyal+b.int?a:b; W.teams[id]={id,m:[a.id,b.id],leader:lead.id,born:W.t}; a.team=b.team=id; ev(W,'team',{team:id,a:a.id,b:b.id}); return; }
  const T=ta||tb, o=ta?b:a; if(T.m.length>70) return; o.team=T.id; T.m.push(o.id);
}
function leave(W,a){ const T=W.teams[a.team]; if(T){ T.m=T.m.filter(id=>id!==a.id); if(T.leader===a.id) T.leader=T.m[0]??-1; } a.team=0; }
function duel(W,a,b,r,betray){
  const pw=x=>(x.wep+0.4)*(0.5+x.skill+x.int*0.3)*(0.3+x.hp)*(x.age>65?0.6:1);
  let pa=pw(a), pb=pw(b); if(betray) pa*=1.8;
  const aw=r()<pa/(pa+pb); const w=aw?a:b, l=aw?b:a;
  ev(W,'shot',{a:w.id,b:l.id,x1:w.x,y1:w.y,x2:l.x,y2:l.y});
  if(l.fea>0.7&&!betray&&r()<0.35){ l.hp-=0.3; if(l.hp<=0) kill(W,l,w,'tiro'); else { l.x+= (l.x-w.x)*1.5; l.y+=(l.y-w.y)*1.5; } return; }
  w.hp-=0.15+r()*0.45*(Math.min(pa,pb)/Math.max(pa,pb));
  if(w.hp<=0){ kill(W,w,l,'tiro'); kill(W,l,null,'tiro'); return; }
  w.food+=l.food*0.8; l.food=0; if(isNight(W.t)) W.nightKills++;
  kill(W,l,w,betray?'traição':'tiro');
}
G.BR={create,step,STAGES,POIS,DAY,dayOf,isNight};
})(typeof window!=='undefined'?window:globalThis);
