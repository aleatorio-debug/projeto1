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
