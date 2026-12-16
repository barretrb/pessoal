# PR de Produto: Operação de Renda Extra Assíncrona (Radar de Freelas + Serviços Produtizados)

* **Iniciativa:** Renda Extra Automatizada em Serviços de Automação, Dados e IA
* **Dono / Sponsor:** Rafael Barreto
* **Objetivo:** Construir uma máquina pessoal de captação e entrega de freelas 100% assíncrona, sem reuniões de vendas e com escopo travado
* **Status Geral:** MVP Técnico Construído (Pré Go-Live de Banco e Hospedagem)
* **Data:** 2026-12-16

---

## 1. Contexto & Objetivo de Negócio

O projeto nasceu de uma automação já operacional para o Workana (`radar-freelas-workana`), mas esbarrou em dois gargalos estruturais de marketplace:
1. **Limite semanal de propostas:** Quando a cota semanal do Workana acaba, o funil de novas oportunidades para até a segunda-feira seguinte.
2. **Taxas e guerra de preço:** Marketplaces cobram de 5% a 20% de intermediação e puxam o preço de scripts simples para R$ 150 a R$ 500, atraindo clientes que consomem muito tempo de suporte.

**Meta do Produto:**
Operar dois motores de receita complementares convergindo para um único funil pessoal (Supabase + Telegram), mantendo **operação 100% assíncrona** (zero calls de vendas, execução assistida por agentes de IA e revisão humana pontual):
* **Motor 1 (Outbound Assistido em Marketplaces):** Radar automático de alertas no Gmail (Workana hoje, 99Freelas e Upwork na sequência) com triagem via Groq, aprovação no Telegram e pré-preenchimento local.
* **Motor 2 (Inbound Produtizado Próprio):** Landing page estática (Hostinger) vendendo pacotes de preço único fechado, prazo definido e trava explícita de escopo, sem depender de cota ou taxa de marketplace.

**Restrições Inegociáveis:**
* **Sem Slack:** Slack é restrito ao trabalho corporativo; toda a notificação pessoal roda no Telegram.
* **Sem reuniões recorrentes:** Alinhamento por mensagem e entrega validada por vídeo antes da parcela final.
* **Escopo fechado:** Sem orçamento do zero para pedidos vagos na página própria.

---

## 2. Arquitetura & Fluxo Atual

```mermaid
flowchart LR
    subgraph M1["Motor 1: Marketplaces (Ativo no Workana)"]
        G["Gmail (Freelas-Radar)"] --> GS["Apps Script (Code.gs) + Groq"]
        GS --> TG1["Telegram (Aprovação)"]
        TG1 --> SQ["sync_queue.py + Antigravity"]
    end

    subgraph M2["Motor 2: Inbound Próprio (Pronto para Deploy)"]
        LP["Landing Page Estática (Hostinger)"] --> EF["Edge Function: submit-lead"]
        EF --> SB[("Supabase (freela_leads + events)")]
        EF --> TG2["Telegram (Alerta Imediato)"]
    end

    SQ -. "Integração pendente" .-> SB
    TG1 --> HITL["Rafael (HITL): Valida escopo, cobra 30% e entrega"]
    TG2 --> HITL
```

* **Linha contínua:** Fluxo implementado (Motor 1 em operação no Workana; Motor 2 implementado em código local, aguardando deploy no Supabase e upload na Hostinger).
* **Linha pontilhada:** Integração planejada para unificar os leads do radar de marketplaces dentro da mesma base do Supabase.

---

## 3. Inventário do Que Já Foi Construído

### Módulo 1: Radar & Operação Workana (Já Operacional)
* `Code.gs`: monitora a label `Freelas-Radar` no Gmail a cada 10 minutos, extrai vagas, aplica filtro via Groq (`llama-3.3-70b-versatile`) para manter apenas demandas em PT/EN, 100% assíncronas e com ticket mínimo de R$ 250, e envia para o Telegram com botão de preparo no PC.
* `sync_queue.py`: ponte local entre a fila do Apps Script, Telegram e Antigravity (`ping`, `pull`, `ack`, `enqueue`, `notify`), incluindo controle de cota semanal via `bid-status`, `pause-jobs` e `resume-jobs` (gravado em `bid_limit.local.json`).
* `PROPOSTAS_PLAYBOOK.md`, `PROCESSO_BPMN_OPERACAO.md` e `diagrama_bpmn_operacao.svg`: documentação de raias (Cliente, Agente Radar, Rafael HITL, Agente Executor & QA), regras de pré-preenchimento e templates de abordagem assíncrona.

### Módulo 2: Base Central & Edge Function no Supabase (Pronto para Deploy)
* `supabase/schema.sql`:
  * `public.freela_services`: catálogo dos 5 pacotes fixos com preço, prazo, `escopo_incluso`, `escopo_excluso` e política RLS liberando `SELECT` público apenas para registros com `ativo = true`.
  * `public.freela_leads`: funil unificado para todas as origens (`workana`, `99freelas`, `upwork`, `fiverr`, `landing_page`, `indicacao`, `outro`), com índice único parcial `(origem, url_origem)` para deduplicação e índice parcial para follow-up de propostas enviadas há mais de 48h. RLS ativado sem políticas para `anon` ou `authenticated` (acesso exclusivo via `service_role`).
  * `public.freela_lead_events`: trilha de auditoria por lead (`criado`, eventos e status de notificação).
  * Views `vw_freela_funil_por_origem` e `vw_freela_followups_pendentes` configuradas com `security_invoker = true` e acesso revogado de `anon` e `authenticated`.
* `supabase/functions/submit-lead/index.ts`: Edge Function pública em Deno (usando `fetch` direto na API REST do Supabase, sem dependências externas) com CORS configurável (`ALLOWED_ORIGIN`), filtro anti-spam por honeypot (`website`), validação estrita de payload, gravação em `freela_leads` + `freela_lead_events` e disparo de alerta no Telegram.
* `supabase/README_SETUP.md`: passo a passo de execução do SQL, deploy com `--no-verify-jwt`, configuração de segredos e teste em PowerShell.

### Módulo 3: Grade Comercial & Precificação Produtizada
Documentada em `BENCHMARK_PRECIFICACAO.md` e carregada como seed inicial em `supabase/schema.sql`:

| Pacote (`slug`) | O que entrega | Preço Fixo | Prazo | Trava de Escopo |
| :--- | :--- | :--- | :--- | :--- |
| **Raio-X Assíncrono** (`raio-x-assincrono`) | Diagnóstico de 1 rotina, planilha ou bot com erro + plano escrito | **R$ 350** | 2 dias úteis | 100% abatido se fechar qualquer pacote em até 7 dias |
| **Automação de 1 Rotina** (`automacao-rotina`) | Conexão automática entre planilha, CRM, formulário, e-mail ou WhatsApp | **R$ 890** | 3 dias úteis | 1 origem -> 1 destino, até 5 regras/campos + trava contra duplicidade |
| **Relatório Automático no WhatsApp/E-mail** (`relatorio-automatico`) | Extração automática (Sheets, ERP, CRM ou SQL) + disparo diário/semanal | **R$ 890** | 3 dias úteis | 1 fonte, até 6 indicadores; higienização de base suja = +R$ 490 |
| **Combo: Relatório + Painel Visual** (`relatorio-mais-painel`) | Relatório Automático + 1 painel visual limpo | **R$ 1.390** | 4 dias úteis | Até 6 indicadores em base estruturada; 1 rodada de ajuste assíncrono |
| **Fluxo ou Correção de Agente IA** (`agente-ia-fluxo`) | 1 fluxo de atendimento/extração com IA ou correção de bot existente | **R$ 1.890** | 5 dias úteis | Base de até 20 documentos + bateria de testes em casos reais |

* **Garantia de compra sem call:** Modelo **30/70** (30% de entrada para reservar a agenda + 70% apenas após envio de vídeo demonstrando o fluxo funcionando com dados reais do cliente).

### Módulo 4: Landing Page Estática (Pronta para Preview Local e Hostinger)
Localizada em `landing-page/` (`index.html`, `styles.css`, `app.js`, `config.js`):
* Zero etapa de build (HTML/CSS/JS puro), pronta para hospedagem estática na Hostinger.
* Seletor interativo no card de Relatório Automático alternando dinamicamente entre **Só Relatório (R$ 890)** e **Combo + Painel (R$ 1.390)**.
* Pré-seleção automática do pacote no formulário ao clicar nos CTAs dos cards.
* `config.js` com `SUBMIT_LEAD_URL` vazio para rodar em modo simulação local antes de conectar na Edge Function real.

---

## 4. Decisões de Produto & Trade-offs (Auditoria Interna)

Durante a concepção, submetemos a estratégia e a tabela de preços a uma auditoria interna (lentes de produto, arquitetura e proposta comercial), gerando 4 mudanças de rota importantes:

1. **Descarte de canais de baixa aderência nesta fase:**
   * *Slack:* descartado por ser ferramenta do trabalho principal.
   * *GetNinjas / Freelancer.com:* descartados pelo modelo de compra de moedas/leads síncronos (WhatsApp/ligação) e guerra de preço baixo.
   * *Varredura de Reddit e grupos de Telegram:* postergada para não dispersar foco com bicos pontuais em chat antes de validar os canais principais (Workana, 99Freelas e Landing Page).
2. **Preço único fechado + Tripwire no lugar de faixas abertas:**
   * Faixas abertas (ex.: "R$ 790 a R$ 1.490") faziam o cliente ancorar no piso e achar o teto caro. Passamos para preço único por pacote, adicionando o **Raio-X Assíncrono (R$ 350)** como porta de entrada de baixo risco para clientes indecisos.
3. **Reposicionamento de "Painel SQL/BI" para "Relatório Automático + Combo":**
   * Pequenos empresários não buscam "SQL" pelo nome, e dashboards visuais geram alto retrabalho estético. Priorizamos **Relatório Automático no WhatsApp/E-mail (R$ 890)** como produto de entrada com menor atrito e deixamos o **Painel Visual** como upgrade pago (**Combo R$ 1.390**), mantendo uma taxa fixa de **R$ 490** para higienização de bases desorganizadas.
4. **Remoção de jargão técnico e redução de risco na cobrança:**
   * Trocamos termos de engenharia ("evals automatizados", "rollout em ondas", "RAG") por linguagem de resultado de negócio.
   * Trocamos a cobrança 50/50 no Pix adiantado pelo modelo **30% entrada + 70% após vídeo demonstrando funcionando**, reduzindo o atrito de confiança para tráfego frio sem reunião.

---

## 5. Status Real, Gaps & Riscos Abertos (Pré Go-Live)

1. **Deploy e Infraestrutura Pendentes:**
   * Executar `supabase/schema.sql` no projeto Supabase.
   * Publicar `submit-lead` (`--no-verify-jwt`) com segredos (`TELEGRAM_TOKEN`, `CHAT_ID`, `ALLOWED_ORIGIN`).
   * Preencher `SUBMIT_LEAD_URL` em `landing-page/config.js` e subir os arquivos na Hostinger.
2. **Integração Unificada Pendente:**
   * `Code.gs` e `sync_queue.py` ainda operam em cache/propriedades do Apps Script; falta gravar/ler diretamente em `freela_leads` no Supabase e plugar o parser de alertas do **99Freelas**.
3. **Gargalo Comercial Crítico (Aquisição de Tráfego):**
   * A landing page resolve a *conversão* (captura + qualificação), mas ainda não há um motor definido de *aquisição* para ela (ex.: link na bio/LinkedIn, abordagem ativa para indicações, Google Ads local ou reaproveitamento de leads fora do Workana).
4. **Calibração de Preço sem Amostra Real:**
   * O benchmark atual veio de referências públicas de mercado (99Freelas, Workana e consultorias BR). Falta extrair a mediana (P50) dos orçamentos reais das vagas que já chegam no `Freelas-Radar` (Gmail) para validar se o público-alvo absorve R$ 890 a R$ 1.890 sem fricção.
5. **Operação Financeira e Jurídica:**
   * Falta definir o gateway de cobrança dos 30/70 (Asaas, Mercado Pago ou Stripe), política de emissão de nota fiscal (MEI/PJ) e um mini-termo de aceite assíncrono junto ao link de pagamento.

---

## 6. Pontos Específicos para Avaliação do Consultor Externo

1. **Modelo de Confiança 30/70 sem Call:** Em tráfego frio no Brasil, a promessa de "30% na entrada + 70% após vídeo funcionando" é suficiente para destravar vendas entre R$ 890 e R$ 1.890 sem reunião, ou ainda exige prova social (cases/depoimentos) antes de ir ao ar?
2. **Aquisição para a Landing Page:** Considerando que o operador busca renda extra com baixo tempo operacional (e não quer virar criador de conteúdo em tempo integral), qual o canal de tráfego mais enxuto para alimentar essa página (outbound no LinkedIn, Google Ads de fundo de funil, indicações ou parcerias)?
3. **Calibragem da Grade & Escopo:** Os preços fixos (R$ 350 / R$ 890 / R$ 1.390 / R$ 1.890) e as travas (1 origem -> 1 destino, até 5 regras, base até 20 docs) protegem bem a margem de hora trabalhada, ou há risco oculto de estouro de escopo em algum dos pacotes?
4. **Priorização de Roadmap (Próximos 14 dias):** Vale mais plugar primeiro o **99Freelas** no radar existente (demanda já existente, pagando taxa de plataforma) ou focar energia em colocar a **landing page no ar** com tráfego próprio?
5. **Risco Operacional / Fiscal:** Quais cuidados mínimos de contrato/aceite (mesmo por mensagem) e faturamento você recomenda antes de começar a receber pagamentos diretos fora de plataformas com escrow?
