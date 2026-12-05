@echo off
chcp 65001 >nul
title Sistema Pachecos - instalar ou atualizar
cd /d "%~dp0..\.."
docker version >nul 2>&1 || (echo O Docker Desktop nao esta aberto. Abra o Docker Desktop, espere ficar verde e rode de novo. & pause & exit /b 1)
if not exist .env (echo Falta a configuracao. Execute antes 1-CONFIGURAR.bat. & pause & exit /b 1)
if exist .git (where git >nul 2>&1 && git pull)
echo Preparando o sistema. Na primeira vez leva alguns minutos...
docker compose up -d --build || (echo Houve um erro. Mande para o suporte as mensagens acima. & pause & exit /b 1)
echo.
echo Sistema ligado. Ele volta sozinho quando o computador reiniciar (com o Docker Desktop configurado para iniciar com o Windows).
for /f "tokens=2 delims==" %%a in ('findstr /b "NEXTAUTH_URL" .env') do set URL=%%~a
start "" %URL%
pause
