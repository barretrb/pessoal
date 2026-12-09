# Arquitetura & Processo BPMN — Operação Autônoma Workana

![Diagrama BPMN 2.0 — Operação Autônoma Workana](./diagrama_bpmn_operacao.svg)

Documento de referência da operação fim a fim (Seleção → Contato → Proposta → Aceite → Execução → Ajustes → Deploy), definindo raias (personas), gateways de decisão (XOR) e a divisão real de esforço entre **Agentes** e **Rafael (Humano)**.

---

## 1. Personas / Raias do Processo (Swimlanes)

| Raia (Persona) | Papel no Fluxo | Responsabilidades Principais |
| :--- | :--- | :--- |
| **Cliente (Workana)** | Comprador / Demandante | Publica vaga, responde às 2 perguntas de qualificação, deposita garantia (escrow), envia amostras/acessos, homologa e avalia (5★). |
| **Agente Radar** *(Gmail + Apps Script + Groq + Telegram)* | Triagem Contínua (24/7) | Monitora e-mails a cada 10 min, extrai vagas de digests HTML, filtra escopo/ticket, gera score (0–10) + pré-proposta e alerta no Telegram. |
| **Rafael (Humano / HITL)** | Governança, Negociação & Ponte Segura | Decide em qual vaga apostar, envia propostas/respostas no Workana, valida garantia (escrow) e NDA, faz ponte de credenciais privadas e realiza revisão final (5–10 min). |
| **Agente Executor & QA** *(Antigravity + Red Team)* | Engenharia, Auditoria & Empacotamento | Refina propostas (`/red-team-proposal-critic`), analisa amostras/código, desenvolve scripts/testes/documentação, audita qualidade (`/red-team-critic`), corrige ajustes e prepara pacote de deploy. |

---

## 2. Diagrama BPMN de Decisão Fim a Fim

```mermaid
flowchart TD
    S(("Inicio: Alerta Workana no Gmail")) --> R1["Agente Radar: Extrai vagas do HTML a cada 10 min"]
    R1 --> G1{"G1: Escopo assincrono, stack fit e ticket >= R$ 250?"}
    G1 -->|"Nao"| E1(("Descarta vaga"))
    G1 -->|"Sim"| R2["Agente Radar: Envia alerta, score e rascunho no Telegram"]

    R2 --> G2{"G2: Rafael aprova enviar proposta? (concorrencia vs historico)"}
    G2 -->|"Nao"| E2(("Ignora oportunidade"))
    G2 -->|"Sim"| A1["Agente Executor: Refina proposta via Red Team Proposal Critic"]
    A1 --> H1["Rafael: Envia proposta e valor no Workana"]

    H1 --> G3{"G3: Cliente respondeu no chat?"}
    G3 -->|"Nao em 72h"| E3(("Encerra follow-up"))
    G3 -->|"Sim"| G4{"G4: Exige calls frequentes ou escopo aberto?"}
    G4 -->|"Sim"| H2["Rafael: Filtra com Template F (assincrono) ou declina"]
    H2 --> E4(("Sem acordo"))
    G4 -->|"Nao"| A2["Agente Executor: Analisa amostra e define horas ou prazo"]

    A2 --> H3["Rafael: Fecha escopo, prazo e valor no chat"]
    H3 --> G5{"G5: Garantia (Escrow) depositada no Workana?"}
    G5 -->|"Nao"| H4["Rafael: Aguarda deposito antes de iniciar codigo"]
    H4 --> G5
    G5 -->|"Sim"| H5["Rafael: Coleta acessos privados / NDA e repassa ao workspace"]

    H5 --> A3["Agente Executor: Desenvolve solucao, testes locais e docs"]
    A3 --> G6{"G6: Testes locais OK e Red Team >= 85/100?"}
    G6 -->|"Nao"| A3
    G6 -->|"Sim"| H6["Rafael: Revisao rapida (5-10 min) e envio da entrega no Workana"]

    H6 --> C1["Cliente: Testa e homologa entrega"]
    C1 --> G7{"G7: Cliente pediu ajustes?"}
    G7 -->|"Sim"| G7A{"G7A: Dentro do escopo combinado?"}
    G7A -->|"Sim"| A4["Agente Executor: Corrige e valida novamente"]
    A4 --> H6
    G7A -->|"Nao"| H7["Rafael: Propõe marco adicional pago no Workana"]
    H7 --> C1

    G7 -->|"Nao (Aprovado)"| A5["Agente Executor: Prepara pacote final e guia de deploy/uso"]
    A5 --> H8["Rafael: Entrega final + Template G (pedido de avaliacao 5 estrelas)"]
    H8 --> E5(("Fim: Projeto concluido e pago"))
```

---

## 3. Matriz Fim a Fim (% Automático vs % Humano + Gates)

| Fase | Raia Principal | % Agente | % Rafael (Humano) | Tempo Médio Humano | Regra de Ouro / Gate |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **1. Seleção** | Agente Radar | **95%** | **5%** | ~1 min/dia | `G1`: Só alerta no Telegram se assíncrono, stack fit e >= R$ 250. |
| **2. Proposta & Contato** | Agente Executor + Rafael | **85%** | **15%** | ~2 min/vaga | `G2`: Só enviar após passar no `/red-team-proposal-critic`. |
| **3. Qualificação no Chat** | Agente Executor + Rafael | **70%** | **30%** | ~5 min | `G4`: Recusar calls recorrentes (Template F) e validar amostra antes de fechar. |
| **4. Aceite & Garantia** | Rafael + Cliente | **20%** | **80%** | ~5 min | `G5`: **Nunca** iniciar desenvolvimento sem garantia (escrow) depositada no Workana. |
| **5. Execução & QA** | Agente Executor | **90%** | **10%** | ~5–10 min | `G6`: Testes locais passando e auditoria `/red-team-critic` >= 85/100. |
| **6. Ajustes & Deploy** | Agente Executor + Rafael | **85%** | **15%** | ~5 min | `G7A`: Ajuste fora do escopo vira marco adicional pago antes de codar. |
| **7. Fechamento & 5★** | Rafael + Cliente | **50%** | **50%** | ~2 min | Template G: confirmar validação e solicitar avaliação 5★ para subir ranking. |

**Média global em projetos de automação fechados:** **~85% Agente / ~15% Rafael** (cerca de 15 a 25 minutos humanos no projeto inteiro).
