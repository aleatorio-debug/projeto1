// ===================== EXPERIMENTOS =====================
let X = {};          // ganchos do experimento atual (funções; não vão para o save)
let TOPICS = {};     // tópicos de crença ativos (funções)

function lotTo(type, pred){
  let L = S.bld.filter(b=>b.type==='lote'&&(!pred||pred(b)));
  if(!L.length) L = S.bld.filter(b=>(b.type==='lote'||b.type==='ruina'));
  if(!L.length) L = S.bld.filter(b=>b.type==='casa'&&b.occ===0);
  if(!L.length) return null;
  const b = L[Math.floor(rnd()*L.length)];
  b.type=type; const d=BT[type]; b.cap=d.cap||0; b.closed=false; b.built=S.day;
  if(d.jobs){ b.jobs=d.jobs.map(j=>({t:j[0],sal:j[1],req:j[2],w:-1})); b.cash=type==='cassino'?250000:10000; } else delete b.jobs;
  if(typeof mapDirty!=='undefined') mapDirty=true;
  return b;
}
const adults = ()=>alive().filter(a=>a.age>=18&&!a.flags.zombie);
const share = (arr,fn)=>arr.length?arr.filter(fn).length/arr.length:0;
const avg = (arr,fn)=>arr.length?arr.reduce((s,a)=>s+fn(a),0)/arr.length:0;
function median(v){ if(!v.length) return 0; v=v.slice().sort((a,b)=>a-b); return v[Math.floor(v.length/2)]; }
function gini(v){ v=v.map(x=>Math.max(0,x)).sort((a,b)=>a-b); const n=v.length; if(!n) return 0; let s=0,c=0; for(let i=0;i<n;i++){ c+=v[i]; s+=(i+1)*v[i]; } return c? (2*s)/(n*c)-(n+1)/n : 0; }
function byArch(list, fn){ // taxa por arquétipo principal
  const g={}; for(const a of list){ const k=a.arch[0]; (g[k]=g[k]||{n:0,y:0}); g[k].n++; if(fn(a)) g[k].y++; }
  return Object.entries(g).filter(([k,v])=>v.n>=3).map(([k,v])=>({k,n:v.n,r:v.y/v.n})).sort((a,b)=>b.r-a.r);
}
function archTable(title,list,fn){
  const rows=byArch(list,fn); if(!rows.length) return '';
  return `<h4>${title}</h4><table class="tb">`+rows.map(r=>`<tr><td>${ARCH_BY[r.k].e} ${ARCH_BY[r.k].n}</td><td>${pct(r.r)}</td><td class="mut">${r.n} pessoas</td></tr>`).join('')+'</table>';
}
function rumorTopic(name, extra={}){ return {name, needHear:true, spread:0.45, anchor:0.05, init:a=>clamp(0.6-a.t.ske*0.4+a.t.gull*0.3-a.t.int*0.2), ...extra}; }
function seedBelief(tp, n, v, pred){ const c=alive().filter(a=>a.age>=14&&(!pred||pred(a))).sort(()=>rnd()-0.5).slice(0,n); c.forEach(a=>{a.beliefs[tp]=v; a.heard=a.heard||{}; a.heard[tp]=-1;}); return c; }
const heardShare = tp=>share(alive().filter(a=>a.age>=10),a=>a.beliefs[tp]!==undefined);
const believeShare = tp=>share(alive().filter(a=>a.age>=10),a=>a.beliefs[tp]>0.5);

const EXPS = [
// ---------------------------------------------------------------
{id:'sandbox', e:'🏙️', t:'Cidade Livre (sandbox)', d:'Uma cidade normal para você fazer qualquer experimento: mude leis, solte zumbis, espalhe boatos, dê dinheiro, construa e destrua.', map:'cidade', pop:300, years:0},
// ---------------------------------------------------------------
{id:'tsunami', e:'🌊', t:'Avisei: o tsunami chega em 50 anos', d:'Um relógio gigante aparece na praça: 50 anos até a onda. Quem acredita sobe o morro, vota em quem constrói torres... ou não.', map:'cidade', pop:400, years:51,
 topics:()=>({tsunami:{name:'Acredita no tsunami',scary:true,anchor:0,speed:0.35,init:a=>clamp(0.5+a.t.fea*0.45-a.t.ske*0.5+a.t.faith*0.1+gauss(0,0.12)),susc:a=>a.t.fea*0.2}}),
 setup(){
   S.exp.wave = S.startDay+50*DPY; S.exp.towers=0; S.exp.assoc=0; S.exp.assocOn=false; S.exp.lot=33000; S.exp.movedHill=0;
   for(const a of alive()) a.beliefs.tsunami = TOPICS.tsunami.init(a);
   const p=S.bld.find(b=>b.type==='praca'); S.exp.clock={x:p.x+3.5,y:p.y+3.5};
   narrate(`⏰ Dia zero. No meio da praça aparece um relógio gigante: 50 anos, 0 dias. Todo mundo recebe a mesma mensagem: o tsunami vem.`,[],true);
   narrate(`📊 Logo de cara, ${pct(believeShare('tsunami'))} acreditam. Mas ninguém tem prova.`,[],true);
 },
 chooseHome(a,homes){ if((a.beliefs.tsunami||0)>0.6){ const h=homes.filter(b=>b.hill); if(h.length) return pick(h);} return null; },
 platform(c,p){ const b=c.beliefs.tsunami||0; const left=(S.exp.wave-S.day)/DPY; p.tower = b>0.55; if(p.tower){ p.tax+= left<2?0.1:0.03; p.extra = left<2?'imposto de emergência para torres':'construir torres de fuga e um muro'; } else p.extra='"vamos estudar o assunto com calma"'; p.apply=()=>{ S.exp.govTower=p.tower; }; },
 voteU(v,p){ const b=v.beliefs.tsunami||0; return (p.tower?1:-1)*(b-0.5)*1.6; },
 publicWork(){ const E=S.eco; const cost=350000*E.P; if((S.exp.govTower&&chance(0.7)||chance(0.08)) && E.treasury>cost){ E.treasury-=cost; tsTower('prefeitura'); } },
 onDay(){
   const left = S.exp.wave - S.day; const L=left/DPY;
   if(left>0){
     const urg = L<5 ? (5-L)/5 : 0;
     for(const a of alive()){
       let b=a.beliefs.tsunami; if(b===undefined) b=a.beliefs.tsunami=TOPICS.tsunami.init(a)*0.7;
       // o tempo apaga o medo; perto do fim, todo mundo acorda
       if(L>5){ const chronic=clamp((S.exp.cb??0.2)+a.t.fea*0.7+a.t.faith*0.15-a.t.ske*0.6+(a.flags.medoMar?0.2:0)); b += (chronic-b)*0.004; }
       b += urg*(S.exp.k1??0.007)*(1-a.t.ske)+urg*urg*(S.exp.k2??0.016)*(1-a.t.ske)*(1-a.t.ske);
       a.beliefs.tsunami=clamp(b);
       // subir o morro
       const home=S.bld[a.home];
       if(b>0.62 && a.age>=20 && home && !home.hill && (a.spouse<0||a.id<a.spouse)){
         const price=S.exp.lot*S.eco.P;
         const p=(b-0.6)*0.03*(0.4+a.t.pat+a.t.fea*0.5)*(1+urg*6);
         if(chance(p)){
           if(a.money>price){ tsMoveHill(a,price); }
           else if(b>0.8 && chance(0.15+urg*0.4) && a.t.hon<0.7){ tsInvade(a); }
         }
       }
       if(S.exp.assocOn && b>0.6 && a.job){ const c=effSalary(a)/2*0.02; a.money-=c; S.exp.assoc+=c; }
     }
     S.exp.lot *= 1+ urg*0.004 + 0.0003;
     // eventos
     if(S.day===S.startDay+9*DPY){ let n=0; for(const a of alive()){ if(S.bld[a.home]&&S.bld[a.home].low){ a.beliefs.tsunami=clamp((a.beliefs.tsunami||0)+0.25); n++; } } narrate(`🌊 Ano 9: o mar dá um aviso. Uma ressaca histórica invade a avenida e ${n} pessoas têm a casa alagada. Por umas semanas a cidade inteira lembra do relógio.`,[],true); flash('#4fc3f7'); }
     if(!S.exp.assocOn && L<31 && believeShare('tsunami')<0.5){ const f=alive().filter(a=>a.age>25&&a.beliefs.tsunami>0.75).sort((x,y)=>y.t.char-x.t.char)[0]; if(f){ S.exp.assocOn=true; S.exp.assocFounder=f.id; narrate(`🤝 ${f.name} funda a Associação do Relógio. Cada sócio paga 2% do salário para construir o que a prefeitura não constrói.`,[f.id],true);} }
     if([21,31,40].includes(Math.floor((S.day-S.startDay)/DPY)) && (S.day-S.startDay)%DPY===3){
       const sk=alive().filter(a=>a.age>30).sort((x,y)=>(y.t.ske+y.t.char)-(x.t.ske+x.t.char))[0];
       const yrs=Math.floor((S.day-S.startDay)/DPY);
       for(const a of alive()) a.beliefs.tsunami=clamp((a.beliefs.tsunami||0)-0.18*(0.3+a.t.gull));
       const agree=alive().filter(a=>a.beliefs.tsunami<0.4).length;
       narrate(`📢 Ano ${yrs}: ${sk?sk.name+' sobe na praça e diz':'Corre o boato'}: "Eu vejo esse relógio há ${yrs} anos e até hoje não veio nem marola!" ${agree} pessoas concordam.`,sk?[sk.id]:[],true);
     }
     if(S.exp.assoc>250000*S.eco.P){ S.exp.assoc-=250000*S.eco.P; tsTower('associação'); }
     // últimos dias: procissão morro acima
     if(left<=4){ for(const a of alive()){ const h=S.bld[a.home]; if(h&&!h.hill&&!a.flags.evac&&chance(Math.max(0,(a.beliefs.tsunami||0)-0.3)*0.45)){ a.flags.evac=true; a.flags.panic=true; } } }
     if(left===DPY){ narrate(`⏳ Falta 1 ano. ${pct(believeShare('tsunami'))} da cidade acredita.`,[],true); }
     if(left===2 && !speedIsTurbo()){ S.speed=Math.min(S.speed,2); }
     if(left===2 && speedIsTurbo()){ S.speed=2; placeAll(); }
     if(left%(5*DPY)===0) narrate(`⏰ Faltam ${Math.round(L)} anos. ${pct(believeShare('tsunami'))} acreditam. ${S.exp.towers} torres de fuga construídas.`,[],L<=10);
   }
   if(left===0) tsWave();
   if(left===-DPY){ // reconstrução
     const fam=alive().filter(a=>a.flags.homeless); let low=0,up=0; for(const a of fam){ if((a.beliefs.tsunami||0)>0.7&&a.money>S.exp.lot*S.eco.P*0.3){ up++; a.flags.homeless=false; relocate(a);} else { low++; a.flags.homeless=false; relocate(a);} }
     narrate(`🏗️ Um ano depois: ${low} pessoas reconstruíram lá embaixo de novo, perto do mar. Só ${up} subiram o morro.`,[],true);
   }
 },
 safe(a){ const t=S.bld.filter(b=>b.type==='torre'); const hill=S.bld.filter(b=>b.hill&&BT[b.type].kind==='res'); if(t.length&&chance(0.6)){ let best=t[0],bd=1e9; for(const b of t){ const d=dist2(a.x,a.y,b.dx,b.dy); if(d<bd){bd=d;best=b;} } return best.id; } return hill.length?pick(hill).id:null; },
 topic(a){ if(chance(0.4)) return (a.beliefs.tsunami||0)>0.5?'tsunami_sim':'tsunami_nao'; },
 metrics:[['tsb','Acreditam no tsunami','#4fc3f7',()=>believeShare('tsunami')],['tsh','Moram no morro','#a1887f',()=>share(alive(),a=>S.bld[a.home]&&S.bld[a.home].hill)],['tst','Torres de fuga','#cfd8dc',()=>S.exp.towers]],
 report(){
   const r=S.exp.res; if(!r) return '<p>A onda ainda não chegou.</p>';
   return `<p class="big">🌊 Onda de ${r.h} m · <b>${r.dead}</b> mortos de ${r.pop} (${pct(r.dead/r.pop)})</p><p>No dia da onda, ${pct(r.bel||0)} acreditavam no relógio.</p>
   <ul><li>${r.climbed} pessoas subiram nos últimos dias</li><li>${r.alreadyUp} já moravam no alto</li><li>${r.tower} se salvaram nas torres de fuga (${S.exp.towers} torres)</li>
   <li>Dos mortos, ${r.deadNon} não acreditavam e ${r.deadBel} acreditavam mas ficaram</li><li>${r.deadOld} tinham 65 anos ou mais</li>
   <li>Sem aviso nenhum, estimativa: ~${r.noWarn} mortos. O aviso salvou ~${Math.max(0,r.noWarn-r.dead)}.</li></ul>`+
   archTable('Quem acreditou no fim (por personalidade)', alive().concat(S.agents.filter(a=>a.cause&&a.cause.includes('tsunami'))), a=>(a.beliefs.tsunami||0)>0.5);
 },
 sum(){ const r=S.exp.res||{}; return {'Mortos %':r.pop?r.dead/r.pop:0,'Torres':S.exp.towers,'Acreditavam no dia':r.bel??believeShare('tsunami')}; }
},
// ---------------------------------------------------------------
{id:'zumbi', e:'🧟', t:'Soltei 1 zumbi numa cidade', d:'Um único infectado aparece na praça à noite. Medrosos se trancam, esquentados enfrentam, gênios buscam a cura.', map:'cidade', pop:400, years:2,
 setup(){ S.min=20*60; const p=S.bld.find(b=>b.type==='praca'); const z=pick(alive().filter(a=>a.age>20)); z.x=p.dx;z.y=p.dy+2; makeZombie(z,true); S.exp.cure=0; S.exp.peak=1; narrate(`🧟 20h. ${z.name} aparece na praça... diferente. Grunhindo.`,[z.id],true); },
 onDay(){
   const zs=alive().filter(a=>a.flags.zombie), hs=alive().filter(a=>!a.flags.zombie);
   S.exp.peak=Math.max(S.exp.peak,zs.length);
   if(zs.length>2&&!S.exp.known){ S.exp.known=true; narrate('📰 A cidade descobre: há zumbis nas ruas!',[],true); }
   if(S.exp.known){ for(const a of hs){ if(!a.flags.hide&&a.t.fea>0.55&&chance(a.t.fea*0.3)) a.flags.hide=true; if(!a.flags.armed&&a.t.aggr>0.6&&a.t.fea<0.5&&chance(0.2)){ a.flags.armed=true; addLog(a,'Pegou uma arma para caçar zumbis'); } } }
   // contato abstrato (modo turbo ou dentro de casa)
   const inten = speedIsTurbo()? 1 : 0;
   for(const a of hs){ if(a.flags.armed&&zs.length&&chance(0.008)){ const z=pick(zs); if(z.alive&&z.flags.zombie){ kill(z,`caçado por ${a.name}`); a.zkills=(a.zkills||0)+1; } } }
   for(const z of zs){ if(!z.alive) continue; const n=Math.round(rr(0,3.4)*inten); for(let i=0;i<n;i++){ const o=pick(hs); if(!o||o.flags.zombie) continue; const exposed=o.flags.hide?0.1:1;
       if(!chance(exposed)) continue; const fight=S.exp.known? o.t.aggr*0.5+(1-o.t.fea)*0.3+(o.flags.armed?0.45:0) : 0; if(chance(fight*0.35)){ kill(z,`abatido por ${o.name}`); o.zkills=(o.zkills||0)+1; break; } else makeZombie(o); } z.health-=0.012; }
   // ciência
   const sci=hs.filter(a=>a.t.int>0.75&&a.age>=20&&!a.flags.hide);
   if(S.exp.known&&S.exp.cure<1){ S.exp.cure+=sci.reduce((s,a)=>s+(a.t.int-0.7)*a.t.cur,0)*0.004; if(S.exp.cure>=1){ const best=sci.sort((x,y)=>y.t.int-x.t.int)[0]; narrate(`💉 ${best?best.name+' (QI '+best.iq+')':'Os cientistas'} desenvolveu a CURA! Os zumbis voltam a ser gente.`,best?[best.id]:[],true); for(const z of alive().filter(a=>a.flags.zombie)){ z.flags.zombie=false; S.zombieCount--; z.health=0.3; addLog(z,'Foi curado(a)'); z.st='walk'; z.nextDec=0; } } }
   if(S.exp.known&&zs.length===0&&!S.exp.over){ S.exp.over=true; narrate('✅ Não há mais zumbis na cidade.',[],true); for(const a of hs) a.flags.hide=false; }
   for(const a of hs) a.flags.panic=false;
 },
 topic(a){ if(S.zombieCount>0&&chance(0.5)) return 'zumbi'; },
 metrics:[['zz','Zumbis','#76ff03',()=>alive().filter(a=>a.flags.zombie).length],['zh','Humanos','#ffffff',()=>alive().filter(a=>!a.flags.zombie).length],['zc','Cura %','#00e5ff',()=>Math.min(1,S.exp.cure)*100]],
 report(){ const hs=S.agents.filter(a=>!a.flags.zombie); return `<p class="big">Pico: ${S.exp.peak} zumbis · Cura: ${pct(Math.min(1,S.exp.cure))}</p>`+archTable('Quem sobreviveu humano',S.agents.filter(a=>a.age>=10),a=>a.alive&&!a.flags.zombie)+archTable('Quem virou zumbi',S.agents.filter(a=>a.age>=10),a=>a.flags.zombie||(a.cause||'').includes('abatido')); },
 sum(){ return {'Pico zumbis':S.exp.peak,'Humanos vivos':alive().filter(a=>!a.flags.zombie).length,'Cura':Math.min(1,S.exp.cure)}; }
},
// ---------------------------------------------------------------
{id:'seita', e:'🕯️', t:'Um líder de seita consegue 1000 seguidores?', d:'Um manipulador carismático chega na cidade. Solitários, infelizes e crédulos são os primeiros alvos.', map:'cidade', pop:350, years:30,
 setup(){
   const L=createAgent({age:41,sex:'M',traits:{...genTraits(),char:0.99,hon:0.08,emp:0.1,faith:0.6,amb:0.95,int:0.75,ext:0.95}}); L.first='Mestre'; L.name='Mestre '+L.last; computeArch(L); L.money=2000; relocate(L);
   L.x=S.bld[L.home]?S.bld[L.home].dx:40; L.y=S.bld[L.home]?S.bld[L.home].dy:30;
   startCult(L); S.protagLabel[L.id]='o líder da seita';
 },
 topic(a){ if((a.beliefs.seita||0)<0.3&&a.beliefs.seita!==undefined&&chance(0.3)) return 'seita_nao'; },
 metrics:[['sm','Membros da seita','#ce93d8',()=>alive().filter(a=>a.flags.cult).length],['sl','Fortuna do líder (mil R$)','#ffd54f',()=>{const L=S.cult&&S.agents[S.cult.leader]; return L?L.money/1000:0;}]],
 report(){ const C=S.cult||{joined:0,left:0}; const L=S.agents[C.leader]; return `<p class="big">${alive().filter(a=>a.flags.cult).length} membros · fortuna do líder ${fmt(L?L.money:0)}</p><p>Entraram ${C.joined}, saíram ${C.left}.</p>`+archTable('Quem entrou na seita',S.agents.filter(a=>a.age>=14&&!a.flags.leader),a=>a.flags.cult||a.log.some(l=>l.t==='Entrou para a seita')); },
 sum(){ const C=S.cult||{joined:0}; const L=S.agents[C.leader]; return {'Membros':alive().filter(a=>a.flags.cult).length,'Fortuna líder':L?L.money:0,'Entraram':C.joined}; }
},
// ---------------------------------------------------------------
{id:'salario', e:'💵', t:'E se o salário mínimo fosse R$ 10.000?', d:'Meio ano normal e então a lei muda. Quem consegue pagar? Os preços sobem? Quem perde o emprego?', map:'cidade', pop:400, years:8,
 setup(){ S.exp.lawDay=S.startDay+Math.round(DPY/2); },
 onDay(){ if(S.day===S.exp.lawDay){ S.exp.before={unemp:unempRate(),P:S.eco.P,med:medianIncome()}; S.laws.minWage=10000; narrate('📜 Nova lei: salário mínimo de R$ 10.000! A cidade comemora... por enquanto.',[],true); flash('#ffd54f'); } },
 metrics:[['su','Desemprego','#ef5350',()=>unempRate()],['sp','Preços (índice)','#ffca28',()=>S.eco.P],['sr','Salário real mediano','#66bb6a',()=>medianIncome()/S.eco.P]],
 report(){ const b=S.exp.before||{unemp:0,P:1,med:0}; return `<ul><li>Desemprego: ${pct(b.unemp)} → <b>${pct(unempRate())}</b></li><li>Preços: ×${b.P.toFixed(2)} → <b>×${S.eco.P.toFixed(2)}</b></li><li>Salário real mediano: ${fmt(b.med/b.P)} → <b>${fmt(medianIncome()/S.eco.P)}</b></li><li>Empresas que fecharam: ${S.stats.closed}</li><li>Demissões: ${S.stats.firings}</li></ul>`+archTable('Quem ficou desempregado',adults().filter(a=>a.age<65),a=>!a.job); },
 sum(){ return {'Desemprego':unempRate(),'Preços':S.eco.P,'Fecharam':S.stats.closed}; }
},
// ---------------------------------------------------------------
{id:'milhao', e:'💰', t:'Dei R$ 1 milhão para uma pessoa pobre da vila', d:'A pessoa mais pobre de uma vila recebe R$ 1.000.000. Parentes aparecem, amigos pedem, golpistas rondam.', map:'vila', pop:120, years:10,
 setup(){ const r=adults().filter(a=>a.age>22&&a.age<50).sort((x,y)=>x.money-y.money)[0]; r.money+=1000000; S.exp.rich=r.id; S.exp.asked=0; S.exp.given=0; S.exp.scam=0; S.protag=[r.id,...S.protag.filter(i=>i!==r.id).slice(0,3)]; S.protagLabel[r.id]='ganhou R$ 1 milhão'; addLog(r,'Ganhou R$ 1.000.000'); narrate(`💰 ${r.name} (${ARCH_BY[r.arch[0]].n}), a pessoa mais pobre da vila, acaba de ganhar R$ 1.000.000.`,[r.id],true); },
 onTalk(a,b){ const r=S.agents[S.exp.rich]; if(!r||!r.alive) return; let asker=null; if(a===r) asker=b; else if(b===r) asker=a; if(!asker) return;
   if(asker.money<3000&&chance(0.25+asker.t.gre*0.3)){ S.exp.asked++; const amt=rr(500,15000); if(chance(r.t.emp*0.6+r.t.agr*0.3+getRel(r,asker)*0.3) && r.money>amt){ r.money-=amt; asker.money+=amt; S.exp.given+=amt; addRel(asker,r,0.1); addLog(r,`Deu ${fmt(amt)} para ${asker.first}`); } else { addRel(asker,r,-0.25); addLog(asker,`${r.first} negou ajuda`); } }
   if(asker.arch.includes('manipulador')&&chance(0.1+r.t.gull*0.3)&&r.money>20000){ const amt=r.money*rr(0.05,0.3); r.money-=amt; asker.money+=amt; S.exp.scam+=amt; addLog(r,`Caiu num golpe de ${asker.first}: ${fmt(amt)}`); narrate(`🦊 ${asker.name} aplicou um golpe em ${r.first}: ${fmt(amt)}.`,[asker.id,r.id],true); }
 },
 onYear(){ const r=S.agents[S.exp.rich]; if(r) narrate(`📊 ${r.first} agora tem ${fmt(r.money)}. Já deu ${fmt(S.exp.given)} e perdeu ${fmt(S.exp.scam)} em golpes.`,[r.id],true); },
 topic(a){ if(a.id===S.exp.rich) return chance(0.5)?'dinheiro_bom':'oi'; if(chance(0.3)) return 'milhao'; },
 metrics:[['mr','Fortuna do sortudo (mil R$)','#ffd54f',()=>{const r=S.agents[S.exp.rich]; return r?r.money/1000:0;}],['mv','Mediana da vila','#81c784',()=>median(adults().map(a=>a.money))],['mf','Amigos do sortudo','#90caf9',()=>{const r=S.agents[S.exp.rich]; return r?r.friends||0:0;}]],
 report(){ const r=S.agents[S.exp.rich]; return `<p class="big">${r.name}: ${fmt(r.money)} ${r.alive?'':'(faleceu)'}</p><ul><li>Pedidos de ajuda: ${S.exp.asked}</li><li>Doou/emprestou: ${fmt(S.exp.given)}</li><li>Perdeu em golpes: ${fmt(S.exp.scam)}</li><li>Negócio próprio: ${r.owns!==undefined?BT[S.bld[r.owns].type].n:'não abriu'}</li></ul>`; },
 sum(){ const r=S.agents[S.exp.rich]; return {'Sobrou':r.money,'Doou':S.exp.given,'Golpes':S.exp.scam}; }
},
// ---------------------------------------------------------------
{id:'doismil', e:'💸', t:'Dei R$ 2 mil para cada morador', d:'Todo adulto recebe R$ 2.000 de presente. Quem guarda, quem torra, quem paga dívida? E os preços?', map:'cidade', pop:300, years:2,
 setup(){ S.exp.gday=S.startDay+3; },
 onDay(){ if(S.day===S.exp.gday){ for(const a of adults()){ a._before=a.money-a.debt; a.money+=2000; } narrate('💸 Todo adulto da cidade acaba de receber R$ 2.000 na conta.',[],true); for(const a of adults().slice(0,30)) fxAt(a,'coin'); S.eco.printP=(S.eco.printP||1)*1.03; } },
 metrics:[['dm','Mediana do dinheiro','#81c784',()=>median(adults().map(a=>a.money))],['dp','Preços','#ffca28',()=>S.eco.P]],
 report(){ const L=adults().filter(a=>a._before!==undefined); return `<p class="big">${pct(share(L,a=>a.money-a.debt>=a._before+1000))} ainda têm pelo menos R$ 1.000 a mais que antes</p>`+archTable('Quem guardou o dinheiro',L,a=>a.money-a.debt>=a._before+1000); },
 sum(){ const L=adults().filter(a=>a._before!==undefined); return {'Guardaram':share(L,a=>a.money-a.debt>=a._before+1000),'Preços':S.eco.P}; }
},
// ---------------------------------------------------------------
{id:'apostas', e:'🎰', t:'Legalizei as apostas por 10 anos', d:'Um cassino abre na cidade. Apostadores impulsivos se viciam, dívidas aparecem, a prefeitura arrecada.', map:'cidade', pop:400, years:10,
 setup(){ lotTo('cassino',b=>!b.hill); S.laws.gambling=true; narrate('🎰 As apostas foram legalizadas. Um cassino abre as portas.',[],true); },
 onDay(){ for(const a of adults()){ if(a.addict>0.5&&!a.flags.viciado){ a.flags.viciado=true; addLog(a,'Ficou viciado em apostas'); if(isProtag(a)) narrate(`🎲 ${a.name} está viciado(a) em apostas.`,[a.id],true);} } },
 topic(a){ if(a.addict>0.2&&chance(0.5)) return 'aposta'; },
 metrics:[['av','Viciados','#ef5350',()=>share(adults(),a=>a.addict>0.5)],['ac','Caixa do cassino (mil)','#ffd54f',()=>{const c=S.bld.find(b=>b.type==='cassino'); return c?c.cash/1000:0;}],['ad','Endividados','#ff8a65',()=>share(adults(),a=>a.debt>5000)]],
 report(){ const L=adults(); const lost=L.reduce((s,a)=>s+(a.lostGamb||0),0); return `<p class="big">${pct(share(L,a=>a.addict>0.5))} viciados · ${fmt(lost)} perdidos</p><p>Divórcios: ${S.stats.divorces} · Crimes: ${S.stats.crimes}</p>`+archTable('Quem se viciou',L,a=>a.addict>0.5||a.flags.viciado); },
 sum(){ return {'Viciados':share(adults(),a=>a.addict>0.5||a.flags.viciado),'Endividados':share(adults(),a=>a.debt>5000),'Crimes':S.stats.crimes}; }
},
// ---------------------------------------------------------------
{id:'semcel', e:'📵', t:'Simulei uma cidade sem celular por 10 anos', d:'Sem celular: mais conversa cara a cara, notícia lenta. No ano 1 uma notícia se espalha: quanto tempo leva?', map:'cidade', pop:300, years:10,
 topics:()=>({noticia:rumorTopic('Ouviu a notícia',{speed:1.3})}),
 setup(){ S.laws.phones=false; S.exp.nday=S.startDay+DPY; narrate('📵 Os celulares foram desligados. Para sempre.',[],true); },
 onDay(){ if(S.day===S.exp.nday){ seedBelief('noticia',2,0.9); narrate('📰 Uma notícia começa a circular boca a boca...',[],true); } if(S.exp.nday&&S.day>S.exp.nday&&!S.exp.half&&heardShare('noticia')>=0.5){ S.exp.half=S.day-S.exp.nday; narrate(`📰 Metade da cidade já sabe da notícia (${S.exp.half} dias).`,[],true);} },
 topic(){ return S.laws.phones? null : (chance(0.3)?'semcelular':null); },
 metrics:[['cf','Amigos por pessoa','#90caf9',()=>avg(alive(),a=>a.friends||0)],['ch','Felicidade','#a5d6a7',()=>avg(alive(),a=>a.happy)],['cn','Sabem da notícia','#ffcc80',()=>heardShare('noticia')]],
 report(){ return `<ul><li>Amigos por pessoa: <b>${avg(alive(),a=>a.friends||0).toFixed(1)}</b></li><li>Felicidade média: <b>${pct(avg(alive(),a=>a.happy))}</b></li><li>Notícia chegou a 50% em: <b>${S.exp.half?S.exp.half+' dias':'não chegou'}</b></li><li>Celulares: ${S.laws.phones?'ligados (você mudou a lei)':'desligados'}</li></ul><p class="mut">Dica: rode de novo com a lei "Celulares" ligada para comparar.</p>`; },
 sum(){ return {'Amigos/pessoa':avg(alive(),a=>a.friends||0),'Felicidade':avg(alive(),a=>a.happy),'Dias p/ 50%':S.exp.half||0}; }
},
// ---------------------------------------------------------------
{id:'salpub', e:'🧾', t:'O salário de todo mundo é PÚBLICO', d:'Todo mundo sabe quanto o colega ganha. Mais justiça ou mais inveja?', map:'cidade', pop:300, years:10,
 setup(){ S.laws.publicSalaries=true; S.exp.raises=0; S.exp.quits=0; narrate('🧾 Nova lei: todos os salários são públicos. Um site mostra quanto cada um ganha.',[],true); },
 onDay(){ if(!S.laws.publicSalaries) return; for(const b of S.bld){ const ws=(IDX.work[b.id]||[]).map(i=>S.agents[i]).filter(a=>a.job); if(ws.length<2) continue; const m=avg(ws,a=>a.job.sal);
   for(const a of ws){ if(a.job.sal<m*0.85&&chance(0.02*a.t.amb)){ if(chance(0.3+prod(a)*0.3)){ a.job.sal=Math.round(a.job.sal*1.12); S.exp.raises++; addLog(a,'Pediu e ganhou aumento'); } else if(chance(a.t.amb*0.4)){ loseJob(a,'pediu demissão por salário injusto'); S.exp.quits++; } else { a.t.lazy=clamp(a.t.lazy+0.03); } } } } },
 topic(a){ if(chance(0.25)) return 'salario_pub'; },
 metrics:[['pg','Desigualdade salarial (Gini)','#ffab91',()=>gini(adults().filter(a=>a.job).map(a=>a.job.sal))],['ph','Felicidade','#a5d6a7',()=>avg(alive(),a=>a.happy)]],
 report(){ return `<ul><li>Aumentos conquistados: ${S.exp.raises}</li><li>Pedidos de demissão: ${S.exp.quits}</li><li>Gini salarial: ${gini(adults().filter(a=>a.job).map(a=>a.job.sal)).toFixed(3)}</li><li>Felicidade: ${pct(avg(alive(),a=>a.happy))}</li></ul>`; },
 sum(){ return {'Aumentos':S.exp.raises,'Demissões':S.exp.quits,'Felicidade':avg(alive(),a=>a.happy)}; }
},
// ---------------------------------------------------------------
{id:'vida', e:'⏳', t:'Nessa cidade você pode VENDER anos de vida', d:'Pobres vendem anos de vida para pagar contas. Ricos compram para viver mais. Quem vive até quando?', map:'cidade', pop:300, years:40,
 setup(){ S.laws.sellLife=true; S.exp.price=25000; S.exp.sold=0; narrate('⏳ Agora é legal comprar e vender anos de vida.',[],true); },
 onDay(){ if(!S.laws.sellLife) return; let sup=0,dem=0; const P=S.eco.P, price=S.exp.price*P;
   for(const a of adults()){ const left=a.maxAge-a.age; if(left<6) continue;
     if((a.money<400*P||a.debt>8000*P)&&chance((1-a.t.pat)*0.04+a.t.imp*0.02)){ const y=ri(1,4); a.maxAge-=y; a.yearsSold+=y; a.money+=y*price*0.9; sup+=y; S.exp.sold+=y; addLog(a,`Vendeu ${y} anos de vida por ${fmt(y*price*0.9)}`); if(isProtag(a)) narrate(`⏳ ${a.name} vendeu ${y} anos de vida.`,[a.id],true); }
     else if(a.money>price*6&&a.age>35&&chance(0.02*(a.t.fea+a.t.gre))){ const y=ri(1,5); a.maxAge+=y; a.yearsSold-=y; a.money-=y*price; dem+=y; addLog(a,`Comprou ${y} anos de vida`); } }
   S.exp.price*= 1+(dem-sup)*0.002; S.exp.price=clamp(S.exp.price,3000,400000); },
 topic(a){ if(a.yearsSold&&chance(0.4)) return 'vida_vender'; },
 metrics:[['vp','Preço de 1 ano (mil R$)','#ffd54f',()=>S.exp.price*S.eco.P/1000],['vs','Anos vendidos (total)','#ef9a9a',()=>S.exp.sold]],
 report(){ const dead=S.agents.filter(a=>!a.alive&&a.deathDay>S.startDay&&a.age>20); const sorted=dead.slice().sort((x,y)=>(x.wealthAtDeath||0)-(y.wealthAtDeath||0)); const sellers=dead.filter(a=>a.yearsSold>0), buyers=dead.filter(a=>a.yearsSold<0);
   return `<ul><li>Anos vendidos: ${S.exp.sold}</li><li>Idade média de morte de quem vendeu: <b>${avg(sellers,a=>a.age).toFixed(1)}</b> (${sellers.length})</li><li>Idade média de morte de quem comprou: <b>${avg(buyers,a=>a.age).toFixed(1)}</b> (${buyers.length})</li></ul>`+archTable('Quem vendeu anos de vida',adults(),a=>a.yearsSold>0); },
 sum(){ const dead=S.agents.filter(a=>!a.alive&&a.age>20); return {'Anos vendidos':S.exp.sold,'Idade morte vendedores':avg(dead.filter(a=>a.yearsSold>0),a=>a.age),'Idade morte compradores':avg(dead.filter(a=>a.yearsSold<0),a=>a.age)}; }
},
// ---------------------------------------------------------------
{id:'expulso', e:'🚣', t:'Todo ano o mais pobre é expulso da ilha', d:'No fim de cada ano, a pessoa com menos dinheiro é colocada num barco. O medo muda o comportamento de todos.', map:'vila', pop:150, years:15,
 setup(){ S.laws.expelPoorest=true; S.exp.list=[]; narrate('🚣 Regra da ilha: no fim de cada ano, a pessoa mais pobre vai embora num barco.',[],true); },
 onDay(){ if(!S.laws.expelPoorest) return; const L=adults(); const sorted=L.slice().sort((x,y)=>(x.money-x.debt)-(y.money-y.debt)); const bottom=sorted.slice(0,Math.ceil(L.length*0.15));
   for(const a of bottom){ a.stress=clamp(a.stress+0.03); if(chance(0.02*(1-a.t.hon))) steal(a); if(a.job&&chance(0.05*a.t.amb)) a.money+=effSalary(a)*0.1; }
   for(const a of L){ if(a.money>20000&&a.t.emp>0.75&&bottom.length&&chance(0.01)){ const p=pick(bottom); const g=Math.min(a.money*0.05,3000); a.money-=g; p.money+=g; addRel(p,a,0.3); addLog(a,`Ajudou ${p.first} a não ser expulso(a)`); } } },
 onYear(y){ if(!S.laws.expelPoorest) return; const L=adults(); if(!L.length) return; const p=L.sort((x,y)=>(x.money-x.debt)-(y.money-y.debt))[0];
   const kids=p.kids.map(k=>S.agents[k]).filter(c=>c.alive&&c.age<18&&!c.gone&&(c.home===p.home));
   for(const c of [p,...kids]){ c.gone=true; c.goneWhy='expulso(a) da ilha'; if(c.job) loseJob(c); if(c.home>=0) S.bld[c.home].occ--; if(c.spouse>=0){ const s=S.agents[c.spouse]; s.spouse=-1; addLog(s,`${c.first} foi expulso(a)`); } }
   S.stats.expelled+=1+kids.length; S.exp.list.push(p.id); addLog(p,'Foi expulso(a) da ilha');
   narrate(`🚣 Fim do ano ${y}: ${p.name} (${ARCH_BY[p.arch[0]].n}, ${fmt(p.money-p.debt)}) foi a pessoa mais pobre e foi embora num barco${kids.length?' com '+kids.length+' filho(s)':''}.`,[p.id],true);
   if(typeof fx==='function') fx('boat',p.x,p.y); },
 topic(a){ if(chance(0.3)) return 'expulso'; },
 metrics:[['ee','Expulsos','#90a4ae',()=>S.stats.expelled],['eg','Desigualdade (Gini)','#ffab91',()=>gini(adults().map(a=>a.money-a.debt))],['es','Estresse médio','#ef9a9a',()=>avg(adults(),a=>a.stress)]],
 report(){ return `<p class="big">${S.stats.expelled} pessoas expulsas</p><ul>`+S.exp.list.map(id=>{const a=S.agents[id]; return `<li>${a.name} — ${ARCH_BY[a.arch[0]].e} ${ARCH_BY[a.arch[0]].n}, ${Math.floor(a.age)} anos</li>`;}).join('')+'</ul>'+archTable('Perfil de quem foi expulso (taxa)',S.agents.filter(a=>a.age>=18),a=>a.gone); },
 sum(){ return {'Expulsos':S.stats.expelled,'Gini':gini(adults().map(a=>a.money-a.debt)),'Crimes':S.stats.crimes}; }
},
// ---------------------------------------------------------------
{id:'cltpj', e:'📑', t:'CLT vs PJ: 1000 pessoas por 40 anos', d:'Metade CLT (benefícios, FGTS, aposentadoria), metade PJ (ganha mais, sem rede de proteção). Quem chega melhor aos 65?', map:'cidade', pop:350, years:40,
 setup(){ for(const a of alive()){ a.contract=chance(0.5)?'CLT':'PJ'; } narrate('📑 Metade da cidade virou PJ: ganha 40% a mais, mas sem FGTS, 13º e com aposentadoria mínima.',[],true); },
 onDay(){ for(const a of alive()) if(a.age<18.05&&a.age>=18) a.contract=chance(0.5)?'CLT':'PJ'; for(const a of adults()) if(a.contract==='PJ'&&a.job&&a.t.pat>0.6) { const s=effSalary(a)/2*0.1; a.money-=s; a.pjSave=(a.pjSave||0)+s*1.004; } for(const a of adults()) if(a.pjSave) a.pjSave*=1.003; for(const a of adults()) if(a.age>=65&&a.pjSave){ a.money+=a.pjSave*0.02; a.pjSave*=0.98; } },
 topic(a){ if(a.job&&chance(0.2)) return a.contract==='CLT'?'clt':'pj'; },
 metrics:[['cc','Riqueza mediana CLT','#64b5f6',()=>median(adults().filter(a=>a.contract==='CLT').map(a=>a.money+(a.fgts||0)-a.debt))],['cp','Riqueza mediana PJ','#ffb74d',()=>median(adults().filter(a=>a.contract==='PJ').map(a=>a.money+(a.pjSave||0)-a.debt))]],
 report(){ const w=a=>a.money+(a.fgts||0)+(a.pjSave||0)-a.debt; const old=adults().filter(a=>a.age>=60); const c=old.filter(a=>a.contract==='CLT'), p=old.filter(a=>a.contract==='PJ');
   return `<ul><li>Com 60+ anos — CLT: mediana <b>${fmt(median(c.map(w)))}</b> (${c.length})</li><li>Com 60+ anos — PJ: mediana <b>${fmt(median(p.map(w)))}</b> (${p.length})</li><li>PJ endividados: ${pct(share(adults().filter(a=>a.contract==='PJ'),a=>a.debt>5000))} · CLT endividados: ${pct(share(adults().filter(a=>a.contract==='CLT'),a=>a.debt>5000))}</li></ul>`+archTable('PJs que terminaram melhor que a mediana CLT',adults().filter(a=>a.contract==='PJ'),a=>w(a)>median(adults().filter(b=>b.contract==='CLT').map(w))); },
 sum(){ const w=a=>a.money+(a.fgts||0)+(a.pjSave||0)-a.debt; return {'Mediana CLT':median(adults().filter(a=>a.contract==='CLT').map(w)),'Mediana PJ':median(adults().filter(a=>a.contract==='PJ').map(w))}; }
},
// ---------------------------------------------------------------
{id:'ia', e:'🤖', t:'A IA roubou metade dos empregos. E agora?', d:'No ano 1, metade dos empregos de escritório, fábrica, loja e banco vira IA. Quem se reinventa? Vem renda básica?', map:'cidade', pop:400, years:10,
 setup(){ S.exp.aiDay=S.startDay+DPY; S.exp.retrained=0; },
 onDay(){
   if(S.day===S.exp.aiDay){ let n=0; S.laws.aiAutomation=0.5; for(const b of S.bld){ if(!b.jobs||!['escritorio','fabrica','loja','mercado','banco'].includes(b.type)) continue; for(const j of b.jobs){ if(chance(0.5)){ j.ai=true; if(j.w>=0){ const a=S.agents[j.w]; loseJob(a,'substituído(a) por IA'); n++; } } } }
     narrate(`🤖 A IA chegou: ${n} pessoas foram substituídas de uma vez. Os donos das empresas comemoram.`,[],true); flash('#00e5ff'); }
   if(S.day>S.exp.aiDay){
     for(const a of adults()){ if(a.job||a.age>=60) continue;
       if(!a.studying&&a.t.int>0.5&&chance(0.01*(a.t.cur+a.t.pat))){ a.studying=S.day; addLog(a,'Começou um curso de programação'); }
       if(a.studying&&S.day-a.studying>DPY*1.5){ a.studying=0; const b=S.bld.find(b=>b.type==='laboratorio'&&!b.closed)||lotTo('laboratorio'); if(b&&b.jobs){ b.jobs.push({t:'Engenheiro de IA',sal:12000,req:0.5,w:-1}); const j=b.jobs[b.jobs.length-1]; giveJob(a,b,j); S.exp.retrained++; addLog(a,'Virou engenheiro(a) de IA'); if(isProtag(a)) narrate(`💻 ${a.name} se reinventou como engenheiro(a) de IA.`,[a.id],true); } }
     }
     const u=unempRate(); if(u>0.25&&chance(0.03)){ const l=adults().filter(a=>!a.job&&a.t.aggr>0.5).sort((x,y)=>y.t.char-x.t.char)[0]; if(l) narrate(`✊ ${l.name} lidera um protesto com ${Math.round(u*adults().length*0.3)} desempregados em frente à prefeitura.`,[l.id],true); }
   } },
 platform(c,p){ if(S.laws.aiAutomation>0&&c.pol<0){ p.ubi=1200; p.tax+=0.08; p.extra='renda básica de R$ 1.200 paga com imposto sobre as IAs'; p.apply=()=>{S.laws.ubi=1200;}; } else p.apply=()=>{S.laws.ubi=0;}; },
 voteU(v,p){ return p.ubi? (v.job?-0.2:0.9):0; },
 topic(a){ if(S.laws.aiAutomation&&chance(0.3)) return 'ia'; },
 metrics:[['iu','Desemprego','#ef5350',()=>unempRate()],['ig','Desigualdade (Gini)','#ffab91',()=>gini(adults().map(a=>a.money))],['ir','Reinventados','#4dd0e1',()=>S.exp.retrained]],
 report(){ return `<ul><li>Desemprego: <b>${pct(unempRate())}</b></li><li>Reinventaram a carreira: ${S.exp.retrained}</li><li>Renda básica: ${S.laws.ubi?fmt(S.laws.ubi):'não aprovada'}</li><li>Gini: ${gini(adults().map(a=>a.money)).toFixed(3)}</li></ul>`+archTable('Quem se reinventou',adults(),a=>a.log.some(l=>l.t.includes('engenheiro(a) de IA'))); },
 sum(){ return {'Desemprego':unempRate(),'Reinventados':S.exp.retrained,'Gini':gini(adults().map(a=>a.money))}; }
},
// ---------------------------------------------------------------
{id:'piramide', e:'🔺', t:'Simulei um esquema de pirâmide', d:'Um golpista promete 10% ao mês. Os primeiros recebem de verdade... com o dinheiro dos próximos.', map:'cidade', pop:400, years:6,
 setup(){ const s=adults().filter(a=>a.age>25&&a.age<60).sort((x,y)=>((1-y.t.hon)+y.t.char)-((1-x.t.hon)+x.t.char))[0]; startPonzi(s); },
 metrics:[['pi','Investidores','#ffd54f',()=>Object.keys((S.ponzi||{inv:{}}).inv).length],['pf','Caixa da pirâmide (mil)','#ef5350',()=>(S.ponzi?S.ponzi.fund:0)/1000]],
 report(){ const Z=S.ponzi; return `<p class="big">${Z.collapsed?'Quebrou no dia '+(Z.collapsed-S.startDay):'Ainda de pé'} · ${Object.keys(Z.inv).length} investidores</p><ul><li>Pago aos investidores: ${fmt(Z.paid)}</li><li>Perdido: ${fmt(Z.lost)}</li><li>Golpista: ${S.agents[Z.boss].name} — ${S.agents[Z.boss].gone?'fugiu':S.agents[Z.boss].jail>0?'preso':'na cidade'}</li></ul>`+archTable('Quem caiu na pirâmide',adults(),a=>!!Z.inv[a.id]); },
 sum(){ const Z=S.ponzi; return {'Investidores':Object.keys(Z.inv).length,'Perdido':Z.lost,'Dias até quebrar':Z.collapsed?Z.collapsed-S.startDay:0}; }
},
// ---------------------------------------------------------------
{id:'shopping', e:'🛍️', t:'Prendi 1000 pessoas num shopping por 10 anos', d:'As portas se fecham. A comida dos mercados é finita. Surgem líderes, grupos, hortas... e brigas pela praça de alimentação.', map:'shopping', pop:300, years:10, survival:true,
 setup(){ for(const a of alive()) a.food=rr(2,6); narrate('🛍️ As portas do shopping se fecharam. Ninguém entra, ninguém sai.',[],true); },
 onYear(y){ const st=S.bld.reduce((s,b)=>s+(b.stock||0),0); narrate(`🍞 Ano ${y}: restam ${Math.round(st)} porções de comida nos estoques. ${Object.values(S.groups).filter(g=>!g.dead).length} grupos disputam o shopping.`,[],true); },
 topic(a){ if(chance(0.4)) return 'shopping'; },
 metrics:[['fs','Comida nos estoques','#ffcc80',()=>S.bld.reduce((s,b)=>s+(b.stock||0),0)],['fp','População','#ffffff',()=>alive().length],['fg','Grupos','#ce93d8',()=>Object.values(S.groups).filter(g=>!g.dead).length]],
 report(){ return `<p class="big">${alive().length} vivos de ${S.agents.length}</p><ul><li>Invenções: ${Object.keys(S.inventions).join(', ')||'nenhuma'}</li><li>Roubos: ${S.stats.thefts} · Brigas: ${S.stats.fights} · Mortes violentas: ${S.stats.murders}</li></ul>`+groupsHtml()+archTable('Quem sobreviveu',S.agents,a=>a.alive); },
 sum(){ return {'Vivos':alive().length,'Grupos':Object.values(S.groups).filter(g=>!g.dead).length,'Roubos':S.stats.thefts}; }
},
// ---------------------------------------------------------------
{id:'filhos', e:'👶', t:'A mulher com mais filhos ganha R$ 1 milhão', d:'Em 10 anos, quem tiver mais filhos leva o prêmio. Ambição e ganância mudam as famílias.', map:'cidade', pop:300, years:10,
 setup(){ S.laws.prizeMostKids=true; for(const a of alive()) a.kidsPrize=0; narrate('👶 Concurso: a mulher que tiver mais filhos em 10 anos ganha R$ 1.000.000.',[],true); },
 onYear(y){ const top=alive().filter(a=>a.sex==='F').sort((x,y)=>y.kidsPrize-x.kidsPrize).slice(0,3); if(top[0]&&top[0].kidsPrize) narrate(`🏆 Ano ${y}: lidera ${top[0].name} com ${top[0].kidsPrize} filhos. ${top.slice(1).map(a=>a.first+' ('+a.kidsPrize+')').join(', ')}`,[top[0].id],true); },
 metrics:[['kb','Nascimentos (total)','#f48fb1',()=>S.stats.births],['kp','População','#ffffff',()=>alive().length],['km','Dinheiro por pessoa (mediana)','#81c784',()=>median(alive().map(a=>a.money))]],
 report(){ const w=alive().filter(a=>a.sex==='F').sort((x,y)=>y.kidsPrize-x.kidsPrize)[0]; if(w&&!S.exp.paid){ w.money+=1000000; S.exp.paid=1; addLog(w,'Ganhou R$ 1 milhão no concurso de filhos'); }
   return `<p class="big">🏆 ${w?w.name+' venceu com '+w.kidsPrize+' filhos':'Ninguém teve filhos'}</p><p>Nascimentos: ${S.stats.births}</p>`+archTable('Mulheres que tiveram 2+ filhos no concurso',alive().filter(a=>a.sex==='F'&&a.age>=18),a=>a.kidsPrize>=2); },
 sum(){ const w=alive().filter(a=>a.sex==='F').sort((x,y)=>y.kidsPrize-x.kidsPrize)[0]; return {'Nascimentos':S.stats.births,'Recorde':w?w.kidsPrize:0}; }
},
// ---------------------------------------------------------------
{id:'homensmulheres', e:'🏝️', t:'Homens vs Mulheres em ilhas', d:'50 homens numa ilha, 50 mulheres na outra. Traços sorteados igualmente: as diferenças vêm do acaso e das relações.', map:'duasilhas', pop:100, years:5, survival:true,
 popOpts:{noFamilies:true},
 setup(){ const L=alive(); L.forEach((a,i)=>{ a.island=i%2; a.sex=a.island===0?'M':'F'; a.first=a.sex==='M'?pick(NOMES_M):pick(NOMES_F); a.name=a.first+' '+a.last; a.spouse=-1;a.kids=[];a.parents=[];a.rel={}; a.age=rr(18,50); a.food=3; const I=S.map.islands[a.island]; a.x=I.cx+rr(-3,3); a.y=I.cy+rr(-3,3); }); S.protag=[]; narrate('🏝️ Ilha da esquerda: 50 homens. Ilha da direita: 50 mulheres. Sem nada.',[],true); },
 metrics:[['hm','Homens vivos','#64b5f6',()=>alive().filter(a=>a.island===0).length],['hw','Mulheres vivas','#f48fb1',()=>alive().filter(a=>a.island===1).length],['hf','Comida média H','#90caf9',()=>avg(alive().filter(a=>a.island===0),a=>a.food)],['hg','Comida média M','#f8bbd0',()=>avg(alive().filter(a=>a.island===1),a=>a.food)]],
 report(){ const isl=i=>S.agents.filter(a=>a.island===i); const row=(i,n)=>{ const L=isl(i); return `<tr><td>${n}</td><td>${L.filter(a=>a.alive).length}/${L.length}</td><td>${L.reduce((s,a)=>s+a.log.filter(l=>l.t.startsWith('Roubou')).length,0)}</td><td>${Object.values(S.groups).filter(g=>g.island===i).length}</td><td>${S.bld.filter(b=>b.type==='cabana'&&b.island===i).length}</td></tr>`; };
   return `<table class="tb"><tr><th>Ilha</th><th>Vivos</th><th>Roubos</th><th>Grupos</th><th>Cabanas</th></tr>${row(0,'👨 Homens')}${row(1,'👩 Mulheres')}</table>`+groupsHtml(); },
 sum(){ return {'Homens vivos':alive().filter(a=>a.island===0).length,'Mulheres vivas':alive().filter(a=>a.island===1).length}; }
},
// ---------------------------------------------------------------
{id:'geniosricos', e:'🧠', t:'Gênios pobres vs Ricos burros numa ilha', d:'30 gênios sem um centavo e 30 milionários pouco espertos na mesma ilha. Dinheiro vale alguma coisa?', map:'ilha', pop:60, years:5, survival:true,
 popOpts:{noFamilies:true},
 setup(){ alive().forEach((a,i)=>{ a.island=0; a.kids=[];a.parents=[];a.spouse=-1;a.rel={}; a.age=rr(20,55); a.food=3; a.x=40+rr(-4,4); a.y=32+rr(-4,4);
   if(i%2===0){ a.t.int=rr(0.85,1); a.money=0; a.team='Gênio'; a.shirt='#4fc3f7'; } else { a.t.int=rr(0.05,0.3); a.money=1000000; a.team='Rico'; a.shirt='#ffd54f'; } a.iq=iqOf(a); computeArch(a); });
   S.protag=[]; narrate('🧠 30 gênios pobres (camisa azul) e 30 ricos pouco espertos (camisa amarela) chegam à ilha.',[],true); },
 metrics:[['gg','Gênios vivos','#4fc3f7',()=>alive().filter(a=>a.team==='Gênio').length],['gr','Ricos vivos','#ffd54f',()=>alive().filter(a=>a.team==='Rico').length],['gm','Dinheiro com os gênios (mil)','#a5d6a7',()=>alive().filter(a=>a.team==='Gênio').reduce((s,a)=>s+a.money,0)/1000]],
 report(){ const t=n=>S.agents.filter(a=>a.team===n); const lead=Object.values(S.groups).map(g=>S.agents[g.leader]).filter(Boolean);
   return `<table class="tb"><tr><th></th><th>Vivos</th><th>Dinheiro final</th><th>Líderes</th></tr><tr><td>🧠 Gênios</td><td>${t('Gênio').filter(a=>a.alive).length}/30</td><td>${fmt(t('Gênio').reduce((s,a)=>s+a.money,0))}</td><td>${lead.filter(a=>a.team==='Gênio').length}</td></tr><tr><td>💰 Ricos</td><td>${t('Rico').filter(a=>a.alive).length}/30</td><td>${fmt(t('Rico').reduce((s,a)=>s+a.money,0))}</td><td>${lead.filter(a=>a.team==='Rico').length}</td></tr></table><p>Invenções: ${Object.entries(S.inventions).map(([k,v])=>k+' ('+S.agents[v.by].first+')').join(', ')||'nenhuma'}</p>`+groupsHtml(); },
 sum(){ return {'Gênios vivos':alive().filter(a=>a.team==='Gênio').length,'Ricos vivos':alive().filter(a=>a.team==='Rico').length}; }
},
// ---------------------------------------------------------------
{id:'consenso', e:'🤝', t:'10 estranhos, R$ 7.000, todos precisam concordar', d:'Dez desconhecidos numa sala. O dinheiro só pode ser gasto se TODOS concordarem. Prazo: 30 rodadas.', map:'sala', pop:10, years:2,
 popOpts:{noFamilies:true},
 setup(){ const opts=['dividir igualmente','dar tudo para caridade','fazer uma festa enorme','investir e dividir depois','comprar comida para a vila','viajar todos juntos','dar para quem mais precisa']; S.exp.opts=opts; S.exp.done=false; S.exp.rounds=0;
   alive().forEach(a=>{ a.age=rr(18,70); a.kids=[];a.parents=[];a.spouse=-1;a.rel={}; a.money=rr(100,9000); a.home=1; a.x=17+rr(-5,5); a.y=12+rr(-3,3);
     a.pref = opts.map((o,i)=>[0.4+a.t.gre*0.6-a.t.emp*0.2, a.t.emp*0.9+a.t.faith*0.2, a.t.ext*0.6+a.t.imp*0.5, a.t.pat*0.6+a.t.int*0.3+a.t.gre*0.2, a.t.emp*0.6+a.t.agr*0.2, a.t.ext*0.4+a.t.cur*0.5, a.t.emp*0.5+(a.money<1000?0.7:0)][i]+gauss(0,0.12)); });
   S.protag=alive().slice(0,4).map(a=>a.id); S.protagLabel={}; narrate('🤝 10 estranhos, R$ 7.000 na mesa. Só pode gastar se todos concordarem.',[],true); },
 onDay(){ if(S.exp.done) return; S.exp.rounds++; const L=alive(); const prop=L.sort((x,y)=>(y.t.char+y.t.ext+rnd())-(x.t.char+x.t.ext+rnd()))[0];
   const oi=prop.pref.indexOf(Math.max(...prop.pref)); const opt=S.exp.opts[oi]; let yes=[],no=[];
   for(const a of L){ const u=a.pref[oi]-Math.max(...a.pref); const peer=getRel(a,prop)*0.25+(S.exp.rounds/20)*a.t.agr*0.5+(1-a.t.ske)*0.05; if(a===prop||u+peer>-0.18+ (a.arch.includes('teimoso')?0.15:0)) yes.push(a); else no.push(a); }
   for(const a of no){ a.pref[oi]+=0.03*a.t.agr; addRel(a,prop,-0.03); } for(const a of yes) addRel(a,prop,0.04);
   prop._x=opt;
   if(!no.length){ S.exp.done=true; S.exp.result=opt; S.exp.day=S.exp.rounds; narrate(`✅ Rodada ${S.exp.rounds}: proposta de ${prop.name} — "${opt}" — aprovada por UNANIMIDADE!`,[prop.id],true); flash('#69f0ae'); }
   else narrate(`🗳️ Rodada ${S.exp.rounds}: ${prop.first} propôs "${opt}". Sim: ${yes.length}, Não: ${no.length} (${no.map(a=>a.first).slice(0,4).join(', ')}${no.length>4?'...':''})`,[prop.id,...no.map(a=>a.id)],true);
   if(S.exp.rounds>=30&&!S.exp.done){ S.exp.done=true; S.exp.result='ninguém concordou — o dinheiro foi perdido'; narrate('❌ Prazo esgotado. Nenhum acordo. Os R$ 7.000 foram perdidos.',[],true); }
   if(S.exp.done) endExperiment(); },
 topic(a){ if(chance(0.7)){ const i=a.pref.indexOf(Math.max(...a.pref)); a._x=S.exp.opts[i]; return 'consenso'; } },
 decide(a){ return {b:0,u:3,act:'na reunião',why:'precisa chegar a um acordo'}; },
 metrics:[['cr','Rodadas','#ffcc80',()=>S.exp.rounds]],
 report(){ return `<p class="big">${S.exp.result||'Sem decisão ainda'}</p><p>Rodadas: ${S.exp.rounds}</p><h4>Quem eram</h4><ul>`+alive().map(a=>`<li>${ARCH_BY[a.arch[0]].e} <b>${a.name}</b> — ${ARCH_BY[a.arch[0]].n}; queria: ${S.exp.opts[a.pref.indexOf(Math.max(...a.pref))]}</li>`).join('')+'</ul>'; },
 sum(){ return {'Acordo':S.exp.result&&!S.exp.result.startsWith('ninguém')?1:0,'Rodadas':S.exp.rounds}; }
},
// ---------------------------------------------------------------
{id:'honra', e:'🧺', t:'Abri uma loja sem vendedor. Quanto tempo durou?', d:'Uma loja da honestidade: pega o produto e deixa o dinheiro na caixinha. Quando ninguém paga, os outros também param?', map:'cidade', pop:300, years:6,
 setup(){ const b=lotTo('honra',b=>!b.hill&&!b.low); S.exp.store=b.id; S.exp.bal=5000; S.exp.paid=0; S.exp.not=0; S.exp.norm=0.9; S.exp.recent=[]; narrate('🧺 Abriu a Loja da Honestidade: ninguém vigiando, só uma caixinha para o dinheiro.',[],true); },
 onDay(){ if(S.exp.closed) return; const P=S.eco.P;
   for(const a of adults()){ if(!chance(0.12)) continue; const need=a.money<300*P?0.25:0;
     const p=clamp(a.t.hon*0.7+S.exp.norm*0.35+a.t.emp*0.1-a.t.gre*0.15-need-0.12);
     const ok=chance(p); a.honra=(a.honra||{p:0,n:0}); if(ok){ a.money-=15*P; S.exp.bal+=4*P; S.exp.paid++; a.honra.p++; } else { S.exp.bal-=11*P; S.exp.not++; a.honra.n++; }
     S.exp.recent.push(ok?1:0); if(S.exp.recent.length>60) S.exp.recent.shift(); }
   S.exp.norm=S.exp.recent.length?S.exp.recent.reduce((s,v)=>s+v,0)/S.exp.recent.length:0.9;
   if(S.exp.bal<-8000*P){ S.exp.closed=S.day; const b=S.bld[S.exp.store]; b.closed=true; narrate(`🚪 A Loja da Honestidade fechou depois de ${S.day-S.startDay} dias. No fim, só ${pct(S.exp.norm)} pagavam.`,[],true); } },
 decide(a,h){ if(!S.exp.closed&&h<20&&chance(0.15)) return {b:S.exp.store,u:0.5,act:'na loja da honestidade',why:'passou para comprar'}; },
 topic(a){ if(a.honra&&chance(0.3)) return 'honra'; },
 metrics:[['hp','Pagam (média recente)','#a5d6a7',()=>S.exp.norm],['hb','Saldo da loja (mil)','#ffd54f',()=>S.exp.bal/1000]],
 report(){ return `<p class="big">${S.exp.closed?'Durou '+(S.exp.closed-S.startDay)+' dias':'Ainda aberta'} · pagamentos ${S.exp.paid}, calotes ${S.exp.not}</p>`+archTable('Quem sempre pagou',adults().filter(a=>a.honra),a=>a.honra.n===0); },
 sum(){ return {'Dias aberta':(S.exp.closed||S.day)-S.startDay,'Taxa paga':S.exp.paid/Math.max(1,S.exp.paid+S.exp.not)}; }
},
// ---------------------------------------------------------------
{id:'dedoduro', e:'🫵', t:'A prefeitura paga quem mais dedurar', d:'Cada denúncia rende R$ 500. Crimes de verdade são denunciados... e inimigos também. A confiança some?', map:'cidade', pop:300, years:5,
 setup(){ S.laws.snitchReward=true; S.exp.rep=0; S.exp.fake=0; S.exp.top={}; narrate('🫵 Nova lei: R$ 500 para cada denúncia. O maior dedo-duro do ano ganha bônus.',[],true); },
 onDay(){ if(!S.laws.snitchReward) return; const L=adults();
   for(const a of L){ if(a.jail>0) continue;
     const crimes=a.log.filter(l=>l.d===S.day&&l.t.startsWith('Foi roubado'));
     if(crimes.length&&chance(0.7)){ const thief=S.agents.find(o=>o.alive&&o.log.some(l=>l.d===S.day&&l.t.includes('de '+a.name))); if(thief){ arrest(thief,'roubo (denunciado)',10); a.money+=500; S.eco.treasury-=500; S.exp.rep++; S.exp.top[a.id]=(S.exp.top[a.id]||0)+1; } }
     if(chance(Math.pow(1-a.t.hon,2)*a.t.gre*0.05)){ const en=Object.keys(a.rel).filter(k=>a.rel[k]<-0.1).map(k=>S.agents[k]).filter(o=>o&&o.alive)[0] || pick(L);
       if(en&&en!==a){ S.exp.rep++; S.exp.fake++; S.exp.top[a.id]=(S.exp.top[a.id]||0)+1; a.money+=500; S.eco.treasury-=500; addRel(en,a,-0.6); addLog(a,`Denunciou ${en.name} (falso)`); if(chance(0.35)) arrest(en,'denúncia falsa de '+a.first,6); for(const k in en.rel) en.rel[k]*=0.9; } }
   }
   for(const a of L){ for(const k in a.rel) if(a.rel[k]>0) a.rel[k]*=0.996; } },
 onYear(y){ const top=Object.entries(S.exp.top).sort((x,y)=>y[1]-x[1])[0]; if(top){ const a=S.agents[top[0]]; a.money+=10000; narrate(`🏅 Ano ${y}: maior dedo-duro é ${a.name} (${ARCH_BY[a.arch[0]].n}) com ${top[1]} denúncias. Ganhou R$ 10.000.`,[a.id],true); } },
 topic(a){ if(chance(0.25)) return 'dedo'; },
 metrics:[['dr','Denúncias','#ffab91',()=>S.exp.rep],['df','Denúncias falsas','#ef5350',()=>S.exp.fake],['dc','Amigos por pessoa','#90caf9',()=>avg(alive(),a=>a.friends||0)]],
 report(){ return `<ul><li>Denúncias: ${S.exp.rep} (${S.exp.fake} falsas)</li><li>Crimes: ${S.stats.crimes}</li><li>Amigos por pessoa: ${avg(alive(),a=>a.friends||0).toFixed(1)}</li></ul>`+archTable('Quem fez denúncia falsa',adults(),a=>a.log.some(l=>l.t.includes('(falso)'))); },
 sum(){ return {'Denúncias':S.exp.rep,'Falsas':S.exp.fake,'Amigos/pessoa':avg(alive(),a=>a.friends||0)}; }
},
// ---------------------------------------------------------------
{id:'banco', e:'🏦', t:'Espalhei que o banco ia quebrar. Ele quebrou.', d:'O banco guarda só 15% dos depósitos em caixa. Um boato começa com 3 fofoqueiros. Profecia autorrealizável?', map:'cidade', pop:300, years:2,
 topics:()=>({banco:rumorTopic('Acha que o banco vai quebrar',{speed:1.4,scary:true,init:a=>clamp(0.42+a.t.fea*0.15-a.t.ske*0.15),susc:a=>a.t.fea*0.3})}),
 setup(){ S.exp.rday=S.startDay+5; S.exp.wd=0; },
 onDay(){ const P=S.eco.P;
   if(S.day===S.exp.rday){ let dep=0; for(const a of alive()) dep+=Math.max(0,a.money)*a.bankShare; S.exp.dep0=dep; S.exp.res=dep*0.15; const s=seedBelief('banco',3,0.95,a=>a.arch.includes('fofoqueiro')||a.t.gull>0.6); narrate(`🗣️ ${s.map(a=>a.first).join(', ')} começam a dizer que o banco vai quebrar. O banco tem ${fmt(S.exp.res)} em caixa para ${fmt(dep)} em depósitos.`,s.map(a=>a.id),true); }
   if(S.exp.res===undefined||S.eco.bankCollapsed) return;
   const wf=S.exp.dep0?S.exp.wd/S.exp.dep0:0; for(const a of alive()){ const b=a.beliefs.banco; if(b!==undefined) a.beliefs.banco=clamp(b+wf*0.12*a.t.fea+wf*0.05*a.t.gull); }
   for(const a of alive()){ if((a.beliefs.banco||0)>0.57&&a.bankShare>0){ const w=Math.max(0,a.money)*a.bankShare; S.exp.res-=w; S.exp.wd+=w; a.bankShare=0; addLog(a,`Sacou ${fmt(w)} do banco`); if(S.exp.res<0) break; } }
   if(S.exp.res<0){ S.eco.bankCollapsed=true; S.exp.cday=S.day; let lost=0,n=0; for(const a of alive()){ if(a.bankShare>0&&a.money>0){ const l=a.money*a.bankShare*0.8; a.money-=l; lost+=l; n++; addLog(a,`Perdeu ${fmt(l)} na quebra do banco`); } } S.exp.lost=lost; for(const b of S.bld) if(b.jobs) b.cash*=0.6;
     narrate(`💥 O BANCO QUEBROU no dia ${S.day-S.exp.rday} do boato. ${n} pessoas que não sacaram perderam ${fmt(lost)}. As empresas perderam crédito.`,[],true); flash('#ff1744'); const bk=S.bld.find(b=>b.type==='banco'); if(bk) closeBusiness(bk,'quebrou'); } },
 topic(a){ const b=a.beliefs.banco; if(b!==undefined&&chance(0.5)) return b>0.5?'banco_sim':'banco_nao'; },
 metrics:[['bb','Acreditam no boato','#ffab91',()=>believeShare('banco')],['br','Caixa do banco (mil)','#ffd54f',()=>Math.max(0,S.exp.res||0)/1000]],
 report(){ return `<p class="big">${S.eco.bankCollapsed?'O banco quebrou em '+(S.exp.cday-S.exp.rday)+' dias':'O banco aguentou'}</p><ul><li>Sacado: ${fmt(S.exp.wd)}</li><li>Perdido por quem confiou: ${fmt(S.exp.lost||0)}</li><li>Ouviram o boato: ${pct(heardShare('banco'))}</li></ul>`+archTable('Quem acreditou e sacou',adults(),a=>a.log.some(l=>l.t.startsWith('Sacou'))); },
 sum(){ return {'Quebrou':S.eco.bankCollapsed?1:0,'Dias':S.exp.cday?S.exp.cday-S.exp.rday:0,'Acreditaram':believeShare('banco')}; }
},
// ---------------------------------------------------------------
{id:'carteiras', e:'👛', t:'Derrubei 100 carteiras no chão de uma cidade', d:'Carteiras com R$ 0, 50, 200, 1.000 e 5.000 nas ruas. Quem devolve? O valor muda a decisão?', map:'cidade', pop:300, years:1,
 setup(){ const amts=[0,50,200,1000,5000]; for(let i=0;i<100;i++){ const B=pick(S.bld.filter(b=>b.type!=='lote')); const onRoad=chance(0.7); const x=onRoad?Math.round(rr(1,S.map.W/8-1))*8+0.5:B.dx+rr(-1,1), y=onRoad?B.dy:B.dy+rr(-0.5,0.5); S.wallets.push({x:onRoad?B.dx+rr(-3,3):x,y,amt:amts[i%5],taken:false}); } narrate('👛 100 carteiras foram espalhadas pela cidade, cada uma com documento e dinheiro.',[],true); },
 onDay(){ if(speedIsTurbo()||chance(0.3)) for(const w of S.wallets){ if(!w.taken&&chance(0.08)){ const a=pick(adults()); if(a) findWallet(a,w); } } },
 metrics:[['wf','Carteiras achadas','#ffd54f',()=>S.wallets.filter(w=>w.taken).length],['wr','Devolvidas (taxa)','#a5d6a7',()=>{const t=S.wallets.filter(w=>w.taken); return t.length?t.filter(w=>w.result==='devolveu').length/t.length:0;}]],
 report(){ const t=S.wallets.filter(w=>w.taken); const by=[0,50,200,1000,5000].map(v=>{const l=t.filter(w=>w.amt===v); return `<tr><td>${fmt(v)}</td><td>${l.length}</td><td>${pct(l.length?l.filter(w=>w.result==='devolveu').length/l.length:0)}</td></tr>`;}).join('');
   const finders=t.map(w=>S.agents[w.finder]);
   return `<p class="big">${pct(t.length?t.filter(w=>w.result==='devolveu').length/t.length:0)} devolvidas intactas (${t.length} achadas)</p><table class="tb"><tr><th>Valor</th><th>Achadas</th><th>Devolvidas</th></tr>${by}</table>`+archTable('Quem devolveu',finders,a=>t.find(w=>w.finder===a.id).result==='devolveu'); },
 sum(){ const t=S.wallets.filter(w=>w.taken); return {'Devolvidas':t.length?t.filter(w=>w.result==='devolveu').length/t.length:0,'Achadas':t.length}; }
},
// ---------------------------------------------------------------
{id:'boato', e:'🗣️', t:'Espalhei um boato falso numa cidade', d:'Você escreve o boato. Ele começa com uma pessoa e vai mudando de boca em boca (telefone sem fio).', map:'cidade', pop:300, years:2, askRumor:true,
 topics:()=>({boato:rumorTopic('Acredita no boato',{speed:1.2,onHear:(li,sp)=>{ if(sp.rv!==undefined&&li.rv===undefined){ li.rv=sp.rv; if(chance(0.12*(1-li.t.int)+li.t.imp*0.05)){ li.rv=mutateRumor(sp.rv); } } }})}),
 setup(o){ S.exp.rumorText=(o&&o.rumor)||'o prefeito é um lagarto disfarçado'; S.exp.variants=[S.exp.rumorText]; const s=seedBelief('boato',1,0.95,a=>a.arch.includes('fofoqueiro')||a.t.ext>0.6)[0]; s.rv=0; S.protag=[s.id,...S.protag.filter(i=>i!==s.id).slice(0,3)]; S.protagLabel[s.id]='quem começou o boato'; narrate(`🗣️ ${s.name} ouviu (de você) que "${S.exp.rumorText}". E não conseguiu ficar calado(a).`,[s.id],true); },
 topic(a){ if(a.rv!==undefined&&chance(0.6)){ S.exp.rumorText=S.exp.variants[a.rv]; return (a.beliefs.boato||0)>0.5?'boato_sim':'boato_nao'; } },
 metrics:[['rh','Ouviram','#ffcc80',()=>heardShare('boato')],['rb','Acreditam','#ef5350',()=>believeShare('boato')],['rv','Versões do boato','#ce93d8',()=>S.exp.variants.length]],
 report(){ const cnt={}; for(const a of alive()) if(a.rv!==undefined) cnt[a.rv]=(cnt[a.rv]||0)+1; return `<p class="big">${pct(heardShare('boato'))} ouviram · ${pct(believeShare('boato'))} acreditam</p><h4>Versões que circularam</h4><ol>`+S.exp.variants.map((v,i)=>`<li>"${v}" <span class="mut">(${cnt[i]||0} pessoas)</span></li>`).join('')+'</ol>'+archTable('Quem acreditou',alive().filter(a=>a.beliefs.boato!==undefined),a=>a.beliefs.boato>0.5); },
 sum(){ return {'Ouviram':heardShare('boato'),'Acreditam':believeShare('boato'),'Versões':S.exp.variants.length}; }
},
// ---------------------------------------------------------------
{id:'gta', e:'🎮', t:'E se TODO MUNDO parasse pra jogar GTA 6?', d:'O jogo lança e a cidade para. Quem falta no trabalho? Quem é demitido? A economia aguenta?', map:'cidade', pop:300, years:2,
 setup(){ S.exp.lday=S.startDay+Math.round(DPY/3); S.exp.peak=0; },
 onDay(){ if(S.day===S.exp.lday){ let n=0; for(const a of alive()){ if(a.age<8||a.age>70) continue; const p=(a.age<35?0.65:0.3)*((a.t.cur+a.t.imp+a.t.lazy)/3*1.6)+(a.flags.gamer?0.5:0); if(chance(p)){ a.flags.gta=true; a.gtaDay=S.day; n++; } } narrate(`🎮 GTA 6 LANÇOU! ${n} pessoas compraram no primeiro dia.`,[],true); flash('#ff4081'); }
   if(S.day>S.exp.lday){ for(const a of alive()){ if(a.flags.gta&&chance(0.01+a.t.pat*0.03+a.t.amb*0.02)){ a.flags.gta=false; addLog(a,`Zerou GTA 6 depois de ${S.day-a.gtaDay} dias`); } if(a.flags.gta&&a.job&&a.skip&&chance(0.015)) loseJob(a,'faltou demais pra jogar GTA'); } S.exp.peak=Math.max(S.exp.peak,share(alive(),a=>a.flags.gta)); } },
 topic(a){ if(a.flags.gta&&chance(0.6)) return 'gta'; },
 metrics:[['gp','Jogando GTA','#ff4081',()=>share(alive(),a=>a.flags.gta)],['gd','PIB do dia (mil)','#81c784',()=>S.eco.gdp/1000],['gf','Demissões','#ef5350',()=>S.stats.firings]],
 report(){ return `<ul><li>Pico: ${pct(S.exp.peak)} jogando</li><li>Demissões: ${S.stats.firings}</li><li>Ainda jogando: ${pct(share(alive(),a=>a.flags.gta))}</li></ul>`+archTable('Quem perdeu o emprego por causa do jogo',adults(),a=>a.log.some(l=>l.t.includes('GTA')&&l.t.includes('Perdeu'))); },
 sum(){ return {'Pico jogando':S.exp.peak,'Demissões':S.stats.firings}; }
},
// ---------------------------------------------------------------
{id:'ilhasemleis', e:'🏴', t:'Coloquei 100 pessoas numa ilha sem leis', d:'Sem governo, sem polícia, sem dinheiro que valha. Líderes surgem, grupos se formam, comida vira poder.', map:'ilha', pop:100, years:10, survival:true,
 setup(){ S.laws.government=false; S.laws.police=0; for(const a of alive()){ a.island=0; a.food=3; a.x=40+rr(-5,5); a.y=32+rr(-5,5); } narrate('🏴 100 pessoas numa ilha. Nenhuma lei, nenhuma polícia. Boa sorte.',[],true); },
 topic(a){ if(chance(0.4)) return 'ilha'; },
 metrics:[['lp','População','#ffffff',()=>alive().length],['lg','Grupos','#ce93d8',()=>Object.values(S.groups).filter(g=>!g.dead).length],['lf','Comida média','#ffcc80',()=>avg(alive(),a=>a.food)]],
 report(){ return `<p class="big">${alive().length} vivos · ${Object.values(S.groups).filter(g=>!g.dead).length} grupos</p><ul><li>Roubos: ${S.stats.thefts} · Brigas: ${S.stats.fights} · Mortes violentas: ${S.stats.murders}</li><li>Invenções: ${Object.keys(S.inventions).join(', ')||'nenhuma'}</li><li>Cabanas: ${S.bld.filter(b=>b.type==='cabana').length}</li></ul>`+groupsHtml()+archTable('Quem virou líder',S.agents.filter(a=>a.age>=18),a=>Object.values(S.groups).some(g=>g.leader===a.id)); },
 sum(){ return {'Vivos':alive().length,'Grupos':Object.values(S.groups).filter(g=>!g.dead).length,'Mortes violentas':S.stats.murders}; }
},
];

function mutateRumor(i){
  const base=S.exp.variants[i];
  const muts=[s=>s.replace('é','era'),s=>s+' e todo mundo sabe',s=>'na verdade '+s,s=>s.replace(/o prefeito|a prefeita/,'o padre'),s=>s.replace('lagarto','alienígena'),s=>s+', e foi preso ontem',s=>s.replace(/um |uma /,'dois '),s=>'parece que '+s,s=>s.split(' ').slice(0,Math.max(3,s.split(' ').length-2)).join(' ')+'... sei lá',s=>s+', saiu até na TV'];
  let v=pick(muts)(base); if(v===base) v=base+'!';
  if(S.exp.variants.length>25) return i;
  S.exp.variants.push(v); return S.exp.variants.length-1;
}
function groupsHtml(){ const gs=Object.values(S.groups).filter(g=>!g.dead); if(!gs.length) return '<p>Nenhum grupo se formou.</p>'; return '<h4>Grupos</h4><ul>'+gs.map(g=>{ const l=S.agents[g.leader]; return `<li><b>${g.name}</b> — líder ${l?l.name:'?'} (${l?ARCH_BY[l.arch[0]].n:''}), ${g.members.length} membros</li>`; }).join('')+'</ul>'; }
function unempRate(){ const L=adults().filter(a=>a.age<65&&a.jail<=0&&!a.flags.cult); return share(L,a=>!a.job); }
function medianIncome(){ return median(adults().filter(a=>a.job).map(a=>effSalary(a))); }

function tsTower(by){
  const b=lotTo('torre',b=>b.low)||lotTo('torre'); if(!b) return; b.cap=120; S.exp.towers++;
  narrate(`🗼 ${by==='prefeitura'?'A prefeitura':'A Associação do Relógio'} construiu a torre de fuga nº ${S.exp.towers} (120 vagas).`,[],S.exp.towers<=2);
}
function tsMoveHill(a,price){
  let h=S.bld.find(b=>b.hill&&BT[b.type].kind==='res'&&b.occ<b.cap);
  if(!h){ h=S.bld.find(b=>b.hill&&b.type==='lote'); if(h){ h.type='casa'; h.cap=5; mapDirty=true; } }
  if(!h) return;
  a.money-=price; S.exp.lot*=1.012; S.exp.movedHill++;
  const fam=[a,...famIds(a).map(i=>S.agents[i]).filter(o=>o.alive&&o.home===a.home)];
  for(const m of fam){ if(m.home>=0) S.bld[m.home].occ--; m.home=h.id; h.occ++; }
  addLog(a,`Comprou um lote no morro por ${fmt(price)} e subiu com a família`);
  if(S.exp.movedHill===1||isProtag(a)) narrate(`⛰️ ${a.name} vende tudo e sobe o morro com a família. ${S.exp.movedHill===1?'Os vizinhos acham exagero.':''}`,[a.id],true);
}
function tsInvade(a){
  const h=S.bld.find(b=>b.hill&&b.type==='lote')||S.bld.find(b=>b.hill&&b.type==='barraco'&&b.occ<b.cap);
  if(!h) return; if(h.type==='lote'){ h.type='barraco'; h.cap=4; mapDirty=true; }
  if(a.home>=0) S.bld[a.home].occ--; a.home=h.id; h.occ++; addLog(a,'Ergueu um barraco no morro no meio da noite');
  if(!S.exp.invaded){ S.exp.invaded=1; narrate(`🛖 ${a.name} não tem dinheiro para o lote e ergue um barraco no mato do morro no meio da noite.`,[a.id],true); }
}
function tsWave(){
  const h=Math.round(rr(9,13)); const line=S.map.landRows-h*2.1;
  S.exp.waveH=h; S.exp.line=line; S.flood=0.001; S.floodLine=line;
  const towers=S.bld.filter(b=>b.type==='torre').map(b=>({b,used:0}));
  const L=alive(); let dead=0,deadBel=0,deadNon=0,deadOld=0,tower=0,climbed=0,alreadyUp=0;
  for(const a of L){
    const home=S.bld[a.home]; const homeY = home?home.y:S.map.landRows;
    const up = home&&(home.hill||homeY<line);
    if(up){ alreadyUp++; continue; }
    if(a.flags.evac && chance(0.92)){ climbed++; continue; }
    const b=a.beliefs.tsunami||0;
    // corre para a torre quando o mar recua
    const tw=towers.find(t=>t.used<120);
    if(tw && chance(0.35+b*0.4-(a.age>65?0.2:0))){ tw.used++; tower++; continue; }
    if(chance(0.6+(a.age>65?0.25:0)+(a.age<8?0.1:0)-b*0.15)){ kill(a,'tsunami'); dead++; if(b>0.5) deadBel++; else deadNon++; if(a.age>=65) deadOld++; }
    else { a.health-=0.3; }
  }
  // casas destruídas
  let destroyed=0; for(const b of S.bld){ if(b.y+b.h>line && !b.hill && b.type!=='torre' && BT[b.type].kind!=='open'){ if(chance(0.6)){ destroyed++; const res=BT[b.type].kind==='res'; for(const a of alive()) if(a.home===b.id){ a.home=-1; a.flags.homeless=true; } if(b.jobs) closeBusiness(b,'foi destruído(a) pela onda'); b.type='ruina'; b.cap=0; b.occ=0; } } }
  mapDirty=true;
  const noWarn = Math.round((L.length-alreadyUp)*0.5);
  S.exp.res={bel:believeShare('tsunami'),h,pop:L.length,dead,deadBel,deadNon,deadOld,tower,climbed,alreadyUp,destroyed,noWarn};
  narrate(`🌊 O relógio zera. O mar recua... e volta. Uma onda de ${h} metros.`,[],true);
  narrate(`☠️ ${dead} mortos de ${L.length}. ${climbed} subiram nos últimos dias, ${alreadyUp} já moravam no alto, ${tower} se salvaram nas torres de fuga. ${destroyed} prédios destruídos.`,[],true);
  const m=S.agents[S.mayor]; if(m&&!m.alive&&m.cause==='tsunami') narrate(`🏛️ O prefeito ${m.name} estava lá embaixo. Morreu na onda aos ${Math.floor(m.age)} anos.`,[m.id],true);
  flash('#01579b');
}
