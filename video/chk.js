const { chromium } = require('playwright'); const {PROT}=require('./run.js');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage(); await p.goto('file://'+__dirname+'/render.html');
 console.log(JSON.stringify(await p.evaluate((prot)=>{ const W=BR.create(3,1000,prot); const A=W.agents; const D=BR.dayOf; const ol=30; const hist=[]; let lt=-1; let foodLow=null;
  while(W.alive>1&&W.t<400){ BR.step(W,0.25); const o=A[ol]; const sz=o.team&&W.teams[o.team]?W.teams[o.team].m.length:0; if(sz!==lt){ hist.push([D(W.t),sz]); lt=sz; } if(o.food<0.2&&!foodLow) foodLow=D(W.t); }
  const E=W.events; const ids=[0,1,2,3,ol];
  const pe=E.filter(e=>(e.type==='kill'&&(ids.includes(e.a)||ids.includes(e.by)))||(e.type==='betray'&&(ids.includes(e.a)||ids.includes(e.b)))||e.type==='crateopen').map(e=>[D(e.t),+e.t.toFixed(2),e.type,e.a!==undefined?A[e.a].name:'',e.by>=0?A[e.by].name:(e.b>=0?A[e.b].name:''),e.cause||'']);
  const last=E.filter(e=>e.type==='kill').slice(-5).map(e=>[+e.t.toFixed(2),A[e.a].name,A[e.a].age,e.cause,e.by>=0?A[e.by].name:'-']);
  const o=A[ol]; return {olivia:{age:o.age,place:o.place,aggr:o.aggr,fea:o.fea,int:o.int,emp:o.emp,loyal:o.loyal,kills:o.kills,hist:hist.slice(0,20),foodLow,heal:o.heal}, pe, last, starved:W.starved, fs:D(W.firstStarve), night:W.nightKills, deaths:1000, betr:E.filter(e=>e.cause==='traição').length, causes:['tiro','fome','zona','traição'].map(c=>[c,E.filter(e=>e.type==='kill'&&e.cause===c).length]), centroDeadD10:A.filter(a=>a.place==='Centro'&&!a.alive&&a.dieT<31.5).length, centro:A.filter(a=>a.place==='Centro').length, d1:E.filter(e=>e.type==='kill'&&e.t<3.15).length, d10:E.filter(e=>e.type==='kill'&&e.t<31.5).length, d30:E.filter(e=>e.type==='kill'&&e.t<94.5).length }; },PROT)));
 await b.close(); })();
