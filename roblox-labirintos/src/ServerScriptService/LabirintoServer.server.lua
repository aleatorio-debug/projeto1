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
