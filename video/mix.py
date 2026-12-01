# Mixa narração + música gerada + efeitos sincronizados com a simulação
import json, wave, numpy as np
SR=44100
TL=json.load(open('timeline.json')); L=TL['lines']; T=TL['total']; N=int(T*SR)+SR
rng=np.random.default_rng(3)
def load(f):
    with wave.open(f) as w:
        a=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).astype(np.float32)/32768
        if w.getnchannels()==2: a=a.reshape(-1,2).mean(1)
        if w.getframerate()!=SR: a=np.interp(np.arange(0,len(a)*SR/w.getframerate())*w.getframerate()/SR,np.arange(len(a)),a)
    return a
voice=np.zeros(N); speech=np.zeros(N)
for l in L:
    a=load(l['wav']); s=int(l['start']*SR); voice[s:s+len(a)]+=a; speech[s:s+len(a)]=1
voice/=max(1e-6,np.abs(voice).max()); voice*=0.9
# ---- música 124 bpm (lá menor)
bpm=124; beat=60/bpm; t=np.arange(N)/SR
mus=np.zeros(N)
def env(n,a=0.002,d=0.2):
    x=np.arange(n)/SR; return np.minimum(1,x/a)*np.exp(-x/d)
def add(sig,start,arr,g=1.0):
    s=int(start*SR); e=min(N,s+len(sig));
    if s<N: arr[s:e]+=sig[:e-s]*g
kick_n=int(0.35*SR); kx=np.arange(kick_n)/SR
kick=np.sin(2*np.pi*(45*kx+90*(1-np.exp(-kx*30))/30))*np.exp(-kx*9)
hat=rng.standard_normal(int(0.06*SR)); hat=np.diff(np.concatenate([[0],hat]))*env(len(hat),0.001,0.015)
prog=[57,53,48,55]  # A3 F3 C3 G3 (midi)
f=lambda m:440*2**((m-69)/12)
bars=int(T/(beat*4))+2
for b in range(bars):
    root=prog[(b//2)%4]
    for k in range(4):
        tb=(b*4+k)*beat
        intensity = 1.0 if tb>3 else 0.4
        if tb>T: break
        add(kick,tb,mus,0.9*intensity)
        add(hat,tb+beat/2,mus,0.25*intensity);
        if tb>20: add(hat,tb+beat/4,mus,0.12); add(hat,tb+3*beat/4,mus,0.12)
        # baixo (dente de serra suave)
        n=int(beat*0.9*SR); x=np.arange(n)/SR; fr=f(root-12)
        saw=sum(np.sin(2*np.pi*fr*h*x)/h for h in range(1,7))*env(n,0.005,0.25)
        add(saw,tb,mus,0.22*intensity)
        # arpejo
        for j,iv in enumerate([0,3,7,12]):
            if tb<8: continue
            n2=int(beat/4*0.95*SR); x2=np.arange(n2)/SR; fr2=f(root+12+iv)
            add(np.sin(2*np.pi*fr2*x2)*env(n2,0.002,0.08),tb+j*beat/4,mus,0.07)
# riser para o final e impacto na vitória
win=[l for l in L if l['cam']=='win'][0]['start']; rs=win-6
n=int(6*SR); x=np.arange(n)/SR; riser=rng.standard_normal(n)*(x/6)**2*0.25+np.sin(2*np.pi*(200+600*(x/6)**2)*x)*(x/6)**2*0.15
add(riser,rs,mus,1)
n=int(2.5*SR); x=np.arange(n)/SR; boom=np.sin(2*np.pi*40*x)*np.exp(-x*2.2)+rng.standard_normal(n)*np.exp(-x*6)*0.3
add(boom,win,mus,1.2)
mus[int(win*SR):int((win+0.15)*SR)]*=1
# whoosh do teletransporte
n=int(1.6*SR); x=np.arange(n)/SR; wn=rng.standard_normal(n); wn=np.convolve(wn,np.ones(20)/20,'same')*np.sin(np.pi*x/1.6)**2
add(wn*0.8,0.05,mus,1)
mus/=max(1e-6,np.abs(mus).max())
# ducking
duck=np.convolve(speech,np.ones(int(0.25*SR))/int(0.25*SR),'same')
mus*= (0.42-0.24*duck)
# ---- tiros sincronizados
ev=json.load(open('events.json'))
def v_of(e):
    for i in range(len(L)-1):
        a,b=L[i],L[i+1]
        if a['anchor']<=e<b['anchor']: return a['start']+(e-a['anchor'])/(b['anchor']-a['anchor'])*(b['start']-a['start'])
    return None
sfx=np.zeros(N); last=-1
n=int(0.18*SR); x=np.arange(n)/SR
shot=(rng.standard_normal(n)*np.exp(-x*38)+np.sin(2*np.pi*110*x)*np.exp(-x*25)*0.6)
for (et,typ,prot) in ev:
    vt=v_of(et)
    if vt is None: continue
    if vt-last<(0.03 if prot else 0.07) and not prot: continue
    last=vt; g=(0.35 if prot else 0.09)*(1 if typ==1 else 0.6)*(0.6+0.4*rng.random())
    add(shot,vt,sfx,g)
sfx=np.tanh(sfx*1.5)/1.5
out=voice*1.0+mus+sfx*(1-0.5*duck)
out/=max(1e-6,np.abs(out).max()); out*=0.92
pan=np.stack([out,out],1)
with wave.open('audio.wav','w') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((pan[:int(T*SR)]*32767).astype(np.int16).tobytes())
print('audio ok',round(T,1),'s')
