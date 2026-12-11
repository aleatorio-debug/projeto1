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
