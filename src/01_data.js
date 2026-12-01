'use strict';
// ===================== DADOS =====================
const NOMES_M = ['Miguel','Arthur','Gael','Heitor','Theo','Davi','Gabriel','Bernardo','Samuel','João','Pedro','Lucas','Mateus','Rafael','Gustavo','Felipe','Bruno','Thiago','Diego','Rodrigo','Marcos','Paulo','Carlos','José','Antônio','Francisco','Luiz','Fernando','Ricardo','Eduardo','Leonardo','Vinícius','Caio','Enzo','Murilo','Otávio','Valdir','Jonas','Júlio','Thomaz','Wesley','Cleiton','Edson','Raimundo','Sebastião','Severino','Joaquim','Benedito','Anderson','Alex','Renato','Sérgio','Márcio','Fábio','Daniel','André','Igor','Kauã','Ryan','Nicolas','Henrique','Lorenzo','Bento','Ícaro','Ulisses','Valter','Wagner','Hélio','Ronaldo','Juvenal','Geraldo','Otacílio','Cícero','Damião','Everton','Jefferson','Robson','Washington','Zé Carlos','Tião'];
const NOMES_F = ['Helena','Alice','Laura','Maria','Valentina','Heloísa','Sophia','Isabela','Manuela','Júlia','Juliana','Larissa','Letícia','Olívia','Francisca','Elisa','Ana','Beatriz','Camila','Fernanda','Patrícia','Aline','Bruna','Carla','Daniela','Gabriela','Luana','Mariana','Natália','Priscila','Renata','Sandra','Tatiane','Vanessa','Raimunda','Josefa','Antônia','Conceição','Aparecida','Rosa','Lúcia','Marta','Tereza','Vera','Cláudia','Regina','Sônia','Elaine','Kelly','Jéssica','Yasmin','Lívia','Cecília','Lorena','Eloá','Maitê','Agatha','Clara','Pietra','Rebeca','Débora','Raquel','Simone','Silvana','Dona Neide','Edileuza','Marlene','Ivone','Zuleide','Benedita','Glória','Inês','Irene','Joana','Kátia','Luciana','Michele','Paloma','Quitéria','Sabrina'];
const SOBRENOMES = ['Silva','Santos','Oliveira','Souza','Rodrigues','Ferreira','Alves','Pereira','Lima','Gomes','Costa','Ribeiro','Martins','Carvalho','Almeida','Lopes','Soares','Fernandes','Vieira','Barbosa','Rocha','Dias','Nascimento','Andrade','Moreira','Nunes','Marques','Machado','Mendes','Freitas','Cardoso','Ramos','Gonçalves','Santana','Teixeira','Cavalcante','Melo','Araújo','Batista','Campos','Monteiro','Pinto','Correia','Moura','Castro','Brito','Farias','Bezerra','Pires','Queiroz','Siqueira','Prado','Tavares','Xavier','Medeiros','Peixoto','Fonseca','Bragança','Guimarães','Duarte'];

// 22 traços: cada pessoa tem uma combinação única
const TRAITS = [
  ['int','Inteligência'],['hon','Honestidade'],['gre','Ganância'],['ske','Ceticismo'],['fea','Medo'],
  ['ext','Extroversão'],['agr','Gentileza'],['emp','Empatia'],['amb','Ambição'],['imp','Impulsividade'],
  ['risk','Gosto por risco'],['faith','Fé'],['lazy','Preguiça'],['char','Carisma'],['gull','Credulidade'],
  ['aggr','Agressividade'],['cur','Curiosidade'],['pat','Paciência'],['crea','Criatividade'],['humor','Humor'],
  ['romance','Romantismo'],['loyal','Lealdade']
];
const TK = TRAITS.map(t=>t[0]);

// Arquétipos (calculados a partir dos traços; cada um tem 2 principais)
const ARCH = [
  {id:'genio',n:'Gênio',e:'🧠',c:'#7cc4ff',s:t=>(t.int-0.78)*5},
  {id:'intelectual',n:'Intelectual',e:'🤓',c:'#9fb4ff',s:t=>(t.int+t.cur)/2-0.62},
  {id:'cetico',n:'Cético',e:'🕵️',c:'#b0b0b0',s:t=>t.ske-0.62},
  {id:'medroso',n:'Medroso',e:'😱',c:'#c9a0ff',s:t=>t.fea-0.62},
  {id:'devoto',n:'Devoto',e:'🙏',c:'#ffe08a',s:t=>t.faith-0.66},
  {id:'ganancioso',n:'Ganancioso',e:'💰',c:'#ffd23f',s:t=>t.gre-0.62},
  {id:'altruista',n:'Altruísta',e:'🤝',c:'#7fffb0',s:t=>(t.emp+t.agr)/2-0.64},
  {id:'apostador',n:'Apostador',e:'🎲',c:'#ff6b6b',s:t=>(t.risk+t.imp)/2-0.6},
  {id:'preguicoso',n:'Preguiçoso',e:'😴',c:'#a3a380',s:t=>t.lazy-0.64},
  {id:'workaholic',n:'Workaholic',e:'💼',c:'#4fd1c5',s:t=>(t.amb+(1-t.lazy))/2-0.66},
  {id:'lider',n:'Líder nato',e:'👑',c:'#ffb347',s:t=>(t.char+t.amb)/2-0.64},
  {id:'fofoqueiro',n:'Fofoqueiro',e:'🗣️',c:'#ff9ff3',s:t=>(t.ext+t.gull+(1-t.hon))/3-0.58},
  {id:'influenciavel',n:'Maria-vai-com-as-outras',e:'🐑',c:'#f8f8f8',s:t=>t.gull-0.64},
  {id:'conspiracionista',n:'Conspiracionista',e:'🛸',c:'#9dff6b',s:t=>(t.gull+t.ske)/2-0.6},
  {id:'manipulador',n:'Manipulador',e:'😈',c:'#ff3d7f',s:t=>((1-t.hon)+t.char+(1-t.emp))/3-0.62},
  {id:'malandro',n:'Malandro',e:'🦊',c:'#ff8c42',s:t=>((1-t.hon)+t.int+t.humor)/3-0.6},
  {id:'honesto',n:'Honesto até o osso',e:'😇',c:'#e0f7ff',s:t=>t.hon-0.7},
  {id:'esquentado',n:'Esquentado',e:'💥',c:'#ff4d4d',s:t=>t.aggr-0.62},
  {id:'pacifista',n:'Pacifista',e:'🕊️',c:'#d6f5ff',s:t=>((1-t.aggr)+t.agr)/2-0.68},
  {id:'festeiro',n:'Festeiro',e:'🎉',c:'#ff70d4',s:t=>(t.ext+t.imp+t.humor)/3-0.62},
  {id:'planejador',n:'Planejador',e:'📋',c:'#8fe3cf',s:t=>(t.pat+(1-t.imp))/2-0.66},
  {id:'impulsivo',n:'Impulsivo',e:'⚡',c:'#fff36b',s:t=>t.imp-0.66},
  {id:'artista',n:'Artista',e:'🎨',c:'#ff9a76',s:t=>t.crea-0.66},
  {id:'empreendedor',n:'Empreendedor',e:'🚀',c:'#00e0a0',s:t=>(t.amb+t.crea+t.risk)/3-0.6},
  {id:'calculista',n:'Frio e calculista',e:'🧊',c:'#a0e9ff',s:t=>(t.int+(1-t.emp))/2-0.64},
  {id:'romantico',n:'Romântico',e:'💘',c:'#ff85a2',s:t=>t.romance-0.7},
  {id:'solitario',n:'Lobo solitário',e:'🐺',c:'#8a8fa8',s:t=>(1-t.ext)-0.68},
  {id:'palhaco',n:'Palhaço da turma',e:'🤡',c:'#ffcf5c',s:t=>(t.humor+t.ext)/2-0.66},
  {id:'mentiroso',n:'Mentiroso compulsivo',e:'🤥',c:'#d35400',s:t=>(1-t.hon)-0.75},
  {id:'leal',n:'Leal',e:'🛡️',c:'#6fa8dc',s:t=>t.loyal-0.72},
  {id:'curioso',n:'Curioso',e:'🔭',c:'#b4f8c8',s:t=>t.cur-0.7},
  {id:'teimoso',n:'Cabeça-dura',e:'🐂',c:'#c49a6c',s:t=>(t.ske+(1-t.gull)+(1-t.agr))/3-0.62},
  {id:'comum',n:'Pessoa comum',e:'🙂',c:'#cccccc',s:t=>0.02},
];
const ARCH_BY = Object.fromEntries(ARCH.map(a=>[a.id,a]));

// Manias / particularidades (efeitos: d = ajuste de traço, f = bandeira usada pela simulação)
const QUIRKS = [
  {n:'Acredita em tudo do grupo da família',d:{gull:.2}},{n:'Nunca confia em banco',f:'semBanco'},
  {n:'Coleciona tampinhas',d:{}},{n:'Tem medo do mar',d:{fea:.1},f:'medoMar'},{n:'Hipocondríaco',d:{fea:.15}},
  {n:'Viciado em café',d:{imp:.05}},{n:'Fala com as plantas',d:{crea:.1}},{n:'Ex-presidiário',f:'expresidiario'},
  {n:'Mão de vaca',d:{gre:.1},f:'frugal'},{n:'Gastador compulsivo',d:{imp:.15},f:'gastador'},
  {n:'Fanático por futebol',d:{ext:.05}},{n:'Sofre de insônia',d:{fea:.05}},{n:'Ama jogo do bicho',d:{risk:.2}},
  {n:'Vegetariano convicto',d:{}},{n:'Pai/mãe coruja',d:{emp:.1}},{n:'Vive no passado',d:{cur:-.1}},
  {n:'Sonha em ser famoso',d:{amb:.1,ext:.1}},{n:'Desconfia do governo',d:{ske:.15}},
  {n:'Teórico da conspiração',d:{gull:.15,ske:.15}},{n:'Fiel ao prefeito',f:'governista'},
  {n:'Odeia o vizinho',f:'odeiaVizinho'},{n:'Ajuda todo mundo',d:{emp:.15,agr:.1}},
  {n:'Nunca pede desculpas',d:{agr:-.15}},{n:'Chora fácil',d:{emp:.1}},{n:'Sempre atrasado',d:{lazy:.1}},
  {n:'Acorda às 4h da manhã',f:'madrugador'},{n:'Leitor voraz',d:{int:.05,cur:.1},f:'leitor'},
  {n:'Contador de histórias',d:{char:.1}},{n:'Já foi rico um dia',d:{gre:.05}},{n:'Herdou uma fortuna',f:'herdeiro'},
  {n:'Joga videogame até tarde',f:'gamer'},{n:'Faz trilha todo domingo',d:{cur:.05}},{n:'Odeia barulho',d:{ext:-.1}},
  {n:'Cozinha muito bem',d:{}},{n:'Supersticioso',d:{faith:.1,gull:.1}},{n:'Ateu militante',d:{faith:-.3,ske:.1}},
  {n:'Sabe consertar tudo',f:'construtor'},{n:'Fofoca no portão',d:{ext:.1}},{n:'Guarda dinheiro no colchão',f:'semBanco'},
  {n:'Quer ter muitos filhos',f:'muitosFilhos'},{n:'Não quer filhos',f:'semFilhos'},{n:'Viciado no celular',f:'viciadoCel'},
  {n:'Pavio curto',d:{aggr:.15}},{n:'Calmo como um monge',d:{aggr:-.15,pat:.1}},{n:'Mestre da lábia',d:{char:.15}},
  {n:'Tímido demais',d:{ext:-.15}},{n:'Escreve poesia',d:{crea:.1,romance:.1}},{n:'Investidor de fim de semana',d:{risk:.1}},
  {n:'Medo de altura',f:'medoAltura'},{n:'Ama animais',d:{emp:.05}},{n:'Já foi enganado num golpe',d:{ske:.15}},
  {n:'Sonha em sair da cidade',d:{cur:.1}},{n:'Nunca saiu da cidade',d:{cur:-.1}},{n:'Muito religioso desde criança',d:{faith:.2}},
  {n:'Workaholic desde jovem',d:{lazy:-.15}},{n:'Faz tudo na última hora',d:{pat:-.15}},{n:'Planilha para tudo',d:{pat:.15}},
  {n:'Ri de tudo',d:{humor:.15}},{n:'Ranzinza',d:{humor:-.15}},{n:'Ciumento',d:{loyal:.1,aggr:.05}},
  {n:'Coração mole',d:{emp:.15}},{n:'Sobrevivente de enchente',d:{fea:.1},f:'medoMar'},{n:'Engenheiro autodidata',d:{int:.05},f:'construtor'},
  {n:'Ex-militar',d:{aggr:.1,loyal:.1}},{n:'Ex-atleta',d:{}},{n:'Tem uma horta em casa',f:'horta'},
];
const VALORES = ['Família','Dinheiro','Fé','Liberdade','Poder','Conhecimento','Prazer','Segurança','Justiça','Fama','Amizade','Natureza'];
const HOBBIES = ['futebol','pescaria','novela','videogame','leitura','churrasco','dominó','crochê','música','dança','academia','jardinagem','bingo','truco','cinema','fotografia','artesanato','corrida','xadrez','karaokê'];
const RELIGIOES = ['Católica','Evangélica','Espírita','Umbanda','Sem religião','Ateu','Budista'];
const ESTILOS = ['formal','girias','curto','filosofo','dramatico','normal','normal'];

const MOODS = ['😭','😢','😟','😐','🙂','😊','😄'];
const SHIRTS = ['#e74c3c','#3498db','#2ecc71','#f1c40f','#9b59b6','#e67e22','#1abc9c','#ecf0f1','#34495e','#ff6b9d','#00b894','#fd79a8','#6c5ce7','#fdcb6e','#d63031','#0984e3','#55efc4','#b2bec3','#a29bfe','#fab1a0'];
const SKINS = ['#ffdbac','#f1c27d','#e0ac69','#c68642','#8d5524','#5c3a1e'];
const HAIRS = ['#1a1a1a','#3b2314','#6b4423','#a0522d','#d4a017','#e8d5a3','#888888','#c0392b','#ffffff'];

// ===================== EDIFÍCIOS =====================
// kind: res (moradia), work, pub (público), open (área aberta)
// cat: categoria de consumo dos moradores. exp: valor exportado por trabalhador/mês
const BT = {
  casa:{n:'Casa',kind:'res',cap:5,col:'#c97b4a',roof:'#8e3b2e'},
  predio:{n:'Prédio',kind:'res',cap:22,col:'#8fa3b8',roof:'#5d6d7e'},
  barraco:{n:'Barraco',kind:'res',cap:4,col:'#a0896b',roof:'#6b5a45'},
  cabana:{n:'Cabana',kind:'res',cap:5,col:'#9c7a4c',roof:'#6e4f2a'},
  fabrica:{n:'Fábrica',kind:'work',col:'#7f8c8d',roof:'#4d5656',exp:7000,jobs:[['Operário',1800,0],['Operário',1800,0],['Operário',1900,0],['Operário',1900,0],['Operário',2000,0],['Operário',2000,0],['Supervisor',3600,.45],['Engenheiro',9000,.7]]},
  escritorio:{n:'Escritório',kind:'work',col:'#5dade2',roof:'#2e86c1',exp:10500,jobs:[['Assistente',2300,.3],['Assistente',2300,.3],['Analista',5000,.55],['Analista',5000,.55],['Programador',8000,.68],['Gerente',9500,.6]]},
  fazenda:{n:'Fazenda',kind:'work',col:'#b7950b',roof:'#7d6608',exp:4600,jobs:[['Agricultor',1500,0],['Agricultor',1500,0],['Agricultor',1600,0],['Capataz',2800,.3]]},
  laboratorio:{n:'Laboratório',kind:'work',col:'#d7bde2',roof:'#8e44ad',exp:21000,jobs:[['Cientista',11000,.8],['Cientista',11000,.8],['Técnico',4500,.55]]},
  loja:{n:'Loja',kind:'work',cat:'goods',col:'#f5b041',roof:'#ca6f1e',jobs:[['Vendedor',1700,0],['Vendedor',1700,0],['Gerente de loja',3500,.4]]},
  mercado:{n:'Mercado',kind:'work',cat:'food',col:'#58d68d',roof:'#239b56',jobs:[['Caixa',1600,0],['Caixa',1600,0],['Repositor',1500,0],['Açougueiro',2000,0]]},
  restaurante:{n:'Restaurante',kind:'work',cat:'rest',col:'#ec7063',roof:'#b03a2e',jobs:[['Cozinheiro',2200,0],['Garçom',1600,0],['Garçom',1600,0]]},
  bar:{n:'Bar',kind:'work',cat:'bar',col:'#a04000',roof:'#6e2c00',jobs:[['Barman',1600,0]]},
  cassino:{n:'Cassino',kind:'work',cat:'casino',exp:3000,col:'#c0392b',roof:'#f1c40f',jobs:[['Crupiê',2600,.3],['Crupiê',2600,.3],['Segurança',2200,0]]},
  banco:{n:'Banco',kind:'work',col:'#d4ac0d',roof:'#9a7d0a',exp:12000,jobs:[['Bancário',4500,.5],['Bancário',4500,.5],['Gerente do banco',12000,.7]]},
  hospital:{n:'Hospital',kind:'pub',col:'#f2f3f4',roof:'#e74c3c',jobs:[['Enfermeiro',4000,.45],['Enfermeiro',4000,.45],['Médico',15000,.78],['Médico',15000,.78]]},
  escola:{n:'Escola',kind:'pub',col:'#f9e79f',roof:'#d68910',jobs:[['Professor',3500,.5],['Professor',3500,.5],['Professor',3500,.5],['Diretor',6000,.6]]},
  prefeitura:{n:'Prefeitura',kind:'pub',col:'#ebdef0',roof:'#6c3483',jobs:[['Servidor',4000,.4],['Servidor',4000,.4],['Servidor',4000,.4]]},
  delegacia:{n:'Delegacia',kind:'pub',col:'#2e4053',roof:'#1b2631',jobs:[['Policial',5000,.3],['Policial',5000,.3],['Delegado',11000,.6]]},
  igreja:{n:'Igreja',kind:'work',cat:'faith',col:'#fdfefe',roof:'#7b7d7d',jobs:[['Pastor',3000,.3]]},
  templo:{n:'Templo da Seita',kind:'pub',col:'#4a235a',roof:'#000000'},
  honra:{n:'Loja da Honestidade',kind:'pub',col:'#fff4c2',roof:'#2ecc71'},
  torre:{n:'Torre de Fuga',kind:'pub',col:'#bfc9ca',roof:'#566573',cap:120},
  abrigo:{n:'Abrigo',kind:'pub',col:'#aab7b8',roof:'#34495e',cap:60},
  lote:{n:'Terreno vazio',kind:'empty',col:'#6b8e4e',roof:'#6b8e4e'},
  praca:{n:'Praça',kind:'open',col:'#4caf50'},
  parque:{n:'Parque',kind:'open',col:'#2e7d32'},
  ruina:{n:'Ruína',kind:'empty',col:'#555',roof:'#333'},
  // shopping
  loja_s:{n:'Loja',kind:'work',cat:'goods',col:'#f8c471',roof:'#af601a',jobs:[['Vendedor',1700,0]]},
  praca_alim:{n:'Praça de alimentação',kind:'open',col:'#e59866'},
  horta:{n:'Horta',kind:'pub',col:'#27ae60',roof:'#1e8449'},
};

// ===================== FALAS =====================
// Cada tópico tem falas por postura. {n}=nome do outro, {x}=valor
const FALAS = {
  oi:['E aí, {n}! Beleza?','Bom dia, {n}.','Fala, {n}!','Opa, quanto tempo!','Oi {n}, tudo certo?'],
  trabalho_bom:['Hoje o serviço rendeu!','Meu chefe me elogiou hoje.','Tô pensando em pedir aumento.','Trabalho é o que dignifica.'],
  trabalho_ruim:['Não aguento mais esse emprego.','Meu chefe é um carrasco.','Queria largar tudo e vender coxinha.','Segunda-feira deveria ser proibida.'],
  desempregado:['Tô procurando emprego há meses...','Alguém sabe de vaga?','Mandei currículo pra cidade inteira.','Vou ter que fazer bico.'],
  dinheiro_ruim:['O dinheiro não tá dando nem pro arroz.','Tô devendo até a alma.','Esse mês vai ser apertado.','Tudo tá caro demais!'],
  dinheiro_bom:['Comprei um carro novo!','Tô pensando em investir.','A vida tá boa, graças a Deus.','Vou viajar nas férias!'],
  preco:['O preço do pão subiu de novo!','Com essa inflação não dá.','Antigamente com R$10 enchia o carrinho.'],
  fofoca:['Sabia que o {n2} tá devendo pra todo mundo?','Dizem que a {n2} tá namorando escondido.','O {n2} foi visto saindo do bar às 3h.','Não conta pra ninguém, mas o {n2}...'],
  filosofia:['Será que a gente é só uma simulação?','A felicidade é um estado de espírito.','Quem controla o tempo controla tudo.','Já pensou no sentido disso tudo?','O ser humano é um animal social.'],
  piada:['Por que o livro de matemática se suicidou? Muitos problemas!','Kkkkkk você viu aquilo?','Hoje eu tô inspirado!','O pavê é pra ver ou pra comer?'],
  fe:['Deus está no controle.','Vou orar por você.','Domingo tem culto, aparece!','Tudo acontece por um motivo.'],
  briga:['Sai da minha frente!','Você vai se ver comigo!','Tá me tirando?!','Repete isso se for homem!'],
  amor:['Você tá linda hoje...','Quer tomar um café comigo?','Não paro de pensar em você.','Vamos ver o pôr do sol?'],
  triste:['Ando meio pra baixo...','Ninguém me entende.','Às vezes dá vontade de sumir.'],
  feliz:['Que dia lindo!','Tô muito feliz hoje!','A vida é boa demais.'],
  medo:['Tô com um pressentimento ruim.','Não saio de casa à noite.','Algo terrível vai acontecer.'],
  saude:['Minhas costas tão me matando.','Fui no médico ontem.','Tô me sentindo fraco.'],
  // tópicos de experimento
  tsunami_sim:['Eu vou subir o morro, não sou bobo!','O relógio não mente. A onda vem.','Comprei um lote lá no alto.','Quem avisa amigo é.','Temos que construir torres!'],
  tsunami_nao:['Esse relógio é propaganda da prefeitura.','Até hoje não veio nem marola!','Meu avô já via esse relógio e nada.','É obra de arte, gente.','Tem boleto vencendo amanhã, onda é daqui a anos.'],
  zumbi:['CORRE!!!','Tem um deles ali!','Tranca a porta!','Precisamos de uma cura!','Vou acabar com esses bichos!'],
  zumbi_z:['Grrrr...','Braaaains...','Uuuurgh...','Hrrr...'],
  seita_sim:['O Mestre vai nos salvar.','Entre pra nossa família!','O fim está próximo, junte-se a nós.','Doei tudo pro templo e me sinto livre.'],
  seita_nao:['Isso aí é seita, cuidado!','Esse "Mestre" só quer teu dinheiro.','Minha tia entrou nessa e sumiu.'],
  piramide_sim:['Rende 10% ao mês, é garantido!','Entra comigo, você vai ficar rico!','Já tirei meu lucro, é real!','Só precisa chamar mais 2 pessoas.'],
  piramide_nao:['Isso é pirâmide, mano.','Dinheiro fácil assim não existe.','Quando quebrar não diz que eu não avisei.'],
  banco_sim:['Saca teu dinheiro AGORA!','O banco vai quebrar, todo mundo sabe!','Peguei tudo e botei no colchão.'],
  banco_nao:['Boato besta, o banco é sólido.','Se todo mundo sacar aí sim quebra!'],
  boato_sim:['Você ficou sabendo? {r}','Juro que é verdade: {r}','Me contaram que {r}'],
  boato_nao:['Isso é fake news.','Quem te contou isso?','Duvido muito.'],
  aposta:['Hoje eu recupero tudo!','Só mais uma rodada...','Ganhei R$ {x}!!!','Perdi o salário inteiro...'],
  celular:['Viu o vídeo que tá bombando?','Me segue lá!','Ops, desculpa, tava no celular.'],
  semcelular:['Bora jogar dominó na praça?','Escrevi uma carta pra minha prima.','Sem celular a gente conversa mais.'],
  salario_pub:['Descobri que o {n2} ganha o dobro de mim!','Eu mereço mais que isso.','Agora tá tudo às claras.','Que injustiça esse salário!'],
  vida_vender:['Vendi 5 anos de vida pra pagar as dívidas...','Comprei mais 10 anos, hehe.','Quanto vale um ano de vida?'],
  expulso:['Não posso ser o mais pobre esse ano!','Tô juntando cada centavo.','Coitado do último que saiu...'],
  clt:['Pelo menos tenho férias e 13º.','CLT é segurança.'],
  pj:['PJ ganha mais, só precisa se organizar.','Esqueci de guardar pro INSS...'],
  ia:['A IA pegou meu emprego!','Vou fazer curso de programação.','Robô não paga imposto!'],
  shopping:['Faz anos que não vejo o sol.','A comida da praça de alimentação tá acabando.','Quem manda aqui agora é o grupo da loja de eletrônicos.'],
  filhos:['Mais um a caminho!','Quero ganhar esse milhão!','Criança é muito cara...'],
  ilha:['Precisamos de comida.','Achei um pé de fruta!','Quem manda aqui sou eu.','Vamos construir uma cabana.','Alguém viu meu estoque?'],
  carteira_dev:['Achei uma carteira, vou devolver.','Não é meu, não fico.'],
  carteira_fica:['Achado não é roubado!','Hoje é meu dia de sorte.'],
  dedo:['Vou denunciar o {n2}.','Fulano tá aprontando, vou contar.','Aqui ninguém confia em ninguém mais.'],
  honra:['Peguei e paguei, claro.','Ninguém tá vendo mesmo...'],
  gta:['GTA 6 CHEGOU!!!','Só mais uma missão...','Faltei no trabalho pra jogar.'],
  consenso:['Eu acho que a gente devia {x}.','Não concordo!','Tá bom, eu topo.','Ninguém vai mudar minha opinião.'],
  milhao:['Primo, me empresta uma grana?','Ele ficou rico e esqueceu os amigos.','Vou abrir um negócio!'],
};
