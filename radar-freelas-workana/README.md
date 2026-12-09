# Radar de Freelas — Workana (Gmail → Groq → Telegram → Antigravity)

Automação em Google Apps Script + ponte local (`sync_queue.py`) que:
1. Monitora e-mails do Workana no Gmail a cada 10 minutos (`Freelas-Radar`).
2. Prioriza **`🚨 RETORNO DE CLIENTE`** (mensagens, convites, aceites, escrow) e coloca direto na fila do PC.
3. Filtra novas vagas (apenas **Português ou Inglês**, 100% assíncronas, `>= R$ 250`) e envia no Telegram com botão **`🖥️ Preparar no PC`** (usando URL inline, sem afetar o webhook do FinControl).
4. Permite que a **Ronda Autônoma do Antigravity** puxe a fila via `sync_queue.py pull`, audite no Red Team e deixe tudo pré-preenchido no navegador.

## Comandos da Ponte Local (`sync_queue.py`)

```bash
python sync_queue.py ping
python sync_queue.py pull
python sync_queue.py ack <id>
python sync_queue.py notify "Mensagem de teste"
```
