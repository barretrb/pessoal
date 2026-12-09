# Radar de Freelas — Workana (Gmail → Groq → Telegram)

Automação em Google Apps Script que monitora alertas de projetos do Workana no Gmail, filtra apenas demandas assíncronas compatíveis com Python, SQL, Google Apps Script, APIs, Excel/Dados e LLMs/RAG, e envia um resumo + proposta pronta no Telegram.

## Como configurar (3 passos)

### 1. Filtro no Gmail
1. Crie o marcador **`Freelas-Radar`**.
2. Crie um filtro para e-mails de alerta do Workana (ex.: `from:workana.com` + termos como `"novo projeto"` ou `"projetos para você"`).
3. Marque **Aplicar o marcador: `Freelas-Radar`** (e opcionalmente *Ignorar a caixa de entrada*).

### 2. Google Apps Script
1. Acesse [script.google.com](https://script.google.com) e crie um novo projeto.
2. Cole o conteúdo de `Code.gs`.
3. Vá em **Configurações do Projeto** → **Propriedades do script** e adicione:
   - `GROQ_API_KEY`
   - `TELEGRAM_TOKEN`
   - `CHAT_ID`

### 3. Acionador Automático
1. No menu lateral, vá em **Acionadores** (ícone de relógio) → **Adicionar acionador**.
2. Escolha a função **`processarRadarFreelas`**.
3. Origem do evento: **Baseado no tempo** → **Contador de minutos** → **A cada 10 minutos** (ou 15 minutos).
