const { chromium } = require('playwright'); const fs=require('fs'); const {spawn}=require('child_process');
const {PROT}=require('./run.js');
const TL=JSON.parse(fs.readFileSync('timeline.json','utf8'));
const mode=process.argv[2]||'stills'; const FPS=30;
(async()=>{ const b=await chromium.launch({args:['--allow-file-access-from-files']}); const p=await b.newPage({viewport:{width:1080,height:1920}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+__dirname+'/render.html'); await p.evaluate(async()=>{ await document.fonts.load('40px Bungee'); await document.fonts.load('900 40px Nunito'); });
  await p.evaluate(([tl,prot])=>setup(tl,3,prot),[TL,PROT]);
  const grab=()=>p.evaluate(()=>document.getElementById('c').toDataURL('image/jpeg',0.9).split(',')[1]);
  if(mode==='stills'){ const ts=(process.argv[3]||'2,7,12,17,22,30,40,50,56,60').split(',').map(Number); let f=0;
    for(let i=0;f<=Math.round(ts[ts.length-1]*FPS);f++){ const vt=f/FPS; await p.evaluate(vt=>frame(vt),vt); if(ts.includes(Math.round(vt*100)/100)&&Math.abs(vt*FPS-Math.round(vt*FPS))<1e-6&&ts.some(t=>Math.abs(t-vt)<1/FPS/2)){ fs.writeFileSync(`st_${vt.toFixed(0)}.jpg`,Buffer.from(await grab(),'base64')); } }
  } else {
    const N=Math.ceil(TL.total*FPS); const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',String(FPS),'-c:v','mjpeg','-i','-','-c:v','libx264','-pix_fmt','yuv420p','-preset','medium','-crf','20','video_silent.mp4']);
    for(let f=0;f<N;f++){ await p.evaluate(vt=>frame(vt),f/FPS); const buf=Buffer.from(await grab(),'base64'); if(!ff.stdin.write(buf)) await new Promise(r=>ff.stdin.once('drain',r)); if(f%300===0) console.log('frame',f,'/',N); }
    ff.stdin.end(); await new Promise(r=>ff.on('close',r));
  }
  // eventos para o som
  const ev=await p.evaluate(()=>W.events.filter(e=>e.type==='shot'||e.type==='kill').map(e=>[+e.t.toFixed(2),e.type==='shot'?1:2,[0,1,2,3,30,107].includes(e.a)||[0,1,2,3,30,107].includes(e.by)?1:0]));
  fs.writeFileSync('events.json',JSON.stringify(ev));
  console.log('ERRS',JSON.stringify(errs)); await b.close(); })();
