# Setup do Supabase — Radar de Freelas & Serviços Produtizados

Este diretório contém a base de dados e a Edge Function pública que unifica o radar de marketplaces (Workana, 99Freelas) e os leads da sua página de serviços produtizados.

## 1. Criar tabelas, índices, RLS e views
1. Acesse o painel do seu projeto no Supabase e abra o **SQL Editor**.
2. Cole e execute todo o conteúdo de `schema.sql`.
3. Confira se as 3 tabelas (`freela_services`, `freela_leads`, `freela_lead_events`) e as 2 views (`vw_freela_funil_por_origem`, `vw_freela_followups_pendentes`) foram criadas no schema `public`.

> **Nota de segurança:** `freela_services` tem leitura pública liberada apenas para pacotes com `ativo = true`. Já `freela_leads` e `freela_lead_events` possuem RLS ativado sem políticas para `anon` ou `authenticated`, garantindo que nenhum visitante leia contatos de clientes pela API pública.

## 2. Publicar a Edge Function `submit-lead`
No diretório `radar-freelas-workana`, faça login e deploy da função com `--no-verify-jwt` (necessário porque o formulário da landing page é público):

```powershell
supabase login
supabase link --project-ref SEU_PROJECT_REF
supabase functions deploy submit-lead --no-verify-jwt
```

Configure os segredos da Edge Function (substitua `ALLOWED_ORIGIN` pelo domínio da sua página na Hostinger quando publicar):

```powershell
supabase secrets set TELEGRAM_TOKEN="SEU_TOKEN_TELEGRAM" CHAT_ID="SEU_CHAT_ID" ALLOWED_ORIGIN="https://seudominio.com.br"
```

*(As variáveis `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` são injetadas automaticamente pelo ambiente das Edge Functions do Supabase.)*

## 3. Testar ponta a ponta (PowerShell)
Após o deploy, teste o envio de um briefing simulado:

```powershell
$url = "https://SEU_PROJECT_REF.supabase.co/functions/v1/submit-lead"
$body = @{
  cliente_nome = "Teste Local"
  cliente_contato = "11999999999"
  service_slug = "automacao-express"
  ferramentas_atuais = "Google Sheets e WhatsApp"
  descricao = "Preciso automatizar o envio de status da planilha para o WhatsApp sem duplicar mensagens."
} | ConvertTo-Json

Invoke-RestMethod -Uri $url -Method Post -ContentType "application/json" -Body $body
```

Resultado esperado: resposta HTTP `201` com `{ "ok": true, "id": "..." }`, registro salvo em `freela_leads` + `freela_lead_events` e alerta imediato no seu Telegram.
