# Roteiro: legenda (tela), fala (TTS), âncora (tempo da simulação), câmera
L=[
 ("Eu joguei 1.000 pessoas num Battle Royale de 100 dias. Só uma sai viva.","Eu joguei mil pessoas num Battle Royale de cem dias. Só uma sai viva.",0,"over"),
 ("Vou seguir quatro: Juliana, enfermeira. Marcos, ex-militar. Valdir, 15, gamer. E dona Neide, 72.","Vou seguir quatro: Juliana, enfermeira, Marcos, ex-militar, Valdir, quinze, gamer, e dona Neide, setenta e dois.",5,"cards"),
 ("Dia 1. Corajosos caem no centro, onde estão as armas. Medrosos, nas bordas.","Dia um. Corajosos caem no centro, onde estão as armas. Medrosos, nas bordas.",16,"poi:Centro"),
 ("Dia 10: o Marcos, ex-militar, é eliminado no centro.","Dia dez. O Marcos, ex-militar, é eliminado no centro.",27.5,"agent:1"),
 ("Dia 14: a Juliana cai também.","Dia catorze. A Juliana cai também.",39.5,"agent:0"),
 ("Mas o pior inimigo é outro: a fome. 241 pessoas vão morrer de fome.","Mas o pior inimigo é outro. A fome. Duzentas e quarenta e uma pessoas vão morrer de fome.",44,"over"),
 ("A cada 8 dias, cai uma caixa do céu. E cada caixa vira uma guerra.","A cada oito dias, cai uma caixa do céu. E cada caixa vira uma guerra.",59.3,"crate"),
 ("As pessoas formam grupos. O da Olívia, de 68 anos, chega a 53.","As pessoas formam grupos. O da Olívia, de sessenta e oito anos, chega a cinquenta e três.",62,"agent:30"),
 ("Dia 72: a zona aperta. E só um pode vencer.","Dia setenta e dois. A zona aperta. E só um pode vencer.",225,"zone"),
 ("O Valdir, o gamer, sobrevive a uma traição e chega ao top 16.","O Valdir, o gamer, sobrevive a uma traição, e chega ao top dezesseis.",256.5,"agent:2"),
 ("Dia 86: a Fernanda, do próprio grupo, trai a Olívia. E perde.","Dia oitenta e seis. A Fernanda, do próprio grupo, trai a Olívia. E perde.",266.5,"agent:30"),
 ("Dia 96: a dona Neide, 72 anos, leva um junto com ela. Top 3.","Dia noventa e seis. A dona Neide, setenta e dois anos, leva um junto com ela. Top três.",299.6,"agent:3"),
 ("Sobram dois: Olívia e Ronaldo.","Sobram dois. Olívia e Ronaldo.",303,"zone"),
 ("Dia 100: o Ronaldo corre atrás da última caixa. Fora da zona.","Dia cem. O Ronaldo corre atrás da última caixa. Fora da zona.",310.8,"agent:107"),
 ("A Olívia, de 68 anos, vence.","A Olívia, de sessenta e oito anos, vence.",312.1,"win"),
 ("Rodei 24 partidas: a fome matou 1 em cada 5. E nenhum dos mais agressivos chegou ao top 100.","Rodei vinte e quatro partidas. A fome matou uma em cada cinco pessoas. E nenhum dos mais agressivos chegou ao top cem.",312.5,"stats"),
 ("E você? Duraria quantos dias?","E você? Duraria quantos dias?",313,"outro"),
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
