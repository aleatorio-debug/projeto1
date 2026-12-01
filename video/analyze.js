const { chromium } = require('playwright'); const {PROT}=require('./run.js');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage();
  await p.goto('file://'+__dirname+'/render.html');
  const out=await p.evaluate((prot)=>{ const res=[];
    for(let seed=1;seed<=24;seed++){ const W=BR.create(seed,1000,prot); const marks={}; let jt=[];
      while(W.alive>1&&W.t<400){ const before=W.alive; BR.step(W,0.25); for(const n of [500,100,50,10,2]) if(before>n&&W.alive<=n&&!marks[n]) marks[n]=W.t; }
      const A=W.agents; const rank=a=>a.alive?1:A.filter(b=>b.dieT>a.dieT||b.alive).length+1;
      const G={ag:A.filter(a=>a.aggr>0.65),me:A.filter(a=>a.fea>0.65),id:A.filter(a=>a.age>60)}; const top={}; for(const k in G) top[k]=G[k].filter(a=>rank(a)<=100).length/G[k].length;
      const E=W.events; const win=A.find(a=>a.alive);
      const pe=E.filter(e=>(e.type==='kill'&&([0,1,2,3].includes(e.a)||[0,1,2,3].includes(e.by)))||(e.type==='betray'&&([0,1,2,3].includes(e.a)||[0,1,2,3].includes(e.b)))).map(e=>[+e.t.toFixed(1),e.type,A[e.a].name,e.by>=0?A[e.by].name:(e.b>=0?A[e.b].name:'-'),e.cause||'']);
      const last=E.filter(e=>e.type==='kill').slice(-3).map(e=>[+e.t.toFixed(2),A[e.a].name,e.cause,e.by>=0?A[e.by].name:'-']);
      res.push({seed,win:win?[win.id,win.name,win.kills,+win.aggr.toFixed(2),+win.fea.toFixed(2),win.age]:null,starved:W.starved,fs:BR.dayOf(W.firstStarve),night:W.nightKills,crates:W.crates.map(c=>c.by!==undefined?A[c.by].name+(c.by<4?'*':''):'-'),days:Object.fromEntries(Object.entries(marks).map(([k,v])=>[k,BR.dayOf(v)])),marks,first60:E.filter(e=>e.type==='kill'&&e.t<=60).length,betrK:E.filter(e=>e.cause==='traição').length,top,prot:[0,1,2,3].map(i=>[A[i].name,rank(A[i]),A[i].kills,A[i].alive?'viva':BR.dayOf(A[i].dieT),A[i].cause,A[i].place]),pe:seed<=24?pe:null,last}); }
    return res; },PROT);
  for(const r of out) console.log(JSON.stringify({seed:r.seed,win:r.win,prot:r.prot,starved:r.starved,fs:r.fs,night:r.night,betrK:r.betrK,days:r.days}));
  require('fs').writeFileSync('analysis.json',JSON.stringify(out));
  await b.close(); })();
