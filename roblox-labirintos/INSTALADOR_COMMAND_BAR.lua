-- INSTALADOR DOS LABIRINTOS: cole tudo no Command Bar (View > Command Bar) e aperte Enter.
-- Pode rodar de novo para atualizar: substitui os scripts com o mesmo nome.
local function pai(caminho)
	local o = game
	for nome in string.gmatch(caminho, '[^%.]+') do o = (o == game) and game:GetService(nome) or o:WaitForChild(nome) end
	return o
end
local function instalar(servico, pasta, nome, classe, fonte)
	local p = pai(servico)
	if pasta then
		local f = p:FindFirstChild(pasta)
		if not f then f = Instance.new('Folder'); f.Name = pasta; f.Parent = p end
		p = f
	end
	local antigo = p:FindFirstChild(nome)
	if antigo then antigo:Destroy() end
	local s = Instance.new(classe)
	s.Name = nome
	s.Source = fonte
	s.Parent = p
	print('[Labirinto] instalado: ' .. s:GetFullName())
end
instalar('ReplicatedStorage', 'Labirinto', 'Config', 'ModuleScript', [==[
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
]==])
instalar('ReplicatedStorage', 'Labirinto', 'Gerador', 'ModuleScript', [==[
--!nonstrict
-- Gerador de labirintos (ModuleScript, Luau puro: não usa nenhuma API do Roblox
-- além de Random, então pode ser testado fora do Studio).
--
-- Cada célula guarda as 4 paredes: N (y-1), S (y+1), L (x+1, leste), O (x-1, oeste).
-- Coordenadas de célula vão de 1..tamanho nos dois eixos.

local Gerador = {}

local DIRECOES = {
	N = { dx = 0, dy = -1, oposta = "S" },
	S = { dx = 0, dy = 1, oposta = "N" },
	L = { dx = 1, dy = 0, oposta = "O" },
	O = { dx = -1, dy = 0, oposta = "L" },
}
local ORDEM = { "N", "S", "L", "O" }

Gerador.DIRECOES = DIRECOES

local function dentro(tamanho, x, y)
	return x >= 1 and x <= tamanho and y >= 1 and y <= tamanho
end

-- Cria um labirinto perfeito (backtracker iterativo) e, opcionalmente,
-- remove parte dos becos sem saída (braid) para criar caminhos alternativos.
function Gerador.gerar(tamanho, semente, braid)
	assert(tamanho >= 2, "tamanho mínimo é 2")
	local rng = Random.new(semente)
	local celulas = {}
	for x = 1, tamanho do
		celulas[x] = {}
		for y = 1, tamanho do
			celulas[x][y] = { N = true, S = true, L = true, O = true }
		end
	end

	local visitada = {}
	local function chave(x, y)
		return (y - 1) * tamanho + x
	end

	local pilha = { { 1, 1 } }
	visitada[chave(1, 1)] = true
	while #pilha > 0 do
		local topo = pilha[#pilha]
		local x, y = topo[1], topo[2]
		local opcoes = {}
		for _, d in ORDEM do
			local dir = DIRECOES[d]
			local nx, ny = x + dir.dx, y + dir.dy
			if dentro(tamanho, nx, ny) and not visitada[chave(nx, ny)] then
				table.insert(opcoes, d)
			end
		end
		if #opcoes == 0 then
			table.remove(pilha)
		else
			local d = opcoes[rng:NextInteger(1, #opcoes)]
			local dir = DIRECOES[d]
			local nx, ny = x + dir.dx, y + dir.dy
			celulas[x][y][d] = false
			celulas[nx][ny][dir.oposta] = false
			visitada[chave(nx, ny)] = true
			table.insert(pilha, { nx, ny })
		end
	end

	local labirinto = { tamanho = tamanho, celulas = celulas }

	if braid and braid > 0 then
		for x = 1, tamanho do
			for y = 1, tamanho do
				local ehPonta = (x == 1 and y == 1) or (x == tamanho and y == tamanho)
				if not ehPonta and Gerador.contarParedes(labirinto, x, y) == 3 and rng:NextNumber() < braid then
					local candidatas = {}
					for _, d in ORDEM do
						local dir = DIRECOES[d]
						if celulas[x][y][d] and dentro(tamanho, x + dir.dx, y + dir.dy) then
							table.insert(candidatas, d)
						end
					end
					if #candidatas > 0 then
						local d = candidatas[rng:NextInteger(1, #candidatas)]
						local dir = DIRECOES[d]
						celulas[x][y][d] = false
						celulas[x + dir.dx][y + dir.dy][dir.oposta] = false
					end
				end
			end
		end
	end

	return labirinto
end

function Gerador.contarParedes(labirinto, x, y)
	local c = labirinto.celulas[x][y]
	local n = 0
	for _, d in ORDEM do
		if c[d] then
			n += 1
		end
	end
	return n
end

-- Becos sem saída (3 paredes), sem contar início e saída.
-- Ordenados do mais distante do início para o mais próximo, para que as
-- moedas fiquem nos lugares que exigem mais exploração.
function Gerador.becos(labirinto)
	local t = labirinto.tamanho
	local distancias = Gerador.distancias(labirinto, 1, 1)
	local lista = {}
	for x = 1, t do
		for y = 1, t do
			local ehPonta = (x == 1 and y == 1) or (x == t and y == t)
			if not ehPonta and Gerador.contarParedes(labirinto, x, y) == 3 then
				table.insert(lista, { x = x, y = y, dist = distancias[(y - 1) * t + x] or 0 })
			end
		end
	end
	table.sort(lista, function(a, b)
		if a.dist ~= b.dist then
			return a.dist > b.dist
		end
		if a.x ~= b.x then
			return a.x < b.x
		end
		return a.y < b.y
	end)
	return lista
end

-- BFS a partir de uma célula: devolve tabela índice -> distância.
function Gerador.distancias(labirinto, sx, sy)
	local t = labirinto.tamanho
	local dist = { [(sy - 1) * t + sx] = 0 }
	local fila = { { sx, sy } }
	local i = 1
	while i <= #fila do
		local x, y = fila[i][1], fila[i][2]
		i += 1
		local d0 = dist[(y - 1) * t + x]
		for _, d in ORDEM do
			if not labirinto.celulas[x][y][d] then
				local dir = DIRECOES[d]
				local nx, ny = x + dir.dx, y + dir.dy
				local k = (ny - 1) * t + nx
				if dist[k] == nil then
					dist[k] = d0 + 1
					table.insert(fila, { nx, ny })
				end
			end
		end
	end
	return dist
end

-- Caminho mais curto (lista de {x, y}) de (sx, sy) até (ex, ey).
function Gerador.caminho(labirinto, sx, sy, ex, ey)
	local t = labirinto.tamanho
	if not dentro(t, sx, sy) or not dentro(t, ex, ey) then
		return nil
	end
	local anterior = { [(sy - 1) * t + sx] = false }
	local fila = { { sx, sy } }
	local i = 1
	local achou = false
	while i <= #fila do
		local x, y = fila[i][1], fila[i][2]
		i += 1
		if x == ex and y == ey then
			achou = true
			break
		end
		for _, d in ORDEM do
			if not labirinto.celulas[x][y][d] then
				local dir = DIRECOES[d]
				local nx, ny = x + dir.dx, y + dir.dy
				local k = (ny - 1) * t + nx
				if anterior[k] == nil then
					anterior[k] = { x, y }
					table.insert(fila, { nx, ny })
				end
			end
		end
	end
	if not achou then
		return nil
	end
	local caminho = {}
	local atual = { ex, ey }
	while atual do
		table.insert(caminho, 1, { x = atual[1], y = atual[2] })
		atual = anterior[(atual[2] - 1) * t + atual[1]]
	end
	return caminho
end

-- Paredes como segmentos mesclados (menos Parts no Studio).
-- Retorna lista de { eixo = "X" | "Z", linha = n, de = a, ate = b }:
--   eixo "X": parede horizontal na linha de grade y = linha, cobrindo x de `de` até `ate` (em células, 0..tamanho)
--   eixo "Z": parede vertical   na linha de grade x = linha, cobrindo y de `de` até `ate`
function Gerador.segmentos(labirinto)
	local t = labirinto.tamanho
	local c = labirinto.celulas
	local segs = {}

	-- Horizontais: linha de grade gy (0..t). Parede entre (x, gy) e (x, gy+1).
	for gy = 0, t do
		local inicio = nil
		for x = 1, t + 1 do
			local tem = false
			if x <= t then
				if gy == 0 then
					tem = c[x][1].N
				elseif gy == t then
					tem = c[x][t].S
				else
					tem = c[x][gy].S
				end
			end
			if tem and not inicio then
				inicio = x - 1
			elseif not tem and inicio then
				table.insert(segs, { eixo = "X", linha = gy, de = inicio, ate = x - 1 })
				inicio = nil
			end
		end
	end

	-- Verticais: linha de grade gx (0..t). Parede entre (gx, y) e (gx+1, y).
	for gx = 0, t do
		local inicio = nil
		for y = 1, t + 1 do
			local tem = false
			if y <= t then
				if gx == 0 then
					tem = c[1][y].O
				elseif gx == t then
					tem = c[t][y].L
				else
					tem = c[gx][y].L
				end
			end
			if tem and not inicio then
				inicio = y - 1
			elseif not tem and inicio then
				table.insert(segs, { eixo = "Z", linha = gx, de = inicio, ate = y - 1 })
				inicio = nil
			end
		end
	end

	return segs
end

return Gerador
]==])
instalar('ServerScriptService', nil, 'LabirintoServer', 'Script', [==[
--!nonstrict
-- Servidor dos labirintos: constrói os 3 labirintos, controla níveis, tempo,
-- moedas, dicas, progresso salvo (DataStore) e quedas.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local DataStoreService = game:GetService("DataStoreService")
local CollectionService = game:GetService("CollectionService")

local pasta = ReplicatedStorage:WaitForChild("Labirinto")
local Config = require(pasta:WaitForChild("Config"))
local Gerador = require(pasta:WaitForChild("Gerador"))

local TOTAL = #Config.NIVEIS

------------------------------------------------------------------------
-- Remotes
------------------------------------------------------------------------
local remotes = ReplicatedStorage:FindFirstChild("LabirintoRemotes") or Instance.new("Folder")
remotes.Name = "LabirintoRemotes"
remotes.Parent = ReplicatedStorage

local function remote(nome)
	local r = remotes:FindFirstChild(nome) or Instance.new("RemoteEvent")
	r.Name = nome
	r.Parent = remotes
	return r
end

-- servidor -> cliente
local rEstado = remote("Estado")
local rNivelIniciado = remote("NivelIniciado")
local rNivelConcluido = remote("NivelConcluido")
local rMoedaColetada = remote("MoedaColetada")
local rDica = remote("Dica")
local rAviso = remote("Aviso")
-- cliente -> servidor
local rPronto = remote("Pronto")
local rEscolherNivel = remote("EscolherNivel")
local rReiniciar = remote("Reiniciar")
local rPedirDica = remote("PedirDica")

------------------------------------------------------------------------
-- Construção dos labirintos
------------------------------------------------------------------------
local labirintos = {} -- [indice] = { lab = ..., moedas = { [id] = Part } }

local function novaPart(props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for k, v in props do
		p[k] = v
	end
	return p
end

local function placa(texto, cor, parent, offsetY)
	local bb = Instance.new("BillboardGui")
	bb.Size = UDim2.fromOffset(260, 60)
	bb.StudsOffset = Vector3.new(0, offsetY or 6, 0)
	bb.AlwaysOnTop = false
	bb.MaxDistance = 140
	bb.LightInfluence = 0
	local t = Instance.new("TextLabel")
	t.Size = UDim2.fromScale(1, 1)
	t.BackgroundTransparency = 1
	t.Text = texto
	t.TextColor3 = cor
	t.TextScaled = true
	t.Font = Enum.Font.FredokaOne
	t.TextStrokeTransparency = 0.2
	t.Parent = bb
	bb.Parent = parent
	return bb
end

local function construirNivel(indice, raiz)
	local n = Config.NIVEIS[indice]
	local t = n.tamanho
	local cel = n.celula
	local esp = Config.ESPESSURA_PAREDE
	local origem = Config.origemDoNivel(indice)
	local lab = Gerador.gerar(t, n.semente, n.braid)

	local modelo = Instance.new("Model")
	modelo.Name = ("Nivel%d - %s"):format(indice, n.nome)

	local paredes = Instance.new("Folder")
	paredes.Name = "Paredes"
	paredes.Parent = modelo

	-- Chão
	local lado = t * cel + esp
	local chao = novaPart({
		Name = "Chao",
		Size = Vector3.new(lado, 1, lado),
		Position = origem + Vector3.new(t * cel / 2, -0.5, t * cel / 2),
		Color = n.chao.cor,
		Material = n.chao.material,
	})
	chao.Parent = modelo
	modelo.PrimaryPart = chao

	-- Paredes (segmentos já mesclados pelo gerador)
	local h = n.altura
	for _, s in Gerador.segmentos(lab) do
		local comprimento = (s.ate - s.de) * cel + esp
		local meio = (s.de + s.ate) / 2 * cel
		local pos, tam
		if s.eixo == "X" then
			pos = Vector3.new(meio, h / 2, s.linha * cel)
			tam = Vector3.new(comprimento, h, esp)
		else
			pos = Vector3.new(s.linha * cel, h / 2, meio)
			tam = Vector3.new(esp, h, comprimento)
		end
		novaPart({
			Name = "Parede",
			Size = tam,
			Position = origem + pos,
			Color = n.parede.cor,
			Material = n.parede.material,
		}).Parent = paredes
	end

	-- Pilares com luz nas junções da grade (decoração + iluminação)
	local luzes = Instance.new("Folder")
	luzes.Name = "Luzes"
	luzes.Parent = modelo
	local cada = n.luz.cada
	for gx = 0, t, cada do
		for gy = 0, t, cada do
			local base = origem + Vector3.new(gx * cel, 0, gy * cel)
			novaPart({
				Name = "Pilar",
				Size = Vector3.new(esp + 1, h + 1, esp + 1),
				Position = base + Vector3.new(0, (h + 1) / 2, 0),
				Color = n.pilar.cor,
				Material = n.pilar.material,
			}).Parent = luzes
			local lampada = novaPart({
				Name = "Lampada",
				Shape = Enum.PartType.Ball,
				Size = Vector3.new(2, 2, 2),
				Position = base + Vector3.new(0, h + 2.2, 0),
				Color = n.luz.cor,
				Material = Enum.Material.Neon,
				CanCollide = false,
				CanQuery = false,
				CanTouch = false,
				CastShadow = false,
			})
			local pl = Instance.new("PointLight")
			pl.Color = n.luz.cor
			pl.Range = n.luz.alcance
			pl.Brightness = n.luz.brilho
			pl.Shadows = false
			pl.Parent = lampada
			lampada.Parent = luzes
		end
	end

	-- Início
	local centroInicio = Config.centroCelula(indice, 1, 1)
	local inicio = novaPart({
		Name = "Inicio",
		Size = Vector3.new(cel - 4, 0.2, cel - 4),
		Position = centroInicio + Vector3.new(0, 0.1, 0),
		Color = Color3.fromRGB(70, 220, 120),
		Material = Enum.Material.Neon,
		CanCollide = false,
		CanQuery = false,
		CanTouch = false,
	})
	inicio.Parent = modelo
	placa(("NÍVEL %d\n%s"):format(indice, n.nome), Color3.fromRGB(255, 255, 255), inicio, 8)

	-- Saída
	local centroSaida = Config.centroCelula(indice, t, t)
	local pisoSaida = novaPart({
		Name = "PisoSaida",
		Size = Vector3.new(cel - 4, 0.2, cel - 4),
		Position = centroSaida + Vector3.new(0, 0.1, 0),
		Color = Color3.fromRGB(255, 196, 60),
		Material = Enum.Material.Neon,
		CanCollide = false,
		CanQuery = false,
		CanTouch = false,
	})
	pisoSaida.Parent = modelo

	local feixe = novaPart({
		Name = "Feixe",
		Shape = Enum.PartType.Cylinder,
		Size = Vector3.new(80, 5, 5),
		CFrame = CFrame.new(centroSaida + Vector3.new(0, 40, 0)) * CFrame.Angles(0, 0, math.rad(90)),
		Color = Color3.fromRGB(255, 210, 90),
		Material = Enum.Material.Neon,
		Transparency = 0.55,
		CanCollide = false,
		CanQuery = false,
		CanTouch = false,
		CastShadow = false,
	})
	feixe.Parent = modelo

	local saida = novaPart({
		Name = "Saida",
		Size = Vector3.new(cel - 4, 7, cel - 4),
		Position = centroSaida + Vector3.new(0, 3.5, 0),
		Transparency = 1,
		CanCollide = false,
		CanQuery = false,
	})
	saida.Parent = modelo
	placa("🏁 SAÍDA", Color3.fromRGB(255, 210, 90), saida, 7)

	local brilho = Instance.new("ParticleEmitter")
	brilho.Texture = "rbxasset://textures/particles/sparkles_main.dds"
	brilho.Color = ColorSequence.new(Color3.fromRGB(255, 220, 120))
	brilho.Rate = 25
	brilho.Lifetime = NumberRange.new(1, 2)
	brilho.Speed = NumberRange.new(2, 5)
	brilho.SpreadAngle = Vector2.new(180, 180)
	brilho.LightEmission = 1
	brilho.Size = NumberSequence.new(0.6, 0)
	brilho.Parent = pisoSaida

	-- Moedas nos becos sem saída mais distantes
	local moedasFolder = Instance.new("Folder")
	moedasFolder.Name = "Moedas"
	moedasFolder.Parent = modelo
	local moedas = {}
	local becos = Gerador.becos(lab)
	for i = 1, math.min(n.moedas, #becos) do
		local b = becos[i]
		local moeda = novaPart({
			Name = "Moeda" .. i,
			Shape = Enum.PartType.Cylinder,
			Size = Vector3.new(0.6, 3, 3),
			CFrame = CFrame.new(Config.centroCelula(indice, b.x, b.y) + Vector3.new(0, 3, 0)),
			Color = Color3.fromRGB(255, 200, 40),
			Material = Enum.Material.Metal,
			Reflectance = 0.3,
			CanCollide = false,
			CanQuery = false,
			CastShadow = false,
		})
		moeda:SetAttribute("Nivel", indice)
		moeda:SetAttribute("Id", i)
		local pl = Instance.new("PointLight")
		pl.Color = Color3.fromRGB(255, 200, 60)
		pl.Range = 8
		pl.Brightness = 1
		pl.Parent = moeda
		CollectionService:AddTag(moeda, "LabirintoMoeda")
		moeda.Parent = moedasFolder
		moedas[i] = moeda
	end

	modelo.Parent = raiz
	labirintos[indice] = { lab = lab, moedas = moedas, saida = saida }
end

local raiz = workspace:FindFirstChild("Labirintos")
if raiz then
	raiz:Destroy()
end
raiz = Instance.new("Folder")
raiz.Name = "Labirintos"
raiz.Parent = workspace
for i = 1, TOTAL do
	construirNivel(i, raiz)
end

------------------------------------------------------------------------
-- Dados salvos
------------------------------------------------------------------------
local store = nil
do
	local ok, resultado = pcall(function()
		return DataStoreService:GetDataStore(Config.DATASTORE)
	end)
	if ok then
		store = resultado
	else
		warn("[Labirinto] DataStore indisponível (no Studio, ative 'Enable Studio Access to API Services'):", resultado)
	end
end

local function carregar(player)
	local dados = { desbloqueado = 1, moedas = 0, melhores = {} }
	if not store then
		return dados
	end
	local ok, salvo = pcall(function()
		return store:GetAsync("p_" .. player.UserId)
	end)
	if ok and type(salvo) == "table" then
		dados.desbloqueado = math.clamp(tonumber(salvo.desbloqueado) or 1, 1, TOTAL)
		dados.moedas = tonumber(salvo.moedas) or 0
		if type(salvo.melhores) == "table" then
			for i = 1, TOTAL do
				local v = salvo.melhores[tostring(i)]
				if tonumber(v) then
					dados.melhores[i] = tonumber(v)
				end
			end
		end
	elseif not ok then
		warn("[Labirinto] Falha ao carregar dados:", salvo)
	end
	return dados
end

local estados = {} -- [player] = estado

local function salvar(player)
	local e = estados[player]
	if not store or not e or not e.carregado then
		return
	end
	local melhores = {}
	for i, v in e.melhores do
		melhores[tostring(i)] = v
	end
	local ok, err = pcall(function()
		store:SetAsync("p_" .. player.UserId, {
			desbloqueado = e.desbloqueado,
			moedas = e.moedas,
			melhores = melhores,
		})
	end)
	if not ok then
		warn("[Labirinto] Falha ao salvar:", err)
	end
end

------------------------------------------------------------------------
-- Lógica de jogo
------------------------------------------------------------------------
local function raizDe(player)
	local char = player.Character
	return char and char:FindFirstChild("HumanoidRootPart"), char
end

local function teleportarParaInicio(player, indice)
	local hrp, char = raizDe(player)
	if not hrp then
		return
	end
	local pos = Config.centroCelula(indice, 1, 1) + Vector3.new(0, 4, 0)
	char:PivotTo(CFrame.lookAt(pos, pos + Vector3.new(1, 0, 1)))
	hrp.AssemblyLinearVelocity = Vector3.zero
end

local function contar(tabela)
	local n = 0
	for _ in tabela do
		n += 1
	end
	return n
end

-- Tabelas com chaves numéricas esparsas não passam bem por RemoteEvents:
-- recordes vão com chave texto ("1", "2"...) e moedas como lista de ids.
local function melhoresTexto(e)
	local t = {}
	for i, v in e.melhores do
		t[tostring(i)] = v
	end
	return t
end

local function listaColetadas(e)
	local lista = {}
	for id in e.coletadas do
		table.insert(lista, id)
	end
	return lista
end

local function pacoteEstado(e)
	return {
		total = TOTAL,
		desbloqueado = e.desbloqueado,
		melhores = melhoresTexto(e),
		moedas = e.moedas,
		teleportarAoEntrar = Config.TELEPORTAR_AO_ENTRAR,
		niveis = (function()
			local lista = {}
			for i, n in Config.NIVEIS do
				lista[i] = { nome = n.nome, tamanho = n.tamanho, tempoAlvo = n.tempoAlvo, moedas = #labirintos[i].moedas }
			end
			return lista
		end)(),
	}
end

local function pacoteNivel(e)
	local i = e.nivel
	local n = Config.NIVEIS[i]
	return {
		indice = i,
		total = TOTAL,
		nome = n.nome,
		inicio = e.inicio,
		melhor = e.melhores[i],
		tempoAlvo = n.tempoAlvo,
		coletadas = listaColetadas(e),
		totalMoedas = #labirintos[i].moedas,
		iluminacao = n.iluminacao,
		cooldownDica = math.max(0, Config.COOLDOWN_DICA - (os.clock() - e.ultimaDica)),
	}
end

local function iniciarNivel(player, indice)
	local e = estados[player]
	if not e then
		return
	end
	e.sessao += 1
	e.nivel = indice
	e.coletadas = {}
	e.concluindo = false
	e.inicio = workspace:GetServerTimeNow()
	if e.stats then
		e.stats.Nivel.Value = indice
	end
	teleportarParaInicio(player, indice)
	rNivelIniciado:FireClient(player, pacoteNivel(e))
end

local function concluirNivel(player, indice)
	local e = estados[player]
	if not e or e.nivel ~= indice or e.concluindo then
		return
	end
	e.concluindo = true
	local tempo = workspace:GetServerTimeNow() - e.inicio
	local anterior = e.melhores[indice]
	local novoRecorde = anterior == nil or tempo < anterior
	if novoRecorde then
		e.melhores[indice] = tempo
	end
	if indice < TOTAL then
		e.desbloqueado = math.max(e.desbloqueado, indice + 1)
	end
	local ultimo = indice == TOTAL
	local estrelasTotais = 0
	for i = 1, TOTAL do
		if e.melhores[i] then
			estrelasTotais += Config.estrelas(i, e.melhores[i])
		end
	end

	rNivelConcluido:FireClient(player, {
		indice = indice,
		total = TOTAL,
		nome = Config.NIVEIS[indice].nome,
		tempo = tempo,
		melhor = e.melhores[indice],
		novoRecorde = novoRecorde,
		estrelas = Config.estrelas(indice, tempo),
		coletadas = contar(e.coletadas),
		totalMoedas = #labirintos[indice].moedas,
		ultimo = ultimo,
		espera = Config.ESPERA_PROXIMO_NIVEL,
		estrelasTotais = estrelasTotais,
		estrelasMaximas = TOTAL * 3,
	})
	rEstado:FireClient(player, pacoteEstado(e))
	task.spawn(salvar, player)

	if not ultimo then
		local sessao = e.sessao
		task.delay(Config.ESPERA_PROXIMO_NIVEL, function()
			if estados[player] == e and e.sessao == sessao and player.Parent then
				iniciarNivel(player, indice + 1)
			end
		end)
	end
end

local function jogadorDoToque(hit)
	local modelo = hit:FindFirstAncestorOfClass("Model")
	if not modelo then
		return nil
	end
	local player = Players:GetPlayerFromCharacter(modelo)
	if not player then
		return nil
	end
	local hum = modelo:FindFirstChildOfClass("Humanoid")
	if not hum or hum.Health <= 0 then
		return nil
	end
	return player
end

for indice, dados in labirintos do
	dados.saida.Touched:Connect(function(hit)
		local player = jogadorDoToque(hit)
		if player then
			concluirNivel(player, indice)
		end
	end)
	for id, moeda in dados.moedas do
		moeda.Touched:Connect(function(hit)
			local player = jogadorDoToque(hit)
			local e = player and estados[player]
			if not e or e.nivel ~= indice or e.concluindo or e.coletadas[id] then
				return
			end
			e.coletadas[id] = true
			e.moedas += 1
			if e.stats then
				e.stats.Moedas.Value = e.moedas
			end
			rMoedaColetada:FireClient(player, {
				nivel = indice,
				id = id,
				coletadas = contar(e.coletadas),
				totalMoedas = #dados.moedas,
				moedas = e.moedas,
			})
		end)
	end
end

------------------------------------------------------------------------
-- Pedidos do cliente
------------------------------------------------------------------------
rPronto.OnServerEvent:Connect(function(player)
	local e = estados[player]
	if not e then
		return
	end
	rEstado:FireClient(player, pacoteEstado(e))
	if e.nivel then
		rNivelIniciado:FireClient(player, pacoteNivel(e))
	end
end)

rEscolherNivel.OnServerEvent:Connect(function(player, indice)
	local e = estados[player]
	if not e or typeof(indice) ~= "number" then
		return
	end
	indice = math.floor(indice)
	if indice < 1 or indice > TOTAL then
		return
	end
	if indice > e.desbloqueado then
		rAviso:FireClient(player, "🔒 Termine o nível anterior para desbloquear este.")
		return
	end
	if os.clock() - e.ultimaAcao < 1 then
		return
	end
	e.ultimaAcao = os.clock()
	iniciarNivel(player, indice)
end)

rReiniciar.OnServerEvent:Connect(function(player)
	local e = estados[player]
	if not e or not e.nivel or os.clock() - e.ultimaAcao < 1 then
		return
	end
	e.ultimaAcao = os.clock()
	iniciarNivel(player, e.nivel)
end)

rPedirDica.OnServerEvent:Connect(function(player)
	local e = estados[player]
	if not e or not e.nivel or e.concluindo then
		return
	end
	local restante = Config.COOLDOWN_DICA - (os.clock() - e.ultimaDica)
	if restante > 0 then
		rAviso:FireClient(player, ("💡 Próxima dica em %ds"):format(math.ceil(restante)))
		return
	end
	local hrp = raizDe(player)
	if not hrp then
		return
	end
	local t = Config.NIVEIS[e.nivel].tamanho
	local cx, cy = Config.celulaDaPosicao(e.nivel, hrp.Position)
	if cx < 1 or cx > t or cy < 1 or cy > t then
		rAviso:FireClient(player, "Você está fora do labirinto!")
		return
	end
	local caminho = Gerador.caminho(labirintos[e.nivel].lab, cx, cy, t, t)
	if not caminho then
		return
	end
	e.ultimaDica = os.clock()
	local pontos = {}
	for i = 2, math.min(#caminho, Config.PASSOS_DICA + 1) do
		local c = caminho[i]
		table.insert(pontos, Config.centroCelula(e.nivel, c.x, c.y))
	end
	rDica:FireClient(player, {
		pontos = pontos,
		duracao = Config.DURACAO_DICA,
		cooldown = Config.COOLDOWN_DICA,
		restantes = #caminho - 1,
	})
end)

------------------------------------------------------------------------
-- Entrada e saída de jogadores
------------------------------------------------------------------------
local function prepararStats(player, e)
	local ls = player:FindFirstChild("leaderstats")
	if not ls then
		ls = Instance.new("Folder")
		ls.Name = "leaderstats"
		ls.Parent = player
	end
	local function valor(nome, inicial)
		local v = ls:FindFirstChild(nome)
		if not v then
			v = Instance.new("IntValue")
			v.Name = nome
			v.Parent = ls
		end
		v.Value = inicial
		return v
	end
	e.stats = {
		Nivel = valor("Nivel", e.desbloqueado),
		Moedas = valor("Moedas", e.moedas),
	}
end

local function aoEntrar(player)
	local dados = carregar(player)
	if not player.Parent then
		return
	end
	local e = {
		carregado = true,
		desbloqueado = dados.desbloqueado,
		moedas = dados.moedas,
		melhores = dados.melhores,
		nivel = nil,
		inicio = 0,
		coletadas = {},
		concluindo = false,
		sessao = 0,
		ultimaDica = -math.huge,
		ultimaAcao = -math.huge,
	}
	estados[player] = e
	prepararStats(player, e)
	rEstado:FireClient(player, pacoteEstado(e))

	local function aoNascer(char)
		char:WaitForChild("HumanoidRootPart", 10)
		task.wait(0.1)
		if estados[player] ~= e then
			return
		end
		if e.nivel then
			-- Renasceu (morreu/resetou): volta ao início do nível; o tempo continua.
			teleportarParaInicio(player, e.nivel)
		elseif Config.TELEPORTAR_AO_ENTRAR then
			iniciarNivel(player, e.desbloqueado)
		end
	end
	player.CharacterAdded:Connect(aoNascer)
	if player.Character then
		task.spawn(aoNascer, player.Character)
	end
end

Players.PlayerAdded:Connect(aoEntrar)
for _, p in Players:GetPlayers() do
	task.spawn(aoEntrar, p)
end

Players.PlayerRemoving:Connect(function(player)
	salvar(player)
	estados[player] = nil
end)

game:BindToClose(function()
	for _, p in Players:GetPlayers() do
		salvar(p)
	end
end)

-- Proteção contra quedas
task.spawn(function()
	while true do
		task.wait(0.5)
		for player, e in estados do
			if e.nivel then
				local hrp = raizDe(player)
				if hrp and hrp.Position.Y < Config.origemDoNivel(e.nivel).Y - Config.QUEDA_MAXIMA then
					teleportarParaInicio(player, e.nivel)
					rAviso:FireClient(player, "Opa! Você caiu. De volta ao início.")
				end
			end
		end
	end
end)

print(("[Labirinto] %d labirintos construídos."):format(TOTAL))
]==])
instalar('StarterPlayer.StarterPlayerScripts', nil, 'LabirintoUI', 'LocalScript', [==[
--!nonstrict
-- Interface dos labirintos: HUD (nível, cronômetro, moedas), botões de Dica /
-- Reiniciar / Níveis, menu de níveis, tela de nível concluído e de vitória final,
-- rastro da dica, giro das moedas e iluminação de cada labirinto.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local CollectionService = game:GetService("CollectionService")
local Lighting = game:GetService("Lighting")

local player = Players.LocalPlayer
local remotes = ReplicatedStorage:WaitForChild("LabirintoRemotes")
local function R(nome)
	return remotes:WaitForChild(nome)
end

------------------------------------------------------------------------
-- Estilo
------------------------------------------------------------------------
local COR = {
	fundo = Color3.fromRGB(16, 18, 28),
	painel = Color3.fromRGB(26, 29, 44),
	cartao = Color3.fromRGB(36, 40, 60),
	borda = Color3.fromRGB(70, 76, 110),
	texto = Color3.fromRGB(240, 242, 255),
	suave = Color3.fromRGB(160, 166, 196),
	ouro = Color3.fromRGB(255, 200, 60),
	verde = Color3.fromRGB(70, 200, 120),
	azul = Color3.fromRGB(70, 140, 255),
	vermelho = Color3.fromRGB(235, 80, 80),
	cinza = Color3.fromRGB(90, 94, 116),
}
local FONTE = Enum.Font.GothamBold
local FONTE_TITULO = Enum.Font.FredokaOne

local function novo(classe, props, filhos)
	local o = Instance.new(classe)
	for k, v in props or {} do
		if k ~= "Parent" then
			o[k] = v
		end
	end
	for _, f in filhos or {} do
		f.Parent = o
	end
	if props and props.Parent then
		o.Parent = props.Parent
	end
	return o
end

local function cantos(r)
	return novo("UICorner", { CornerRadius = UDim.new(0, r or 12) })
end

local function contorno(cor, esp)
	return novo("UIStroke", { Color = cor or COR.borda, Thickness = esp or 2, ApplyStrokeMode = Enum.ApplyStrokeMode.Border })
end

local function texto(props)
	local p = {
		BackgroundTransparency = 1,
		Font = FONTE,
		TextColor3 = COR.texto,
		TextScaled = true,
	}
	for k, v in props do
		if k ~= "MaxTextSize" then
			p[k] = v
		end
	end
	local t = novo("TextLabel", p)
	novo("UITextSizeConstraint", { MaxTextSize = props.MaxTextSize or 40, Parent = t })
	return t
end

local function tween(obj, tempo, props, estilo)
	local tw = TweenService:Create(obj, TweenInfo.new(tempo, estilo or Enum.EasingStyle.Quad, Enum.EasingDirection.Out), props)
	tw:Play()
	return tw
end

local function botao(props)
	local cor = props.Cor or COR.azul
	local b = novo("TextButton", {
		Name = props.Name or "Botao",
		Size = props.Size or UDim2.fromOffset(160, 46),
		Position = props.Position or UDim2.new(),
		AnchorPoint = props.AnchorPoint or Vector2.zero,
		BackgroundColor3 = cor,
		AutoButtonColor = false,
		Text = "",
		Parent = props.Parent,
	}, { cantos(10), contorno(Color3.new(0, 0, 0), 1.5) })
	local rotulo = texto({
		Name = "Rotulo",
		Size = UDim2.new(1, -16, 1, -12),
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Text = props.Text or "",
		MaxTextSize = props.MaxTextSize or 22,
		Parent = b,
	})
	local escala = novo("UIScale", { Parent = b })
	b.MouseEnter:Connect(function()
		tween(b, 0.12, { BackgroundColor3 = cor:Lerp(Color3.new(1, 1, 1), 0.15) })
		tween(escala, 0.12, { Scale = 1.04 })
	end)
	b.MouseLeave:Connect(function()
		tween(b, 0.12, { BackgroundColor3 = cor })
		tween(escala, 0.12, { Scale = 1 })
	end)
	b.MouseButton1Down:Connect(function()
		tween(escala, 0.06, { Scale = 0.95 })
	end)
	b.MouseButton1Up:Connect(function()
		tween(escala, 0.1, { Scale = 1.04 })
	end)
	return b, rotulo
end

local function formatarTempo(seg)
	if not seg then
		return "--:--.-"
	end
	seg = math.max(0, seg)
	local m = math.floor(seg / 60)
	local s = seg - m * 60
	return ("%02d:%04.1f"):format(m, s)
end

local function estrelasPara(tempo, alvo)
	if not tempo then
		return 0
	end
	if tempo <= alvo then
		return 3
	elseif tempo <= alvo * 1.5 then
		return 2
	end
	return 1
end

local function textoEstrelas(n)
	return string.rep("★", n) .. string.rep("☆", 3 - n)
end

------------------------------------------------------------------------
-- ScreenGui
------------------------------------------------------------------------
local gui = novo("ScreenGui", {
	Name = "LabirintoHUD",
	ResetOnSpawn = false,
	IgnoreGuiInset = true,
	ZIndexBehavior = Enum.ZIndexBehavior.Sibling,
	DisplayOrder = 5,
	Parent = player:WaitForChild("PlayerGui"),
})
local escalaGui = novo("UIScale", { Parent = gui })
local function ajustarEscala()
	local cam = workspace.CurrentCamera
	if cam then
		local v = cam.ViewportSize
		escalaGui.Scale = math.clamp(math.min(v.X / 1280, v.Y / 760), 0.55, 1.15)
	end
end
ajustarEscala()
workspace:GetPropertyChangedSignal("CurrentCamera"):Connect(ajustarEscala)
if workspace.CurrentCamera then
	workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(ajustarEscala)
end

-- HUD superior ---------------------------------------------------------
local hud = novo("Frame", {
	Name = "HUD",
	Size = UDim2.fromOffset(560, 70),
	Position = UDim2.new(0.5, 0, 0, 64),
	AnchorPoint = Vector2.new(0.5, 0),
	BackgroundColor3 = COR.fundo,
	BackgroundTransparency = 0.15,
	Visible = false,
	Parent = gui,
}, { cantos(16), contorno(COR.borda, 2) })

local hudNivel = texto({
	Size = UDim2.new(0.38, -16, 0, 22),
	Position = UDim2.fromOffset(16, 10),
	Text = "NÍVEL 1/3",
	TextColor3 = COR.ouro,
	TextXAlignment = Enum.TextXAlignment.Left,
	MaxTextSize = 16,
	Parent = hud,
})
local hudNome = texto({
	Size = UDim2.new(0.38, -16, 0, 26),
	Position = UDim2.fromOffset(16, 34),
	Text = "",
	Font = FONTE_TITULO,
	TextXAlignment = Enum.TextXAlignment.Left,
	MaxTextSize = 22,
	Parent = hud,
})
local hudTempo = texto({
	Size = UDim2.new(0.3, 0, 0, 40),
	Position = UDim2.new(0.5, 0, 0, 8),
	AnchorPoint = Vector2.new(0.5, 0),
	Text = "00:00.0",
	Font = Enum.Font.RobotoMono,
	MaxTextSize = 34,
	Parent = hud,
})
local hudRecorde = texto({
	Size = UDim2.new(0.3, 0, 0, 16),
	Position = UDim2.new(0.5, 0, 0, 48),
	AnchorPoint = Vector2.new(0.5, 0),
	Text = "Recorde: --:--.-",
	TextColor3 = COR.suave,
	MaxTextSize = 13,
	Parent = hud,
})
local hudMoedas = texto({
	Size = UDim2.new(0.3, -16, 0, 36),
	Position = UDim2.new(1, -16, 0.5, 0),
	AnchorPoint = Vector2.new(1, 0.5),
	Text = "🪙 0/0",
	TextColor3 = COR.ouro,
	TextXAlignment = Enum.TextXAlignment.Right,
	MaxTextSize = 26,
	Parent = hud,
})

-- Botões laterais (lado direito, no meio, longe do botão de pulo do celular)
local barra = novo("Frame", {
	Name = "Botoes",
	Size = UDim2.fromOffset(170, 170),
	Position = UDim2.new(1, -16, 0.42, 0),
	AnchorPoint = Vector2.new(1, 0.5),
	BackgroundTransparency = 1,
	Parent = gui,
}, {
	novo("UIListLayout", {
		Padding = UDim.new(0, 10),
		HorizontalAlignment = Enum.HorizontalAlignment.Right,
		SortOrder = Enum.SortOrder.LayoutOrder,
	}),
})
local btnDica, rotDica = botao({ Text = "💡 Dica", Cor = Color3.fromRGB(230, 160, 30), Parent = barra })
btnDica.LayoutOrder = 1
local btnReiniciar = botao({ Text = "↺ Reiniciar", Cor = COR.vermelho, Parent = barra })
btnReiniciar.LayoutOrder = 2
local btnNiveis = botao({ Text = "🗺 Níveis", Cor = COR.azul, Parent = barra })
btnNiveis.LayoutOrder = 3

-- Aviso (toast) ---------------------------------------------------------
local aviso = texto({
	Size = UDim2.fromOffset(620, 40),
	Position = UDim2.new(0.5, 0, 1, -150),
	AnchorPoint = Vector2.new(0.5, 0.5),
	Text = "",
	TextTransparency = 1,
	TextStrokeTransparency = 1,
	MaxTextSize = 26,
	Parent = gui,
})
local avisoId = 0
local function mostrarAviso(msg, cor)
	avisoId += 1
	local meu = avisoId
	aviso.Text = msg
	aviso.TextColor3 = cor or COR.texto
	tween(aviso, 0.2, { TextTransparency = 0, TextStrokeTransparency = 0.3 })
	task.delay(2.8, function()
		if avisoId == meu then
			tween(aviso, 0.5, { TextTransparency = 1, TextStrokeTransparency = 1 })
		end
	end)
end

-- Faixa de início de nível ---------------------------------------------
local faixa = novo("Frame", {
	Size = UDim2.new(1, 0, 0, 120),
	Position = UDim2.fromScale(0.5, 0.36),
	AnchorPoint = Vector2.new(0.5, 0.5),
	BackgroundColor3 = Color3.new(0, 0, 0),
	BackgroundTransparency = 1,
	Visible = false,
	Parent = gui,
})
local faixaSub = texto({
	Size = UDim2.new(1, 0, 0, 30),
	Position = UDim2.fromOffset(0, 14),
	Text = "",
	TextColor3 = COR.ouro,
	MaxTextSize = 26,
	Parent = faixa,
})
local faixaTitulo = texto({
	Size = UDim2.new(1, 0, 0, 60),
	Position = UDim2.fromOffset(0, 46),
	Text = "",
	Font = FONTE_TITULO,
	MaxTextSize = 56,
	Parent = faixa,
})
local faixaId = 0
local function mostrarFaixa(sub, titulo)
	faixaId += 1
	local meu = faixaId
	faixaSub.Text, faixaTitulo.Text = sub, titulo
	faixa.Visible = true
	faixa.BackgroundTransparency = 1
	faixaSub.TextTransparency, faixaTitulo.TextTransparency = 1, 1
	tween(faixa, 0.3, { BackgroundTransparency = 0.45 })
	tween(faixaSub, 0.3, { TextTransparency = 0 })
	tween(faixaTitulo, 0.3, { TextTransparency = 0 })
	task.delay(2.4, function()
		if faixaId ~= meu then
			return
		end
		tween(faixa, 0.5, { BackgroundTransparency = 1 })
		tween(faixaSub, 0.5, { TextTransparency = 1 })
		tween(faixaTitulo, 0.5, { TextTransparency = 1 }).Completed:Wait()
		if faixaId == meu then
			faixa.Visible = false
		end
	end)
end

-- Fundo escuro para janelas ---------------------------------------------
local escurecer = novo("Frame", {
	Size = UDim2.fromScale(1, 1),
	BackgroundColor3 = Color3.new(0, 0, 0),
	BackgroundTransparency = 0.45,
	Active = true, -- bloqueia cliques no que está atrás da janela
	Visible = false,
	ZIndex = 10,
	Parent = gui,
})

local function janela(nome, largura, altura)
	local j = novo("Frame", {
		Name = nome,
		Size = UDim2.fromOffset(largura, altura),
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = COR.painel,
		Visible = false,
		ZIndex = 11,
		Parent = gui,
	}, { cantos(18), contorno(COR.borda, 3) })
	local escala = novo("UIScale", { Parent = j })
	return j, escala
end

local janelaAberta = nil
local function abrir(j, escala)
	if janelaAberta and janelaAberta ~= j then
		janelaAberta.Visible = false
	end
	janelaAberta = j
	escurecer.Visible = true
	j.Visible = true
	escala.Scale = 0.85
	tween(escala, 0.25, { Scale = 1 }, Enum.EasingStyle.Back)
end
local function fechar(j)
	j.Visible = false
	if janelaAberta == j then
		janelaAberta = nil
		escurecer.Visible = false
	end
end

------------------------------------------------------------------------
-- Estado local
------------------------------------------------------------------------
local estado = nil -- pacote "Estado" do servidor
local nivel = nil -- pacote "NivelIniciado" do servidor
local rodando = false
local fimDicaCooldown = 0

------------------------------------------------------------------------
-- Menu de níveis
------------------------------------------------------------------------
local jNiveis, eNiveis = janela("Niveis", 660, 380)
texto({
	Size = UDim2.new(1, -120, 0, 44),
	Position = UDim2.fromOffset(24, 18),
	Text = "🗺 Escolha o labirinto",
	Font = FONTE_TITULO,
	TextXAlignment = Enum.TextXAlignment.Left,
	MaxTextSize = 32,
	ZIndex = 12,
	Parent = jNiveis,
})
local resumo = texto({
	Size = UDim2.new(1, -48, 0, 20),
	Position = UDim2.fromOffset(24, 62),
	Text = "",
	TextColor3 = COR.suave,
	TextXAlignment = Enum.TextXAlignment.Left,
	MaxTextSize = 16,
	ZIndex = 12,
	Parent = jNiveis,
})
local btnFechar = botao({
	Text = "✕",
	Cor = COR.cinza,
	Size = UDim2.fromOffset(44, 44),
	Position = UDim2.new(1, -18, 0, 18),
	AnchorPoint = Vector2.new(1, 0),
	Parent = jNiveis,
})
btnFechar.ZIndex = 12
btnFechar.Rotulo.ZIndex = 12
btnFechar.MouseButton1Click:Connect(function()
	fechar(jNiveis)
end)

local listaCartoes = novo("Frame", {
	Size = UDim2.new(1, -48, 0, 250),
	Position = UDim2.fromOffset(24, 100),
	BackgroundTransparency = 1,
	ZIndex = 12,
	Parent = jNiveis,
}, {
	novo("UIListLayout", {
		FillDirection = Enum.FillDirection.Horizontal,
		Padding = UDim.new(0, 18),
		HorizontalAlignment = Enum.HorizontalAlignment.Center,
		SortOrder = Enum.SortOrder.LayoutOrder,
	}),
})

local cartoes = {}
local function criarCartao(i)
	local c = novo("Frame", {
		Size = UDim2.fromOffset(186, 250),
		BackgroundColor3 = COR.cartao,
		LayoutOrder = i,
		ZIndex = 12,
		Parent = listaCartoes,
	}, { cantos(14), contorno(COR.borda, 2) })
	local numero = texto({
		Size = UDim2.new(1, 0, 0, 54),
		Position = UDim2.fromOffset(0, 10),
		Text = tostring(i),
		Font = FONTE_TITULO,
		TextColor3 = COR.ouro,
		MaxTextSize = 48,
		ZIndex = 13,
		Parent = c,
	})
	local nome = texto({
		Size = UDim2.new(1, -16, 0, 40),
		Position = UDim2.fromOffset(8, 64),
		Text = "",
		MaxTextSize = 18,
		TextWrapped = true,
		ZIndex = 13,
		Parent = c,
	})
	local info = texto({
		Size = UDim2.new(1, -16, 0, 18),
		Position = UDim2.fromOffset(8, 106),
		Text = "",
		TextColor3 = COR.suave,
		MaxTextSize = 14,
		ZIndex = 13,
		Parent = c,
	})
	local estrelas = texto({
		Size = UDim2.new(1, -16, 0, 28),
		Position = UDim2.fromOffset(8, 128),
		Text = "☆☆☆",
		TextColor3 = COR.ouro,
		MaxTextSize = 26,
		ZIndex = 13,
		Parent = c,
	})
	local recorde = texto({
		Size = UDim2.new(1, -16, 0, 18),
		Position = UDim2.fromOffset(8, 160),
		Text = "",
		TextColor3 = COR.suave,
		MaxTextSize = 14,
		ZIndex = 13,
		Parent = c,
	})
	local jogar, rotJogar = botao({
		Text = "Jogar",
		Cor = COR.verde,
		Size = UDim2.new(1, -24, 0, 42),
		Position = UDim2.new(0.5, 0, 1, -12),
		AnchorPoint = Vector2.new(0.5, 1),
		Parent = c,
	})
	jogar.ZIndex = 13
	rotJogar.ZIndex = 13
	jogar.MouseButton1Click:Connect(function()
		if estado and i <= estado.desbloqueado then
			fechar(jNiveis)
			R("EscolherNivel"):FireServer(i)
		else
			mostrarAviso("🔒 Termine o nível anterior para desbloquear este.", COR.vermelho)
		end
	end)
	cartoes[i] = { frame = c, numero = numero, nome = nome, info = info, estrelas = estrelas, recorde = recorde, jogar = jogar, rotulo = rotJogar }
end

local function atualizarMenu()
	if not estado then
		return
	end
	local totalEstrelas = 0
	for i = 1, estado.total do
		if not cartoes[i] then
			criarCartao(i)
		end
		local c = cartoes[i]
		local n = estado.niveis[i]
		local melhor = estado.melhores[tostring(i)]
		local liberado = i <= estado.desbloqueado
		local est = estrelasPara(melhor, n.tempoAlvo)
		totalEstrelas += est
		c.nome.Text = n.nome
		c.info.Text = ("%dx%d  •  🪙 %d"):format(n.tamanho, n.tamanho, n.moedas)
		c.estrelas.Text = textoEstrelas(est)
		c.recorde.Text = melhor and ("Recorde: " .. formatarTempo(melhor)) or ("Meta ★★★: " .. formatarTempo(n.tempoAlvo))
		c.numero.Text = liberado and tostring(i) or "🔒"
		c.frame.BackgroundColor3 = liberado and COR.cartao or Color3.fromRGB(28, 30, 42)
		c.jogar.BackgroundColor3 = liberado and COR.verde or COR.cinza
		c.rotulo.Text = liberado and (nivel and nivel.indice == i and "Recomeçar" or "Jogar") or "Bloqueado"
	end
	resumo.Text = ("⭐ %d/%d estrelas   •   🪙 %d moedas   •   %d/%d liberados"):format(
		totalEstrelas,
		estado.total * 3,
		estado.moedas,
		estado.desbloqueado,
		estado.total
	)
end

btnNiveis.MouseButton1Click:Connect(function()
	if jNiveis.Visible then
		fechar(jNiveis)
	else
		atualizarMenu()
		abrir(jNiveis, eNiveis)
	end
end)

------------------------------------------------------------------------
-- Tela de nível concluído / vitória final
------------------------------------------------------------------------
local jFim, eFim = janela("Concluido", 460, 400)
local fimTitulo = texto({
	Size = UDim2.new(1, -40, 0, 46),
	Position = UDim2.fromOffset(20, 18),
	Text = "Nível concluído!",
	Font = FONTE_TITULO,
	TextColor3 = COR.ouro,
	MaxTextSize = 36,
	ZIndex = 12,
	Parent = jFim,
})
local fimSub = texto({
	Size = UDim2.new(1, -40, 0, 22),
	Position = UDim2.fromOffset(20, 64),
	Text = "",
	TextColor3 = COR.suave,
	MaxTextSize = 18,
	ZIndex = 12,
	Parent = jFim,
})
local fimEstrelas = {}
for k = 1, 3 do
	local e = texto({
		Size = UDim2.fromOffset(64, 64),
		Position = UDim2.new(0.5, (k - 2) * 76, 0, 124),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Text = "★",
		TextColor3 = COR.cinza,
		MaxTextSize = 60,
		ZIndex = 12,
		Parent = jFim,
	})
	fimEstrelas[k] = { label = e, escala = novo("UIScale", { Parent = e }) }
end
local fimTempo = texto({
	Size = UDim2.new(1, -40, 0, 30),
	Position = UDim2.fromOffset(20, 166),
	Text = "",
	Font = Enum.Font.RobotoMono,
	MaxTextSize = 26,
	ZIndex = 12,
	Parent = jFim,
})
local fimDetalhes = texto({
	Size = UDim2.new(1, -40, 0, 22),
	Position = UDim2.fromOffset(20, 200),
	Text = "",
	TextColor3 = COR.suave,
	MaxTextSize = 17,
	ZIndex = 12,
	Parent = jFim,
})
local fimRecorde = texto({
	Size = UDim2.new(1, -40, 0, 26),
	Position = UDim2.fromOffset(20, 228),
	Text = "🏆 NOVO RECORDE!",
	TextColor3 = COR.verde,
	MaxTextSize = 22,
	ZIndex = 12,
	Parent = jFim,
})
local fimContagem = texto({
	Size = UDim2.new(1, -40, 0, 20),
	Position = UDim2.fromOffset(20, 262),
	Text = "",
	TextColor3 = COR.suave,
	MaxTextSize = 16,
	ZIndex = 12,
	Parent = jFim,
})
local btnProximo, rotProximo = botao({
	Text = "Próximo ▶",
	Cor = COR.verde,
	Size = UDim2.new(0.5, -30, 0, 50),
	Position = UDim2.new(1, -20, 1, -20),
	AnchorPoint = Vector2.new(1, 1),
	Parent = jFim,
})
local btnRepetir, rotRepetir = botao({
	Text = "↺ Repetir",
	Cor = COR.azul,
	Size = UDim2.new(0.5, -30, 0, 50),
	Position = UDim2.new(0, 20, 1, -20),
	AnchorPoint = Vector2.new(0, 1),
	Parent = jFim,
})
for _, b in { btnProximo, btnRepetir } do
	b.ZIndex = 12
	b.Rotulo.ZIndex = 12
end

local ultimoConcluido = nil
local contagemId = 0

btnProximo.MouseButton1Click:Connect(function()
	if not ultimoConcluido then
		return
	end
	contagemId += 1
	fechar(jFim)
	if ultimoConcluido.ultimo then
		atualizarMenu()
		abrir(jNiveis, eNiveis)
	else
		R("EscolherNivel"):FireServer(ultimoConcluido.indice + 1)
	end
end)
btnRepetir.MouseButton1Click:Connect(function()
	if not ultimoConcluido then
		return
	end
	contagemId += 1
	fechar(jFim)
	R("EscolherNivel"):FireServer(ultimoConcluido.ultimo and 1 or ultimoConcluido.indice)
end)

local function mostrarConclusao(d)
	ultimoConcluido = d
	contagemId += 1
	local meu = contagemId
	if d.ultimo then
		fimTitulo.Text = "🏆 Você escapou de tudo!"
		fimSub.Text = ("Todos os %d labirintos concluídos  •  ⭐ %d/%d"):format(d.total, d.estrelasTotais, d.estrelasMaximas)
		rotProximo.Text = "🗺 Níveis"
		rotRepetir.Text = "↺ Do começo"
	else
		fimTitulo.Text = "Nível concluído!"
		fimSub.Text = ("%d/%d  •  %s"):format(d.indice, d.total, d.nome)
		rotProximo.Text = "Próximo ▶"
		rotRepetir.Text = "↺ Repetir"
	end
	fimTempo.Text = "⏱ " .. formatarTempo(d.tempo)
	fimDetalhes.Text = ("Recorde: %s   •   🪙 %d/%d moedas"):format(formatarTempo(d.melhor), d.coletadas, d.totalMoedas)
	fimRecorde.Visible = d.novoRecorde
	fimContagem.Text = ""
	for k = 1, 3 do
		local e = fimEstrelas[k]
		e.label.TextColor3 = COR.cinza
		e.escala.Scale = 1
	end
	abrir(jFim, eFim)

	task.spawn(function()
		task.wait(0.35)
		for k = 1, d.estrelas do
			if contagemId ~= meu then
				return
			end
			local e = fimEstrelas[k]
			e.label.TextColor3 = COR.ouro
			e.escala.Scale = 1.6
			tween(e.escala, 0.3, { Scale = 1 }, Enum.EasingStyle.Back)
			task.wait(0.25)
		end
	end)

	if not d.ultimo then
		task.spawn(function()
			for s = d.espera, 1, -1 do
				if contagemId ~= meu then
					return
				end
				fimContagem.Text = ("Próximo labirinto em %d..."):format(s)
				task.wait(1)
			end
			if contagemId == meu then
				fechar(jFim)
			end
		end)
	end
end

------------------------------------------------------------------------
-- Moedas: giro e coletadas (escondidas só para quem coletou)
------------------------------------------------------------------------
local moedas = {} -- [Part] = CFrame base
local coletadasLocal = {} -- ["nivel:id"] = true

local function chaveMoeda(m)
	return ("%s:%s"):format(tostring(m:GetAttribute("Nivel")), tostring(m:GetAttribute("Id")))
end

local function aplicarVisibilidade(m)
	local escondida = coletadasLocal[chaveMoeda(m)] == true
	m.Transparency = escondida and 1 or 0
	local luz = m:FindFirstChildOfClass("PointLight")
	if luz then
		luz.Enabled = not escondida
	end
end

local function registrarMoeda(m)
	if m:IsA("BasePart") then
		moedas[m] = m.CFrame
		aplicarVisibilidade(m)
	end
end
for _, m in CollectionService:GetTagged("LabirintoMoeda") do
	registrarMoeda(m)
end
CollectionService:GetInstanceAddedSignal("LabirintoMoeda"):Connect(registrarMoeda)
CollectionService:GetInstanceRemovedSignal("LabirintoMoeda"):Connect(function(m)
	moedas[m] = nil
end)

local function atualizarTodasMoedas()
	for m in moedas do
		aplicarVisibilidade(m)
	end
end

local function efeitoColeta(m)
	local fx = m:Clone()
	fx:ClearAllChildren()
	CollectionService:RemoveTag(fx, "LabirintoMoeda")
	fx.Transparency = 0
	fx.Material = Enum.Material.Neon
	fx.Parent = workspace
	tween(fx, 0.45, { Size = fx.Size * 2.2, Transparency = 1, CFrame = fx.CFrame + Vector3.new(0, 4, 0) })
	task.delay(0.5, function()
		fx:Destroy()
	end)
end

------------------------------------------------------------------------
-- Dica: rastro luminoso até a saída
------------------------------------------------------------------------
local pastaDica = Instance.new("Folder")
pastaDica.Name = "LabirintoDica"
pastaDica.Parent = workspace

local function mostrarDica(d)
	pastaDica:ClearAllChildren()
	fimDicaCooldown = os.clock() + d.cooldown
	for i, p in d.pontos do
		local bola = Instance.new("Part")
		bola.Shape = Enum.PartType.Ball
		bola.Size = Vector3.new(1.6, 1.6, 1.6)
		bola.Position = p + Vector3.new(0, 1.4, 0)
		bola.Anchored = true
		bola.CanCollide = false
		bola.CanQuery = false
		bola.CanTouch = false
		bola.CastShadow = false
		bola.Material = Enum.Material.Neon
		bola.Color = Color3.fromRGB(120, 230, 255):Lerp(Color3.fromRGB(255, 220, 90), (i - 1) / math.max(1, #d.pontos - 1))
		bola.Transparency = 1
		bola.Parent = pastaDica
		task.delay(i * 0.05, function()
			if bola.Parent then
				tween(bola, 0.2, { Transparency = 0.1 })
			end
		end)
		task.delay(d.duracao + i * 0.03, function()
			if bola.Parent then
				tween(bola, 0.4, { Transparency = 1, Size = Vector3.new(0.2, 0.2, 0.2) })
				task.delay(0.45, function()
					bola:Destroy()
				end)
			end
		end)
	end
	mostrarAviso(("💡 Siga as luzes! Faltam %d passos até a saída."):format(d.restantes), COR.ouro)
end

btnDica.MouseButton1Click:Connect(function()
	if not nivel then
		mostrarAviso("Entre em um labirinto primeiro (botão Níveis).")
		return
	end
	local restante = fimDicaCooldown - os.clock()
	if restante > 0 then
		mostrarAviso(("💡 Próxima dica em %ds"):format(math.ceil(restante)))
		return
	end
	R("PedirDica"):FireServer()
end)

btnReiniciar.MouseButton1Click:Connect(function()
	if not nivel then
		mostrarAviso("Entre em um labirinto primeiro (botão Níveis).")
		return
	end
	R("Reiniciar"):FireServer()
end)

------------------------------------------------------------------------
-- Iluminação de cada labirinto (só no cliente)
------------------------------------------------------------------------
local function aplicarIluminacao(il)
	if not il then
		return
	end
	local info = TweenInfo.new(1.5)
	TweenService:Create(Lighting, info, {
		ClockTime = il.ClockTime,
		Brightness = il.Brightness,
		Ambient = il.Ambient,
		OutdoorAmbient = il.OutdoorAmbient,
		FogColor = il.FogColor,
		FogEnd = il.FogEnd,
	}):Play()
	local atm = Lighting:FindFirstChildOfClass("Atmosphere")
	if atm then
		-- Com Atmosphere o Fog clássico é ignorado; ajustamos a névoa dela.
		TweenService:Create(atm, info, { Density = il.Densidade, Color = il.FogColor, Decay = il.FogColor }):Play()
	end
end

------------------------------------------------------------------------
-- Eventos do servidor
------------------------------------------------------------------------
local function atualizarHudMoedas(coletadas, total)
	hudMoedas.Text = ("🪙 %d/%d"):format(coletadas, total)
end

R("Estado").OnClientEvent:Connect(function(d)
	estado = d
	if jNiveis.Visible then
		atualizarMenu()
	end
	if not d.teleportarAoEntrar and not nivel and not jNiveis.Visible and not jFim.Visible then
		-- Ainda fora de um labirinto: mostra o menu para o jogador escolher.
		task.delay(1, function()
			if not nivel and not janelaAberta then
				atualizarMenu()
				abrir(jNiveis, eNiveis)
			end
		end)
	end
end)

R("NivelIniciado").OnClientEvent:Connect(function(d)
	nivel = d
	rodando = true
	hud.Visible = true
	hudNivel.Text = ("NÍVEL %d/%d"):format(d.indice, d.total)
	hudNome.Text = d.nome
	hudRecorde.Text = "Recorde: " .. formatarTempo(d.melhor) .. "   •   Meta ★★★: " .. formatarTempo(d.tempoAlvo)
	hudTempo.TextColor3 = COR.texto
	atualizarHudMoedas(#d.coletadas, d.totalMoedas)
	fimDicaCooldown = os.clock() + (d.cooldownDica or 0)
	pastaDica:ClearAllChildren()

	-- Moedas deste nível: visíveis de novo, menos as que o servidor diz já coletadas.
	for k in coletadasLocal do
		if string.sub(k, 1, #tostring(d.indice) + 1) == tostring(d.indice) .. ":" then
			coletadasLocal[k] = nil
		end
	end
	for _, id in d.coletadas do
		coletadasLocal[("%d:%d"):format(d.indice, id)] = true
	end
	atualizarTodasMoedas()

	if jFim.Visible then
		contagemId += 1
		fechar(jFim)
	end
	if jNiveis.Visible then
		fechar(jNiveis)
	end
	aplicarIluminacao(d.iluminacao)
	mostrarFaixa(("NÍVEL %d DE %d"):format(d.indice, d.total), d.nome)
end)

R("NivelConcluido").OnClientEvent:Connect(function(d)
	rodando = false
	hudTempo.Text = formatarTempo(d.tempo)
	hudTempo.TextColor3 = COR.verde
	pastaDica:ClearAllChildren()
	mostrarConclusao(d)
end)

R("MoedaColetada").OnClientEvent:Connect(function(d)
	local chave = ("%d:%d"):format(d.nivel, d.id)
	coletadasLocal[chave] = true
	for m in moedas do
		if chaveMoeda(m) == chave then
			efeitoColeta(m)
			aplicarVisibilidade(m)
		end
	end
	atualizarHudMoedas(d.coletadas, d.totalMoedas)
	if estado then
		estado.moedas = d.moedas
	end
	if d.coletadas == d.totalMoedas then
		mostrarAviso("🪙 Todas as moedas deste labirinto!", COR.ouro)
	end
end)

R("Dica").OnClientEvent:Connect(mostrarDica)

R("Aviso").OnClientEvent:Connect(function(msg)
	mostrarAviso(msg)
end)

------------------------------------------------------------------------
-- Loop: cronômetro, botão da dica e giro das moedas
------------------------------------------------------------------------
RunService.RenderStepped:Connect(function()
	local agora = os.clock()
	if rodando and nivel then
		local t = workspace:GetServerTimeNow() - nivel.inicio
		hudTempo.Text = formatarTempo(t)
		if nivel.melhor and t > nivel.melhor then
			hudTempo.TextColor3 = Color3.fromRGB(255, 170, 120)
		end
	end

	local restante = fimDicaCooldown - agora
	if restante > 0 then
		rotDica.Text = ("💡 Dica (%ds)"):format(math.ceil(restante))
		btnDica.BackgroundTransparency = 0.4
	else
		rotDica.Text = "💡 Dica"
		btnDica.BackgroundTransparency = 0
	end

	local ang = agora * 2
	local sobe = math.sin(agora * 3) * 0.4
	for m, base in moedas do
		if m.Parent then
			m.CFrame = base * CFrame.new(0, sobe, 0) * CFrame.Angles(0, ang, 0)
		end
	end
end)

-- Avisa o servidor que a interface está pronta para receber o estado.
R("Pronto"):FireServer()
]==])
print('[Labirinto] Pronto! Aperte Play para testar.')
