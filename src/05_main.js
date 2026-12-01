// ===================== CONTROLE GERAL =====================
const GEN_METRICS = [
  ['pop','População','#ffffff',()=>alive().length],
  ['hap','Felicidade média','#a5d6a7',()=>avg(alive(),a=>a.happy)],
  ['mon','Dinheiro mediano (adultos)','#81c784',()=>S.survival?avg(alive(),a=>a.food):median(adults().map(a=>a.money))],
  ['une','Desemprego','#ef5350',()=>S.survival?0:unempRate()],
  ['gin','Desigualdade (Gini)','#ffab91',()=>gini(adults().map(a=>a.money-a.debt))],
  ['cri','Crimes no dia','#ff7043',()=>S.stats.dayCrimes],
  ['prc','Índice de preços','#ffca28',()=>S.eco.P],
  ['frd','Amigos por pessoa','#90caf9',()=>avg(alive(),a=>a.friends||0)],
  ['hea','Saúde média','#80deea',()=>avg(alive(),a=>a.health)],
];
const GENERIC_TOPICS = {
  seita:()=>({name:'Segue a seita',needHear:true,anchor:0.004,init:()=>0.12,speed:0.8,susc:a=>(1-a.happy)*0.5+(a.friends<2?0.35:0)+a.t.faith*0.3-a.t.int*0.3}),
  piramide:()=>({name:'Acredita na pirâmide',needHear:true,anchor:0.008,init:()=>0.2,susc:a=>a.t.gre*0.5-a.t.int*0.3}),
};
function allMetrics(){ const ex=(X.metrics||[]).slice(); if(S.cult&&X.id!=='seita') ex.push(['xsm','Membros da seita','#ce93d8',()=>alive().filter(a=>a.flags.cult).length]); if(S.ponzi&&X.id!=='piramide') ex.push(['xpi','Investidores pirâmide','#ffd54f',()=>Object.keys(S.ponzi.inv).length]); for(const r of S.rumors||[]) ex.push(['r_'+r.id,'Ouviram: '+r.text.slice(0,22),'#ffcc80',()=>heardShare(r.id)]); return ex.concat(GEN_METRICS); }

function rebuildTopics(){
  TOPICS = X.topics? X.topics() : {};
  for(const n of S.extraTopics||[]) if(GENERIC_TOPICS[n]) TOPICS[n]=GENERIC_TOPICS[n]();
  for(const r of S.rumors||[]) TOPICS[r.id]=rumorTopic(r.text,{speed:1.2});
}
function addTopic(n){ S.extraTopics=S.extraTopics||[]; if(!S.extraTopics.includes(n)) S.extraTopics.push(n); rebuildTopics(); }

function startExperiment(id, o={}){
  const E = EXPS.find(e=>e.id===id) || EXPS[0];
  X = E; const seed = o.seed ?? Math.floor(Math.random()*1e9);
  R = mulberry(seed);
  const pop = Math.round(o.pop || E.pop);
  S = newState({seed, expId:E.id, mapType:E.map});
  S.headless = !!o.headless; S.targetPop=pop; S.extraTopics=[]; S.rumors=[];
  S.map = genMap(E.map, pop);
  if(E.map==='cidade'||E.map==='vila') buildCity(pop);
  else if(E.map==='ilha'||E.map==='duasilhas') buildIsland();
  else if(E.map==='shopping') buildMall();
  else if(E.map==='sala') buildSala();
  S.survival = !!E.survival;
  if(S.survival||E.map==='sala'){ S.laws.phones=false; S.laws.gambling=false; }
  if(o.laws) Object.assign(S.laws, o.laws);
  populate(pop, {noFamilies: E.popOpts&&E.popOpts.noFamilies});
  if(!S.survival){ assignJobs(); initialWealth(); }
  else for(const a of alive()){ a.money = E.map==='shopping'? rr(0,3000):0; }
  pickProtagonists();
  rebuildTopics();
  // posição inicial
  for(const a of S.agents){ const h=S.bld[a.home]; if(h){ a.x=h.dx; a.y=h.dy; a.inB=h.id; a.st='in'; } else { const c=S.bld.find(b=>b.camp)||S.bld[0]; a.x=(c?c.dx:20)+rr(-3,3); a.y=(c?c.dy:20)+rr(-3,3); a.st='wander'; a.inB=c?c.id:-1; } }
  S.startDay = S.day;
  if(E.setup) E.setup(o);
  if(o.laws) Object.assign(S.laws, o.laws);
  rebuildTopics();
  rebuildIdx();
  if(S.laws.government&&!S.survival&&E.map!=='sala') election(alive());
  recordMetrics();
  if(!S.headless){ placeAll(); mapDirty=true; if(typeof onStart==='function') onStart(); }
}

function recordMetrics(){
  const M=S.metrics; M.t.push(S.day);
  for(const m of allMetrics()){ const arr=(M.series[m[0]]=M.series[m[0]]||[]); while(arr.length<M.t.length-1) arr.push(null); let v=0; try{ v=m[3](); }catch(e){ v=0; } arr.push(+(+v||0).toFixed(4)); }
  if(M.t.length>720){ // reduz pela metade
    M.t=M.t.filter((_,i)=>i%2===0); for(const k in M.series) M.series[k]=M.series[k].filter((_,i)=>i%2===0);
  }
}

function endExperiment(){
  if(S.ended) return; S.ended=true;
  if(S.headless) return;
  try{ const hist=JSON.parse(localStorage.getItem('minisoc_runs')||'[]'); hist.unshift({exp:X.id,t:X.t,seed:S.seed,pop:S.targetPop,days:S.day-S.startDay,sum:X.sum?X.sum():{},when:Date.now()}); localStorage.setItem('minisoc_runs',JSON.stringify(hist.slice(0,40))); }catch(e){}
  if(typeof showReport==='function') showReport();
}

// roda N cidades com sementes diferentes, sem desenhar
async function runBatch(n, onProgress){
  const saved={S,X,TOPICS,R};
  const id=S.expId, pop=S.targetPop, rumor=S.exp.rumorText, laws={...S.laws}, base=S.seed;
  const out=[];
  const maxDays = (X.years||10)*DPY+2;
  for(let i=0;i<n;i++){
    startExperiment(id,{pop,seed:base+1000+i*7919,headless:true,rumor});
    let d=0;
    while(!S.ended && d<maxDays){ for(let k=0;k<6&&!S.ended;k++){ S.min+=1440; dayStep(); d++; } await new Promise(r=>setTimeout(r,0)); if(onProgress) onProgress(i,n,d/maxDays); }
    out.push({seed:S.seed,sum:X.sum?X.sum():{'Vivos':alive().length,'Felicidade':avg(alive(),a=>a.happy)}});
  }
  S=saved.S; X=saved.X; TOPICS=saved.TOPICS; R=saved.R;
  return out;
}

// ---------- salvar / carregar ----------
function saveGame(slot='minisoc_save'){
  try{ const data=JSON.stringify({S, rs:R.s}); localStorage.setItem(slot,data); return Math.round(data.length/1024); }catch(e){ return -1; }
}
function loadGame(slot='minisoc_save'){
  try{ const raw=localStorage.getItem(slot); if(!raw) return false; const d=JSON.parse(raw); S=d.S; R=mulberry(0); R.s=d.rs; X=EXPS.find(e=>e.id===S.expId)||EXPS[0]; rebuildTopics(); rebuildIdx(); placeAll(); mapDirty=true; if(typeof onStart==='function') onStart(true); return true; }catch(e){ console.error(e); return false; }
}

// ===================== SISTEMAS GENÉRICOS (servem em qualquer cidade) =====================
// ---- seita ----
function startCult(L){
  addTopic('seita');
  L.beliefs.seita=1; L.flags.cult=true; L.flags.leader=true;
  let t=S.bld.find(b=>b.type==='templo'); if(!t) t=lotTo('templo',b=>!b.hill);
  S.cult={leader:L.id,temple:t?t.id:-1,joined:0,left:0,start:S.day,proph:0};
  if(!isProtag(L)){ S.protag=[L.id,...S.protag.slice(0,3)]; S.protagLabel[L.id]='líder da seita'; }
  narrate(`🕯️ ${L.name} começa a reunir seguidores. Fala bonito, olha nos olhos, promete propósito.`,[L.id],true);
}
function cultDay(){
  const C=S.cult; if(!C) return; let L=S.agents[C.leader];
  for(const a of alive()){
    const b=a.beliefs.seita||0;
    if(!a.flags.cult && b>0.62 && a.age>=14){ a.flags.cult=true; C.joined++; a.prior=a.prior||{}; a.prior.seita=0.8; addLog(a,'Entrou para a seita'); if(isProtag(a)) narrate(`🕯️ ${a.name} entrou para a seita.`,[a.id],true); if(chance(0.3)&&a.job) loseJob(a,'largou tudo pela seita'); }
    if(a.flags.cult && !a.flags.leader){
      if(L&&L.alive){ const d=Math.max(0,a.money)*0.015; a.money-=d; L.money+=d; }
      for(const k in a.rel){ const o=S.agents[k]; if(o&&!o.flags.cult) a.rel[k]*=0.985; }
      if(b<0.35 || ((a.t.ske+a.t.int)/2>0.68&&chance(0.003))){ a.flags.cult=false; a.beliefs.seita=0.1; if(a.prior) a.prior.seita=0.1; C.left++; addLog(a,'Saiu da seita'); }
    }
  }
  // o líder faz 3 abordagens por dia nos mais vulneráveis; membros recrutam amigos
  const csusc=a=>clamp(0.2+(1-a.happy)*0.5+((a.friends||0)<2?0.3:0)+a.t.faith*0.3+a.t.gull*0.3-a.t.int*0.35-a.t.ske*0.3);
  const pitch=(sp,a,k)=>{ if(!a||a.flags.cult||a.age<14||!a.alive||a.flags.zombie) return; const b=a.beliefs.seita??0.12; a.beliefs.seita=clamp(b+k*csusc(a)*sp.t.char); a.heard=a.heard||{}; if(a.heard.seita===undefined) a.heard.seita=sp.id; addRel(a,sp,0.05); };
  if(L&&L.alive&&L.jail<=0){ for(let i=0;i<3;i++){ let best=null,bv=-1; for(let k=0;k<12;k++){ const o=S.agents[Math.floor(rnd()*S.agents.length)]; if(o&&o.alive&&!o.gone&&!o.flags.cult&&o.age>=14){ const v=csusc(o); if(v>bv){bv=v;best=o;} } } pitch(L,best,0.2); } }
  for(const m of alive()){ if(m.flags.cult&&!m.flags.leader&&chance(0.15)){ const ids=Object.keys(m.rel).filter(k=>m.rel[k]>0.2); const o=ids.length?S.agents[pick(ids)]:null; pitch(m,o,0.09); } }
  if(L&&L.alive&&L.money>50000){ const lux=L.money*0.006; L.money-=lux; S.eco.treasury+=lux*0.2; }
  const age=S.day-C.start;
  if(L&&L.alive&&age===7*DPY){ narrate(`📜 ${L.name} profetiza: "O mundo acaba daqui a 1 ano. Só os fiéis serão salvos."`,[L.id],true); C.proph=S.day+DPY; for(const a of alive()) if(a.flags.cult) a.beliefs.seita=clamp(a.beliefs.seita+0.2); }
  if(C.proph&&S.day===C.proph){ C.proph=0; let left=0,stay=0; for(const a of alive()) if(a.flags.cult&&!a.flags.leader){ if(a.t.faith<0.55&&chance(0.6)){ a.beliefs.seita=0.2; if(a.prior) a.prior.seita=0.15; left++; } else { a.beliefs.seita=1; stay++; } } narrate(`🌅 O mundo não acabou. ${left} seguidores abriram os olhos e saíram. ${stay} dobraram a aposta: "o Mestre nos salvou com a fé".`,L?[L.id]:[],true); }
  if(L&&!L.alive){ const s=alive().filter(a=>a.flags.cult).sort((x,y)=>y.t.char-x.t.char)[0]; if(s){ s.flags.leader=true; C.leader=s.id; narrate(`🕯️ Com a morte de ${L.first}, ${s.name} assume a seita.`,[s.id],true); } else { narrate('🕯️ A seita acabou.',[],true); S.cult=null; } }
  if(L&&L.alive&&L.jail<=0&&chance(S.laws.police*0.0015*share(alive(),a=>a.flags.cult)*10)){ arrest(L,'estelionato',DPY*3); narrate(`🚔 ${L.name} foi preso por estelionato! Os seguidores fazem vigília na porta da delegacia.`,[L.id],true); }
}
// ---- pirâmide ----
function startPonzi(s){
  addTopic('piramide');
  s.beliefs.piramide=1; s.flags.boss=true; S.ponzi={boss:s.id,fund:0,inv:{},paid:0,lost:0,start:S.day,collapsed:0};
  if(!isProtag(s)){ S.protag=[s.id,...S.protag.slice(0,3)]; S.protagLabel[s.id]='o golpista'; }
  narrate(`🔺 ${s.name} (${ARCH_BY[s.arch[0]].n}) lança a "Fortuna Já": rendimento garantido de 10% ao mês.`,[s.id],true);
}
function ponziDay(){
  const Z=S.ponzi; if(!Z||Z.collapsed) return; const boss=S.agents[Z.boss];
  const psusc=a=>clamp(0.2+a.t.gre*0.5+a.t.gull*0.3+a.t.risk*0.2-a.t.int*0.3-a.t.ske*0.3);
  if(boss&&boss.alive&&!boss.gone&&boss.jail<=0){ for(let i=0;i<3;i++){ let best=null,bv=-1; for(let k=0;k<12;k++){ const o=S.agents[Math.floor(rnd()*S.agents.length)]; if(o&&o.alive&&!o.gone&&o.age>=18&&!Z.inv[o.id]&&o!==boss&&o.money>1500){ const v=psusc(o)+Math.min(0.3,o.money/1e5); if(v>bv){bv=v;best=o;} } } if(best){ best.beliefs.piramide=clamp((best.beliefs.piramide??0.2)+0.45*psusc(best)*boss.t.char); best.prior=best.prior||{}; best.prior.piramide=best.beliefs.piramide; best.heard=best.heard||{}; if(best.heard.piramide===undefined) best.heard.piramide=boss.id; } } }
  const invShare=Object.keys(Z.inv).length/Math.max(1,adults().length);
  for(const a of adults()){ if(a.beliefs.piramide!==undefined&&!Z.inv[a.id]) a.beliefs.piramide=clamp(a.beliefs.piramide+invShare*0.04*a.t.gre-0.004*a.t.ske); }
  for(const a of adults()){ const b=a.beliefs.piramide||0; if(b>0.6&&!Z.inv[a.id]&&a.money>800&&a!==boss){ const v=a.money*clamp(0.15+a.t.gre*0.4+a.t.risk*0.2,0,0.9); a.money-=v; Z.inv[a.id]=v; Z.fund+=v; addLog(a,`Investiu ${fmt(v)} na Fortuna Já`); a.beliefs.piramide=1; } }
  let pay=0; for(const id in Z.inv) pay+=Z.inv[id]*0.05;
  const take=Z.fund*0.02; Z.fund-=take; if(boss) boss.money+=take;
  if(Z.fund>=pay){ Z.fund-=pay; Z.paid+=pay; for(const id in Z.inv) S.agents[id].money+=Z.inv[id]*0.05; }
  else {
    Z.collapsed=S.day; let n=0;
    for(const id in Z.inv){ const a=S.agents[id]; Z.lost+=Z.inv[id]; a.beliefs.piramide=0; addLog(a,`Perdeu ${fmt(Z.inv[id])} na pirâmide`); n++; if(a.heard&&a.heard.piramide>=0){ const r=S.agents[a.heard.piramide]; if(r) addRel(a,r,-0.7); } a.stress=clamp(a.stress+0.4); }
    narrate(`💥 A Fortuna Já QUEBROU. ${n} investidores perderam ${fmt(Z.lost)}. Amizades acabaram: quem chamou o amigo virou inimigo.`,[],true); flash('#ff1744');
    if(boss){ if(chance(S.laws.police)) arrest(boss,'estelionato',DPY*4); else { boss.gone=true; boss.goneWhy='fugiu com o dinheiro'; narrate(`🏃 ${boss.name} fugiu da cidade com ${fmt(boss.money)}.`,[boss.id],true); } }
  }
  if(Object.keys(Z.inv).length&&(S.day-Z.start)%DPY===0&&S.day>Z.start) narrate(`🔺 A Fortuna Já tem ${Object.keys(Z.inv).length} investidores e ${fmt(Z.fund)} em caixa.`,[],false);
}
function ponziTalk(a,b){ const Z=S.ponzi; if(Z&&!Z.collapsed&&(Z.inv[a.id]||a.id===Z.boss)){ b.beliefs.piramide=clamp((b.beliefs.piramide??0.2)+0.1*a.t.char*(0.3+b.t.gre)*(1-b.t.ske*0.6)); b.heard=b.heard||{}; if(b.heard.piramide===undefined) b.heard.piramide=a.id; } }
// ---- doença ----
function diseaseDay(){
  let n=0;
  for(const a of alive()){ if(!a.flags.sick) continue; n++; a.health-=0.025*(a.age>65?2:a.age<5?1.5:0.7); if(S.day-a.flags.sick>10){ a.flags.sick=0; a.flags.immune=true; addLog(a,'Se curou da doença'); } if(a.health<=0) kill(a,'epidemia'); }
  if(n===0&&S.epidemic){ S.epidemic=false; narrate('✅ A epidemia acabou.',[],true); }
}
function diseaseTalk(a,b){ if(a.flags.sick&&!b.flags.sick&&!b.flags.immune&&chance(0.18)){ b.flags.sick=S.day; addLog(b,`Pegou a doença de ${a.first}`); } }

// ganchos genéricos chamados pela simulação
function genericDay(){ if(S.cult) cultDay(); if(S.ponzi) ponziDay(); if(S.epidemic) diseaseDay(); for(const b of S.bld){ if(b.fire>0){ b.fire--; if(b.fire===0){ ruin(b,'queimou até o chão'); } } } }
function genericTalk(a,b){ if(S.ponzi){ ponziTalk(a,b); ponziTalk(b,a); } if(S.epidemic){ diseaseTalk(a,b); diseaseTalk(b,a); } }

// ===================== FERRAMENTAS DO CRIADOR =====================
function nearestAgent(x,y,pred,maxD=6){ let best=null,bd=maxD*maxD; for(const a of S.agents){ if(!a.alive||a.gone) continue; if(pred&&!pred(a)) continue; if(a.st==='in'&&!pred) continue; const d=dist2(a.x,a.y,x,y); if(d<bd){bd=d;best=a;} } return best; }
function bldAt(x,y){ return S.bld.find(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h); }
function ruin(b,why){
  const res=BT[b.type].kind==='res';
  for(const a of alive()){ if(a.home===b.id){ a.home=-1; a.flags.homeless=true; } if(a.st==='in'&&a.inB===b.id){ a.st='wander'; a.x=b.dx; a.y=b.dy; } }
  if(b.jobs) closeBusiness(b,why);
  narrate(`🔥 ${b.n||BT[b.type].n} ${why}.`,[],true);
  b.type='ruina'; b.cap=0; b.occ=0; b.fire=0; delete b.jobs; mapDirty=true;
  for(const a of alive()) if(a.flags.homeless&&a.home<0){ if(relocate(a)) a.flags.homeless=false; }
}
const TOOLS = {
  zumbi:{e:'🧟',n:'Soltar zumbi',fn(x,y){ const a=nearestAgent(x,y,a=>!a.flags.zombie,8)||createAgent({age:30}); if(a.home<0&&a.x===0){ a.x=x;a.y=y; } makeZombie(a); a.x=x;a.y=y; narrate(`🧟 Você transformou ${a.name} em zumbi!`,[a.id],true); }},
  pessoa:{e:'🧍',n:'Criar pessoa',fn(x,y){ const a=createAgent({age:rr(18,50)}); a.x=x;a.y=y;a.st='walk';a.path=[]; relocate(a); a.money=rr(500,5000); a.nextDec=0; narrate(`🧍 ${a.name} chegou na cidade (${ARCH_BY[a.arch[0]].n}).`,[a.id]); if(typeof selectAgent==='function') selectAgent(a.id); }},
  dinheiro:{e:'💸',n:'Chuva de dinheiro',fn(x,y){ let n=0; for(const a of alive()){ if(dist2(a.x,a.y,x,y)<36){ a.money+=1000; n++; } } fx('coin',x,y); fx('coin',x+1,y); narrate(`💸 Choveu dinheiro! ${n} pessoas pegaram R$ 1.000.`,[]); }},
  carteira:{e:'👛',n:'Derrubar carteira',fn(x,y){ S.wallets.push({x,y,amt:pick([0,50,200,1000,5000]),taken:false}); }},
  boato:{e:'🗣️',n:'Espalhar boato',ask:'Qual é o boato?',fn(x,y,txt){ const a=nearestAgent(x,y,a=>a.age>=12,10)||pick(adults()); if(!a||!txt) return; const id='rumor'+(S.rumors.length+1); S.rumors.push({id,text:txt}); rebuildTopics(); a.beliefs[id]=0.95; a.heard=a.heard||{}; a.heard[id]=-1; narrate(`🗣️ ${a.name} ouviu que "${txt}"... e vai contar pra todo mundo.`,[a.id],true); }},
  doenca:{e:'🦠',n:'Começar epidemia',fn(x,y){ const a=nearestAgent(x,y,a=>true,10)||pick(alive()); if(!a) return; a.flags.sick=S.day; S.epidemic=true; narrate(`🦠 ${a.name} pegou um vírus desconhecido. Epidemia!`,[a.id],true); }},
  meteoro:{e:'☄️',n:'Meteoro',fn(x,y){ let n=0; for(const a of alive()){ if(dist2(a.x,a.y,x,y)<9){ kill(a,'atingido(a) por um meteoro'); n++; } } for(const b of S.bld){ if(Math.abs(b.x+b.w/2-x)<3.5&&Math.abs(b.y+b.h/2-y)<3.5&&BT[b.type].kind!=='open'){ for(const a of alive()) if(a.st==='in'&&a.inB===b.id&&chance(0.7)){ kill(a,'meteoro'); n++; } ruin(b,'foi destruído(a) por um meteoro'); } } for(const a of alive()) a.t.fea=clamp(a.t.fea+0.03); fx('boom',x,y); shake(1); narrate(`☄️ Um METEORO caiu na cidade! ${n} mortos.`,[],true); }},
  fogo:{e:'🔥',n:'Incêndio',fn(x,y){ const b=bldAt(x,y); if(!b||BT[b.type].kind==='open'||b.type==='ruina') return; b.fire=3; narrate(`🔥 Incêndio em ${b.n||BT[b.type].n}!`,[],true); }},
  construir:{e:'🏗️',n:'Construir',pickType:true,fn(x,y,type){ const b=bldAt(x,y); if(!b||BT[b.type].kind==='open'){ return; } for(const a of alive()) if(a.home===b.id&&BT[type].kind!=='res'){ a.home=-1; relocate(a); }
      b.type=type; const d=BT[type]; b.cap=d.cap||0; b.closed=false; b.fire=0; if(d.jobs){ b.jobs=d.jobs.map(j=>({t:j[0],sal:j[1],req:j[2],w:-1})); b.cash=15000; } else delete b.jobs; if(type==='cassino') S.laws.gambling=true; mapDirty=true; narrate(`🏗️ Você construiu: ${d.n}.`,[]); }},
  demolir:{e:'🧨',n:'Demolir',fn(x,y){ const b=bldAt(x,y); if(!b||BT[b.type].kind==='open') return; ruin(b,'foi demolido(a)'); b.type='lote'; mapDirty=true; }},
  festa:{e:'🎉',n:'Festa',fn(x,y){ let n=0; for(const a of alive()) if(dist2(a.x,a.y,x,y)<64||chance(a.t.ext*0.1)){ a.happy=clamp(a.happy+0.15); a.stress=clamp(a.stress-0.2); n++; if(a.st!=='in'||chance(a.t.ext)){ a.nextDec=S.min+120; goTo(a,[x+rr(-2,2),y+rr(-2,2)],'na festa','festa!'); } } fx('confetti',x,y); narrate(`🎉 Festa! ${n} pessoas se animaram.`,[]); }},
  tsunami:{e:'🌊',n:'Tsunami agora',global:true,fn(){ if(S.map.type!=='cidade'&&S.map.type!=='vila'){ narrate('🌊 Esse mapa não tem mar perto da cidade.',[]); return; } S.exp.towers=S.exp.towers||S.bld.filter(b=>b.type==='torre').length; S.exp.movedHill=S.exp.movedHill||0; tsWave(); }},
  terremoto:{e:'🌋',n:'Terremoto',global:true,fn(){ let n=0,k=0; for(const b of S.bld){ if(BT[b.type].kind!=='open'&&b.type!=='ruina'&&chance(0.12)){ ruin(b,'desabou no terremoto'); k++; } } for(const a of alive()) if(chance(0.03)){ a.health-=rr(0.2,0.7); if(a.health<=0){ kill(a,'terremoto'); n++; } } shake(1); narrate(`🌋 TERREMOTO! ${k} construções desabaram, ${n} mortos.`,[],true); }},
  crise:{e:'📉',n:'Crise econômica',global:true,fn(){ S.eco.crisis=0.55; narrate('📉 Crise econômica mundial! As exportações despencam.',[],true); setTimeoutDays(()=>{S.eco.crisis=1; narrate('📈 A crise passou.',[],true);},DPY*1.5); }},
  boom:{e:'🛢️',n:'Descobrir petróleo',global:true,fn(){ S.eco.treasury+=3e6; S.eco.pext=1.4; narrate('🛢️ Acharam PETRÓLEO! A prefeitura recebe R$ 3 milhões e as empresas exportam mais.',[],true); }},
  eleicao:{e:'🗳️',n:'Eleição agora',global:true,fn(){ if(!S.laws.government){ narrate('Não há governo nesta sociedade.',[]); return; } election(alive()); S.nextElection=S.day+4*DPY; }},
  apagao:{e:'🔌',n:'Apagão dos celulares',global:true,fn(){ S.laws.phones=!S.laws.phones; narrate(S.laws.phones?'📱 Os celulares voltaram.':'🔌 Apagão: celulares fora do ar!',[],true); }},
};
function setTimeoutDays(fn,days){ S.timers=S.timers||[]; S.timers.push({d:S.day+days,fn:fn.toString()}); S._tfns=S._tfns||{}; (TIMERS[S.day+days]=TIMERS[S.day+days]||[]).push(fn); }
const TIMERS={};
function runTimers(){ const l=TIMERS[S.day]; if(l){ delete TIMERS[S.day]; l.forEach(f=>f()); } }

// ações sobre uma pessoa (painel da pessoa)
const PERSON_ACTIONS = [
  ['💵','Dar R$ 10 mil',a=>{a.money+=10000; addLog(a,'Recebeu R$ 10.000 do Criador'); fxAt(a,'coin');}],
  ['💰','Dar R$ 1 milhão',a=>{a.money+=1e6; addLog(a,'Recebeu R$ 1.000.000 do Criador'); narrate(`💰 ${a.name} ganhou R$ 1 milhão do nada.`,[a.id],true); fxAt(a,'coin');}],
  ['🫳','Tirar todo o dinheiro',a=>{a.money=0; addLog(a,'Perdeu todo o dinheiro misteriosamente');}],
  ['❤️‍🩹','Curar',a=>{a.health=1; a.flags.sick=0; if(a.flags.zombie){a.flags.zombie=false;S.zombieCount--; a.nextDec=0; a.st='walk';} addLog(a,'Foi curado(a) pelo Criador');}],
  ['🦠','Infectar (doença)',a=>{a.flags.sick=S.day; S.epidemic=true; narrate(`🦠 ${a.name} pegou um vírus desconhecido.`,[a.id],true);}],
  ['🧟','Virar zumbi',a=>{makeZombie(a); narrate(`🧟 ${a.name} virou zumbi!`,[a.id],true);}],
  ['🕯️','Fundar seita',a=>{ if(S.cult){ narrate('Já existe uma seita.',[]); return; } a.t.char=Math.max(a.t.char,0.9); startCult(a);}],
  ['🔺','Criar pirâmide',a=>{ if(S.ponzi&&!S.ponzi.collapsed){ narrate('Já existe uma pirâmide.',[]); return; } startPonzi(a);}],
  ['🏛️','Tornar prefeito(a)',a=>{ S.mayor=a.id; S.laws.government=true; narrate(`🏛️ ${a.name} foi nomeado(a) prefeito(a) pelo Criador.`,[a.id],true);}],
  ['🚔','Prender',a=>arrest(a,'ordem do Criador',10)],
  ['🔓','Soltar',a=>{a.jail=0;}],
  ['💼','Demitir',a=>loseJob(a,'demitido(a) pelo Criador')],
  ['💘','Fazer se apaixonar',a=>{ const o=adults().filter(o=>o!==a&&o.spouse<0&&o.partner<0&&o.sex!==a.sex&&Math.abs(o.age-a.age)<12).sort(()=>rnd()-0.5)[0]; if(o&&a.spouse<0){ a.partner=o.id;o.partner=a.id;a.dateDay=S.day;o.dateDay=S.day; a.rel[o.id]=0.8;o.rel[a.id]=0.8; narrate(`💘 ${a.name} e ${o.name} se apaixonaram.`,[a.id,o.id]); } }],
  ['⭐','Seguir na história',a=>{ if(!isProtag(a)){ S.protag.unshift(a.id); S.protag=S.protag.slice(0,6); S.protagLabel[a.id]='escolhido(a) por você'; } }],
  ['🧬','Clonar',a=>{ const c=createAgent({traits:{...a.t},sex:a.sex,age:a.age,last:a.last}); c.first=a.first+' II'; c.name=c.first+' '+c.last; c.quirks=[...a.quirks]; c.x=a.x+0.5;c.y=a.y; c.st='walk'; c.path=[]; relocate(c); c.money=1000; computeArch(c); narrate(`🧬 ${a.name} foi clonado(a): ${c.name}.`,[a.id,c.id]); }],
  ['💀','Matar',a=>kill(a,'vontade do Criador')],
];
