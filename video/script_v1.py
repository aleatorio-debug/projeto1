# Roteiro: legenda (tela), fala (TTS), âncora (tempo da simulação), câmera
L=[
 ("Eu teletransportei 1.000 pessoas para um Battle Royale. Só uma pode sair viva.","Eu teletransportei mil pessoas para um Battle Royale. Só uma pode sair viva.",0,"over"),
 ("Vou seguir quatro: Juliana, enfermeira. Marcos, ex-militar. Valdir, 15, gamer. E dona Neide, 72.","Vou seguir quatro: Juliana, enfermeira, Marcos, ex-militar, Valdir, quinze, gamer, e dona Neide, setenta e dois.",5,"cards"),
 ("Corajosos caem no centro, onde estão as armas. Medrosos, nas bordas.","Corajosos caem no centro, onde estão as armas. Medrosos, nas bordas.",16,"poi:Centro"),
 ("Em 36 segundos, o Marcos, ex-militar, é eliminado. Sem derrubar ninguém.","Em trinta e seis segundos, o Marcos, ex-militar, é eliminado. Sem derrubar ninguém.",33,"agent:1"),
 ("No primeiro minuto, 407 pessoas já caíram.","No primeiro minuto, quatrocentas e sete pessoas já caíram.",38,"over"),
 ("E aí, algo que eu não programei: as pessoas formam grupos.","E aí, algo que eu não programei. As pessoas formam grupos.",45,"teams"),
 ("O grupo da Juliana chega a 56 pessoas. Ela vira a curandeira.","O grupo da Juliana chega a cinquenta e seis pessoas. Ela vira a curandeira.",60,"agent:0"),
 ("Aí a zona fecha. E só um pode vencer.","Aí a zona fecha. E só um pode vencer.",225,"zone"),
 ("A Renata, do próprio grupo, tenta trair a Juliana. E perde.","A Renata, do próprio grupo, tenta trair a Juliana. E perde.",246.5,"agent:0"),
 ("No total, 301 pessoas morreram em traições.","No total, trezentas e uma pessoas morreram em traições.",252,"zone"),
 ("O Valdir, o gamer, para no top 152.","O Valdir, o gamer, para no top cento e cinquenta e dois.",269.5,"agent:2"),
 ("Restam 50. Depois 10.","Restam cinquenta. Depois dez.",298,"zone"),
 ("Top 3: Juliana, Sophia e a dona Neide, de 72 anos.","Top três: Juliana, Sophia, e a dona Neide, de setenta e dois anos.",313.3,"agent:3"),
 ("A zona leva a dona Neide. Depois a Sophia.","A zona leva a dona Neide. Depois a Sophia.",313.55,"zone"),
 ("A Juliana vence. Com uma única eliminação: em legítima defesa.","A Juliana vence. Com uma única eliminação, em legítima defesa.",314.1,"win"),
 ("Rodei 24 partidas: quase nenhum dos mais agressivos chegou ao top 100.","Rodei vinte e quatro partidas. Quase nenhum dos mais agressivos chegou ao top cem.",314.5,"stats"),
 ("E você? Cairia no centro ou na borda?","E você? Cairia no centro, ou na borda?",315,"outro"),
]
import subprocess, json, wave
out=[]; t=0.6
for i,(cap,sp,anc,cam) in enumerate(L):
    f=f"tts/l{i:02d}.wav"
    subprocess.run(["python3","-m","piper","-m","/tmp/tts/pt-br-edresson-low.onnx","--length-scale","0.86","--sentence-silence","0.12","-f",f],input=sp.encode(),check=True,capture_output=True)
    f2=f.replace('.wav','f.wav'); subprocess.run(["ffmpeg","-y","-loglevel","error","-i",f,"-filter:a","atempo=1.28","-ar","44100",f2],check=True); f=f2
    with wave.open(f) as w: d=w.getnframes()/w.getframerate()
    out.append({"i":i,"cap":cap,"anchor":anc,"cam":cam,"start":round(t,3),"dur":round(d,3),"wav":f})
    t+=d+0.14
total=t+1.3
json.dump({"lines":out,"total":round(total,2)},open("timeline.json","w"),ensure_ascii=False,indent=1)
print("total",round(total,1),"s")
