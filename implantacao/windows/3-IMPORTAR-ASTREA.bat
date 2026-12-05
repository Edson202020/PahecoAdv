@echo off
chcp 65001 >nul
title Sistema Pachecos - importar backup do Astrea
cd /d "%~dp0..\.."
if not exist importar\Processos.csv (
  echo Descompacte o backup do Astrea ^(arquivos .csv^) dentro da pasta "importar", na pasta do sistema, e rode de novo.
  mkdir importar 2>nul
  start "" importar
  pause & exit /b 1
)
echo Importando. Pode ser executado de novo sem duplicar dados.
docker compose run --rm importar
echo.
echo Terminado. Depois de conferir, apague a pasta "importar": ela contem dados de clientes.
pause
