// ===================== NÚCLEO =====================
const DPY = 24;               // dias por ano (cada dia ≈ meio mês)
const TILE = 16;
let S = null;                 // estado da simulação (JSON puro)
var mapDirty = true;
let R = null;                 // gerador aleatório atual

function mulberry(seed){ return {s:seed>>>0, next(){ this.s=(this.s+0x6D2B79F5)|0; let t=this.s; t=Math.imul(t^t>>>15,1|t); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }}; }
const rnd = ()=>R.next();
const rr = (a,b)=>a+(b-a)*rnd();
const ri = (a,b)=>Math.floor(rr(a,b+1));
const pick = arr=>arr[Math.floor(rnd()*arr.length)];
const chance = p=>rnd()<p;
const clamp = (v,a=0,b=1)=>v<a?a:v>b?b:v;
const gauss = (m=0,s=1)=>{ let u=0,v=0; while(!u)u=rnd(); while(!v)v=rnd(); return m+s*Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); };
const fmt = v=>{ v=Math.round(v); const neg=v<0; v=Math.abs(v); let s; if(v>=1e9) s=(v/1e9).toFixed(1)+' bi'; else if(v>=1e6) s=(v/1e6).toFixed(2)+' mi'; else if(v>=1e4) s=(v/1e3).toFixed(1)+' mil'; else s=v.toLocaleString('pt-BR'); return (neg?'-':'')+'R$ '+s; };
const pct = v=>Math.round(v*100)+'%';
const dist2 = (ax,ay,bx,by)=>(ax-bx)*(ax-bx)+(ay-by)*(ay-by);

function newState(opts){
  return {
    v:1, seed:opts.seed, rngS:0, expId:opts.expId, mapType:opts.mapType||'cidade',
    min: 6*60, day:0, startDay:0, speed:1, paused:false, ended:false,
    agents:[], bld:[], res:[], wallets:[], topics:{}, groups:{},
    laws:{government:true, taxRate:0.15, minWage:1412, ubi:0, police:0.5, gambling:false, phones:true, publicSalaries:false,
          sellLife:false, expelPoorest:false, snitchReward:false, aiAutomation:0, prizeMostKids:false, mayorCanChange:true, contract:'CLT'},
    eco:{P:1, Pw:1, baseIncome:0, treasury:50000, bankReserves:0, bankCollapsed:false, gdp:0, pext:1, crisis:1},
    mayor:-1, nextElection:4*DPY, candidates:[],
    stats:{crimes:0,births:0,deaths:0,marriages:0,divorces:0,thefts:0,fights:0,murders:0,expelled:0,firings:0,closed:0,dayCrimes:0},
    metrics:{t:[], series:{}}, log:[], protag:[], mode:'economia', exp:{}, map:null, followId:-1, nextId:0,
    survival:false, inventions:{}, flood:0, zombieCount:0,
  };
}

// ===================== MAPA =====================
// tiles: 0 grama,1 rua,2 água,3 areia,4 morro,5 floresta,6 piso,7 parede,8 terra
function genMap(type, pop){
  const m = {type, W:80, H:64, t:[], routing:'grid', block:8, landRows:48, lowY:30, hill:null};
  const set=(x,y,v)=>{ if(x>=0&&y>=0&&x<m.W&&y<m.H) m.t[y*m.W+x]=v; };
  if(type==='cidade'||type==='vila'){
    const small = type==='vila';
    m.W = small?56:80; m.H = small?48:64; m.landRows = small?32:48;
    for(let i=0;i<m.W*m.H;i++) m.t[i]=0;
    for(let y=0;y<m.H;y++) for(let x=0;x<m.W;x++){
      if(y>m.landRows+7) set(x,y,2); else if(y>m.landRows) set(x,y,3);
      else if(x%8===0||y%8===0) set(x,y,1);
      else if(x>=m.W-24 && y<=16) set(x,y,4);
    }
    m.hill = {x0:m.W-24,y1:16}; m.lowY = m.landRows-16;
  } else if(type==='ilha'||type==='duasilhas'){
    m.routing='direct';
    for(let i=0;i<m.W*m.H;i++) m.t[i]=2;
    const isl = type==='ilha'? [{cx:40,cy:32,rx:31,ry:24}] : [{cx:19,cy:32,rx:16,ry:24},{cx:61,cy:32,rx:16,ry:24}];
    m.islands = isl;
    for(let y=0;y<m.H;y++) for(let x=0;x<m.W;x++) for(const I of isl){
      const n = 0.08*Math.sin(x*0.5)+0.07*Math.cos(y*0.6);
      const d = ((x-I.cx)/I.rx)**2+((y-I.cy)/I.ry)**2;
      if(d<0.86+n) set(x,y,(d<0.45+n && rnd()<0.35)?5:0); else if(d<1+n) set(x,y,3);
    }
  } else if(type==='shopping'){
    m.routing='direct'; m.W=64; m.H=48;
    for(let y=0;y<m.H;y++) for(let x=0;x<m.W;x++) set(x,y,(x<2||y<2||x>=m.W-2||y>=m.H-2)?7:6);
  } else if(type==='sala'){
    m.routing='direct'; m.W=34; m.H=24;
    for(let y=0;y<m.H;y++) for(let x=0;x<m.W;x++) set(x,y,(x<1||y<1||x>=m.W-1||y>=m.H-1)?7:6);
  }
  return m;
}
const tileAt=(x,y)=>{ const m=S.map; x|=0;y|=0; if(x<0||y<0||x>=m.W||y>=m.H) return 2; return m.t[y*m.W+x]; };
const isLand=(x,y)=>{ const t=tileAt(x,y); return t!==2 && t!==7; };

function addBld(type,x,y,w,h,extra){
  const d = BT[type]; const b = {id:S.bld.length,type,x,y,w,h,cash:0,owner:-1,closed:false,cap:d.cap||0,occ:0,stock:0,fire:0,built:S.day,...(extra||{})};
  // porta: ponto na rua adjacente
  b.dx = x+w/2; b.dy = y+h/2;
  if(S.map.routing==='grid'){
    const top = y-1, bot = y+h;
    if(top%8===0) { b.dy = top+0.5; } else if(bot%8===0){ b.dy = bot+0.5; }
  }
  if(d.jobs){ b.jobs = d.jobs.map(j=>({t:j[0],sal:j[1],req:j[2],w:-1})); }
  if(d.kind==='work'&&type!=='igreja') b.cash = 8000;
  S.bld.push(b); return b;
}

function buildCity(pop){
  const m=S.map, small=m.type==='vila';
  const bw=Math.floor(m.W/8), bh=Math.floor(m.landRows/8);
  const lots=[];
  const cBX=Math.floor(bw/2)-1, cBY=Math.floor(bh/2)-1;
  for(let by=0;by<bh;by++) for(let bx=0;bx<bw;bx++){
    const x0=bx*8+1, y0=by*8+1;
    if(bx===cBX&&by===cBY){ addBld('praca',x0,y0,7,7); continue; }
    if(!small && bx===1&&by===bh-1){ addBld('parque',x0,y0,7,7); continue; }
    const hill = x0>=m.hill.x0 && y0<=m.hill.y1;
    for(const [ox,oy] of [[0,0],[4,0],[0,4],[4,4]]) lots.push({x:x0+ox,y:y0+oy,hill,low:y0>=m.lowY,by,bx});
  }
  // embaralha mantendo preferências
  lots.sort(()=>rnd()-0.5);
  const take=(pred)=>{ const i=lots.findIndex(pred); if(i<0) return null; return lots.splice(i,1)[0]; };
  const put=(type,pred)=>{ const L=take(pred||(l=>!l.hill))||take(()=>true); if(!L) return null; return addBld(type,L.x,L.y,3,3,{hill:L.hill,low:L.low}); };
  const essentials = small? ['prefeitura','escola','mercado','igreja','bar','hospital','delegacia','banco','restaurante','loja']
    : ['prefeitura','hospital','escola','escola','banco','delegacia','mercado','mercado','igreja','igreja','bar','bar','restaurante','restaurante','loja','loja','loja'];
  for(const t of essentials) put(t, l=>!l.hill && !l.low);
  // moradias: morro com casas, beira-mar com prédios
  let cap=0; const need=pop*1.35;
  while(cap<need && lots.length){
    const hillLot = lots.find(l=>l.hill);
    let b;
    if(hillLot && rnd()<0.5){ lots.splice(lots.indexOf(hillLot),1); b=addBld(rnd()<0.5?'casa':'barraco',hillLot.x,hillLot.y,3,3,{hill:true}); }
    else b = put(small||rnd()<0.45?'casa':'predio', l=>!l.hill);
    if(!b) break; cap+=b.cap;
  }
  // trabalho
  const adults = pop*0.62; let jobs=S.bld.reduce((s,b)=>s+(b.jobs?b.jobs.length:0),0);
  const wtypes = small? ['fazenda','fazenda','mercado','loja','fazenda'] : ['fabrica','fabrica','escritorio','escritorio','loja','restaurante','mercado','fazenda','laboratorio','fabrica','escritorio'];
  let wi=0;
  while(jobs<adults*0.93 && lots.length){ const b=put(wtypes[wi++%wtypes.length], l=>!l.hill); if(!b) break; jobs+=b.jobs.length; }
  // o resto vira lote vazio
  while(lots.length){ const L=lots.pop(); addBld('lote',L.x,L.y,3,3,{hill:L.hill,low:L.low}); }
  S.eco.salaryMul = small?0.55:1;
}

function buildIsland(){
  // fogueira/acampamento + recursos naturais
  const m=S.map;
  for(const [k,I] of m.islands.entries()){
    S.bld.push({id:S.bld.length,type:'praca',x:I.cx-2,y:I.cy-2,w:4,h:4,dx:I.cx,dy:I.cy,cap:0,occ:0,island:k,camp:true});
    for(let i=0;i<26;i++){
      let x,y,tries=0; do{ x=I.cx+rr(-I.rx,I.rx)*0.85; y=I.cy+rr(-I.ry,I.ry)*0.85; tries++; } while(tileAt(x,y)!==0&&tileAt(x,y)!==5&&tries<50);
      S.res.push({x,y,type:'fruta',amt:30,max:30,regen:1.4,island:k});
    }
    for(let i=0;i<14;i++){
      const ang=rnd()*Math.PI*2; const x=I.cx+Math.cos(ang)*I.rx*0.97, y=I.cy+Math.sin(ang)*I.ry*0.97;
      S.res.push({x,y,type:'peixe',amt:25,max:25,regen:1.2,island:k});
    }
  }
}

function buildMall(){
  const m=S.map;
  const types=['mercado','restaurante','loja_s','loja_s','restaurante','mercado','loja_s','loja_s','loja_s','restaurante','loja_s','mercado'];
  let i=0;
  for(let x=3;x<m.W-8;x+=7){ const t=types[i++%types.length]; const b=addBld(t,x,2,6,6); b.dy=8.5; b.stock=t==='mercado'?9000:t==='restaurante'?5000:600; }
  for(let x=3;x<m.W-8;x+=7){ const t=types[i++%types.length]; const b=addBld(t,x,m.H-8,6,6); b.dy=m.H-8.5; b.stock=t==='mercado'?9000:t==='restaurante'?5000:600; }
  const fc=addBld('praca_alim',24,18,16,12); fc.dx=32; fc.dy=24;
  // "moradias": lojas vazias viram dormitórios
  for(const [x,y] of [[4,13],[4,24],[50,13],[50,24],[13,13],[42,13],[13,30],[42,30]]){ const b=addBld('casa',x,y,7,6); b.cap=Math.ceil(S.targetPop/8)+6; b.n='Dormitório'; }
}

function buildSala(){
  const b=addBld('praca',8,7,18,10); b.dx=17; b.dy=12; b.n='Sala de reunião';
  const h=addBld('casa',1,1,6,5); h.cap=20; h.n='Quartos';
}

// ===================== PESSOAS =====================
function genTraits(parents){
  const t={};
  for(const k of TK){
    if(parents&&parents.length){ const pm=parents.reduce((s,p)=>s+p.t[k],0)/parents.length; t[k]=clamp(pm*0.5+0.25+gauss(0,0.17)); }
    else t[k]=clamp(gauss(0.5,0.2));
  }
  // correlações leves
  t.gull=clamp(t.gull - (t.int-0.5)*0.35 - (t.ske-0.5)*0.25);
  t.lazy=clamp(t.lazy - (t.amb-0.5)*0.3);
  t.pat=clamp(t.pat - (t.imp-0.5)*0.35);
  t.emp=clamp(t.emp + (t.agr-0.5)*0.3);
  return t;
}
function computeArch(a){
  const sc = ARCH.map(A=>[A.id, A.s(a.t)+ (A.id==='genio'&&a.iq<125?-1:0)]).sort((x,y)=>y[1]-x[1]);
  a.arch = [sc[0][0], sc[1][0]!=='comum'&&sc[1][1]>0?sc[1][0]:null].filter(Boolean);
}
function iqOf(a){ return Math.round(55+a.t.int*90); }

function createAgent(o={}){
  const sex = o.sex || (chance(0.5)?'M':'F');
  const parents = o.parents||null;
  const t = o.traits ? {...o.traits} : genTraits(parents);
  const first = sex==='M'?pick(NOMES_M):pick(NOMES_F);
  const last = o.last || pick(SOBRENOMES);
  const a = {
    id:S.nextId++, first, last, name:first+' '+last, sex, age:o.age??rr(0,80), alive:true, gone:false,
    x:0,y:0, path:[], st:'in', inB:-1, act:'casa', why:'', nextDec:0,
    home:-1, work:-1, job:null, money:0, debt:0, health:clamp(gauss(0.85,0.1)), happy:0.6, stress:0.2,
    t, iq:0, arch:[], quirks:[], value:pick(VALORES), hobby:pick(HOBBIES), relig:pick(RELIGIOES), style:pick(ESTILOS),
    pol:clamp(gauss(0,0.45),-1,1), edu:0, orient:chance(0.9)?'h':'o', maxAge:clamp(gauss(79,9),45,104),
    spouse:-1, partner:-1, kids:[], parents:parents?parents.map(p=>p.id):[], rel:{},
    beliefs:{}, flags:{}, log:[], food:3, wood:0, addict:0, bankShare:rr(0.3,0.95), contract:'CLT', yearsSold:0,
    shirt:pick(SHIRTS), skin:o.skin||pick(SKINS), hair:pick(HAIRS), group:-1, jail:0, thought:'', lastTalk:null, kidsPrize:0, wakeH:6, sleepH:22,
  };
  if(parents&&parents.length){ a.skin = chance(0.5)?parents[0].skin:(parents[1]||parents[0]).skin; }
  const nq = ri(1,3);
  for(let i=0;i<nq;i++){ const q=pick(QUIRKS); if(a.quirks.includes(q.n)) continue; a.quirks.push(q.n); if(q.d) for(const k in q.d) a.t[k]=clamp(a.t[k]+q.d[k]); if(q.f) a.flags[q.f]=true; }
  if(a.flags.semBanco) a.bankShare=0;
  a.iq = iqOf(a);
  a.edu = clamp(Math.round(a.t.int*2.4 + (a.t.pat-0.5) + rr(-0.6,0.6)),0,3); // 0 fundamental 1 médio 2 superior 3 pós
  a.wakeH = a.flags.madrugador?4:Math.round(5.5+a.t.lazy*3);
  a.sleepH = Math.round(21+a.t.ext*2+a.t.imp*1.5 - a.t.pat);
  if(a.flags.gamer) a.sleepH = 24;
  computeArch(a);
  S.agents.push(a);
  return a;
}
const A = id=>S.agents[id];
const alive = ()=>S.agents.filter(a=>a.alive&&!a.gone);
const isAdult = a=>a.age>=18;
const aName = id=>id>=0&&S.agents[id]?S.agents[id].first:'?';

function addLog(a,txt){ a.log.push({d:S.day,t:txt}); if(a.log.length>60) a.log.shift(); }
function narrate(txt, ids=[], important=false){
  const e={d:S.day,m:S.min,t:txt,ids,imp:important};
  S.log.push(e); if(S.log.length>500) S.log.shift();
  if(typeof onNarrate==='function') onNarrate(e);
}
function dateStr(d=S.day){ const y=Math.floor(d/DPY), dd=d%DPY; return `Ano ${y} · Dia ${dd+1}`; }
function getRel(a,b){ return a.rel[b.id]||0; }
function addRel(a,b,v){ a.rel[b.id]=clamp((a.rel[b.id]||0)+v,-1,1); }
function famIds(a){ const s=[...a.kids, ...a.parents]; if(a.spouse>=0) s.push(a.spouse); if(a.partner>=0) s.push(a.partner); return s; }

// cria a população inicial em famílias
function populate(pop, opts={}){
  const homes = S.bld.filter(b=>BT[b.type].kind==='res');
  let made=0, guard=0;
  const homeFor=(n)=>{ const cands=homes.filter(h=>h.occ+n<=h.cap); if(!cands.length) return null; return pick(cands); };
  while(made<pop && guard++<pop*4){
    const r=rnd(); const last=pick(SOBRENOMES);
    let members=[];
    const mk=(o)=>{ const a=createAgent({last,...o,...(opts.agent?opts.agent():{})}); members.push(a); return a; };
    if(opts.noFamilies || r<0.3 || pop-made<2){ mk({age:18+67*Math.pow(rnd(),1.5)}); }
    else if(r<0.55){ const h=mk({sex:'M',age:rr(20,80)}); const w=mk({sex:'F',age:clamp(h.age+gauss(-2,4),18,90)}); marry(h,w,true); }
    else if(r<0.9){ const h=mk({sex:'M',age:rr(24,55)}); const w=mk({sex:'F',age:clamp(h.age+gauss(-2,4),20,50)}); marry(h,w,true);
      const nk=ri(1,4); for(let k=0;k<nk&&made+members.length<pop;k++){ const c=createAgent({last,parents:[h,w],age:rr(0,Math.min(w.age-18,22))}); members.push(c); h.kids.push(c.id); w.kids.push(c.id); } }
    else { const p=mk({sex:chance(0.75)?'F':'M',age:rr(22,50)}); const nk=ri(1,3); for(let k=0;k<nk&&made+members.length<pop;k++){ const c=createAgent({last,parents:[p],age:rr(0,p.age-18)}); members.push(c); p.kids.push(c.id);} }
    const h = homes.length?homeFor(members.length):null;
    for(const a of members){ a.home = h?h.id:-1; if(h) h.occ++; made++; }
    // irmãos se conhecem / família se ama
    for(const a of members) for(const b of members) if(a!==b) a.rel[b.id]=clamp(0.55+gauss(0,0.2),-0.2,1);
  }
}
function marry(a,b,silent){
  a.spouse=b.id; b.spouse=a.id; a.partner=-1; b.partner=-1; a.rel[b.id]=Math.max(a.rel[b.id]||0,0.8); b.rel[a.id]=Math.max(b.rel[a.id]||0,0.8);
  if(!silent){ S.stats.marriages++; addLog(a,`Casou com ${b.name}`); addLog(b,`Casou com ${a.name}`); if(isProtag(a)||isProtag(b)) narrate(`💍 ${a.name} e ${b.name} se casaram.`,[a.id,b.id]); }
}
function isProtag(a){ return S.protag.includes(a.id); }

function assignJobs(){
  const workers = alive().filter(a=>a.age>=18&&a.age<65).sort((a,b)=>b.t.int-a.t.int);
  const slots=[]; for(const b of S.bld) if(b.jobs&&!b.closed) for(const j of b.jobs) slots.push({b,j});
  slots.sort((x,y)=>y.j.req-x.j.req);
  for(const s of slots){
    const cand = workers.filter(a=>!a.job && a.t.int>=s.j.req-0.05 + (chance(0.3)?0.1:0));
    if(!cand.length) continue;
    const a = cand[Math.floor(rnd()*Math.min(cand.length,6))];
    if(chance(a.t.lazy*0.25)) continue; // alguns nem procuram
    giveJob(a,s.b,s.j);
  }
}
function giveJob(a,b,j){ a.job={b:b.id,t:j.t,sal:Math.round(j.sal*(S.eco.salaryMul||1)*rr(0.9,1.15))}; j.w=a.id; a.work=b.id; }
function loseJob(a,why){
  if(!a.job) return; const b=S.bld[a.job.b]; if(b&&b.jobs){ const j=b.jobs.find(j=>j.w===a.id); if(j) j.w=-1; }
  if(why){ addLog(a,`Perdeu o emprego de ${a.job.t} (${why})`); if(isProtag(a)) narrate(`📉 ${a.name} perdeu o emprego de ${a.job.t} (${why}).`,[a.id]); }
  a.job=null; a.work=-1;
}
function initialWealth(){
  for(const a of alive()){
    const sal = a.job?a.job.sal:900;
    a.money = Math.max(0, sal * Math.exp(gauss(1.3,1.0)) * (0.4+a.t.pat) * (a.age>25?1.4:0.3));
    if(a.age<16) a.money=rr(0,80);
    if(a.flags.herdeiro) a.money += rr(150000,900000);
    if(chance(0.02) && a.age>30) a.money += rr(200000,2000000);
  }
  // donos de negócios
  for(const b of S.bld){
    if(!b.jobs || BT[b.type].kind!=='work') continue;
    const cands = alive().filter(a=>a.age>25&&a.age<75&&a.owns===undefined).sort((x,y)=>(y.t.amb+y.money/1e5)-(x.t.amb+x.money/1e5));
    const o = cands[Math.floor(rnd()*Math.min(10,cands.length))];
    if(o){ b.owner=o.id; o.owns=b.id; o.money+=rr(20000,120000); }
  }
}

function pickProtagonists(){
  const L = alive().filter(a=>a.age>=8);
  const used=new Set(); const out=[];
  const choose=(fn,label)=>{ const c=L.filter(a=>!used.has(a.id)).sort((x,y)=>fn(y)-fn(x))[0]; if(c){ used.add(c.id); out.push({id:c.id,label}); } };
  choose(a=>a.t.ske+(a.age>20&&a.age<50?0.3:0),'acha tudo mentira');
  choose(a=>a.money/1e5+(a.age<70?0.5:0),'um dos mais ricos');
  choose(a=>a.t.int+(a.age>20&&a.age<50?0.3:0),'o mais inteligente');
  choose(a=>a.age>=8&&a.age<=12?2-Math.abs(a.age-9)*0.1:0,'a criança');
  S.protag = out.map(o=>o.id); S.protagLabel = Object.fromEntries(out.map(o=>[o.id,o.label]));
}
