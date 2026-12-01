// ===================== INTERFACE =====================
const $ = s=>document.querySelector(s);
const el = (tag,attrs={},html='')=>{ const e=document.createElement(tag); for(const k in attrs){ if(k==='on') for(const ev in attrs.on) e.addEventListener(ev,attrs.on[ev]); else e.setAttribute(k,attrs[k]); } if(html) e.innerHTML=html; return e; };
let panel=null, chartSel=null, editTraits=false, tickerItems=[];

function fmtMetric(label,v){
  if(v==null||isNaN(v)) return '–';
  if(/Desemprego|Felicidade|Acreditam|Moram|Viciados|Endividados|Ouviram|Jogando|Pagam|Saúde|Devolvidas|Sabem|Acreditam|Taxa|Guardaram/.test(label)) return pct(v);
  if(/mil\)/.test(label)) return v.toFixed(1)+' mil';
  if(/Dinheiro|Riqueza|Mediana|Salário|Fortuna/.test(label)) return fmt(v);
  if(/Gini|Preços|índice/i.test(label)) return v.toFixed(2);
  return Math.abs(v)<10&&v%1? v.toFixed(1) : Math.round(v).toLocaleString('pt-BR');
}
function fmtSum(k,v){ if(typeof v!=='number') return v; if(v>0&&v<=1&&!/Dias|Rodadas|Vivos|Membros|Torres|Recorde|Expulsos|Investidores|Achadas|Versões|Crimes|Demissões|Aumentos|Denúncias|Falsas|Grupos|Roubos|Nascimentos|Reinventados|Fecharam|Pico zumbis|Humanos/.test(k)) return pct(v); if(/Mediana|Fortuna|Sobrou|Doou|Golpes|Perdido/.test(k)) return fmt(v); return Math.abs(v)<10&&v%1?v.toFixed(2):Math.round(v).toLocaleString('pt-BR'); }

// ---------- tela inicial ----------
function showStart(){
  const m=$('#modal'); m.hidden=false;
  let hasSave=false; try{ hasSave=!!localStorage.getItem('minisoc_save'); }catch(e){}
  m.innerHTML=`<div class="mbox wide">
    <div class="brand"><span class="logo">MINI<br>SOCIEDADE</span><div><h1>Laboratório Social</h1><p class="mut">Cada pessoinha tem casa, emprego, família, 22 traços de personalidade, manias, crenças e um jeito próprio de pensar. Escolha um experimento ou crie o seu.</p></div></div>
    ${hasSave?'<button class="btn hi" id="bLoad">▶ Continuar jogo salvo</button>':''}
    <div class="grid" id="expGrid"></div></div>`;
  const g=$('#expGrid');
  for(const E of EXPS){ const c=el('button',{class:'card'},`<span class="ce">${E.e}</span><b>${E.t}</b><small>${E.d}</small><span class="tag">${({cidade:'Cidade',vila:'Vila',ilha:'Ilha',duasilhas:'2 ilhas',shopping:'Shopping',sala:'Sala'})[E.map]} · ${E.pop} pessoas${E.years?' · '+E.years+' anos':''}</span>`); c.onclick=()=>configExp(E); g.appendChild(c); }
  if(hasSave) $('#bLoad').onclick=()=>{ if(!loadGame()) alertBox('Não foi possível carregar o jogo salvo.'); };
}
function configExp(E){
  const m=$('#modal'); const fixed=['homensmulheres','geniosricos','consenso'].includes(E.id);
  const max = E.map==='vila'?400: E.map==='ilha'?300: E.map==='shopping'?800:1000;
  m.innerHTML=`<div class="mbox"><button class="x" id="bBack">←</button><h2>${E.e} ${E.t}</h2><p>${E.d}</p>
   ${fixed?`<p class="mut">População fixa: ${E.pop} pessoas.</p>`:`<label class="fl">População: <b id="popV">${E.pop}</b><input type="range" id="popR" min="${E.map==='sala'?10:30}" max="${max}" step="10" value="${E.pop}"></label><p class="mut small">Mais de 600 pessoas pode ficar pesado em celulares antigos.</p>`}
   ${E.askRumor?`<label class="fl">Seu boato:<input type="text" id="rumor" value="o prefeito é um lagarto disfarçado" maxlength="80"></label>`:''}
   <label class="fl">Semente (mesma semente = mesma cidade): <input type="number" id="seed" value="${Math.floor(Math.random()*99999)}"></label>
   <button class="btn hi" id="bGo">Começar experimento</button></div>`;
  $('#bBack').onclick=showStart;
  if(!fixed){ $('#popR').oninput=e=>$('#popV').textContent=e.target.value; }
  $('#bGo').onclick=()=>{ const pop=fixed?E.pop:+$('#popR').value; const seed=+$('#seed').value||1; const rumor=E.askRumor?$('#rumor').value.trim():undefined; $('#modal').innerHTML='<div class="mbox"><p>Gerando sociedade...</p></div>'; setTimeout(()=>startExperiment(E.id,{pop,seed,rumor}),30); };
}
function alertBox(msg){ const m=$('#modal'); m.hidden=false; m.innerHTML=`<div class="mbox"><p>${msg}</p><button class="btn" onclick="document.querySelector('#modal').hidden=true">OK</button></div>`; }

function onStart(loaded){
  $('#modal').hidden=true; closeSheet();
  bubbles=[]; parts=[]; selId=-1; selB=-1; tool=null; tickerItems=[]; $('#ticker').innerHTML='';
  const m=S.map; cam.x=m.W/2; cam.y=m.H/2; cam.follow=-1;
  const W=cv.clientWidth,H=cv.clientHeight; cam.z=clamp(Math.min(W/(m.W*0.9),H/(m.H*0.9)),3,30);
  if(S.map.type==='sala') cam.z=clamp(Math.min(W/m.W,H/m.H)*0.95,8,40);
  $('#expName').textContent=X.e+' '+X.t;
  chartSel=null;
  for(const e of S.log.slice(-3)) onNarrate(e);
  refreshUI();
}

// ---------- barra superior ----------
function refreshTop(){
  if(!S) return;
  const h=hourNow(); const hh=String(Math.floor(h)).padStart(2,'0'), mm=String(Math.floor((h%1)*60)).padStart(2,'0');
  const left = X.years? Math.max(0,S.startDay+X.years*DPY-S.day):null;
  $('#date').textContent=`${dateStr(S.day-S.startDay)} · ${hh}:${mm}`;
  const pop=alive().length;
  $('#stats').innerHTML=`👥 ${pop}${S.zombieCount>0?` · 🧟 ${S.zombieCount}`:''}${S.survival?'':` · 🏛️ ${fmt(S.eco.treasury)}`}${left!==null&&!S.ended?` · ⏳ ${Math.ceil(left/DPY)}a`:''}${S.ended?' · ✅ fim':''}`;
  document.querySelectorAll('#speeds button').forEach((b,i)=>b.classList.toggle('on',S.speed===i));
  // protagonistas
  const pc=$('#protag'); const ids=S.protag.slice(0,5).join(',');
  if(pc.dataset.ids!==ids){ pc.dataset.ids=ids; pc.innerHTML=''; for(const id of S.protag.slice(0,5)){ const a=S.agents[id]; if(!a) continue; const c=el('button',{class:'chip'},''); c.onclick=()=>{ selectAgent(id,true); }; pc.appendChild(c); } }
  [...pc.children].forEach((c,i)=>{ const a=S.agents[S.protag[i]]; if(!a) return; c.innerHTML=`<i style="background:${a.shirt}"></i>${a.first} <small>${a.alive?Math.floor(a.age):'✝'} · ${S.protagLabel[a.id]||ARCH_BY[a.arch[0]].n}</small>`; c.classList.toggle('dead',!a.alive||a.gone); });
}
function setSpeed(i){ if(!S) return; const was=speedIsTurbo(); S.speed=i; if(was&&!speedIsTurbo()) { S.wasTurbo=false; placeAll(); } refreshTop(); }

// ---------- narrador ----------
function onNarrate(e){
  if(!S||S.headless) return;
  if(!e.imp && !(e.ids||[]).some(id=>isProtag(S.agents[id]||{}))) return;
  const t=$('#ticker'); const d=el('div',{class:'tk'},`<b>${dateStr(e.d-S.startDay)}</b> ${linkNames(e.t,e.ids)}`);
  t.prepend(d); while(t.children.length>3) t.lastChild.remove();
  d.querySelectorAll('[data-id]').forEach(s=>s.onclick=()=>selectAgent(+s.dataset.id,true));
  setTimeout(()=>d.classList.add('old'),9000);
}
function linkNames(txt,ids){ let s=txt.replace(/</g,'&lt;'); for(const id of ids||[]){ const a=S.agents[id]; if(!a) continue; s=s.replace(a.name,`<a data-id="${id}">${a.name}</a>`); } return s; }

// ---------- folha (painéis) ----------
function openSheet(name){
  panel=name; const sh=$('#sheet'); sh.hidden=false; sh.dataset.p=name; sh.scrollTop=0;
  document.querySelectorAll('#bar button').forEach(b=>b.classList.toggle('on',b.dataset.p===name));
  renderPanel(true);
}
function closeSheet(){ panel=null; $('#sheet').hidden=true; document.querySelectorAll('#bar button').forEach(b=>b.classList.remove('on')); }
function renderPanel(full){
  if(!panel||!S) return;
  const sh=$('#sheet');
  const fn={exp:pExp,leis:pLaws,ferr:pTools,graf:pCharts,hist:pHist,pess:pPeople,visao:pView,salvar:pSave,pessoa:pPerson,predio:pBuilding}[panel];
  if(fn) fn(sh,full);
}
function head(title){ return `<div class="sh-h"><h3>${title}</h3><button class="x" onclick="closeSheet()">✕</button></div>`; }

function pExp(sh,full){ if(!full) return;
  sh.innerHTML=head('🧪 Experimentos')+`<p><b>${X.e} ${X.t}</b><br><span class="mut">${X.d}</span></p>
   <div class="row"><button class="btn" id="rep">📋 Ver resultado agora</button><button class="btn" id="rst">🔄 Recomeçar (mesma semente)</button><button class="btn" id="b10">🔁 Rodar 10 cidades</button></div><h4>Trocar de experimento</h4><div class="grid sm" id="g2"></div>`;
  $('#rep').onclick=()=>showReport(true); $('#rst').onclick=()=>startExperiment(X.id,{pop:S.targetPop,seed:S.seed,rumor:S.exp.rumorText}); $('#b10').onclick=()=>batchUI();
  const g=$('#g2'); for(const E of EXPS){ const c=el('button',{class:'card sm'},`<span class="ce">${E.e}</span><b>${E.t}</b>`); c.onclick=()=>{ closeSheet(); showStart(); configExp(E); }; g.appendChild(c); }
}
const LAWS=[
  ['government','Existe governo e polícia','bool'],['mayorCanChange','Prefeito eleito pode mudar impostos','bool'],
  ['taxRate','Imposto de renda','pct',0,0.6,0.01],['minWage','Salário mínimo (R$)','num',0,20000,100],['ubi','Renda básica mensal (R$)','num',0,5000,100],
  ['police','Força policial','pct',0,1,0.05],['gambling','Apostas legalizadas','bool'],['phones','Celulares existem','bool'],['publicSalaries','Salários públicos','bool'],
  ['sellLife','Pode vender anos de vida','bool'],['expelPoorest','Mais pobre é expulso todo ano','bool'],['snitchReward','Recompensa por denúncia','bool'],
  ['aiAutomation','Automação por IA','pct',0,0.9,0.05],['prizeMostKids','Prêmio para quem tiver mais filhos','bool'],
];
function pLaws(sh,full){
  if(full){ sh.innerHTML=head('⚖️ Leis da sociedade')+`<p class="mut small">Mude as regras a qualquer momento: as pessoas reagem na hora.</p><div id="lawInfo" class="info"></div><div id="laws"></div>`;
    const box=$('#laws');
    for(const [k,label,type,mn,mx,st] of LAWS){
      const row=el('label',{class:'law'});
      if(type==='bool'){ row.innerHTML=`<span>${label}</span><input type="checkbox" id="law_${k}" ${S.laws[k]?'checked':''}>`; row.querySelector('input').onchange=e=>{ S.laws[k]=e.target.checked; lawSide(k); narrate(`⚖️ Lei alterada pelo Criador: ${label} → ${e.target.checked?'SIM':'NÃO'}.`,[],true); }; }
      else { const v=S.laws[k]; row.innerHTML=`<span>${label}: <b id="lv_${k}">${type==='pct'?pct(v):fmt(v)}</b></span><input type="range" id="law_${k}" min="${mn}" max="${mx}" step="${st}" value="${v}">`; const inp=row.querySelector('input'); inp.oninput=e=>{ S.laws[k]=+e.target.value; $('#lv_'+k).textContent=type==='pct'?pct(S.laws[k]):fmt(S.laws[k]); }; inp.onchange=()=>{ lawSide(k); narrate(`⚖️ Lei alterada: ${label} → ${type==='pct'?pct(S.laws[k]):fmt(S.laws[k])}.`,[],true); }; }
      box.appendChild(row);
    }
  }
  const m=S.agents[S.mayor];
  $('#lawInfo').innerHTML=`🏛️ Prefeito(a): <b>${m&&m.alive?`<a data-id="${m.id}">${m.name}</a>`:'ninguém'}</b>${S.platform?' — prometeu '+S.platform.txt:''}<br>💰 Cofre: ${fmt(S.eco.treasury)} · 📈 Preços ×${S.eco.P.toFixed(2)} · 🗳️ Próxima eleição: ${S.laws.government?dateStr(S.nextElection-S.startDay):'—'}`;
  $('#lawInfo').querySelectorAll('[data-id]').forEach(s=>s.onclick=()=>selectAgent(+s.dataset.id,true));
}
function lawSide(k){
  if(k==='gambling'&&S.laws.gambling&&!S.bld.some(b=>b.type==='cassino')) lotTo('cassino',b=>!b.hill);
  if(k==='aiAutomation'){ const want=S.laws.aiAutomation; for(const b of S.bld){ if(!b.jobs||!['escritorio','fabrica','loja','mercado','banco'].includes(b.type)) continue; for(const j of b.jobs){ if(!j.ai&&chance(want*0.5)){ j.ai=true; if(j.w>=0) loseJob(S.agents[j.w],'substituído(a) por IA'); } else if(j.ai&&chance(1-want)){ j.ai=false; } } } }
}
function pTools(sh,full){ if(!full) return;
  sh.innerHTML=head('🛠️ Poderes do Criador')+`<p class="mut small">Escolha um poder e toque no mapa. Os marcados com 🌍 agem na cidade toda.</p><div class="tools" id="tg"></div><div id="tex"></div>`;
  const g=$('#tg');
  for(const k in TOOLS){ const T=TOOLS[k]; const b=el('button',{class:'tool'+(tool===k?' on':'')},`<span>${T.e}</span>${T.n}${T.global?' 🌍':''}`); b.onclick=()=>pickTool(k); g.appendChild(b); }
  const ex=$('#tex');
  if(tool&&TOOLS[tool].pickType){ ex.innerHTML='<h4>O que construir?</h4>'; const s=el('select',{id:'btype'}); for(const t in BT){ if(['praca','parque','praca_alim','lote','ruina'].includes(t)) continue; s.appendChild(el('option',{value:t},BT[t].n)); } s.value=toolArg||'casa'; toolArg=s.value; s.onchange=e=>toolArg=e.target.value; ex.appendChild(s); }
  if(tool&&TOOLS[tool].ask){ ex.innerHTML=`<label class="fl">${TOOLS[tool].ask}<input type="text" id="targ" value="${toolArg||'vai faltar água na cidade semana que vem'}" maxlength="80"></label>`; toolArg=$('#targ').value; $('#targ').oninput=e=>toolArg=e.target.value; }
  if(tool) ex.appendChild(el('button',{class:'btn',on:{click:()=>{tool=null;pTools(sh,true);}}},'✖ Cancelar poder'));
}
function pickTool(k){ const T=TOOLS[k]; if(T.global){ T.fn(); tool=null; refreshUI(); return; } tool=(tool===k?null:k); toolArg=null; pTools($('#sheet'),true); if(tool&&innerWidth<900&&!T.pickType&&!T.ask) closeSheet(); }

function pCharts(sh,full){
  const ms=allMetrics();
  if(!chartSel){ chartSel=new Set([...(X.metrics||[]).map(m=>m[0]),'pop','hap','mon']); }
  if(full){ sh.innerHTML=head('📊 Gráficos e análise')+`<div class="chips" id="msel"></div><div id="charts"></div><h4>Distribuições agora</h4><div id="dist"></div>`;
    const ch=$('#msel'); for(const m of ms){ const b=el('button',{class:'mchip'+(chartSel.has(m[0])?' on':''),style:`--c:${m[2]}`},m[1]); b.onclick=()=>{ chartSel.has(m[0])?chartSel.delete(m[0]):chartSel.add(m[0]); b.classList.toggle('on'); drawCharts(); }; ch.appendChild(b); }
  }
  drawCharts(); drawDist();
}
function drawCharts(){
  const box=$('#charts'); if(!box) return; const ms=allMetrics().filter(m=>chartSel.has(m[0]));
  if(box.children.length!==ms.length||[...box.children].some((c,i)=>c.dataset.k!==ms[i][0])){ box.innerHTML=''; for(const m of ms){ const c=el('div',{class:'chart','data-k':m[0]},`<div class="ct"><span style="color:${m[2]}">●</span> ${m[1]} <b></b></div><canvas></canvas>`); box.appendChild(c); } }
  const T=S.metrics.t;
  [...box.children].forEach((c,i)=>{ const m=ms[i]; const data=S.metrics.series[m[0]]||[]; const cvs=c.querySelector('canvas'); const w=cvs.clientWidth||300, h=86; cvs.width=w*DPR; cvs.height=h*DPR; const g=cvs.getContext('2d'); g.setTransform(DPR,0,0,DPR,0,0);
    g.fillStyle='#0f1a24'; g.fillRect(0,0,w,h);
    const vals=data.filter(v=>v!=null); if(vals.length<2){ c.querySelector('b').textContent=vals.length?fmtMetric(m[1],vals[vals.length-1]):''; return; }
    let mn=Math.min(...vals), mx=Math.max(...vals); if(mx-mn<1e-9){ mx+=1; mn-=mn>0?Math.min(1,mn):1; }
    const pad=4, L=26;
    g.strokeStyle='#ffffff14'; g.lineWidth=1; for(let k=0;k<=2;k++){ const y=pad+(h-2*pad)*k/2; g.beginPath(); g.moveTo(L,y); g.lineTo(w,y); g.stroke(); }
    g.fillStyle='#9fb3c8'; g.font='9px system-ui'; g.fillText(fmtMetric(m[1],mx).replace('R$ ',''),2,pad+8); g.fillText(fmtMetric(m[1],mn).replace('R$ ',''),2,h-pad);
    const n=data.length; const X0=t=>L+(w-L-4)*t/(n-1), Y=v=>pad+(h-2*pad)*(1-(v-mn)/(mx-mn));
    g.beginPath(); let started=false; data.forEach((v,j)=>{ if(v==null) return; const x=X0(j),y=Y(v); if(!started){ g.moveTo(x,y); started=true; } else g.lineTo(x,y); });
    g.strokeStyle=m[2]; g.lineWidth=2; g.stroke();
    g.lineTo(X0(n-1),h-pad); g.lineTo(L,h-pad); g.closePath(); g.globalAlpha=0.12; g.fillStyle=m[2]; g.fill(); g.globalAlpha=1;
    const lv=data[n-1]; if(lv!=null){ g.fillStyle=m[2]; g.beginPath(); g.arc(X0(n-1),Y(lv),3,0,7); g.fill(); }
    // marcador de anos
    g.fillStyle='#ffffff55'; const d0=T[0], d1=T[T.length-1]; c.querySelector('b').textContent=fmtMetric(m[1],lv)+`  (${dateStr(d1-S.startDay).split(' · ')[0]})`;
  });
}
function drawDist(){
  const box=$('#dist'); if(!box) return; const L=alive(); if(!L.length){ box.innerHTML=''; return; }
  const cnt={}; for(const a of L){ cnt[a.arch[0]]=(cnt[a.arch[0]]||0)+1; }
  const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,12); const mx=top[0][1];
  let h='<div class="dl"><b>Personalidades mais comuns</b>'+top.map(([k,v])=>`<div class="bar"><span>${ARCH_BY[k].e} ${ARCH_BY[k].n}</span><i style="width:${v/mx*100}%;background:${ARCH_BY[k].c}"></i><em>${v}</em></div>`).join('')+'</div>';
  if(!S.survival){ const ws=adults().map(a=>a.money-a.debt).sort((a,b)=>a-b); const dec=[]; for(let i=0;i<10;i++){ const s=ws.slice(Math.floor(ws.length*i/10),Math.floor(ws.length*(i+1)/10)); dec.push(s.reduce((x,y)=>x+Math.max(0,y),0)); } const tot=dec.reduce((a,b)=>a+b,0)||1;
    h+='<div class="dl"><b>Quanto da riqueza cada 10% tem</b><div class="deciles">'+dec.map((v,i)=>`<div title="${pct(v/tot)}"><i style="height:${Math.max(2,v/tot*100)}%"></i><small>${i+1}</small></div>`).join('')+`</div><p class="mut small">Os 10% mais ricos têm ${pct(dec[9]/tot)} de tudo. Gini: ${gini(ws).toFixed(2)}</p></div>`; }
  for(const tp in TOPICS){ const T=TOPICS[tp]; const rows=byArch(L.filter(a=>a.beliefs[tp]!==undefined),a=>a.beliefs[tp]>0.5).slice(0,10); if(!rows.length) continue; h+=`<div class="dl"><b>${T.name} — por personalidade</b>`+rows.map(r=>`<div class="bar"><span>${ARCH_BY[r.k].e} ${ARCH_BY[r.k].n}</span><i style="width:${r.r*100}%;background:#ffab91"></i><em>${pct(r.r)}</em></div>`).join('')+'</div>'; }
  box.innerHTML=h;
}
function pHist(sh,full){
  if(full) sh.innerHTML=head('📰 A história')+`<label class="fl row"><input type="checkbox" id="onlyImp" checked> só os momentos importantes</label><div id="hl"></div>`;
  const only=$('#onlyImp').checked; const box=$('#hl');
  const list=S.log.filter(e=>!only||e.imp||(e.ids||[]).some(id=>isProtag(S.agents[id]||{}))).slice(-150).reverse();
  if(box.dataset.n===String(S.log.length)+only) return; box.dataset.n=String(S.log.length)+only;
  box.innerHTML=list.map(e=>`<div class="he"><b>${dateStr(e.d-S.startDay)}</b> ${linkNames(e.t,e.ids)}</div>`).join('')||'<p class="mut">Nada aconteceu ainda.</p>';
  box.querySelectorAll('[data-id]').forEach(s=>s.onclick=()=>selectAgent(+s.dataset.id,true));
  $('#onlyImp').onchange=()=>{ box.dataset.n=''; pHist(sh,false); };
}
function pPeople(sh,full){
  if(full){ sh.innerHTML=head('👥 Pessoas')+`<div class="row"><input type="search" id="q" placeholder="Buscar nome..."><select id="ord"><option value="money">💰 Mais ricos</option><option value="poor">🪙 Mais pobres</option><option value="happy">😄 Mais felizes</option><option value="sad">😢 Mais tristes</option><option value="iq">🧠 Maior QI</option><option value="age">👴 Mais velhos</option><option value="young">👶 Mais novos</option><option value="friends">🤝 Mais amigos</option><option value="name">🔤 Nome</option></select><select id="arc"><option value="">Todas personalidades</option>${ARCH.map(a=>`<option value="${a.id}">${a.e} ${a.n}</option>`).join('')}</select></div><div id="pl"></div>`;
    ['q','ord','arc'].forEach(i=>$('#'+i).oninput=()=>pPeople(sh,false)); }
  const q=$('#q').value.toLowerCase(), ord=$('#ord').value, arc=$('#arc').value;
  let L=alive().filter(a=>(!q||a.name.toLowerCase().includes(q))&&(!arc||a.arch.includes(arc)));
  const f={money:(a,b)=>b.money-a.money,poor:(a,b)=>(a.money-a.debt)-(b.money-b.debt),happy:(a,b)=>b.happy-a.happy,sad:(a,b)=>a.happy-b.happy,iq:(a,b)=>b.iq-a.iq,age:(a,b)=>b.age-a.age,young:(a,b)=>a.age-b.age,friends:(a,b)=>(b.friends||0)-(a.friends||0),name:(a,b)=>a.name.localeCompare(b.name)}[ord];
  L.sort(f);
  $('#pl').innerHTML=`<p class="mut small">${L.length} pessoas</p>`+L.slice(0,120).map(a=>`<div class="pr" data-id="${a.id}"><i style="background:${a.shirt}"></i><div><b>${a.name}</b> <small>${Math.floor(a.age)} anos · ${a.arch.map(k=>ARCH_BY[k].e).join('')} ${ARCH_BY[a.arch[0]].n}</small><br><small class="mut">${a.flags.zombie?'🧟 zumbi':a.job?a.job.t:a.age<18?'estudante':a.age>=65?'aposentado(a)':S.survival?'sobrevivente':'desempregado(a)'} · ${S.survival?'🍎 '+a.food.toFixed(1):fmt(a.money)} · QI ${a.iq}</small></div><span>${MOODS[Math.round(a.happy*6)]}</span></div>`).join('');
  $('#pl').querySelectorAll('.pr').forEach(r=>r.onclick=()=>selectAgent(+r.dataset.id,true));
}
function pView(sh,full){ if(!full) return;
  const modes=[['normal','👕 Normal'],['riqueza','💰 Riqueza'],['felicidade','😄 Felicidade'],['saude','❤️ Saúde'],['inteligencia','🧠 Inteligência'],['arquetipo','🎭 Personalidade'],['crenca','💭 Crença'],['grupo','🚩 Grupos/seita'],['emprego','💼 Emprego']];
  sh.innerHTML=head('🎨 Visão')+'<div class="tools" id="vm"></div><h4>Câmera</h4><div class="row"><button class="btn" id="zin">➕ Aproximar</button><button class="btn" id="zout">➖ Afastar</button><button class="btn" id="zfit">🗺️ Ver tudo</button></div><p class="mut small">Pinça com dois dedos para zoom, arraste para mover. Aproxime bastante para ver as pessoinhas e os balões de conversa.</p><div id="legend" class="info"></div>';
  const g=$('#vm'); for(const [k,n] of modes){ const b=el('button',{class:'tool'+(viewMode===k?' on':'')},n); b.onclick=()=>{ viewMode=k; pView(sh,true); }; g.appendChild(b); }
  $('#zin').onclick=()=>cam.z=clamp(cam.z*1.4,3,48); $('#zout').onclick=()=>cam.z=clamp(cam.z/1.4,3,48); $('#zfit').onclick=()=>{ cam.follow=-1; cam.x=S.map.W/2; cam.y=S.map.H/2; cam.z=clamp(Math.min(cv.clientWidth/(S.map.W*0.9),cv.clientHeight/(S.map.H*0.9)),3,30); };
  const lg={riqueza:'vermelho = pobre → verde = rico',felicidade:'vermelho = triste → verde = feliz',saude:'vermelho = doente → verde = saudável',inteligencia:'azul claro = QI alto, vermelho = QI baixo',arquetipo:'cada cor é uma personalidade (veja na lista de pessoas)',crenca:`vermelho = acredita, azul = não acredita (${Object.values(TOPICS)[0]?.name||'nenhuma crença ativa'})`,grupo:'roxo = seita; outras cores = grupos da ilha',emprego:'verde empregado · vermelho desempregado · azul criança · cinza aposentado'};
  $('#legend').textContent=lg[viewMode]||'Cor da camisa de cada um.';
}
function pSave(sh,full){ if(!full) return;
  let runs=[]; try{ runs=JSON.parse(localStorage.getItem('minisoc_runs')||'[]'); }catch(e){}
  sh.innerHTML=head('💾 Jogo')+`<div class="row"><button class="btn hi" id="sv">💾 Salvar</button><button class="btn" id="ld">📂 Carregar</button><button class="btn" id="nw">🆕 Novo experimento</button></div><p class="mut small" id="svm">O jogo fica salvo neste navegador.</p><h4>Histórico de experimentos terminados</h4>`+(runs.length?'<div class="runs">'+runs.map(r=>`<div class="run"><b>${r.t}</b> <small class="mut">semente ${r.seed} · ${r.pop} pessoas · ${Math.round(r.days/DPY)} anos</small><br><small>${Object.entries(r.sum||{}).map(([k,v])=>k+': <b>'+fmtSum(k,v)+'</b>').join(' · ')}</small></div>`).join('')+'</div>':'<p class="mut">Nenhum ainda.</p>');
  $('#sv').onclick=()=>{ const k=saveGame(); $('#svm').textContent=k>0?`Salvo (${k} KB).`:'Não deu para salvar (memória do navegador cheia ou bloqueada).'; };
  $('#ld').onclick=()=>{ if(!loadGame()) $('#svm').textContent='Nenhum jogo salvo encontrado.'; };
  $('#nw').onclick=()=>{ closeSheet(); showStart(); };
}

// ---------- pessoa ----------
function selectAgent(id,focus){ selId=id; selB=-1; editTraits=false; const a=S.agents[id]; if(focus&&a){ cam.follow=id; if(cam.z<16) cam.z=18; } openSheet('pessoa'); }
function selectBuilding(id){ selB=id; selId=-1; openSheet('predio'); }
function bar(v,c){ return `<span class="tb2"><i style="width:${Math.round(v*100)}%;background:${c||'#4fc3f7'}"></i></span>`; }
function pPerson(sh,full){
  const a=S.agents[selId]; if(!a){ closeSheet(); return; }
  if(full){
    sh.innerHTML=head(`<span class="av" style="background:${a.shirt}"><i style="background:${a.skin}"></i></span>${a.name}`)+`<div id="pDyn"></div>
     <div class="row act" id="pAct"></div>
     <h4>Personalidade <button class="mini" id="edT">${editTraits?'✔ pronto':'✏️ editar traços'}</button></h4><div id="pTraits" class="traits"></div>
     <div id="pInfo"></div><h4>Diário de vida</h4><div id="pLog" class="log"></div>`;
    $('#edT').onclick=()=>{ editTraits=!editTraits; pPerson(sh,true); };
    const ac=$('#pAct'); for(const [e,n,fn] of PERSON_ACTIONS){ const b=el('button',{class:'mini'},`${e} ${n}`); b.onclick=()=>{ fn(a); pPerson(sh,true); }; ac.appendChild(b); }
    const fb=el('button',{class:'mini hi'},cam.follow===a.id?'📍 Seguindo':'📍 Seguir câmera'); fb.onclick=()=>{ cam.follow=cam.follow===a.id?-1:a.id; if(cam.z<16) cam.z=18; pPerson(sh,true); }; ac.prepend(fb);
    const tr=$('#pTraits');
    for(const [k,n] of TRAITS){ const v=a.t[k];
      if(editTraits){ const r=el('label',{class:'trow'},`<span>${n}</span><input type="range" min="0" max="1" step="0.01" value="${v}">`); r.querySelector('input').oninput=e=>{ a.t[k]=+e.target.value; if(k==='int') a.iq=iqOf(a); computeArch(a); }; tr.appendChild(r); }
      else tr.appendChild(el('div',{class:'trow'},`<span>${n}</span>${bar(v,v>0.7?'#ffb74d':v<0.3?'#64b5f6':'#9e9e9e')}`)); }
    const fam=[]; const lk=(id,rel)=>{ const o=S.agents[id]; if(!o) return; fam.push(`<a data-id="${id}">${o.first}</a> <small class="mut">${rel}${o.alive?'':' ✝'}${o.gone?' (foi embora)':''}</small>`); };
    if(a.spouse>=0) lk(a.spouse,'cônjuge'); if(a.partner>=0) lk(a.partner,'namorado(a)'); a.parents.forEach(p=>lk(p,S.agents[p].sex==='M'?'pai':'mãe')); a.kids.forEach(k=>lk(k,S.agents[k].sex==='M'?'filho':'filha'));
    const rels=Object.entries(a.rel).map(([k,v])=>[S.agents[k],v]).filter(([o])=>o&&o.alive&&!famIds(a).includes(o.id)).sort((x,y)=>y[1]-x[1]);
    const fr=rels.slice(0,5).filter(r=>r[1]>0.2), en=rels.slice(-3).filter(r=>r[1]<-0.2).reverse();
    const bel=Object.keys(TOPICS).filter(tp=>a.beliefs[tp]!==undefined).map(tp=>`<div class="trow"><span>${TOPICS[tp].name}</span>${bar(a.beliefs[tp],a.beliefs[tp]>0.5?'#ef5350':'#42a5f5')}</div>`).join('');
    $('#pInfo').innerHTML=`<h4>Quem é</h4><p class="kv"><span>QI <b>${a.iq}</b></span><span>Escolaridade <b>${['Fundamental','Médio','Superior','Pós'][a.edu]}</b></span><span>Valoriza <b>${a.value}</b></span><span>Hobby <b>${a.hobby}</b></span><span>Religião <b>${a.relig}</b></span><span>Política <b>${a.pol<-0.33?'esquerda':a.pol>0.33?'direita':'centro'}</b></span><span>Jeito de falar <b>${({formal:'formal',girias:'cheio de gírias',curto:'monossilábico',filosofo:'filosófico',dramatico:'dramático',normal:'normal'})[a.style]}</b></span><span>Contrato <b>${a.contract}</b></span></p>
     <p class="chips">${a.quirks.map(q=>`<span class="q">${q}</span>`).join('')}</p>
     ${bel?'<h4>Crenças</h4>'+bel:''}
     <h4>Família</h4><p>${fam.join(' · ')||'<span class="mut">sem família</span>'}</p>
     <h4>Amigos</h4><p>${fr.map(([o,v])=>`<a data-id="${o.id}">${o.first}</a> <small class="mut">${Math.round(v*100)}</small>`).join(' · ')||'<span class="mut">nenhum amigo próximo</span>'}</p>
     ${en.length?'<h4>Desafetos</h4><p>'+en.map(([o,v])=>`<a data-id="${o.id}">${o.first}</a> <small class="mut">${Math.round(v*100)}</small>`).join(' · ')+'</p>':''}`;
    sh.querySelectorAll('[data-id]').forEach(s=>s.onclick=()=>selectAgent(+s.dataset.id,true));
  }
  const where = !a.alive? `✝ Morreu (${a.cause}) aos ${Math.floor(a.age)}` : a.gone? `🚣 ${a.goneWhy}` : a.st==='in'? `${a.act} — em ${S.bld[a.inB]?(S.bld[a.inB].n||BT[S.bld[a.inB].type].n):'?'}` : a.st==='walk'? `a caminho: ${a.act}` : a.act;
  $('#pDyn').innerHTML=`<p class="badges">${a.arch.map(k=>`<span class="badge" style="--c:${ARCH_BY[k].c}">${ARCH_BY[k].e} ${ARCH_BY[k].n}</span>`).join('')}${isProtag(a)?'<span class="badge" style="--c:#ffeb3b">★ protagonista</span>':''}${a.id===S.mayor?'<span class="badge" style="--c:#ce93d8">🎩 prefeito(a)</span>':''}${a.flags.cult?'<span class="badge" style="--c:#ab47bc">🕯️ seita</span>':''}${a.flags.zombie?'<span class="badge" style="--c:#76ff03">🧟 zumbi</span>':''}${a.jail>0?'<span class="badge" style="--c:#90a4ae">🚔 preso</span>':''}</p>
   <p class="kv"><span>${a.sex==='M'?'♂':'♀'} <b>${Math.floor(a.age)} anos</b></span><span>${a.job?'💼 <b>'+a.job.t+'</b> '+fmt(effSalary(a))+'/mês':a.age<18?'🎒 estudante':a.age>=65?'👴 aposentado(a)':S.survival?'🏝️ sobrevivente':'❌ desempregado(a)'}</span><span>${S.survival?'🍎 comida <b>'+a.food.toFixed(1)+'</b>':'💰 <b>'+fmt(a.money)+'</b>'}${a.debt>1?' · dívida '+fmt(a.debt):''}</span><span>${MOODS[Math.round(a.happy*6)]} feliz <b>${pct(a.happy)}</b></span><span>❤️ saúde <b>${pct(a.health)}</b></span><span>😰 estresse <b>${pct(a.stress)}</b></span><span>🤝 amigos <b>${a.friends||0}</b></span>${a.addict>0.1?`<span>🎲 vício <b>${pct(a.addict)}</b></span>`:''}</p>
   <div class="info">📍 ${where}${a.why&&a.alive?`<br><small class="mut">por quê: ${a.why}</small>`:''}${a.thought?`<br>💭 "${a.thought}"`:''}</div>`;
  const lg=$('#pLog'); const key=a.log.length+'_'+a.alive; if(lg.dataset.k!==key){ lg.dataset.k=key; lg.innerHTML=a.log.slice().reverse().map(l=>`<div><b>${dateStr(l.d-S.startDay).replace('Dia','d')}</b> ${l.t}</div>`).join('')||'<span class="mut">Nada ainda.</span>'; }
}
function pBuilding(sh,full){
  const b=S.bld[selB]; if(!b){ closeSheet(); return; } const d=BT[b.type]; const o=S.agents[b.owner];
  const inside=S.agents.filter(a=>a.alive&&!a.gone&&a.st==='in'&&a.inB===b.id);
  const res=S.agents.filter(a=>a.alive&&!a.gone&&a.home===b.id);
  sh.innerHTML=head(`${b.n||d.n}`)+`<p class="kv"><span>${b.hill?'⛰️ no morro':b.low?'🏖️ perto do mar':'🏙️ centro'}</span>${o?`<span>Dono(a): <a data-id="${o.id}">${o.name}</a></span>`:''}${b.jobs&&d.kind==='work'?`<span>Caixa <b>${fmt(b.cash)}</b></span>`:''}${b.closed?'<span>🚫 fechado</span>':''}${b.cap?`<span>Moradores <b>${res.length}/${b.cap}</b></span>`:''}${b.stock?`<span>Estoque <b>${Math.round(b.stock)}</b></span>`:''}</p>
   ${b.jobs?'<h4>Vagas</h4><div>'+b.jobs.map(j=>`<div class="pr sm">${j.ai?'🤖':'💼'} ${j.t} · ${fmt(j.sal)} — ${j.ai?'IA':j.w>=0?`<a data-id="${j.w}">${S.agents[j.w].name}</a>`:'<span class="mut">vaga aberta</span>'}</div>`).join('')+'</div>':''}
   <h4>Aqui dentro agora (${inside.length})</h4><p>${inside.slice(0,40).map(a=>`<a data-id="${a.id}">${a.first}</a>`).join(' · ')||'<span class="mut">ninguém</span>'}</p>
   ${res.length?'<h4>Moram aqui</h4><p>'+res.slice(0,40).map(a=>`<a data-id="${a.id}">${a.first}</a>`).join(' · ')+'</p>':''}`;
  sh.querySelectorAll('[data-id]').forEach(s=>s.onclick=()=>selectAgent(+s.dataset.id,true));
}

// ---------- relatório ----------
function showReport(manual){
  const m=$('#modal'); m.hidden=false;
  const st=S.stats; const L=alive();
  let rep=''; try{ rep=X.report?X.report():''; }catch(e){ rep='<p>Erro ao montar o relatório.</p>'; console.error(e); }
  m.innerHTML=`<div class="mbox wide"><button class="x" id="rx">✕</button><h2>${X.e} ${X.t}</h2><p class="mut">${S.ended?'Fim do experimento':'Resultado parcial'} · ${dateStr(S.day-S.startDay)} · semente ${S.seed}</p>
   <div class="rep">${rep}</div>
   <h4>A sociedade</h4><p class="kv"><span>Vivos <b>${L.length}</b></span><span>Nascimentos <b>${st.births}</b></span><span>Mortes <b>${st.deaths}</b></span><span>Casamentos <b>${st.marriages}</b></span><span>Divórcios <b>${st.divorces}</b></span><span>Crimes <b>${st.crimes}</b></span><span>Brigas <b>${st.fights}</b></span><span>Assassinatos <b>${st.murders}</b></span><span>Felicidade <b>${pct(avg(L,a=>a.happy))}</b></span>${S.survival?'':`<span>Gini <b>${gini(adults().map(a=>a.money-a.debt)).toFixed(2)}</b></span>`}</p>
   <h4>E os nossos protagonistas?</h4><ul>${S.protag.map(id=>{const a=S.agents[id]; if(!a) return ''; return `<li><b>${a.name}</b> (${S.protagLabel[id]||ARCH_BY[a.arch[0]].n}) — ${a.alive&&!a.gone?Math.floor(a.age)+' anos, '+(S.survival?'vivo(a)':fmt(a.money)):a.gone?a.goneWhy:'morreu: '+a.cause}</li>`;}).join('')}</ul>
   <div class="row"><button class="btn" id="rc">${S.ended?'▶ Continuar simulando':'▶ Voltar'}</button><button class="btn hi" id="r10">🔁 Rodar 10 cidades e comparar</button><button class="btn" id="rn">🆕 Novo experimento</button></div><div id="batch"></div></div>`;
  $('#rx').onclick=$('#rc').onclick=()=>{ m.hidden=true; if(S.ended){ S.ended=false; X={...X,years:0}; } };
  $('#rn').onclick=showStart; $('#r10').onclick=()=>batchUI($('#batch'));
}
async function batchUI(box){
  if(!box){ showReport(true); box=$('#batch'); }
  if(!X.years&&X.id!=='sandbox'){ }
  if(X.id==='sandbox'){ box.innerHTML='<p class="mut">A Cidade Livre não tem fim definido. Escolha um experimento com duração.</p>'; return; }
  const was=S.speed; S.paused=true;
  box.innerHTML='<p>Rodando 10 cidades com sementes diferentes... <b id="bp">0%</b></p>';
  const res=await runBatch(10,(i,n,f)=>{ const p=$('#bp'); if(p) p.textContent=Math.round((i+f)/n*100)+'%'; });
  S.paused=false; S.speed=was;
  const keys=Object.keys(res[0].sum);
  const col=k=>res.map(r=>r.sum[k]);
  box.innerHTML=`<h4>10 cidades, mesmas regras, pessoas diferentes</h4><div class="tw"><table class="tb"><tr><th>Cidade</th>${keys.map(k=>`<th>${k}</th>`).join('')}</tr>${res.map((r,i)=>`<tr><td>#${i+1}</td>${keys.map(k=>`<td>${fmtSum(k,r.sum[k])}</td>`).join('')}</tr>`).join('')}
   <tr class="avg"><td>Média</td>${keys.map(k=>{const v=col(k); return `<td>${fmtSum(k,v.reduce((a,b)=>a+b,0)/v.length)}</td>`;}).join('')}</tr><tr><td>Mín–máx</td>${keys.map(k=>{const v=col(k); return `<td>${fmtSum(k,Math.min(...v))} – ${fmtSum(k,Math.max(...v))}</td>`;}).join('')}</tr></table></div>`;
}

// ---------- laço ----------
function refreshUI(){ refreshTop(); renderPanel(false); }
let lastT=performance.now(), uiT=0, panT=0;
function loop(t){
  const dt=Math.min(0.1,(t-lastT)/1000); lastT=t;
  try{ simFrame(dt); draw(); }catch(e){ console.error(e); }
  uiT+=dt; panT+=dt;
  if(uiT>0.25){ uiT=0; if(S) refreshTop(); }
  if(panT>(S&&speedIsTurbo()?0.6:1)){ panT=0; if(S&&panel) try{ renderPanel(false); }catch(e){ console.error(e); } }
  requestAnimationFrame(loop);
}
function initUI(){
  resize();
  $('#speeds').innerHTML=SPEED_LABEL.map((l,i)=>`<button data-i="${i}" title="${['Pausar','Normal','Rápido','Muito rápido','Turbo: 1 dia por quadro','Ultra: 6 dias por quadro'][i]}">${l}</button>`).join('');
  document.querySelectorAll('#speeds button').forEach(b=>b.onclick=()=>setSpeed(+b.dataset.i));
  document.querySelectorAll('#bar button').forEach(b=>b.onclick=()=>{ if(!S) return; panel===b.dataset.p?closeSheet():openSheet(b.dataset.p); });
  $('#expName').onclick=()=>{ if(S) openSheet('exp'); };
  window.addEventListener('keydown',e=>{ if(e.target.tagName==='INPUT') return; if(e.key===' '){ setSpeed(S.speed===0?1:0); e.preventDefault(); } if(e.key>='0'&&e.key<='5') setSpeed(+e.key); if(e.key==='Escape'){ tool=null; closeSheet(); } });
  showStart();
  requestAnimationFrame(loop);
}
initUI();
