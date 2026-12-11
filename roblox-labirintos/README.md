# Labirintos para Roblox (3 níveis completos)

Sistema pronto para colocar em qualquer jogo do Roblox Studio: 3 labirintos gerados por código,
com interface completa, cronômetro, estrelas, moedas, dicas e progresso salvo.

## O que tem

| Nível | Nome | Tamanho | Estilo | Moedas | Meta ★★★ |
|---|---|---|---|---|---|
| 1 | Floresta Perdida | 10x10 | dia, paredes de folhas, luz quente | 5 | 1:00 |
| 2 | Caverna de Cristal | 15x15 | noite, névoa azul, pilares de cristal, caminhos alternativos | 8 | 2:00 |
| 3 | Castelo Sombrio | 20x20 | entardecer, pedra e tochas, mais caminhos falsos | 12 | 3:20 |

**Mecânicas**
- Início (piso verde) e saída (piso dourado com feixe de luz e partículas) em cada labirinto.
- Cronômetro sincronizado com o servidor; recorde por nível; 1 a 3 estrelas conforme o tempo.
- Moedas nos becos sem saída mais distantes (recompensam quem explora); cada jogador coleta as suas.
- **Dica**: mostra um rastro de luzes pelo caminho mais curto até a saída (recarga de 25 s).
- **Reiniciar**: volta ao início e zera o tempo.
- **Níveis**: menu com os 3 labirintos, cadeados, estrelas e recordes. O nível seguinte só libera depois de terminar o anterior.
- Ao terminar: tela com estrelas animadas, tempo, recorde e moedas, e depois o próximo nível começa sozinho em 5 s.
  No último nível aparece a tela de vitória final com o total de estrelas.
- Iluminação e névoa mudam para cada labirinto.
- Quem cair do labirinto volta ao início; quem morrer renasce no início do nível atual.
- Progresso (níveis liberados, recordes, moedas) salvo em DataStore; `leaderstats` com **Nivel** e **Moedas**.
- Interface ajusta a escala para celular, e os botões ficam longe do botão de pulo.

## Como instalar (jeito mais fácil)

1. Abra seu jogo no Roblox Studio.
2. Menu **View → Command Bar**.
3. Abra o arquivo `INSTALADOR_COMMAND_BAR.lua`, copie **tudo**, cole no Command Bar e aperte **Enter**.
4. Aperte **Play**.

O instalador cria:
- `ReplicatedStorage/Labirinto/Config` (ModuleScript)
- `ReplicatedStorage/Labirinto/Gerador` (ModuleScript)
- `ServerScriptService/LabirintoServer` (Script)
- `StarterPlayer/StarterPlayerScripts/LabirintoUI` (LocalScript)

Pode rodar de novo para atualizar: ele substitui os scripts com esses nomes.

Para o progresso salvar no Studio: **Game Settings → Security → Enable Studio Access to API Services**.
Sem isso o jogo funciona normalmente, só não salva.

### Instalação manual (alternativa)
Crie os 4 objetos acima com esses nomes e cole o conteúdo dos arquivos de `src/` correspondentes.
Quem usa **Rojo** pode só rodar `rojo serve` nesta pasta (`default.project.json` já está pronto).

## Como personalizar
Tudo fica em `Config` (ReplicatedStorage/Labirinto/Config):
- `semente`: troque o número para gerar outro desenho de labirinto.
- `tamanho`, `celula` (largura do corredor), `altura`, `moedas`, `tempoAlvo`, cores e materiais.
- `braid`: de 0 a 1, quanto maior, mais caminhos alternativos (labirinto menos linear).
- `TELEPORTAR_AO_ENTRAR`: `true` leva o jogador direto ao labirinto; `false` deixa ele no seu mapa e abre o menu de níveis.
- `ORIGEM`: onde os labirintos são construídos (por padrão no alto, em Y=400, para não encostar no seu mapa).
- Para adicionar um 4º labirinto, copie um bloco de `Config.NIVEIS` e mude nome, semente e tamanho.

Depois de mudar `Gerador.lua` ou outro arquivo em `src/`, rode `python3 gerar_instalador.py` para refazer o instalador.
