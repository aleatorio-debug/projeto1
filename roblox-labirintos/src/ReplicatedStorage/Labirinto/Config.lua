--!nonstrict
-- Configuração dos 3 labirintos. Mude aqui tamanho, cores, semente, moedas etc.
-- Trocar a `semente` gera outro desenho de labirinto (sempre o mesmo para a mesma semente).

local Config = {}

-- Onde os labirintos são construídos. Ficam no alto, longe do mapa existente,
-- para não colidir com nada que já esteja no seu jogo.
Config.ORIGEM = Vector3.new(0, 400, 3000)
Config.ESPACO_ENTRE_NIVEIS = 600 -- distância (em X) entre um labirinto e o próximo

-- true: ao entrar no jogo o jogador vai direto para o labirinto desbloqueado mais alto.
-- false: ele nasce no seu mapa normal e entra pelo botão "Níveis".
Config.TELEPORTAR_AO_ENTRAR = true

Config.ESPESSURA_PAREDE = 2
Config.COOLDOWN_DICA = 25 -- segundos entre dicas
Config.DURACAO_DICA = 6 -- segundos que o rastro da dica fica visível
Config.PASSOS_DICA = 18 -- quantas células do caminho a dica mostra
Config.ESPERA_PROXIMO_NIVEL = 5 -- segundos na tela de vitória antes do próximo nível
Config.QUEDA_MAXIMA = 60 -- se cair esse tanto abaixo do chão, volta ao início
Config.DATASTORE = "LabirintoDados_v1"

Config.NIVEIS = {
	{
		nome = "Floresta Perdida",
		tamanho = 10,
		celula = 14,
		altura = 12,
		semente = 1111,
		braid = 0,
		moedas = 5,
		tempoAlvo = 60, -- até aqui = 3 estrelas; até 1.5x = 2 estrelas
		parede = { cor = Color3.fromRGB(56, 128, 52), material = Enum.Material.LeafyGrass },
		chao = { cor = Color3.fromRGB(108, 84, 58), material = Enum.Material.Ground },
		pilar = { cor = Color3.fromRGB(92, 64, 40), material = Enum.Material.Wood },
		luz = { cor = Color3.fromRGB(255, 214, 140), alcance = 22, brilho = 1.2, cada = 3 },
		iluminacao = {
			ClockTime = 14,
			Brightness = 2,
			Ambient = Color3.fromRGB(120, 130, 110),
			OutdoorAmbient = Color3.fromRGB(140, 150, 120),
			FogColor = Color3.fromRGB(190, 220, 190),
			FogEnd = 600,
			Densidade = 0.25,
		},
	},
	{
		nome = "Caverna de Cristal",
		tamanho = 15,
		celula = 14,
		altura = 14,
		semente = 2222,
		braid = 0.15,
		moedas = 8,
		tempoAlvo = 120,
		parede = { cor = Color3.fromRGB(78, 80, 96), material = Enum.Material.Slate },
		chao = { cor = Color3.fromRGB(52, 54, 66), material = Enum.Material.Rock },
		pilar = { cor = Color3.fromRGB(80, 220, 255), material = Enum.Material.Glass },
		luz = { cor = Color3.fromRGB(90, 210, 255), alcance = 26, brilho = 2, cada = 3 },
		iluminacao = {
			ClockTime = 0,
			Brightness = 0.5,
			Ambient = Color3.fromRGB(40, 50, 75),
			OutdoorAmbient = Color3.fromRGB(30, 40, 60),
			FogColor = Color3.fromRGB(20, 30, 50),
			FogEnd = 220,
			Densidade = 0.45,
		},
	},
	{
		nome = "Castelo Sombrio",
		tamanho = 20,
		celula = 14,
		altura = 16,
		semente = 3333,
		braid = 0.25,
		moedas = 12,
		tempoAlvo = 200,
		parede = { cor = Color3.fromRGB(96, 90, 86), material = Enum.Material.Cobblestone },
		chao = { cor = Color3.fromRGB(70, 60, 58), material = Enum.Material.Slate },
		pilar = { cor = Color3.fromRGB(60, 52, 50), material = Enum.Material.Brick },
		luz = { cor = Color3.fromRGB(255, 120, 40), alcance = 24, brilho = 2.2, cada = 2 },
		iluminacao = {
			ClockTime = 20.5,
			Brightness = 0.8,
			Ambient = Color3.fromRGB(70, 45, 45),
			OutdoorAmbient = Color3.fromRGB(60, 40, 50),
			FogColor = Color3.fromRGB(45, 25, 35),
			FogEnd = 260,
			Densidade = 0.4,
		},
	},
}

-- Posição do canto do labirinto `indice` no mundo.
function Config.origemDoNivel(indice)
	return Config.ORIGEM + Vector3.new((indice - 1) * Config.ESPACO_ENTRE_NIVEIS, 0, 0)
end

-- Centro de uma célula (x, y) no mundo, na altura do chão.
function Config.centroCelula(indice, x, y)
	local n = Config.NIVEIS[indice]
	return Config.origemDoNivel(indice) + Vector3.new((x - 0.5) * n.celula, 0, (y - 0.5) * n.celula)
end

-- Célula em que uma posição do mundo está (pode estar fora do labirinto).
function Config.celulaDaPosicao(indice, pos)
	local n = Config.NIVEIS[indice]
	local rel = pos - Config.origemDoNivel(indice)
	return math.floor(rel.X / n.celula) + 1, math.floor(rel.Z / n.celula) + 1
end

-- 3, 2 ou 1 estrela conforme o tempo.
function Config.estrelas(indice, tempo)
	local alvo = Config.NIVEIS[indice].tempoAlvo
	if tempo <= alvo then
		return 3
	elseif tempo <= alvo * 1.5 then
		return 2
	end
	return 1
end

return Config
