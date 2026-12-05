# Configura o sistema no servidor do escritório (Windows).
# Cria o arquivo .env com senhas internas geradas automaticamente.
# Uso: dê dois cliques em 1-CONFIGURAR.bat (que chama este arquivo).

$ErrorActionPreference = "Stop"
$raiz = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$arquivo = Join-Path $raiz ".env"

function Segredo([int]$tamanho = 40) {
  $letras = [char[]]"ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
  $bytes = New-Object byte[] $tamanho
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  -join ($bytes | ForEach-Object { $letras[$_ % $letras.Length] })
}

Write-Host ""
Write-Host "=== Configuração do sistema de gestão: Pachecos Advogados ===" -ForegroundColor Yellow
Write-Host ""

if (Test-Path $arquivo) {
  $r = Read-Host "Já existe uma configuração (.env). Substituir? Isso troca a senha do banco e impede o acesso aos dados já gravados. (digite SIM para substituir)"
  if ($r -ne "SIM") { Write-Host "Nada foi alterado."; Read-Host "Enter para sair"; exit }
}

# Endereço do servidor na rede (primeiro IPv4 de rede local).
$ip = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -match '^(192\.168|10\.|172\.(1[6-9]|2[0-9]|3[01]))' -and $_.PrefixOrigin -ne 'WellKnown' } |
  Select-Object -First 1).IPAddress
if (-not $ip) { $ip = "localhost" }
$informado = Read-Host "Endereço IP deste computador na rede [$ip]"
if ($informado) { $ip = $informado.Trim() }

$nome = Read-Host "Seu nome (primeiro usuário, sócio)"
$email = Read-Host "Seu e-mail de acesso ao sistema"
do {
  $s1 = Read-Host "Crie a senha de acesso (10 ou mais caracteres)" -AsSecureString
  $s2 = Read-Host "Repita a senha" -AsSecureString
  $p1 = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s1))
  $p2 = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s2))
  if ($p1 -ne $p2) { Write-Host "As senhas não conferem." -ForegroundColor Red }
  elseif ($p1.Length -lt 10) { Write-Host "Use 10 ou mais caracteres." -ForegroundColor Red }
} while ($p1 -ne $p2 -or $p1.Length -lt 10)
if ($p1.Contains("'")) { Write-Host "A senha não pode conter apóstrofo (')." -ForegroundColor Red; Read-Host "Enter para sair"; exit 1 }

$datajud = Read-Host "Chave da API pública do DataJud (opcional, Enter para pular)"
$aasp = Read-Host "Chave da API de intimações da AASP (opcional, Enter para pular)"

$conteudo = @"
# Gerado por implantacao/windows/1-CONFIGURAR.ps1. Não envie este arquivo a ninguém.
SENHA_BANCO="$(Segredo)"
NEXTAUTH_URL="http://${ip}:3000"
NEXTAUTH_SECRET="$(Segredo 48)"
ADMIN_NOME="$nome"
ADMIN_EMAIL="$email"
ADMIN_SENHA='$p1'
CRON_SECRET="$(Segredo)"
DATAJUD_API_KEY="$datajud"
AASP_API_KEY="$aasp"
"@
# UTF-8 sem BOM (o Docker não aceita o BOM).
[System.IO.File]::WriteAllText($arquivo, $conteudo, (New-Object System.Text.UTF8Encoding $false))

# Libera a porta 3000 para os outros computadores da rede (pede permissão de administrador).
$regra = 'New-NetFirewallRule -DisplayName "Sistema Pachecos (porta 3000)" -Direction Inbound -Protocol TCP -LocalPort 3000 -Profile Private,Domain -Action Allow'
$codificado = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($regra))
try { Start-Process powershell -Verb RunAs -ArgumentList "-NoProfile -EncodedCommand $codificado" -Wait } catch { Write-Host "Firewall não alterado: libere a porta 3000 manualmente (veja o passo a passo)." -ForegroundColor Yellow }

Write-Host ""
Write-Host "Configuração salva." -ForegroundColor Green
Write-Host "Endereço do sistema: http://${ip}:3000"
Write-Host "Agora dê dois cliques em 2-INSTALAR-OU-ATUALIZAR.bat."
Read-Host "Enter para sair"
