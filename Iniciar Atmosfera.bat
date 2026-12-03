@echo off
setlocal
cd /d "%~dp0"
title Atmosfera Medradius
set "DATA_DIR=%~dp0data"
set "HOST=127.0.0.1"
set "NODE_ENV=development"
set "ADMIN_USERNAME="
set "ADMIN_PASSWORD="
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js nao encontrado. Instale o Node.js 24 LTS ou superior e execute novamente.
  echo https://nodejs.org/
  pause
  exit /b 1
)
node -e "try { require('node:sqlite'); } catch (e) { process.exit(1); }" >nul 2>&1
if errorlevel 1 (
  echo Esta versao do Node.js nao oferece o SQLite necessario.
  echo Instale o Node.js 24 LTS ou superior: https://nodejs.org/
  pause
  exit /b 1
)
if not exist "data\atmosfera.db" (
  echo Primeiro acesso: vamos criar o administrador do portal.
  echo O login deve ser individual e a senha precisa ter pelo menos 12 caracteres.
  echo A senha sera exibida enquanto voce digita. Evite que outras pessoas a vejam.
  echo.
  set /p "ADMIN_USERNAME=Login do administrador: "
  set /p "ADMIN_PASSWORD=Senha do administrador: "
  if not defined ADMIN_USERNAME goto :missing
  if not defined ADMIN_PASSWORD goto :missing
  node -e "process.exit(Number((process.env.ADMIN_PASSWORD || '').length < 12))"
  if errorlevel 1 (
    echo A senha deve ter pelo menos 12 caracteres. Execute o arquivo novamente.
    pause
    exit /b 1
  )
)
echo.
echo Iniciando o Atmosfera Medradius...
 echo Mantenha esta janela aberta enquanto estiver usando o programa.
set "PORT=0"
if not defined ATMOSFERA_NO_BROWSER set "OPEN_BROWSER=1"
node server.js
 echo.
echo O servidor foi encerrado.
pause
exit /b
:missing
echo Login e senha sao obrigatorios. Execute o arquivo novamente.
pause
exit /b 1




