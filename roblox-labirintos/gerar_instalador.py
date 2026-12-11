#!/usr/bin/env python3
"""Gera INSTALADOR_COMMAND_BAR.lua: cole no Command Bar do Roblox Studio e aperte Enter."""
from pathlib import Path

base = Path(__file__).parent / "src"
arquivos = [
    # (arquivo, serviço, pasta dentro do serviço, nome, classe)
    ("ReplicatedStorage/Labirinto/Config.lua", "ReplicatedStorage", "Labirinto", "Config", "ModuleScript"),
    ("ReplicatedStorage/Labirinto/Gerador.lua", "ReplicatedStorage", "Labirinto", "Gerador", "ModuleScript"),
    ("ServerScriptService/LabirintoServer.server.lua", "ServerScriptService", None, "LabirintoServer", "Script"),
    ("StarterPlayer/StarterPlayerScripts/LabirintoUI.client.lua", "StarterPlayer.StarterPlayerScripts", None, "LabirintoUI", "LocalScript"),
]

partes = [
    "-- INSTALADOR DOS LABIRINTOS: cole tudo no Command Bar (View > Command Bar) e aperte Enter.",
    "-- Pode rodar de novo para atualizar: substitui os scripts com o mesmo nome.",
    "local function pai(caminho)",
    "\tlocal o = game",
    "\tfor nome in string.gmatch(caminho, '[^%.]+') do o = (o == game) and game:GetService(nome) or o:WaitForChild(nome) end",
    "\treturn o",
    "end",
    "local function instalar(servico, pasta, nome, classe, fonte)",
    "\tlocal p = pai(servico)",
    "\tif pasta then",
    "\t\tlocal f = p:FindFirstChild(pasta)",
    "\t\tif not f then f = Instance.new('Folder'); f.Name = pasta; f.Parent = p end",
    "\t\tp = f",
    "\tend",
    "\tlocal antigo = p:FindFirstChild(nome)",
    "\tif antigo then antigo:Destroy() end",
    "\tlocal s = Instance.new(classe)",
    "\ts.Name = nome",
    "\ts.Source = fonte",
    "\ts.Parent = p",
    "\tprint('[Labirinto] instalado: ' .. s:GetFullName())",
    "end",
]
for arq, servico, pasta, nome, classe in arquivos:
    fonte = (base / arq).read_text(encoding="utf-8")
    assert "]==]" not in fonte
    pasta_lua = f"'{pasta}'" if pasta else "nil"
    partes.append(f"instalar('{servico}', {pasta_lua}, '{nome}', '{classe}', [==[\n{fonte}]==])")
partes.append("print('[Labirinto] Pronto! Aperte Play para testar.')")
(Path(__file__).parent / "INSTALADOR_COMMAND_BAR.lua").write_text("\n".join(partes) + "\n", encoding="utf-8")
print("ok")
