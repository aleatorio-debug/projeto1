const { chromium } = require('playwright'); const fs=require('fs'); const {spawn}=require('child_process');
const {PROT}=require('./run.js'); const D=JSON.parse(fs.readFileSync('lines2.json','utf8'));
const mode=process.argv[2]||'stills'; const FPS=30;
(async()=>{ const b=await chromium.launch({args:['--allow-file-access-from-files']}); const p=await b.newPage({viewport:{width:1080,height:1920}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message+' '+(e.stack||'').split('\n')[1]));
  await p.goto('file://'+__dirname+'/render2.html'); await p.evaluate(async()=>{ await document.fonts.load('40px Bungee'); await document.fonts.load('900 40px Nunito'); });
  await p.evaluate(([d,prot])=>setup(d,3,prot),[D,PROT]);
  const grab=()=>p.evaluate(()=>document.getElementById('c').toDataURL('image/jpeg',0.9).split(',')[1]);
  const N=Math.ceil(D.total*FPS);
  if(mode==='stills'){ const ts=process.argv[3].split(',').map(Number); const last=Math.max(...ts);
    for(let f=0;f<=Math.round(last*FPS);f++){ const vt=f/FPS; await p.evaluate(vt=>frame(vt),vt); const hit=ts.find(t=>Math.abs(t-vt)<0.5/FPS); if(hit!==undefined) fs.writeFileSync(`s2_${String(hit).replace('.','_')}.jpg`,Buffer.from(await grab(),'base64')); if(errs.length) break; }
  } else {
    const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',String(FPS),'-c:v','mjpeg','-i','-','-c:v','libx264','-pix_fmt','yuv420p','-preset','medium','-crf','20','video2_silent.mp4']);
    for(let f=0;f<N;f++){ await p.evaluate(vt=>frame(vt),f/FPS); const buf=Buffer.from(await grab(),'base64'); if(!ff.stdin.write(buf)) await new Promise(r=>ff.stdin.once('drain',r)); if(f%600===0) console.log('frame',f,'/',N); if(errs.length) break; }
    ff.stdin.end(); await new Promise(r=>ff.on('close',r));
    fs.writeFileSync('sfx2.json',JSON.stringify(await p.evaluate(()=>SFX)));
  }
  console.log('ERRS',JSON.stringify(errs.slice(0,5))); await b.close(); })();
