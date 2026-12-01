const { chromium } = require('playwright'); const {PROT}=require('./run.js');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage(); await p.goto('file://'+__dirname+'/render.html');
 console.log(JSON.stringify(await p.evaluate((prot)=>{ const W=BR.create(1,1000,prot); const A=W.agents; const out=[]; let last=-1;
  while(W.alive>1&&W.t<400){ BR.step(W,0.25); const j=A[0]; const sz=j.team&&W.teams[j.team]?W.teams[j.team].m.length:0; if(sz!==last){ out.push([W.t,j.team,sz]); last=sz; } }
  return {hist:out.slice(0,25), heal:A[0].heal.toFixed(2), kills:A[0].kills, neide:[A[3].team, A[3].dieT], valdirPlace:A[2].place, marcosPlace:A[1].place}; },PROT)));
 await b.close(); })();
