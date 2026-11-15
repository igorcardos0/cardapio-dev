@echo off
REM Remove a inicializacao automatica do agente de impressao do Cardapio Pro.
setlocal
schtasks /End /TN "CardapioPro Agente de Impressao" >nul 2>nul
schtasks /Delete /F /TN "CardapioPro Agente de Impressao"
taskkill /F /FI "WINDOWTITLE eq iniciar-agente*" >nul 2>nul
echo Tarefa removida. (Se o agente ainda estiver aberto, feche a janela minimizada ou reinicie o PC.)
pause
