# Radar de Freelas — Workana & 99Freelas (Gmail → Groq → Telegram → Antigravity)

Automação em Google Apps Script + ponte local (`sync_queue.py`) que:
1. Monitora e-mails do **Workana** e do **99Freelas** no Gmail a cada 10 minutos (`Freelas-Radar`).
   * Filtro recomendado no Gmail para rotear as duas plataformas automaticamente para a label `Freelas-Radar`:
     `from:(*@workana.com OR *@99freelas.com.br)`
2. Identifica a origem (`Workana` ou `99Freelas`), prioriza **`🚨 RETORNO DE CLIENTE`** (mensagens, convites, aceites, escrow) e coloca direto na fila do PC.
3. Filtra novas vagas (apenas **Português ou Inglês**, 100% assíncronas, `>= R$ 250`) e envia no Telegram com botão **`🖥️ Preparar no PC`** (usando URL inline, sem afetar o webhook do FinControl).
4. Permite que a **Ronda Autônoma do Antigravity** puxe a fila via `sync_queue.py pull`, audite no Red Team e deixe tudo pré-preenchido no navegador.

## Comandos da Ponte Local (`sync_queue.py`)

```bash
python sync_queue.py ping
python sync_queue.py pull
python sync_queue.py ack <id>
python sync_queue.py notify "Mensagem de teste"
python sync_queue.py bid-status
python sync_queue.py pause-jobs next-monday "limite semanal atingido"
python sync_queue.py resume-jobs
```

## Economia de Tokens (Limite Semanal de Contatos)
Quando a conta atinge o limite semanal de propostas no Workana, `pause-jobs` (padrão `next-monday`) grava o estado local em `bid_limit.local.json` (ignorado pelo Git) pausando até a **próxima segunda-feira às 00:05 BRT**, quando a cota semanal do Workana renova. Enquanto `bid-status` retornar `jobs_paused: true`, a ronda autônoma pula a busca de novas vagas em `/jobs` e mantém ativo apenas o monitoramento de mensagens e retornos de clientes. Use `resume-jobs` para retomar imediatamente após fazer upgrade de plano.
