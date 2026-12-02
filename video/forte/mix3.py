# Mixagem: voz (ElevenLabs) + música gerada + efeitos sincronizados com as cenas
import json, subprocess, wave, numpy as np
SR=44100
D=json.load(open('lines.json')); T=D['total']; N=int(T*SR)
rng=np.random.default_rng(5)
raw=subprocess.run(['ffmpeg','-loglevel','error','-i','voz_adam.mp3','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
voice=np.frombuffer(raw,dtype=np.float32).copy(); voice=np.pad(voice,(0,max(0,N-len(voice))))[:N]
voice/=np.abs(voice).max()+1e-9
t=np.arange(N)/SR
def env(n,a=0.003,d=0.2): x=np.arange(n)/SR; return np.minimum(1,x/a)*np.exp(-x/d)
def add(sig,start,arr,g=1.0):
    s=int(start*SR)
    if s<0 or s>=N: return
    e=min(N,s+len(sig)); arr[s:e]+=sig[:e-s]*g
def noise(n): return rng.standard_normal(n)
def lp(x,k=8): return np.convolve(x,np.ones(k)/k,'same')
def sweep(f0,f1,dur): n=int(dur*SR); x=np.arange(n)/SR; f=f0+(f1-f0)*x/dur; return np.sin(2*np.pi*np.cumsum(f)/SR)
# ---- biblioteca de efeitos (gerados por código)
S={}
n=int(0.12*SR); S['pop']=sweep(500,1400,0.12)*env(n,0.002,0.04)
n=int(0.5*SR); S['stamp']=(np.sin(2*np.pi*55*np.arange(n)/SR)*env(n,0.002,0.18)+lp(noise(n),4)*env(n,0.001,0.05)*0.6)
n=int(2.0*SR); x=np.arange(n)/SR; S['riser']=(lp(noise(n),6)*(x/2)**2*0.6+sweep(300,1200,2.0)*(x/2)**2*0.3)
S['unlock']=np.concatenate([sweep(900,1800,0.08)*env(int(0.08*SR),0.001,0.05), sweep(1200,2400,0.25)*env(int(0.25*SR),0.002,0.12)])
n=int(0.45*SR); x=np.arange(n)/SR; S['whoosh']=lp(noise(n),14)*np.sin(np.pi*x/0.45)**2
n=int(2.5*SR); x=np.arange(n)/SR; S['plane']=(np.sin(2*np.pi*90*x)+0.5*np.sin(2*np.pi*181*x))*np.sin(np.pi*x/2.5)*0.35+lp(noise(n),30)*np.sin(np.pi*x/2.5)*0.3
n=int(0.25*SR); x=np.arange(n)/SR; S['shot']=noise(n)*np.exp(-x*35)+np.sin(2*np.pi*120*x)*np.exp(-x*22)*0.7
n=int(0.9*SR); x=np.arange(n)/SR; S['impact']=np.sin(2*np.pi*(40+60*np.exp(-x*10))*x)*np.exp(-x*4)+lp(noise(n),3)*np.exp(-x*9)*0.5
n=int(0.4*SR); x=np.arange(n)/SR; S['thud']=np.sin(2*np.pi*(60+40*np.exp(-x*20))*x)*np.exp(-x*9)+lp(noise(n),20)*np.exp(-x*12)*0.4
n=int(1.2*SR); x=np.arange(n)/SR; S['growl']=np.sin(2*np.pi*(70+20*np.sin(2*np.pi*7*x))*x)*np.sin(np.pi*x/1.2)*0.9*(1+0.5*np.sign(np.sin(2*np.pi*23*x)))*0.5
n=int(0.04*SR); S['tick']=sweep(2000,2600,0.04)*env(n,0.001,0.01)
n=int(1.6*SR); x=np.arange(n)/SR; S['brawl']=lp(noise(n),5)*(0.5+0.5*np.abs(np.sin(2*np.pi*6*x)))*np.sin(np.pi*x/1.6)
n=int(1.4*SR); x=np.arange(n)/SR; S['suspense']=(np.sin(2*np.pi*65*x)+np.sin(2*np.pi*69*x))*np.minimum(1,x/0.3)*np.exp(-x*1.2)*0.6
n=int(0.5*SR); S['boing']=sweep(180,700,0.5)*np.sin(2*np.pi*12*np.arange(n)/SR)*env(n,0.005,0.3)
n=int(1.2*SR); x=np.arange(n)/SR; S['ding']=(np.sin(2*np.pi*1320*x)+0.5*np.sin(2*np.pi*1980*x)+0.3*np.sin(2*np.pi*2640*x))*np.exp(-x*3)*0.5
n=int(0.7*SR); x=np.arange(n)/SR; S['zap']=sweep(1800,200,0.7)*np.exp(-x*3)+noise(n)*np.exp(-x*8)*0.3
n=int(1.4*SR); x=np.arange(n)/SR; S['run']=sum(np.exp(-((x-k*0.16)%0.16)*60)*lp(noise(n),6) for k in [0])*0.6
n=int(2.0*SR); x=np.arange(n)/SR; S['wind']=lp(noise(n),40)*np.sin(np.pi*x/2.0)*1.5
n=int(2.5*SR); x=np.arange(n)/SR; S['cheer']=lp(noise(n),3)*np.minimum(1,x/0.2)*np.exp(-x*0.9)*0.8+sweep(600,1200,2.5)*np.exp(-x*1.5)*0.15
n=int(0.3*SR); x=np.arange(n)/SR; S['swipe']=lp(noise(n),8)*np.sin(np.pi*x/0.3)**2*0.8
for k in S: S[k]=S[k]/(np.abs(S[k]).max()+1e-9)
GAIN={'pop':0.18,'stamp':0.55,'riser':0.4,'unlock':0.45,'whoosh':0.35,'plane':0.45,'shot':0.5,'impact':0.7,'thud':0.6,'growl':0.6,'tick':0.12,'brawl':0.45,'suspense':0.5,'boing':0.45,'ding':0.45,'zap':0.5,'run':0.3,'wind':0.4,'cheer':0.55,'swipe':0.25}

n=int(2.2*SR); x=np.arange(n)/SR; S['thunder']=lp(noise(n),3)*np.exp(-x*1.6)+np.sin(2*np.pi*38*x)*np.exp(-x*1.2)*0.8
n=int(1.6*SR); x=np.arange(n)/SR; S['powerup']=sweep(150,1300,1.6)*np.minimum(1,x/0.1)*np.exp(-np.maximum(0,x-1.2)*8)*0.8+lp(noise(n),10)*(x/1.6)*0.3
n=int(0.9*SR); x=np.arange(n)/SR; S['screech']=np.sin(2*np.pi*(1400+300*np.sin(2*np.pi*30*x))*x)*np.exp(-x*2.5)*0.6+lp(noise(n),2)*np.exp(-x*3)*0.3
n=int(1.5*SR); x=np.arange(n)/SR; S['whisper']=(noise(n)-lp(noise(n),6))*(0.5+0.5*np.sin(2*np.pi*5*x))*np.sin(np.pi*x/1.5)
n=int(2.4*SR); x=np.arange(n)/SR; S['heartbeat']=sum(np.sin(2*np.pi*55*np.maximum(0,x-t0))*np.exp(-np.maximum(0,x-t0)*18)*(x>=t0) for t0 in [0,0.28,0.9,1.18,1.8,2.08])
for k2 in ['thunder','powerup','screech','whisper','heartbeat']: S[k2]=S[k2]/(np.abs(S[k2]).max()+1e-9)
GAIN.update({'thunder':0.75,'powerup':0.5,'screech':0.45,'whisper':0.35,'heartbeat':0.7})
fx=np.zeros(N)
ev=json.load(open('sfx.json')); ev.sort(); last={}
for (tt,typ,v) in ev:
    if typ not in S: continue
    if tt-last.get(typ,-9)<(0.06 if typ in('pop','tick','shot') else 0.2): continue
    last[typ]=tt; add(S[typ]*(0.85+0.3*rng.random()),tt,fx,GAIN[typ]*v)
fx=np.tanh(fx*1.4)/1.4
# ---- música (lá menor, 118 bpm)
mus=np.zeros(N); beat=60/118; f=lambda m:440*2**((m-69)/12)
kx=np.arange(int(0.35*SR))/SR; kick=np.sin(2*np.pi*(45*kx+90*(1-np.exp(-kx*30))/30))*np.exp(-kx*9)
hat=np.diff(np.concatenate([[0],noise(int(0.05*SR))]))*env(int(0.05*SR),0.001,0.012)
prog=[57,53,48,55]
for b in range(int(T/(beat*4))+1):
    root=prog[(b//2)%4]
    for k in range(4):
        tb=(b*4+k)*beat
        if tb>T: break
        inten=0.5 if tb<16.9 else 1
        add(kick,tb,mus,0.8*inten); add(hat,tb+beat/2,mus,0.22*inten)
        n=int(beat*0.9*SR); x=np.arange(n)/SR; saw=sum(np.sin(2*np.pi*f(root-12)*h*x)/h for h in range(1,6))*env(n,0.005,0.22); add(saw,tb,mus,0.2*inten)
        if tb>6:
            for j,iv in enumerate([0,3,7,12]):
                n2=int(beat/4*0.9*SR); x2=np.arange(n2)/SR; add(np.sin(2*np.pi*f(root+12+iv)*x2)*env(n2,0.002,0.07),tb+j*beat/4,mus,0.06)
mus/=np.abs(mus).max()+1e-9
# abaixa a música quando a voz fala
lvl=np.abs(voice); k=int(0.3*SR); duck=np.convolve((lvl>0.04).astype(float),np.ones(k)/k,'same')
mus*=(0.28-0.17*duck)
L4=D['lines'][4]; w=[x for x in L4['words'] if x[0].lower().startswith('pessoa')][0][1]; t5=D['lines'][6]['s']
envm=np.ones(N); a_=int(w*SR); b_=int(t5*SR); envm[a_:b_]=0.18; envm=np.convolve(envm,np.ones(int(0.6*SR))/int(0.6*SR),'same'); mus*=envm
out=voice*1.0+mus+fx*(1-0.35*duck)
out/=np.abs(out).max()+1e-9; out*=0.93
with wave.open('audio.wav','w') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); st=np.stack([out,out],1); w.writeframes((st*32767).astype(np.int16).tobytes())
print('audio ok', round(T,1),'s; efeitos:',len(ev))
