require('./br_sim.js');
const PROT=[{name:'Juliana',sex:'F',age:34,emp:0.95,aggr:0.1,fea:0.75,loyal:0.9,skill:0.2,int:0.6,shirt:'#ffffff'},
 {name:'Marcos',sex:'M',age:45,aggr:0.85,fea:0.15,skill:0.85,int:0.6,loyal:0.4,emp:0.3,shirt:'#2e7d32'},
 {name:'Valdir',sex:'M',age:15,skill:0.9,int:0.85,aggr:0.45,fea:0.35,loyal:0.5,emp:0.5,shirt:'#ff4081'},
 {name:'Neide',sex:'F',age:72,fea:0.85,aggr:0.05,emp:0.7,skill:0.1,int:0.5,loyal:0.8,shirt:'#ffeb3b'}];
module.exports.PROT=PROT;
function run(seed){ const W=BR.create(seed,1000,PROT); let s=0; while(W.alive>1&&W.t<400){ BR.step(W,0.25); s++; }
  const A=W.agents; const win=A.find(a=>a.alive); const rank=a=>a.alive?1:W.agents.filter(b=>b.dieT>a.dieT||b.alive).length+1;
  const grp={agressivos:A.filter(a=>a.aggr>0.65),medrosos:A.filter(a=>a.fea>0.65),idosos:A.filter(a=>a.age>60)};
  const top100={}; for(const k in grp) top100[k]=(grp[k].filter(a=>rank(a)<=100).length/grp[k].length);
  return {seed,end:W.t,win:win&&{id:win.id,name:win.name,age:win.age,aggr:+win.aggr.toFixed(2),fea:+win.fea.toFixed(2),kills:win.kills,team:win.team},first:W.firstMinDeaths,big:W.bigTeam,bigT:Math.round(W.bigTeamT),
    prot:PROT.map((p,i)=>({n:p.name,rank:rank(A[i]),t:Math.round(A[i].dieT),c:A[i].cause,k:A[i].kills})),top100,betrays:W.events.filter(e=>e.type==='betray').length,zoneDeaths:W.events.filter(e=>e.cause==='zona').length};
}
module.exports.run=run;
if(require.main===module){ const n=+process.argv[2]||12; for(let s=1;s<=n;s++){ const r=run(s); console.log(JSON.stringify(r)); } }
