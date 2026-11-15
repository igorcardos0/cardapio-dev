# Agente de impressão do Cardápio Pro

Programa pequeno que fica rodando num computador do restaurante (o mesmo da rede da impressora). Ele busca as comandas no Cardápio Pro e imprime direto na impressora térmica — sem precisar deixar o painel aberto e sem a janela de impressão do navegador.

Funciona com:
- **Impressora térmica em rede** (cabo de rede ou Wi-Fi, com IP fixo). É o jeito mais confiável. Elgin i9/i8, Epson TM-T20, Bematech MP-4200 e similares aceitam ESC/POS na porta 9100.
- **Impressora USB instalada no Windows** (compartilhada no próprio PC).

## O que você precisa
- Um computador com **Windows 10/11** (ou Linux/macOS para impressora de rede) que fique ligado durante o expediente.
- **Node.js 20 ou mais novo**: baixe em https://nodejs.org (versão LTS) e instale com "Próximo, próximo".
- A pasta do agente (este diretório já compilado, com a pasta `dist`).

## Passo a passo

### 1. Cadastre a impressora no painel
1. Entre no painel do restaurante → **Integrações → Impressora**.
2. Em "Modo de impressão" escolha **Agente local**.
3. Escolha quando imprimir: **ao receber** o pedido ou **ao aceitar** (quando você clica em "Aceitar/Em preparo").
4. Adicione a impressora:
   - **Rede:** informe o IP, ex.: `192.168.0.50` (porta 9100 é o padrão; se for outra: `192.168.0.50:9101`).
     Dica: desligue e ligue a impressora segurando o botão de *feed* para imprimir a página de configuração com o IP.
   - **Windows:** informe o **nome do compartilhamento** da impressora (veja o passo 3).
5. Marque os **setores** da impressora: cozinha, balcão e/ou bar. Os produtos têm um setor (Bebidas → bar). Se a impressora tem os três, sai uma comanda completa; senão sai uma comanda só com os itens daquele setor.
6. Clique em **Gerar token do agente** e copie o token (ele só aparece uma vez — se perder, gere outro; o anterior para de funcionar).

### 2. Configure o agente
Na pasta do agente, copie `agent.config.example.json` para **`agent.config.json`** e edite:
```json
{
  "apiUrl": "https://api.seudominio.com.br",
  "token": "cpa_... (o token copiado do painel)",
  "pollMs": 2000,
  "codepage": "cp860",
  "windowsModo": "raw"
}
```
- `apiUrl`: endereço da API do Cardápio Pro (pergunte ao suporte).
- `codepage`: `cp860` (português, padrão) ou `cp850`. Se os acentos saírem errados, troque; em último caso use `ascii` (sai sem acento).
- `windowsModo`: `raw` (recomendado, envia comandos da térmica: negrito, letra grande e corte) ou `texto` (imprime como texto comum pelo Windows, sem corte automático).

Também dá para usar variáveis de ambiente no lugar do arquivo: `API_URL`, `AGENT_TOKEN`, `POLL_MS`, `CODEPAGE`, `WINDOWS_MODO`.

### 3. (Só impressora USB/Windows) Compartilhe a impressora
1. Painel de Controle → **Dispositivos e Impressoras** → botão direito na térmica → **Propriedades da impressora** → aba **Compartilhamento**.
2. Marque **Compartilhar esta impressora** e dê um nome curto, sem espaços, ex.: `TERMICA`.
3. No painel do Cardápio Pro, use `TERMICA` como endereço da impressora (destino Windows).
O agente envia os dados com `copy /b arquivo "\\localhost\TERMICA"`. Se usar o driver "Generic / Text Only" ou o driver do fabricante, os dois funcionam no modo `raw`.

### 4. Teste
Abra o Prompt de Comando na pasta do agente e rode:
```
node dist\index.js
```
Deve aparecer `Conectado: <nome do restaurante>` e a lista de impressoras. No painel, clique em **Imprimir página de teste** — ela deve sair em poucos segundos.

**Sem impressora?** Rode `node dist\index.js --teste`: o agente cria uma impressora falsa no próprio PC (porta 9100) e salva cada impressão na pasta `saida-teste` (`.txt` para ler e `.bin` com os bytes ESC/POS). Todas as impressoras do painel são redirecionadas para ela.

### 5. Deixe iniciando sozinho com o Windows
Dê dois cliques em **`instalar-windows.bat`**. Ele cria a tarefa agendada "CardapioPro Agente de Impressao", que abre o agente minimizado sempre que o usuário entra no Windows (e reabre sozinho se fechar). O log fica em `agente-console.log`.
Para remover: `desinstalar-windows.bat`.

## Problemas comuns
| Sintoma | O que fazer |
|---|---|
| `Token do agente inválido` | Gere um token novo no painel e cole no `agent.config.json`. |
| `Tempo esgotado falando com 192.168.x.x:9100` | Impressora desligada, IP mudou ou PC em outra rede. Fixe o IP da impressora no roteador. |
| Acentos trocados (ex.: `├º`) | Troque `codepage` para `cp850`; se continuar, `ascii`. Algumas impressoras precisam da tabela PC860 habilitada no utilitário do fabricante. |
| Windows: "O nome da rede não foi encontrado" | A impressora não está compartilhada ou o nome está diferente do cadastrado no painel. |
| Comanda não sai e no painel aparece erro "Não impresso em 10 minutos" | O agente estava desligado. Ligue-o e use "Imprimir" no pedido para reenviar. |

## Para desenvolvedores
```bash
pnpm --filter @cardapio/print-agent build     # tsc → dist/
pnpm --filter @cardapio/print-agent start     # usa agent.config.json da pasta atual
node apps/print-agent/dist/index.js --teste --uma-vez   # processa a fila uma vez na impressora fake e sai
```
Sem dependências: só Node 20+ (fetch, net, child_process). Fluxo: `GET /agent/me` → loop `GET /agent/jobs` → imprime → `POST /agent/jobs/:id/done {ok, erro?}` (header `X-Agent-Token`). ESC/POS: `ESC @` (init), `ESC t 3|2` (PC860/PC850, com transliteração para o que não existir na tabela), `ESC E` (negrito em `destaque`), `GS ! 0x01` (altura dupla em `grande`, mantendo as colunas), `GS V 66 0` (corte).
