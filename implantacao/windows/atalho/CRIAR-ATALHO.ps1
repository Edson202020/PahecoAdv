# Cria o atalho "Sistema Pachecos" na área de trabalho e no menu Iniciar.
# O atalho abre o sistema em janela própria (sem barra de endereço), pronta para fixar na barra de tarefas.
# Uso: dê dois cliques em CRIAR-ATALHO.bat em cada computador do escritório.

$ErrorActionPreference = "Stop"
Write-Host ""
Write-Host "=== Atalho do sistema de gestão: Pachecos Advogados ===" -ForegroundColor Yellow
Write-Host ""

# No servidor, o endereço vem da configuração (.env). Nos demais computadores, é perguntado.
$endereco = $null
$env1 = Join-Path $PSScriptRoot "..\..\..\.env"
if (Test-Path $env1) {
  $linha = Get-Content $env1 | Where-Object { $_ -match '^\s*NEXTAUTH_URL\s*=' } | Select-Object -First 1
  if ($linha) { $endereco = ($linha -split '=', 2)[1].Trim().Trim('"').Trim("'") }
}
if (-not $endereco) {
  $ip = Read-Host "Endereço IP do computador servidor (ex.: 192.168.0.10)"
  $ip = $ip.Trim()
  if (-not $ip) { Write-Host "Nenhum endereço informado. Nada foi criado." -ForegroundColor Red; Read-Host "Enter para sair"; exit }
  if ($ip -match '^https?://') { $endereco = $ip } elseif ($ip -match ':\d+$') { $endereco = "http://$ip" } else { $endereco = "http://${ip}:3000" }
}
$endereco = $endereco.TrimEnd('/')
Write-Host "Endereço do sistema: $endereco"

# Navegador: Edge (presente em todo Windows 10/11) ou, na falta dele, Chrome.
$candidatos = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)
$navegador = $candidatos | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

# Ícone copiado para uma pasta fixa do usuário, para o atalho não depender do pendrive ou da pasta de instalação.
$pastaIcone = Join-Path $env:LOCALAPPDATA "SistemaPachecos"
New-Item -ItemType Directory -Force -Path $pastaIcone | Out-Null
$icone = Join-Path $pastaIcone "sistema.ico"
Copy-Item (Join-Path $PSScriptRoot "sistema.ico") $icone -Force

$shell = New-Object -ComObject WScript.Shell
$destinos = @(
  (Join-Path ([Environment]::GetFolderPath("Desktop")) "Sistema Pachecos.lnk"),
  (Join-Path ([Environment]::GetFolderPath("Programs")) "Sistema Pachecos.lnk")
)
foreach ($caminho in $destinos) {
  $lnk = $shell.CreateShortcut($caminho)
  if ($navegador) {
    $lnk.TargetPath = $navegador
    $lnk.Arguments = "--app=$endereco"
    $lnk.WorkingDirectory = Split-Path $navegador
  } else {
    $lnk.TargetPath = "$env:WINDIR\explorer.exe"
    $lnk.Arguments = $endereco
  }
  $lnk.IconLocation = "$icone,0"
  $lnk.Description = "Sistema de gestão do escritório"
  $lnk.Save()
}

Write-Host ""
Write-Host "Atalho 'Sistema Pachecos' criado na área de trabalho e no menu Iniciar." -ForegroundColor Green
Write-Host ""
Write-Host "Para fixar na barra de tarefas:" -ForegroundColor Yellow
Write-Host "  Windows 11: abra o menu Iniciar, procure 'Sistema Pachecos', clique com o botão direito e escolha 'Fixar na barra de tarefas'."
Write-Host "  Windows 10: clique com o botão direito no atalho da área de trabalho e escolha 'Fixar na barra de tarefas'."
Write-Host ""
$abrir = Read-Host "Abrir o sistema agora? (S/N)"
if ($abrir -match '^[sS]') { Start-Process (Join-Path ([Environment]::GetFolderPath("Desktop")) "Sistema Pachecos.lnk") }
