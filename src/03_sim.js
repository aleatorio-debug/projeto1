// ===================== SIMULAÇÃO =====================
// velocidades: minutos simulados por segundo real; negativos = dias por quadro (turbo)
const SPEEDS = [0, 60, 240, 1800, -1, -6];
const SPEED_LABEL = ['❚❚','▶','▶▶','▶▶▶','⚡','⚡⚡'];
let IDX = {home:{},work:{},pos:null};

function rebuildIdx(){
  IDX.home={}; IDX.work={};
  for(const b of S.bld) b.occ=0;
  for(const a of S.agents){ if(!a.alive||a.gone) continue;
    if(a.home>=0){ (IDX.home[a.home]=IDX.home[a.home]||[]).push(a.id); S.bld[a.home].occ++; }
    if(a.job){ (IDX.work[a.job.b]=IDX.work[a.job.b]||[]).push(a.id); }
  }
}

function speedIsTurbo(){ return SPEEDS[S.speed]<0; }

function simFrame(dt){
  if(!S||S.paused||S.ended) return;
  const sp=SPEEDS[S.speed]; if(!sp) return;
  if(sp<0){ for(let i=0;i<-sp && !S.ended;i++){ S.min += 1440; dayStep(); } S.wasTurbo=true; return; }
  if(S.wasTurbo){ S.wasTurbo=false; placeAll(); }
  let mins = sp*Math.min(dt,0.1);
  while(mins>0 && !S.ended){
    const step=Math.min(mins,10); mins-=step;
    const before=S.min; S.min+=step;
    if(Math.floor(before/1440)!==Math.floor(S.min/1440)) dayStep();
    moveAgents(step);
  }
}

const hourNow=()=> (S.min%1440)/60;

// ---------- deslocamento ----------
function route(a, tx, ty){
  a.path=[];
  if(S.map.routing!=='grid'){ a.path.push([tx,ty]); return; }
  const onRow=y=>Math.abs(y-Math.round(y/8)*8-0.5)<0.6, onCol=x=>Math.abs(x-Math.round(x/8)*8-0.5)<0.6;
  const rowOf=y=>Math.min(S.map.landRows, Math.max(0,Math.round((y-0.5)/8)*8))+0.5;
  const colOf=x=>Math.min(S.map.W-8, Math.max(0,Math.round((x-0.5)/8)*8))+0.5;
  let x=a.x,y=a.y;
  // sai para a rua
  if(!onRow(y)&&!onCol(x)){ const ry=rowOf(y), cx=colOf(x); if(Math.abs(ry-y)<Math.abs(cx-x)){ y=ry; } else { x=cx; } a.path.push([x,y]); }
  // entrada da rua no destino
  let ex=tx, ey=ty;
  if(!onRow(ey)&&!onCol(ex)){ const ry=rowOf(ey), cx=colOf(ex); if(Math.abs(ry-ey)<Math.abs(cx-ex)) ey=ry; else ex=cx; }
  if(!onRow(y)){ y=rowOf(ey); a.path.push([x,y]); }   // está numa coluna: vai até a linha certa
  if(Math.abs(y-ey)<0.6){ a.path.push([ex,ey]); }
  else if(onCol(ex)){ a.path.push([ex,y]); a.path.push([ex,ey]); }
  else { const c=colOf((x+ex)/2); a.path.push([c,y]); a.path.push([c,ey]); a.path.push([ex,ey]); }
  a.path.push([tx,ty]);
}

function goTo(a, b, act, why){
  a.act=act; a.why=why||'';
  if(typeof b==='number'){ const B=S.bld[b]; if(!B) return; a.target=b;
    let tx=B.dx, ty=B.dy;
    if(BT[B.type].kind==='open'){ tx=B.x+rr(0.6,B.w-0.6); ty=B.y+rr(0.6,B.h-0.6); }
    if(a.st==='in' && a.inB===b) return;
    if(a.st==='in'){ const C=S.bld[a.inB]; if(C){ a.x=C.dx; a.y=C.dy; } }
    a.st='walk'; route(a,tx,ty);
  } else { a.target=-1; if(a.st==='in'){ const C=S.bld[a.inB]; if(C){a.x=C.dx;a.y=C.dy;} } a.st='walk'; route(a,b[0],b[1]); }
}

function moveAgents(mins){
  const spd = 0.09;
  for(const a of S.agents){
    if(!a.alive||a.gone) continue;
    if(a.flags.zombie){ zombieMove(a,mins); continue; }
    if(a.st==='walk'){
      let d = spd*mins*(a.flags.panic?1.8:1)*(a.age>70?0.7:1);
      while(d>0 && a.path.length){
        const [px,py]=a.path[0]; const dx=px-a.x, dy=py-a.y, L=Math.hypot(dx,dy);
        if(L<=d){ a.x=px;a.y=py; d-=L; a.path.shift(); } else { a.x+=dx/L*d; a.y+=dy/L*d; d=0; }
      }
      if(!a.path.length) arrive(a);
    } else if(a.st==='wander'){
      if(chance(0.02*mins)){ const B=S.bld[a.inB]; if(B&&BT[B.type].kind==='open'){ a.path=[[B.x+rr(0.5,B.w-0.5),B.y+rr(0.5,B.h-0.5)]]; } }
      if(a.path.length){ const [px,py]=a.path[0]; const dx=px-a.x,dy=py-a.y,L=Math.hypot(dx,dy), d=spd*0.4*mins; if(L<=d){a.x=px;a.y=py;a.path.shift();} else {a.x+=dx/L*d;a.y+=dy/L*d;} }
    } else if(a.st==='gather'){
      if(chance(0.03*mins)) a.path=[[a.gx+rr(-1.5,1.5),a.gy+rr(-1.5,1.5)]];
      if(a.path.length){ const [px,py]=a.path[0]; const dx=px-a.x,dy=py-a.y,L=Math.hypot(dx,dy), d=spd*0.5*mins; if(L<=d){a.x=px;a.y=py;a.path.shift();} else {a.x+=dx/L*d;a.y+=dy/L*d;} }
    }
    if(S.min>=a.nextDec) decide(a);
  }
  if(S.zombieCount>0) zombieContacts();
  if(typeof visualTalk==='function') visualTalk();
  wallets();
}
function arrive(a){
  if(a.target>=0){ const B=S.bld[a.target]; a.inB=a.target;
    if(BT[B.type].kind==='open'){ a.st='wander'; } else a.st='in';
  } else if(a.act==='coletar'){ a.st='gather'; } else a.st='wander';
}
function placeAll(){
  for(const a of S.agents){ if(!a.alive||a.gone||a.flags.zombie) continue; a.nextDec=0; decide(a,true);
    if(a.st==='walk'){ const last=a.path[a.path.length-1]; if(last){ a.x=last[0]; a.y=last[1]; } a.path=[]; arrive(a); } }
}

// ---------- decisões (cada pessoa pensa por conta própria) ----------
function decide(a, instant){
  a.nextDec = S.min + rr(30,90);
  const h=hourNow(), t=a.t, L=S.laws;
  if(a.jail>0){ const d=S.bld.find(b=>b.type==='delegacia'); if(d) goTo(a,d.id,'preso','cumprindo pena'); return; }
  if(S.survival) return decideSurvival(a,h);
  const home=a.home;
  const sleepH = a.sleepH>=24? a.sleepH-24 : a.sleepH;
  const asleep = a.sleepH>=24 ? (h>=sleepH && h<a.wakeH) : (h>=a.sleepH || h<a.wakeH);
  if(a.flags.panic && X.safe){ const s=X.safe(a); if(s!=null){ goTo(a,s,'fugindo','pânico!'); return; } }
  if(asleep){ if(home>=0) goTo(a,home,'dormindo','hora de dormir'); else goTo(a,plaza(),'dormindo','sem teto, dorme na praça'); return; }
  if(S.zombieCount>0 && a.flags.hide){ if(home>=0) goTo(a,home,'escondido','com medo dos zumbis'); return; }
  const wd = (S.day%7)<5;
  if(a.age<6){ goTo(a,home>=0?home:plaza(),'brincando','criança pequena'); return; }
  if(a.age<18){ const sc=S.bld.find(b=>b.type==='escola'&&!b.closed); if(wd&&h>=7&&h<12&&sc){ goTo(a,sc.id,'estudando','horário da escola'); return; } }
  if(a.job && wd && h>=8 && h<17 && !a.skip){ goTo(a,a.job.b,'trabalhando','expediente'); return; }
  if(a.flags.gta && h>=8 && h<2+24){ if(home>=0){ goTo(a,home,'jogando GTA 6','não larga o videogame'); return; } }
  // lazer: utilidade baseada na personalidade
  const opts=[];
  const add=(type,u,act,why)=>{ const bs=S.bld.filter(b=>b.type===type&&!b.closed); if(!bs.length) return; let b=bs[Math.floor(rnd()*bs.length)]; opts.push({b:b.id,u,act,why}); };
  add('praca', t.ext*1.0+t.humor*0.3+(a.flags.panic?0:0.1), 'na praça', 'extrovertido, gosta de gente');
  add('bar', (t.ext+t.imp)/2*0.9 + a.stress*0.6 + (h>=18?0.3:0) - t.faith*0.3, 'no bar', 'estressado/impulsivo');
  add('igreja', t.faith*1.1 + ((S.day%7)===6?0.6:0), 'na igreja', 'fé '+pct(t.faith));
  if(L.gambling&&a.money>50) add('cassino', t.risk*t.imp*2 + a.addict*1.5, 'no cassino', 'gosta de risco, vício '+pct(a.addict));
  add('parque', t.cur*0.6+(1-t.fea)*0.2, 'no parque', 'curioso');
  if(a.money>400*S.eco.P) add('loja', t.gre*0.7+(a.flags.gastador?0.5:0), 'fazendo compras', 'gosta de gastar');
  add('restaurante', 0.25+(h>=11&&h<14?0.6:0)+(a.money>2000?0.2:0), 'comendo fora', 'hora do almoço');
  add('mercado', 0.2+(h>=17&&h<20?0.2:0), 'no mercado', 'compras do mês');
  if(a.health<0.45) add('hospital', 1.4-a.health, 'no hospital', 'saúde fraca');
  if(a.flags.cult) add('templo', 1.6, 'no templo', 'membro da seita');
  if(a.job&&t.amb>0.8&&wd) opts.push({b:a.job.b,u:t.amb*0.9-t.lazy,act:'fazendo hora extra',why:'workaholic'});
  if(S.map.type==='cidade'&&h<18) opts.push({b:[rr(2,S.map.W-2),S.map.landRows+rr(2,6)],u:(1-t.lazy)*0.2+t.cur*0.3+(a.flags.medoMar?-1:0),act:'na praia',why:'dia de sol'});
  if(home>=0) opts.push({b:home,u:(1-t.ext)*1.0+t.lazy*0.5+(a.age>70?0.5:0)+(h>=20?0.5:0),act:'em casa',why:'introvertido/cansado'});
  // visitar amigo
  const bf = bestFriend(a); if(bf&&bf.home>=0) opts.push({b:bf.home,u:getRel(a,bf)*t.ext*0.9,act:'visitando '+bf.first,why:'melhor amigo'});
  if(X.decide){ const o=X.decide(a,h); if(o) opts.push(o); }
  if(!opts.length) return;
  // softmax: impulsivos escolhem mais ao acaso
  const temp = 0.15+t.imp*0.35;
  let sum=0; for(const o of opts){ o.w=Math.exp(o.u/temp); sum+=o.w; }
  let r=rnd()*sum; let ch=opts[0]; for(const o of opts){ r-=o.w; if(r<=0){ ch=o; break; } }
  goTo(a,ch.b,ch.act,ch.why);
}
function plaza(){ const p=S.bld.find(b=>b.type==='praca'||b.type==='praca_alim'); return p?p.id:0; }
function bestFriend(a){ let best=null,bv=0.35; for(const k in a.rel){ const v=a.rel[k]; if(v>bv){ const o=S.agents[k]; if(o&&o.alive&&!o.gone&&o.id!==a.spouse){ bv=v; best=o; } } } return best; }

// ---------- conversas visíveis (balões) ----------
function speak(a, topic, other){
  let arr = FALAS[topic]||FALAS.oi;
  let s = pick(arr);
  const n2 = S.agents[ri(0,S.agents.length-1)];
  s = s.replace('{n}',other?other.first:'você').replace('{n2}',n2?n2.first:'fulano').replace('{x}',a._x||'').replace('{r}',S.exp.rumorText||'...');
  switch(a.style){
    case 'girias': s = s.replace(/\.$/,'') + pick([', mano.',' véi!',', tá ligado?',' kkk',', parça.']); break;
    case 'curto': s = s.split(/[,.!?]/)[0]+'...'; break;
    case 'filosofo': if(chance(0.3)) s = pick(['Veja bem: ','Pensando profundamente, ','Como diria Sócrates, '])+s.charAt(0).toLowerCase()+s.slice(1); break;
    case 'dramatico': s = s.replace(/[.!]?$/,'!!! 😩'); break;
    case 'formal': s = s.replace('mano','senhor').replace('kkk',''); break;
  }
  if(a.t.aggr>0.8&&chance(0.3)) s=s.toUpperCase();
  return s;
}
function topicFor(a, other){
  if(a.flags.zombie) return 'zumbi_z';
  if(X.topic){ const t=X.topic(a,other); if(t) return t; }
  if(a.flags.cult&&chance(0.5)) return 'seita_sim';
  for(const r of S.rumors||[]){ if((a.beliefs[r.id]||0)>0.5&&chance(0.5)){ S.exp.rumorText=r.text; return 'boato_sim'; } }
  if(S.ponzi&&!S.ponzi.collapsed&&(a.beliefs.piramide!==undefined)&&chance(0.4)) return a.beliefs.piramide>0.5?'piramide_sim':'piramide_nao';
  if(a.flags.sick&&chance(0.4)) return 'saude';
  if(other && getRel(a,other)<-0.5 && a.t.aggr>0.6) return 'briga';
  if(other && a.partner===other.id || a.spouse===other?.id) return 'amor';
  if(a.health<0.4) return 'saude';
  if(a.age>=18&&a.age<65&&!a.job&&!S.survival) return 'desempregado';
  if(a.money<300*S.eco.P&&!S.survival) return 'dinheiro_ruim';
  if(S.eco.P>1.4&&chance(0.3)) return 'preco';
  if(a.happy<0.3) return 'triste';
  const r=rnd();
  if(r<0.12&&a.t.int>0.7) return 'filosofia';
  if(r<0.22&&a.t.humor>0.65) return 'piada';
  if(r<0.32&&a.t.faith>0.7) return 'fe';
  if(r<0.42&&a.arch.includes('fofoqueiro')) return 'fofoca';
  if(r<0.5&&a.t.fea>0.75) return 'medo';
  if(r<0.6&&a.job) return a.happy>0.5?'trabalho_bom':'trabalho_ruim';
  if(r<0.7&&a.money>20000) return 'dinheiro_bom';
  if(S.laws.phones&&r<0.78) return 'celular';
  if(a.happy>0.7) return 'feliz';
  return 'oi';
}

// ---------- carteiras perdidas ----------
function wallets(){
  if(!S.wallets.length) return;
  for(const w of S.wallets){ if(w.taken) continue;
    for(const a of S.agents){ if(!a.alive||a.gone||a.st==='in'||a.flags.zombie||a.age<10) continue;
      if(dist2(a.x,a.y,w.x,w.y)<0.8){ findWallet(a,w); break; } } }
}
function findWallet(a,w){
  w.taken=true; w.finder=a.id; w.day=S.day;
  const t=a.t; const watched = S.agents.some(o=>o!==a&&o.alive&&o.st!=='in'&&dist2(o.x,o.y,a.x,a.y)<9)?0.15:0;
  const need = a.money<500*S.eco.P?0.2:0;
  const pRet = clamp(t.hon*0.7 + t.emp*0.3 + watched - need - t.gre*0.15 - 0.05 + (w.amt>0?(t.emp+t.hon-0.8)*0.12*Math.log10(w.amt)/3.7:-0.05));
  const r=rnd();
  if(r<pRet){ w.result='devolveu'; addRel(a,a,0); addLog(a,`Achou uma carteira com ${fmt(w.amt)} e devolveu tudo`); a.thought='Não é meu, tenho que devolver.'; }
  else if(r<pRet+(1-pRet)*t.agr*0.4){ w.result='ficou c/ dinheiro, devolveu doc'; a.money+=w.amt; addLog(a,`Achou uma carteira, ficou com ${fmt(w.amt)} e devolveu os documentos`); a.thought='Devolvo os documentos, o dinheiro... achado não é roubado.'; }
  else { w.result='ficou com tudo'; a.money+=w.amt; addLog(a,`Achou uma carteira com ${fmt(w.amt)} e ficou com tudo`); a.thought='Hoje é meu dia de sorte!'; }
  if(typeof bubble==='function') bubble(a, w.result==='devolveu'?pick(FALAS.carteira_dev):pick(FALAS.carteira_fica));
  if(typeof fx==='function') fx('coin',w.x,w.y);
}

// ===================== PASSO DIÁRIO =====================
function dayStep(){
  S.day++; S.stats.dayCrimes=0;
  rebuildIdx();
  const L=S.laws;
  const pop = alive();
  for(const a of pop){ a.age += 1/DPY; a.skip = false; if(a.jail>0) a.jail--; }
  if(S.survival) survivalDay(pop); else economyDay(pop);
  socialDay(pop);
  wellbeingDay(pop);
  lifeDay(pop);
  if(!S.survival) governmentDay(pop);
  genericDay(); runTimers();
  if(X.onDay) X.onDay();
  if(S.day%DPY===0){ yearDay(); if(X.onYear) X.onYear(Math.floor(S.day/DPY)); }
  recordMetrics();
  if(X.years && S.day>=S.startDay+X.years*DPY && !S.ended){ endExperiment(); }
  if(!alive().length && !S.ended){ narrate('☠️ Não restou ninguém vivo.',[],true); endExperiment(); }
}

// ---------- economia ----------
function prod(a){ return (0.55+a.t.int*0.7)*(1-a.t.lazy*0.45)*(a.flags.gta?0.25:1)*(a.health<0.4?0.6:1)*(0.85+a.edu*0.08); }
function effSalary(a){
  if(!a.job) return 0; let s=a.job.sal;
  const B=S.bld[a.job.b];
  if(a.contract==='PJ') s*=1.4;
  else if(S.laws.minWage>0 && BT[B.type].kind!=='pub') s=Math.max(s,S.laws.minWage);
  else if(BT[B.type].kind==='pub') s=Math.max(s,S.laws.minWage);
  return s*S.eco.Pw;
}
function economyDay(pop){
  const E=S.eco, L=S.laws, P=E.P;
  E.Pw = E.Pw||1;
  let incomeSum=0, nInc=0, gdp=0;
  const spend={food:0,rest:0,goods:0,bar:0,casino:0,faith:0};
  const cats = {}; for(const b of S.bld){ const c=BT[b.type].cat; if(c&&!b.closed) (cats[c]=cats[c]||[]).push(b); }
  // 1) empresas pagam salário e recebem exportação
  for(const b of S.bld){
    if(!b.jobs||b.closed) continue; const kind=BT[b.type].kind;
    const ws=(IDX.work[b.id]||[]).map(id=>S.agents[id]).filter(a=>a.job&&a.job.b===b.id);
    let wage=0, value=0;
    for(const a of ws){ const s=effSalary(a)/2; wage+=s;
      const absent = a.skip||a.jail>0||a.health<0.15; if(!absent) value+=prod(a);
    }
    const ex=BT[b.type].exp;
    if(ex){ const rev = value*ex/2*E.pext*E.crisis*(S.map.type==='vila'?0.55:1)*(1+L.aiAutomation*1.2); b.cash+=rev; gdp+=rev; }
    b.wage=wage;
    const payer = kind==='pub'? 'gov' : 'firm';
    for(const a of ws){ let s=effSalary(a)/2;
      if(payer==='gov'){ E.treasury-=s; } else { if(b.cash<s&&b.cash<-20000) s*=0.5; b.cash-=s; }
      const tax = s*L.taxRate*(a.contract==='PJ'?0.4:1); E.treasury+=tax; a.money+=s-tax; incomeSum+=s; nInc++;
      if(a.contract==='CLT'){ a.fgts=(a.fgts||0)+s*0.08; }
    }
  }
  // 2) consumo das famílias
  for(const a of pop){
    if(a.age<18) continue;
    if(!a.job && a.age<26 && a.parents.some(p=>{const q=S.agents[p]; return q.alive&&q.home===a.home&&q.money>2000;})) continue; // mora com os pais
    const kidsHere = a.kids.filter(k=>{const c=S.agents[k]; return c&&c.alive&&c.age<16&&!c.gone;}).length;
    const share = a.spouse>=0&&S.agents[a.spouse].alive ? 0.5 : 1;
    let ess = (380 + kidsHere*share*190)*P*(S.eco.salaryMul||1);
    let rent = a.home>=0 ? 280*P*(S.eco.salaryMul||1)*(S.bld[a.home].type==='predio'?1.3:S.bld[a.home].type==='barraco'?0.4:1) : 0;
    if(a.owns===a.home) rent=0;
    let need = ess+rent;
    if(L.ubi>0){ const u=L.ubi/2*E.Pw; a.money+=u; E.treasury-=u; }
    if(!a.job && a.age>=65){ const pen=(a.contract==='CLT'?1500:500)*E.Pw/2; a.money+=pen; E.treasury-=pen; }
    if(a.money<need){
      for(const id of famIds(a)){ const f=S.agents[id]; if(a.money>=need) break; if(f&&f.alive&&f.age>=18&&f.money>need*4&&chance(0.45+f.t.emp*0.5)){ const g=need-a.money; f.money-=g; a.money+=g; } }
    }
    if(a.money<need){
      const gap=need-a.money; a.money=0;
      if(!E.bankCollapsed && a.debt<20000*P && !a.flags.semBanco){ a.debt+=gap*1.0; }
      else { a.hungry=(a.hungry||0)+1; a.health-=0.02; ess*=0.4; }
    } else a.money-=need;
    spend.food+=ess*0.75; spend.rest+=ess*0.25;
    // gastos opcionais
    const free = a.money - 1500*P;
    if(free>0){
      let rate = 0.015+a.t.imp*0.06+a.t.gre*0.02-a.t.pat*0.02+(a.flags.gastador?0.05:0)-(a.flags.frugal?0.02:0);
      rate=clamp(rate,0.003,0.15);
      const cap=(effSalary(a)*0.4+1200*P)*(0.4+a.t.imp*0.8+a.t.gre*0.4+(a.flags.gastador?0.6:0))+free*0.0006;
      const d=Math.min(free*rate,cap); a.money-=d;
      spend.goods+=d*(0.4+a.t.gre*0.3); spend.bar+=d*(0.2+a.t.ext*0.2); spend.rest+=d*0.25;
      const tithe=d*a.t.faith*0.2; spend.faith+=tithe;
    }
    // dívidas
    if(a.debt>0){ a.debt*=1.008; const pay=Math.min(a.debt, Math.max(0,a.money-800*P)*0.3); a.debt-=pay; a.money-=pay; }
    // doação para familiares pobres (empatia)
    if(a.money>8000*P && a.t.emp>0.55){
      for(const id of famIds(a)){ const f=S.agents[id]; if(f&&f.alive&&f.age>=16&&f.money<600*P){ const g=Math.min(a.money*0.03*a.t.emp,1500*P); a.money-=g; f.money+=g; addRel(f,a,0.03); } }
    }
    // apostas
    if(L.gambling && a.age>=18 && cats.casino){
      const pBet = a.t.risk*a.t.imp*0.35 + a.addict*0.5;
      if(chance(pBet) && a.money>20){
        const bet = Math.min(30000*P, a.money*clamp(0.03+a.t.risk*0.12+a.addict*0.35,0,0.9));
        a.money-=bet; spend.casino+=bet;
        if(chance(0.44)){ const w=bet*2; a.money+=w; spend.casino-=w; a._x=Math.round(w); a.lastWin=S.day; }
        else { a.addict=clamp(a.addict+0.08*Math.max(0,a.t.imp+a.t.risk-0.7)*(1.3-a.t.pat)); a.lostGamb=(a.lostGamb||0)+bet; if(chance(0.1)&&isProtag(a)) narrate(`🎲 ${a.name} perdeu ${fmt(bet)} no cassino.`,[a.id]); }
        if(a.money<100&&a.addict>0.4&&chance(0.3)){ a.debt+=1000*P; }
      } else a.addict=clamp(a.addict-0.002);
    }
  }
  // 3) receita das empresas locais
  for(const c in spend){ const list=cats[c]; if(!list||!list.length) continue;
    const per = spend[c]/list.length; for(const b of list){ b.cash += per*(0.7+rnd()*0.6); gdp+=per; } }
  // 4) donos lucram, empresas demitem ou fecham
  for(const b of S.bld){
    if(!b.jobs||b.closed||BT[b.type].kind==='pub') continue;
    const wage=b.wage||0;
    if(b.owner<0 && b.cash>wage*8+20000){ const buyer=pop.filter(a=>a.age>=25&&a.age<70&&a.owns===undefined&&a.money>60000*P&&a.t.amb>0.5).sort((x,y)=>y.money-x.money)[0]; if(buyer){ buyer.money-=40000*P; E.treasury+=40000*P; b.owner=buyer.id; buyer.owns=b.id; addLog(buyer,`Comprou ${BT[b.type].n}`); } else { E.treasury+=(b.cash-wage*8)*0.5; b.cash-=(b.cash-wage*8)*0.5; } }
    if(b.owner>=0 && b.cash>wage*8+5000){ const o=S.agents[b.owner]; const prof=(b.cash-wage*8)*0.35; b.cash-=prof; const tx=prof*L.taxRate; E.treasury+=tx; if(o&&o.alive) o.money+=prof-tx; }
    if(b.type==='cassino'&&b.cash<0){ b.cash=Math.max(b.cash,-30000); continue; }
    if(b.cash<-wage*2-3000){
      const ws=b.jobs.filter(j=>j.w>=0).map(j=>S.agents[j.w]).filter(Boolean);
      if(ws.length){ ws.sort((x,y)=>prod(x)/effSalary(x)-prod(y)/effSalary(y)); const f=ws[0];
        if(f.contract==='CLT'){ f.money+=(f.fgts||0)+effSalary(f)*0.5; f.fgts=0; }
        loseJob(f,'empresa no vermelho'); S.stats.firings++; b.cash+=wage*0.5; }
      if(b.cash<-60000 || (!ws.length&&b.cash<0)){ closeBusiness(b,'faliu'); }
    }
    // contrata se estiver bem
    if(!b.closed && b.cash>wage*6+15000 && chance(0.25)){
      const j=b.jobs.find(j=>j.w<0 && !j.ai);
      if(j){ const c=pop.filter(a=>!a.job&&a.age>=18&&a.age<65&&a.jail<=0&&!a.flags.zombie&&!a.flags.cult&&a.t.int>=j.req-0.1).sort((x,y)=>prod(y)-prod(x))[0];
        if(c){ giveJob(c,b,j); addLog(c,`Foi contratado como ${j.t} em ${BT[b.type].n}`); if(isProtag(c)) narrate(`💼 ${c.name} conseguiu emprego de ${j.t}.`,[c.id]); } }
    }
  }
  // 5) inflação: preços seguem a renda média nominal e o dinheiro impresso
  const avgInc = nInc? incomeSum*2/nInc : 0;
  if(!E.baseIncome) E.baseIncome = avgInc||2500;
  const ratio = (avgInc||E.baseIncome)/E.baseIncome;
  const target = Math.pow(Math.max(0.3,ratio),0.75)*(E.printP||1);
  E.P += (target-E.P)*0.03;
  E.gdp = gdp;
  // salários não indexados perdem poder; reajuste lento
  E.Pw += (E.P-E.Pw)*0.004;
  // banco
  let deposits=0; for(const a of pop) deposits+=Math.max(0,a.money)*a.bankShare;
  if(!E.bankCollapsed) E.bankReserves = deposits*0.15 + (E.bankRunWithdrawn?-E.bankRunWithdrawn:0);
}
function closeBusiness(b,why){
  if(b.closed) return; b.closed=true; S.stats.closed++;
  for(const j of b.jobs||[]){ if(j.w>=0){ const a=S.agents[j.w]; if(a){ if(a.contract==='CLT'){a.money+=(a.fgts||0);a.fgts=0;} loseJob(a,'empresa fechou'); } } }
  const o=S.agents[b.owner]; if(o){ addLog(o,`Seu negócio (${BT[b.type].n}) ${why}`); if(isProtag(o)) narrate(`🏚️ O negócio de ${o.name} ${why}.`,[o.id]); }
  narrate(`🏚️ ${BT[b.type].n} ${o?'de '+o.name+' ':''}${why}.`,[],false);
}

// ---------- sociedade ----------
function pickPartner(a){
  const r=rnd();
  if(r<0.3){ const h=IDX.home[a.home]; if(h&&h.length>1){ const id=h[Math.floor(rnd()*h.length)]; if(id!==a.id) return S.agents[id]; } }
  if(r<0.55&&a.job){ const w=IDX.work[a.job.b]; if(w&&w.length>1){ const id=w[Math.floor(rnd()*w.length)]; if(id!==a.id) return S.agents[id]; } }
  if(r<0.8){ const ks=Object.keys(a.rel); if(ks.length){ const o=S.agents[ks[Math.floor(rnd()*ks.length)]]; if(o&&o.alive&&!o.gone) return o; } }
  // aleatório (mesma ilha quando há duas)
  for(let i=0;i<4;i++){ const o=S.agents[Math.floor(rnd()*S.agents.length)]; if(o&&o.alive&&!o.gone&&o!==a&&(o.island===a.island)) return o; }
  return null;
}
function socialDay(pop){
  const L=S.laws;
  for(const a of pop){
    if(a.flags.zombie||a.jail>0) continue;
    let n = 1 + a.t.ext*4;
    if(L.phones) n*=0.7;
    if(L.snitchReward) n*=0.65;
    if(a.flags.hide) n*=0.3;
    if(a.age<4) n=1;
    n = Math.round(n*rr(0.6,1.3));
    for(let k=0;k<n;k++){ const b=pickPartner(a); if(b&&b!==a&&!b.flags.zombie&&b.jail<=0) converse(a,b); }
    // cada um volta devagar para a própria opinião de base
    if(a.prior) for(const tp in a.prior){ const T=TOPICS[tp]; const b=a.beliefs[tp]; if(!T||b===undefined) continue; const k=T.anchor??0.01; if(k) a.beliefs[tp]=b+(a.prior[tp]-b)*k*(0.5+a.t.ske); }
    // celular: influência à distância
    if(L.phones && a.age>=12 && chance(0.5+(a.flags.viciadoCel?0.4:0))){
      const o=S.agents[Math.floor(rnd()*S.agents.length)]; if(o&&o.alive&&!o.gone&&o!==a) shareBeliefs(o,a,0.6);
    }
  }
}
function compat(a,b){ let d=0; for(const k of ['ext','agr','humor','faith','cur','int','aggr']) d+=Math.abs(a.t[k]-b.t[k]); d+=Math.abs(a.pol-b.pol)*0.5; return 1-d/7.5; }
function converse(a,b){
  const c=compat(a,b);
  let dv = 0.05*(c-0.55) + 0.025*(a.t.agr+b.t.agr-1) + 0.015*(b.t.humor-0.5) + gauss(0,0.03);
  if(a.flags.odeiaVizinho && a.home===b.home) dv-=0.05;
  if(S.laws.publicSalaries && a.job&&b.job && b.job.sal>a.job.sal*1.3) dv-=0.02*(1-a.t.agr);
  if(a.flags.cult!==b.flags.cult && (a.flags.cult||b.flags.cult) && X.id==='seita') dv-=0.03;
  addRel(a,b,dv); addRel(b,a,dv*0.8);
  shareBeliefs(a,b,1); shareBeliefs(b,a,1);
  if(X.onTalk) X.onTalk(a,b);
  genericTalk(a,b);
  // briga
  const ra=getRel(a,b);
  if(ra<-0.55 && chance(a.t.aggr*0.08)){
    S.stats.fights++; b.health-=0.08*a.t.aggr; addRel(b,a,-0.2); addLog(a,`Brigou com ${b.name}`); addLog(b,`Apanhou de ${a.name}`);
    if(chance(0.02*a.t.aggr*(1-a.t.emp))){ kill(b,`assassinado(a) por ${a.name}`); S.stats.murders++; arrest(a,'homicídio',40); }
    else if(chance(S.laws.police*0.3)) arrest(a,'agressão',6);
  }
  // romance
  if(a.age>=18&&b.age>=18&&a.spouse<0&&b.spouse<0&&a.partner<0&&b.partner<0&&Math.abs(a.age-b.age)<15 && famIds(a).indexOf(b.id)<0){
    const ok = (a.orient==='h'&&b.orient==='h'&&a.sex!==b.sex)||(a.orient==='o'&&b.orient==='o'&&a.sex===b.sex);
    if(ok && ra>0.45 && chance((a.t.romance+b.t.romance)/2*0.12)){ a.partner=b.id; b.partner=a.id; addLog(a,`Começou a namorar ${b.name}`); addLog(b,`Começou a namorar ${a.name}`); a.dateDay=S.day; b.dateDay=S.day; }
  }
  a.lastTalk={w:b.id,d:S.day};
}
// crença: ouvir quem confia, carisma de quem fala, credulidade/ceticismo de quem ouve
function shareBeliefs(sp, li, mult){
  for(const tp in TOPICS){
    const bs=sp.beliefs[tp]; if(bs===undefined) continue;
    const T=TOPICS[tp];
    const loud = (bs>0.5? Math.max((bs-0.5)*2, T.spread||0) : (0.5-bs)*1.2)*(0.4+sp.t.ext*0.6);
    if(!chance(loud)) continue;
    let bl=li.beliefs[tp];
    const trust = 0.5+0.5*getRel(li,sp);
    const susc = clamp(0.25 + li.t.gull*0.8 - li.t.ske*0.5 - li.t.int*0.15 + (T.susc?T.susc(li):0), 0.02, 1.2);
    if(bl===undefined){ bl = T.init?T.init(li):0.5; li.prior=li.prior||{}; li.prior[tp]=bl; if(T.needHear){ bl = clamp(bl+(bs-bl)*clamp(susc*trust*1.3)); li.prior[tp]=bl; li.beliefs[tp]=bl; li.heard=li.heard||{}; li.heard[tp]=sp.id; if(T.onHear) T.onHear(li,sp); continue; } }
    const conf = 0.22 + li.t.gull*0.35 + (1-li.t.ske)*0.12 + getRel(li,sp)*0.15;
    if(Math.abs(bs-bl)>conf) continue;
    let w = 0.09*trust*(0.5+sp.t.char)*susc*mult*(T.speed||1);
    li.beliefs[tp] = clamp(bl + w*(bs-bl));
    if(T.onHear) T.onHear(li,sp);
  }
}

// ---------- bem-estar ----------
function wellbeingDay(pop){
  const P=S.eco.P; const hasHosp=S.bld.some(b=>b.type==='hospital'&&!b.closed);
  let avgSal=0,n=0; for(const a of pop) if(a.job){avgSal+=a.job.sal;n++;} avgSal=n?avgSal/n:1;
  for(const a of pop){
    if(a.flags.zombie) continue;
    let friends=0; for(const k in a.rel) if(a.rel[k]>0.45) friends++;
    a.friends=friends;
    const fin = S.survival? clamp(a.food/6) : clamp(0.5+Math.log10(Math.max(1,(a.money+1)/(1500*P)))*0.25 - (a.debt>0?Math.min(0.3,a.debt/(30000*P)):0));
    const soc = clamp(friends/5);
    const fam = (a.spouse>=0?0.6:a.partner>=0?0.4:0)+Math.min(0.4,a.kids.length*0.15);
    const job = a.age>=18&&a.age<65&&!S.survival? (a.job?0.6:0):0.5;
    let envy = 0;
    if(S.laws.publicSalaries && a.job){ envy = clamp((avgSal-a.job.sal)/avgSal)*0.35*(1-a.t.agr*0.5); }
    let fear = 0; for(const tp in TOPICS){ const T=TOPICS[tp]; if(T.scary&&a.beliefs[tp]>0.5) fear+=a.t.fea*0.25; }
    if(S.zombieCount>0) fear+=a.t.fea*0.3;
    const target = clamp(0.12 + fin*0.28 + soc*0.2 + fam*0.15 + job*0.12 + a.health*0.15 - envy - fear - a.addict*0.2 - a.stress*0.15 + (a.flags.cult?0.12:0) + (S.laws.phones?-0.03:0.02));
    a.happy += (target-a.happy)*0.12;
    a.stress = clamp(a.stress*0.92 + (a.debt>0?0.04:0) + (a.money<400*P&&!S.survival?0.05:0) + (a.job&&a.t.amb>0.7?0.02:0) + fear*0.05);
    // saúde: puxa para um alvo que depende da idade, do estresse e da fome
    const base = a.age<45 ? 0.96 : 0.96-clamp((a.age-45)/Math.max(5,a.maxAge-45))*0.55;
    let htarget = base - a.stress*0.15 - (a.hungry?(S.survival?0.5:0.3):0) - (a.flags.sick?0.3:0) - (S.laws.phones&&a.flags.viciadoCel?0.03:0);
    if(!S.survival && hasHosp && a.money>200) htarget+=0.03;
    a.health = clamp(a.health + (htarget-a.health)*0.05);
    a.hungry=0;
    if(chance(0.0015)) { a.health-=rr(0.08,0.3); addLog(a,'Ficou doente'); }
  }
}

// ---------- vida: nascer, casar, morrer, crimes ----------
function lifeDay(pop){
  const L=S.laws, P=S.eco.P;
  for(const a of pop){
    if(!a.alive) continue;
    // morte
    if(a.health<=0.01 || a.age>=a.maxAge){ kill(a, a.age>=a.maxAge||a.age>70?'velhice':S.survival&&a.food<1?'fome':'problemas de saúde'); continue; }
    if(a.flags.zombie) continue;
    // casamento
    if(a.partner>=0){ const p=S.agents[a.partner];
      if(!p||!p.alive){ a.partner=-1; }
      else if(a.id<p.id && S.day-a.dateDay>DPY*0.8 && getRel(a,p)>0.6 && chance(0.015)){ marry(a,p); moveTogether(a,p); }
      else if(getRel(a,p)<0.1&&chance(0.05)){ a.partner=-1; p.partner=-1; addLog(a,`Terminou com ${p.name}`); addLog(p,`Levou um fora de ${a.name}`); }
    }
    // divórcio
    if(a.spouse>=0&&a.id<a.spouse){ const s=S.agents[a.spouse]; if(s.alive && getRel(a,s)<0.15 && chance(0.01+a.addict*0.02)){ a.spouse=-1; s.spouse=-1; S.stats.divorces++; addLog(a,`Divorciou-se de ${s.name}`); addLog(s,`Divorciou-se de ${a.name}`); if(isProtag(a)||isProtag(s)) narrate(`💔 ${a.name} e ${s.name} se divorciaram.`,[a.id,s.id]); relocate(s); } }
    // bebês
    if(a.sex==='F'&&a.age>=18&&a.age<45&&(a.spouse>=0||a.partner>=0)&&!a.flags.semFilhos){
      const dad=S.agents[a.spouse>=0?a.spouse:a.partner];
      if(dad&&dad.alive&&dad.sex==='M'){
        let want = 0.25+(a.t.emp+a.t.romance+a.t.faith)/3 + (a.flags.muitosFilhos?0.3:0) - a.kids.length*0.15;
        if(L.prizeMostKids) want += (a.t.gre+a.t.amb)/2*0.9;
        if(S.survival) want-=0.2;
        const money = S.survival?1:clamp((a.money+dad.money)/(6000*P)+0.4,0.3,1.3);
        if(chance(0.011*clamp(want,0.05,1.5)*money*(a.age>38?0.4:1))) birth(a,dad);
      }
    }
    // sair da casa dos pais
    if(a.age>=21&&a.spouse<0&&a.parents.length&&a.home>=0&&a.parents.some(p=>S.agents[p].home===a.home)&&(a.job||S.survival)&&chance(0.02)) relocate(a);
    // aposentadoria
    if(a.job&&a.age>=65&&!S.survival&&chance(0.05)){ addLog(a,'Aposentou-se'); loseJob(a); }
    // procurar emprego
    if(!a.job&&a.age>=18&&a.age<65&&!S.survival&&a.jail<=0&&!a.flags.cult&&chance(0.06*(0.4+a.t.int)*(1-a.t.lazy*0.6)*(a.flags.expresidiario?0.5:1))){
      const opts=[]; for(const b of S.bld){ if(!b.jobs||b.closed) continue; if(BT[b.type].kind==='work'&&b.cash<(b.wage||0)*3) continue; for(const j of b.jobs) if(j.w<0&&!j.ai&&a.t.int>=j.req-0.08) opts.push({b,j}); }
      if(opts.length){ const o=opts.sort((x,y)=>y.j.sal-x.j.sal)[Math.floor(rnd()*Math.min(3,opts.length))]; giveJob(a,o.b,o.j); addLog(a,`Conseguiu emprego: ${o.j.t}`); if(isProtag(a)) narrate(`💼 ${a.name} conseguiu emprego de ${o.j.t}.`,[a.id]); }
    }
    // faltar no trabalho
    if(a.job) a.skip = chance(a.t.lazy*0.08 + (a.health<0.4?0.3:0) + (a.flags.gta?0.6:0));
    // empreender
    if(!S.survival&&a.age>=22&&a.age<65&&a.t.amb>0.68&&a.t.crea>0.5&&a.money>40000*P&&a.owns===undefined&&chance(0.004*a.t.risk*2)) startBusiness(a);
    // crime
    if(!S.survival && a.age>=15 && a.jail<=0){
      const motive = (a.money<300*P?0.6:0)+a.t.gre*0.3+a.addict*0.5+(a.debt>10000*P?0.3:0);
      const p = Math.pow(1-a.t.hon,2.2)*motive*0.03*(1-L.police*0.6)*(L.government?1:2.2);
      if(chance(p)) steal(a);
    }
  }
}
function steal(a){
  const cands=[]; for(let i=0;i<6;i++){ const o=S.agents[Math.floor(rnd()*S.agents.length)]; if(o&&o.alive&&!o.gone&&o!==a&&o.money>200&&(o.island===a.island)) cands.push(o); }
  if(!cands.length) return; const v=cands.sort((x,y)=>y.money-x.money)[0];
  const amt=Math.min(v.money*rr(0.05,0.3), 800+rr(0,5000)*S.eco.P);
  v.money-=amt; a.money+=amt; S.stats.crimes++; S.stats.thefts++; S.stats.dayCrimes++;
  addRel(v,a,-0.5); addLog(v,`Foi roubado(a): ${fmt(amt)}`); addLog(a,`Roubou ${fmt(amt)} de ${v.name}`);
  a.thought = a.money<500?'Precisava, fazer o quê...':'Ninguém viu.';
  const caught = chance(S.laws.government? 0.12+S.laws.police*0.45 : 0.05);
  if(caught){ a.money-=amt; v.money+=amt; arrest(a,'roubo',10); }
  else if(isProtag(a)||isProtag(v)) narrate(`🦹 ${a.name} roubou ${fmt(amt)} de ${v.name}.`,[a.id,v.id]);
}
function arrest(a,why,days){
  if(!S.laws.government){ addLog(a,`Foi pego por ${why}, mas não há polícia`); return; }
  a.jail=days; addLog(a,`Foi preso por ${why}`); if(a.job&&chance(0.5)) loseJob(a,'foi preso'); a.flags.expresidiario=true;
  if(isProtag(a)) narrate(`🚔 ${a.name} foi preso(a) por ${why}.`,[a.id]);
}
function startBusiness(a){
  let lot=S.bld.find(b=>b.type==='lote') || S.bld.find(b=>b.closed&&b.jobs);
  if(!lot) return;
  const types = ['loja','restaurante','bar','escritorio','fabrica','mercado'];
  let tp = a.t.int>0.75? pick(['escritorio','laboratorio','fabrica']) : pick(types);
  if(lot.closed){ tp=lot.type; lot.closed=false; lot.jobs.forEach(j=>j.w=-1); lot.cash=0; }
  else { lot.type=tp; const d=BT[tp]; lot.jobs=d.jobs.map(j=>({t:j[0],sal:j[1],req:j[2],w:-1})); if(typeof mapDirty!=='undefined') mapDirty=true; }
  const cost=30000*S.eco.P; a.money-=cost; lot.cash=cost*0.8; lot.owner=a.id; a.owns=lot.id;
  addLog(a,`Abriu um negócio: ${BT[tp].n}`); narrate(`🚀 ${a.name} (${ARCH_BY[a.arch[0]].n}) abriu ${BT[tp].n.toLowerCase()} novo(a).`,[a.id],isProtag(a));
}
function birth(m,f){
  const c=createAgent({parents:[m,f],age:0,last:f.last});
  c.home=m.home; c.money=0; m.kids.push(c.id); f.kids.push(c.id); c.island=m.island;
  c.rel[m.id]=0.8; c.rel[f.id]=0.8; m.rel[c.id]=0.9; f.rel[c.id]=0.9;
  c.x=m.x; c.y=m.y; c.st=m.st; c.inB=m.inB;
  for(const k in m.beliefs) c.beliefs[k]=m.beliefs[k];
  if(m.flags.cult) c.flags.cult=true;
  S.stats.births++; m.kidsPrize++;
  addLog(m,`Teve um bebê: ${c.first}`); addLog(f,`Teve um bebê: ${c.first}`);
  if(isProtag(m)||isProtag(f)) narrate(`👶 ${m.first} e ${f.first} tiveram ${c.sex==='M'?'um menino':'uma menina'}: ${c.first}.`,[m.id,f.id,c.id]);
}
function kill(a, cause){
  if(!a.alive) return; a.alive=false; a.cause=cause; a.deathDay=S.day; S.stats.deaths++;
  addLog(a,`Morreu: ${cause} (${Math.floor(a.age)} anos)`);
  if(a.job) loseJob(a);
  // herança
  const heirs=[]; if(a.spouse>=0&&S.agents[a.spouse].alive) heirs.push(S.agents[a.spouse]); for(const k of a.kids){ const c=S.agents[k]; if(c.alive) heirs.push(c); }
  if(heirs.length&&a.money>0){ const each=a.money/heirs.length; heirs.forEach(h=>{h.money+=each; addLog(h,`Herdou ${fmt(each)} de ${a.first}`);}); a.money=0; }
  if(a.owns!==undefined){ const b=S.bld[a.owns]; if(b){ b.owner=heirs[0]?heirs[0].id:-1; if(heirs[0]) heirs[0].owns=b.id; } }
  if(a.spouse>=0){ const s=S.agents[a.spouse]; s.spouse=-1; addLog(s,`Ficou viúvo(a) de ${a.first}`); s.stress=clamp(s.stress+0.3); }
  if(a.partner>=0){ const s=S.agents[a.partner]; if(s) s.partner=-1; }
  if(S.mayor===a.id){ S.mayor=-1; narrate(`🏛️ O prefeito ${a.name} morreu. Eleição antecipada!`,[a.id],true); S.nextElection=S.day+2; }
  if(a.flags.zombie){ S.zombieCount--; }
  if(isProtag(a)){
    narrate(`🕯️ ${a.name} morreu aos ${Math.floor(a.age)} anos (${cause}).`,[a.id],true);
    const heir = heirs.find(h=>h.id!==a.spouse && h.age>=1) || heirs[0];
    const i=S.protag.indexOf(a.id);
    if(heir&&!isProtag(heir)){ S.protag[i]=heir.id; S.protagLabel[heir.id]=(heir.parents.includes(a.id)?(heir.sex==='M'?'filho de ':'filha de '):'família de ')+a.first; narrate(`➡️ A história continua com ${heir.name}, ${Math.floor(heir.age)} anos.`,[heir.id],true); }
  }
  if(typeof fx==='function' && !speedIsTurbo()) fx('ghost',a.x,a.y);
}
function relocate(a){
  const homes=S.bld.filter(b=>BT[b.type].kind==='res'&&b.occ<b.cap&&!b.closed&&(a.island===undefined||b.island===a.island||b.island===undefined));
  if(!homes.length){ return false; }
  let h = homes[Math.floor(rnd()*homes.length)];
  if(X.chooseHome){ const c=X.chooseHome(a,homes); if(c) h=c; }
  if(a.home>=0) S.bld[a.home].occ--; a.home=h.id; h.occ++; return true;
}
function moveTogether(a,b){ const h=S.bld[(a.money>=b.money?a:b).home]; const other=a.money>=b.money?b:a; if(h&&h.occ<h.cap){ if(other.home>=0) S.bld[other.home].occ--; other.home=h.id; h.occ++; } }

// ---------- governo ----------
function governmentDay(pop){
  const L=S.laws, E=S.eco;
  if(!L.government) return;
  // déficit vira inflação (impressão de dinheiro)
  if(E.treasury<0){ let M=0; for(const a of pop) M+=Math.max(0,a.money); const printed=-E.treasury; E.printP=(E.printP||1)*(1+printed/Math.max(1e5,M)*0.5); E.treasury=0; if(!S.warnedPrint){ S.warnedPrint=true; narrate('🖨️ A prefeitura ficou sem dinheiro e começou a imprimir moeda. Os preços vão subir.',[],true);} }
  // o dinheiro do cofre volta para a economia (compras públicas e programas sociais)
  const reserve=2500*pop.length*E.P;
  if(E.treasury>reserve){ const sp=(E.treasury-reserve)*0.03; E.treasury-=sp;
    const firms=S.bld.filter(b=>b.jobs&&!b.closed&&BT[b.type].kind==='work'); const m=S.agents[S.mayor];
    const social = m&&m.alive? clamp(0.5-m.pol*0.4,0.1,0.9) : 0.4;
    if(firms.length){ const each=sp*(1-social)/firms.length; for(const b of firms) b.cash+=each; }
    const poor=pop.filter(a=>a.age>=18).sort((x,y)=>x.money-y.money).slice(0,Math.ceil(pop.length*0.25));
    if(poor.length){ const each=sp*social/poor.length; for(const a of poor) a.money+=each; }
  }
  // eleições
  if(S.day>=S.nextElection){ election(pop); S.nextElection=S.day+4*DPY; }
}
function election(pop){
  const voters=pop.filter(a=>a.age>=16&&!a.flags.zombie);
  const pool=voters.filter(a=>a.age>=25&&a.age<80&&a.jail<=0).sort((x,y)=>(y.t.char+y.t.amb*0.6+y.money/2e6)-(x.t.char+x.t.amb*0.6+x.money/2e6)).slice(0,8);
  if(pool.length<2) return;
  const cands=[]; const used=new Set();
  while(cands.length<3&&pool.length){ const c=pool.splice(Math.floor(rnd()*Math.min(pool.length,4)),1)[0]; if(!used.has(c.id)){ used.add(c.id); cands.push(c);} }
  if(S.mayor>=0&&S.agents[S.mayor].alive&&!used.has(S.mayor)) cands[cands.length-1]=S.agents[S.mayor];
  const plats=cands.map(c=>{ const p={tax:clamp(0.15+(-c.pol)*0.1+rr(-0.03,0.03),0.03,0.45)}; if(X.platform) X.platform(c,p); p.txt=platText(p); return p; });
  const votes=cands.map(()=>0);
  for(const v of voters){ let best=0,bu=-1e9;
    cands.forEach((c,i)=>{ const p=plats[i]; let u=-Math.abs(v.pol-c.pol)*0.8 + c.t.char*0.5 + getRel(v,c)*1.2 + gauss(0,0.35);
      u -= (p.tax-0.15)*(v.pol>0?3:1)*(v.money>20000?2:1);
      if(X.voteU) u+=X.voteU(v,p);
      if(v.flags.governista&&c.id===S.mayor) u+=1;
      if(u>bu){bu=u;best=i;} });
    votes[best]++; }
  let w=0; votes.forEach((v,i)=>{ if(v>votes[w]) w=i; });
  const win=cands[w], tot=voters.length;
  const prev=S.mayor; S.mayor=win.id; S.platform=plats[w];
  if(S.laws.mayorCanChange){ S.laws.taxRate=+plats[w].tax.toFixed(2); if(plats[w].apply) plats[w].apply(); }
  addLog(win,`Eleito(a) prefeito(a) com ${pct(votes[w]/tot)} dos votos`);
  const others=cands.map((c,i)=>i===w?null:`${c.first} (${pct(votes[i]/tot)})`).filter(Boolean).join(', ');
  narrate(`🗳️ Eleição: ${win.name} ${prev===win.id?'é reeleito(a)':'vence'} com ${pct(votes[w]/tot)} prometendo ${plats[w].txt}. Perderam: ${others}.`,[win.id],true);
}
function platText(p){ let s=`imposto de ${Math.round(p.tax*100)}%`; if(p.extra) s+=', '+p.extra; return s; }

function yearDay(){
  // limpa relações fracas para manter leve
  for(const a of S.agents){ if(!a.alive){ continue; } const ks=Object.keys(a.rel); if(ks.length>45){ ks.sort((x,y)=>Math.abs(a.rel[y])-Math.abs(a.rel[x])); for(const k of ks.slice(45)) delete a.rel[k]; }
    for(const k of ks){ const o=S.agents[k]; if(!o||!o.alive) delete a.rel[k]; else a.rel[k]*=0.97; }
    if(a.job&&chance(0.25*prod(a)*(0.5+a.t.amb))){ a.job.sal=Math.round(a.job.sal*rr(1.03,1.12)); }
    if(a.flags.leitor) a.t.int=clamp(a.t.int+0.004);
    computeArch(a);
  }
  // obra pública anual
  const E=S.eco;
  if(S.laws.government && E.treasury>150000 && X.publicWork) X.publicWork();
}

// ===================== SOBREVIVÊNCIA (ilha/shopping) =====================
function decideSurvival(a,h){
  if(a.flags.zombie) return;
  const camp = S.bld.find(b=>b.camp&&(b.island===a.island));
  if(h>=20||h<6){ if(a.home>=0) goTo(a,a.home,'dormindo','noite'); else goTo(a,camp?camp.id:0,'dormindo ao relento','sem abrigo'); return; }
  if(a.age<8){ goTo(a,camp?camp.id:0,'brincando','criança'); return; }
  if(S.map.type==='shopping'){
    const stores=S.bld.filter(b=>b.stock>0&&(b.type==='mercado'||b.type==='restaurante'||b.type==='horta'));
    if(a.food<4&&stores.length&&chance(0.6)){ const b=pick(stores); goTo(a,b.id,'buscando comida','estoque baixo'); return; }
    const fc=S.bld.find(b=>b.type==='praca_alim'); goTo(a,fc?fc.id:0,'na praça de alimentação','convivência'); return;
  }
  if(a.t.lazy>0.75&&chance(0.5)){ goTo(a,camp?camp.id:0,'descansando','preguiça '+pct(a.t.lazy)); return; }
  const rs=S.res.filter(r=>r.amt>1&&r.island===a.island);
  if(rs.length&&(a.food<8||a.t.amb>0.6)&&chance(0.75)){ const r=pick(rs); a.gx=r.x;a.gy=r.y; goTo(a,[r.x,r.y],'coletar',r.type==='peixe'?'pescando':'colhendo frutas'); return; }
  goTo(a,camp?camp.id:0,'na fogueira','conversando');
}
function survivalDay(pop){
  const mall = S.map.type==='shopping';
  for(const r of S.res){ r.amt=Math.min(r.max, r.amt+r.regen*(S.exp.regenMul||1)); }
  for(const b of S.bld) if(b.type==='horta'){ const gardeners=pop.filter(a=>a.t.lazy<0.6&&a.age>=14).length; b.stock=Math.min(600,b.stock+Math.min(45,gardeners*0.25)); }
  if(mall&&S.inventions.horta&&S.day%DPY===0&&S.bld.filter(b=>b.type==='horta').length<7){ const n=S.bld.filter(b=>b.type==='horta').length; const h=addBld('horta',4+n*8,30,6,4); h.stock=20; h.dy=29.5; narrate(`🥕 Uma nova horta foi montada no shopping (${n+1}ª).`,[],false); mapDirty=true; }
  for(const a of pop){
    if(a.flags.zombie||a.age<6){ continue; }
    // coletar
    const tools = S.inventions[a.group>=0?'g'+a.group:'x']||0;
    const skill = (0.5+a.t.int*0.8)*(1-a.t.lazy*0.6)*(1+(S.inventions['ferramentas']&&knowsInv(a,'ferramentas')?0.5:0))*(a.health<0.4?0.5:1)*(a.age>70?0.5:1);
    let got=0;
    if(mall){
      const stores=S.bld.filter(b=>b.stock>0&&(b.type==='mercado'||b.type==='restaurante'||b.type==='horta'));
      if(stores.length){ const b=pick(stores); got=Math.min(b.stock, (a.t.gre>0.65?2.4:1.5)*skill); b.stock-=got; }
    } else {
      const rs=S.res.filter(r=>r.amt>0.5&&r.island===a.island);
      if(rs.length){ const r=pick(rs); const g=Math.min(r.amt, 1.6*skill*(r.type==='peixe'&&knowsInv(a,'vara de pesca')?1.6:1)); r.amt-=g; got=g; }
      a.wood += (1-a.t.lazy)*0.4*(0.5+a.t.int);
      // construir cabana
      if(a.wood>=12 && a.home<0 && a.age>=16){ buildHut(a); }
    }
    a.food+=got;
  }
  // grupos: líderes juntam recursos
  groupsDay(pop);
  // comer, dividir, roubar
  for(const a of pop){
    if(a.flags.zombie) continue;
    const need = a.age<12?0.6:1;
    if(a.food>=need){ a.food-=need; }
    else {
      // pedir a amigos/família
      let fed=false;
      for(const id of [...famIds(a), ...Object.keys(a.rel).map(Number)]){ const o=S.agents[id]; if(!o||!o.alive||o===a||o.food<3) continue;
        const give = getRel(o,a)>0.3 && chance(o.t.emp*0.9+(famIds(o).includes(a.id)?0.4:0));
        if(give){ o.food-=1; addRel(a,o,0.1); fed=true; break; } }
      if(!fed && chance(Math.pow(1-a.t.hon,1.5)*0.7+a.t.aggr*0.1)){ // roubar
        const v=pop.filter(o=>o.food>3&&o!==a&&o.island===a.island).sort((x,y)=>getRel(a,x)-getRel(a,y))[0];
        if(v){ const amt=Math.min(v.food*0.4,3); v.food-=amt; a.food+=amt; S.stats.thefts++; S.stats.crimes++; S.stats.dayCrimes++; addRel(v,a,-0.6); addLog(a,`Roubou comida de ${v.name}`); addLog(v,`Teve comida roubada por ${a.name}`);
          if(chance(v.t.aggr*0.5)){ a.health-=0.15; S.stats.fights++; addLog(v,`Bateu em ${a.name} por roubo`); if(chance(0.04*v.t.aggr)){ kill(a,`morto(a) por ${v.name} após roubo`); S.stats.murders++; continue; } }
          fed=true; a.food-=Math.min(a.food,need); }
      }
      if(!fed){ a.hungry=1; a.health-=0.04; a.food=0; }
    }
    // dividir sobras (empatia)
    if(a.food>10 && a.t.emp>0.5){ const h=pop.filter(o=>o.food<1&&o.island===a.island&&getRel(a,o)>-0.2); if(h.length){ const o=pick(h); const g=Math.min(2,a.food-8); a.food-=g; o.food+=g; addRel(o,a,0.15); } }
    // acumular demais estraga
    if(a.food>40) a.food=40;
    // invenções
    if(a.t.int>0.72&&a.t.crea>0.55&&chance(0.006*a.t.int)) invent(a);
    // dinheiro na ilha: compra comida de quem é ganancioso
    if(a.money>1000&&a.food<2){ const s=pop.find(o=>o.food>8&&o.t.gre>0.55&&o.island===a.island); if(s){ const price=Math.min(a.money*0.2, 5000); s.money+=price; a.money-=price; s.food-=3; a.food+=3; addLog(a,`Comprou comida de ${s.first} por ${fmt(price)}`); } }
  }
}
function knowsInv(a,name){ const inv=S.inventions[name]; if(!inv) return false; return inv.known.includes(a.id)||(a.group>=0&&inv.groups.includes(a.group)); }
function invent(a){
  const list=['ferramentas','vara de pesca','horta','cisterna','abrigo melhor','barco'];
  const n=list.find(x=>!S.inventions[x]); if(!n) return;
  S.inventions[n]={by:a.id,known:[a.id],groups:a.group>=0?[a.group]:[],day:S.day};
  addLog(a,`Inventou: ${n}`); narrate(`💡 ${a.name} (QI ${a.iq}) inventou ${n}!`,[a.id],true);
  if(n==='horta'){ if(S.map.type==='shopping'){ const h=addBld('horta',28,36,8,5); h.stock=50; h.dy=35.5; } else S.res.push({x:a.x,y:a.y,type:'fruta',amt:20,max:60,regen:3,island:a.island}); if(typeof mapDirty!=='undefined') mapDirty=true; }
  if(n==='cisterna') S.exp.regenMul=(S.exp.regenMul||1)*1.2;
}
function buildHut(a){
  const camp=S.bld.find(b=>b.camp&&b.island===a.island)||{dx:40,dy:32};
  let x,y,t=0; do{ x=camp.dx+rr(-14,14); y=camp.dy+rr(-12,12); t++; } while((!isLand(x,y)||!isLand(x+2,y+2)||S.bld.some(b=>Math.abs(b.x-x)<3&&Math.abs(b.y-y)<3))&&t<40);
  if(t>=40) return;
  const b=addBld('cabana',Math.floor(x),Math.floor(y),2,2,{island:a.island}); b.dx=b.x+1;b.dy=b.y+2.2; b.owner=a.id;
  a.wood-=12; a.home=b.id; b.occ++;
  for(const id of famIds(a)){ const o=S.agents[id]; if(o&&o.alive&&o.home<0&&b.occ<b.cap){ o.home=b.id; b.occ++; } }
  addLog(a,'Construiu uma cabana'); if(typeof mapDirty!=='undefined') mapDirty=true;
}
function groupsDay(pop){
  // líderes surgem
  for(const a of pop){
    if(a.group>=0||a.age<18||a.flags.zombie) continue;
    const lead = (a.t.char+a.t.amb+a.t.aggr*0.3)/2.3;
    if(lead>0.62 && chance(0.008) && Object.values(S.groups).filter(g=>!g.dead&&g.island===a.island).length<Math.max(2,pop.length/25)){
      const gid=Object.keys(S.groups).length; S.groups[gid]={id:gid,leader:a.id,name:a.last.split(' ')[0]+'s',col:pick(SHIRTS),pot:0,members:[a.id],day:S.day,island:a.island};
      a.group=gid; addLog(a,'Fundou um grupo e se declarou líder'); narrate(`👑 ${a.name} (${ARCH_BY[a.arch[0]].n}) se declarou líder e fundou o grupo "${S.groups[gid].name}".`,[a.id],true);
    }
  }
  // seguidores entram no grupo do líder em quem mais confiam
  for(const a of pop){
    if(a.group>=0||a.flags.zombie) continue;
    let best=null,bv=0.25; for(const g of Object.values(S.groups)){ const l=S.agents[g.leader]; if(!l||!l.alive||g.island!==a.island) continue; const v=getRel(a,l)+l.t.char*0.3-a.t.ske*0.2+(a.t.loyal-0.5)*0.2; if(v>bv){bv=v;best=g;} }
    if(best&&chance(0.15)){ a.group=best.id; best.members.push(a.id); addLog(a,`Entrou no grupo ${best.name}`); }
  }
  // grupo: líder recolhe e redistribui (ficando com uma parte, conforme ganância)
  for(const g of Object.values(S.groups)){
    const l=S.agents[g.leader]; g.members=g.members.filter(id=>S.agents[id].alive&&S.agents[id].group===g.id);
    if(!l||!l.alive){ // sucessão
      const succ=g.members.map(id=>S.agents[id]).sort((x,y)=>y.t.char-x.t.char)[0];
      if(succ){ g.leader=succ.id; narrate(`👑 ${succ.name} assume a liderança do grupo ${g.name}.`,[succ.id]); } else { g.dead=true; continue; }
    }
    const L=S.agents[g.leader]; if(!L||!L.alive) continue;
    let pot=0; for(const id of g.members){ const m=S.agents[id]; const tax=m.food*0.3; m.food-=tax; pot+=tax; }
    const cut=pot*L.t.gre*0.4; L.food+=cut; pot-=cut;
    const each=pot/Math.max(1,g.members.length); for(const id of g.members) S.agents[id].food+=each;
    for(const id of g.members){ const m=S.agents[id]; addRel(m,L, L.t.gre>0.7?-0.01:0.01); if(getRel(m,L)<-0.3&&chance(0.05)){ m.group=-1; addLog(m,`Abandonou o grupo de ${L.first}`); } }
    if(g.members.length===0) g.dead=true;
  }
  // conflitos entre grupos
  const gs=Object.values(S.groups).filter(g=>!g.dead);
  if(gs.length>1&&chance(0.04)){
    const g1=pick(gs), g2=pick(gs); if(g1!==g2&&g1.island===g2.island){ const l1=S.agents[g1.leader], l2=S.agents[g2.leader];
      if(l1&&l2&&getRel(l1,l2)<0.1&&chance(l1.t.aggr)){
        const p1=g1.members.length*(0.5+l1.t.aggr), p2=g2.members.length*(0.5+l2.t.aggr);
        const win = rnd()*(p1+p2)<p1? g1:g2, lose = win===g1?g2:g1; let loot=0;
        for(const id of lose.members){ const m=S.agents[id]; const t=m.food*0.5; m.food-=t; loot+=t; if(chance(0.04)) kill(m,'morto em conflito entre grupos'); else m.health-=0.05; }
        S.agents[win.leader].food+=loot*0.3; for(const id of win.members) S.agents[id].food+=loot*0.7/Math.max(1,win.members.length);
        S.stats.fights++; narrate(`⚔️ O grupo ${win.name} atacou ${lose.name} e levou ${Math.round(loot)} de comida.`,[win.leader,lose.leader],true);
      } }
  }
}

// ===================== ZUMBIS =====================
function makeZombie(a, silent){
  if(a.flags.zombie||!a.alive) return; a.flags.zombie=true; S.zombieCount++; a.st='walk'; a.path=[]; a.zt=S.day; if(a.job) loseJob(a);
  if(a.st==='in'||a.inB>=0){ const B=S.bld[a.inB]; if(B){ a.x=B.dx; a.y=B.dy; } }
  a.st='walk'; addLog(a,'Virou zumbi'); if(!silent&&isProtag(a)) narrate(`🧟 ${a.name} virou zumbi!`,[a.id],true);
}
function zombieMove(a,mins){
  // persegue o humano visível mais próximo
  if(!a._tgt||chance(0.05*mins)){ let best=null,bd=144; for(const o of S.agents){ if(!o.alive||o.gone||o.flags.zombie||o.st==='in') continue; const d=dist2(a.x,a.y,o.x,o.y); if(d<bd){bd=d;best=o;} } a._tgt=best?best.id:null; if(!best&&chance(0.1)){ a._wx=a.x+rr(-8,8); a._wy=a.y+rr(-8,8);} }
  let tx,ty; const o=a._tgt!=null?S.agents[a._tgt]:null;
  if(o&&o.alive&&!o.flags.zombie&&o.st!=='in'){ tx=o.x;ty=o.y; } else { tx=a._wx??a.x; ty=a._wy??a.y; }
  const night = hourNow()<6||hourNow()>20;
  const d=0.06*mins*(night?1.4:1); const dx=tx-a.x,dy=ty-a.y,L=Math.hypot(dx,dy)||1;
  let nx=a.x+dx/L*Math.min(d,L), ny=a.y+dy/L*Math.min(d,L);
  if(isLand(nx,ny)){ a.x=nx;a.y=ny; } else { a._wx=a.x+rr(-5,5); a._wy=a.y+rr(-5,5); }
}
function zombieContacts(){
  const zs=S.agents.filter(a=>a.alive&&a.flags.zombie);
  for(const z of zs){
    if(S.min-(z.lastBite||-1e9)<180) continue;
    for(const o of S.agents){ if(!o.alive||o.gone||o.flags.zombie||o.st==='in') continue;
      const d2=dist2(z.x,z.y,o.x,o.y);
      if(d2<9&&d2>=0.5&&!o.flags.panic&&chance(0.3)){ o.flags.panic=true; if(o.home>=0){ o.nextDec=S.min+240; goTo(o,o.home,'fugindo de um zumbi','zumbi a '+Math.round(Math.sqrt(d2))+' passos'); } }
      if(d2<0.5){ z.lastBite=S.min;
        // enfrentar ou ser mordido
        const fight = (S.expId==='zumbi'&&!S.exp.known)? 0 : o.t.aggr*0.5+(1-o.t.fea)*0.3+(o.flags.armed?0.4:0);
        if(chance(fight*0.5)){ kill(z,`abatido por ${o.name}`); o.zkills=(o.zkills||0)+1; addLog(o,'Abateu um zumbi'); if(typeof fx==='function') fx('hit',z.x,z.y); if(o.zkills===3) narrate(`🪓 ${o.name} já abateu 3 zumbis e virou herói(na).`,[o.id],true); break; }
        else { makeZombie(o); if(typeof fx==='function') fx('bite',o.x,o.y); }
      }
    }
  }
}
