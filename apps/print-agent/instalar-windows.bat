@echo off
REM Instala o agente de impressao do Cardapio Pro para iniciar junto com o Windows (tarefa agendada no logon).
REM Rode este arquivo com duplo clique na pasta do agente (a mesma do agent.config.json).
setlocal
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado. Instale o Node 20 ou mais novo em https://nodejs.org e rode de novo.
  pause
  exit /b 1
)

if not exist "agent.config.json" (
  echo [ERRO] Falta o arquivo agent.config.json nesta pasta.
  echo Copie agent.config.example.json para agent.config.json e cole o token gerado no painel.
  pause
  exit /b 1
)

if not exist "dist\index.js" (
  echo [ERRO] Falta a pasta dist. Rode "npm run build" ^(ou use o pacote ja compilado^).
  pause
  exit /b 1
)

set "PASTA=%~dp0"
set "INICIAR=%PASTA%iniciar-agente.bat"

REM script que a tarefa executa (minimizado, com log em agente.log)
> "%INICIAR%" echo @echo off
>> "%INICIAR%" echo cd /d "%PASTA%"
>> "%INICIAR%" echo :loop
>> "%INICIAR%" echo node dist\index.js ^>^> agente-console.log 2^>^&1
>> "%INICIAR%" echo timeout /t 10 /nobreak ^>nul
>> "%INICIAR%" echo goto loop

schtasks /Create /F /TN "CardapioPro Agente de Impressao" /SC ONLOGON /RL LIMITED /TR "cmd /c start \"\" /min \"%INICIAR%\""
if errorlevel 1 (
  echo [ERRO] Nao foi possivel criar a tarefa. Tente clicar com o botao direito e "Executar como administrador".
  pause
  exit /b 1
)

echo.
echo Tarefa criada: o agente vai iniciar sozinho sempre que este usuario entrar no Windows.
echo Iniciando agora...
schtasks /Run /TN "CardapioPro Agente de Impressao" >nul
echo Pronto! Veja o log em "%PASTA%agente-console.log".
pause
