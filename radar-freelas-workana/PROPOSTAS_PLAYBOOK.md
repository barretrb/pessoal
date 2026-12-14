# Playbook de Propostas e Mensagens — Workana

Use este padrão para responder em menos de 2 minutos. Todas as mensagens seguem os critérios do **Red Team Critic** e **Red Team Proposal Critic**:
- **Prosa direta e natural** (zero listas com `Título em Negrito:`, zero travessões `—`, zero jargão de IA).
- **Parágrafos de no máximo 3 linhas** (legível no celular/chat do Workana).
- **Abertura na dor/diagnóstico** (nunca comece com *"Olá, meu nome é..."*).
- **2 perguntas curtas e binárias/de escolha simples** (respondíveis em 15 segundos).
- **CTA ativo e assíncrono** (sem call desnecessária).

### Regra Obrigatória de Pré-preenchimento no Workana
- **Destaque suas habilidades (1 a 3 obrigatórias):** o formulário do Workana exige pelo menos 1 habilidade (até 3) selecionada dentre as cadastradas no perfil (`Python`, `Inteligência artificial`, `SQL`). Nunca deixe o campo vazio: marque `SQL` para dados/BI/planilhas, `Python` para automações/APIs/scripts e `Inteligência artificial` para chatbots/LLMs/RAG.
- **Preflight de limite semanal (economia de tokens):** antes de buscar novas vagas, rode `python sync_queue.py bid-status`. Se `jobs_paused` for `true`, não abra `/jobs`; monitore apenas retornos/mensagens de clientes. Ao bater o limite semanal no Workana, rode `python sync_queue.py pause-jobs next-monday "limite semanal atingido"` (pausa até a próxima segunda-feira 00:05 BRT; use `resume-jobs` se liberar antes).

---

## 1. Propostas por Tipo de Projeto

### A. Automação, APIs, Webhooks e Google Workspace (Python / Apps Script)
> **Quando usar:** integrações entre planilhas, Typeform, CRMs, WhatsApp, Gmail, Drive ou automação de rotinas.

```text
Quando uma integração entre [ORIGEM: ex. Typeform/Sheets] e [DESTINO: ex. WhatsApp/CRM] falha ou gera retrabalho, quase sempre é por falta de tratamento no formato dos dados na entrada ou ausência de trava contra envios duplicados.

Consigo automatizar esse fluxo em [Python / Google Apps Script] com registro de status de cada execução, para você acompanhar na própria planilha ou painel se tudo saiu certo.

Para eu calcular [as horas / o prazo] exatos dessa entrega hoje mesmo:
1. Qual API ou provedor de [WhatsApp / CRM / sistema] vocês já usam hoje?
2. O volume estimado é de até quantos registros por dia?

Me respondendo esses dois pontos aqui no chat, já te passo a estimativa fechada e começamos sem precisar de reunião.
```

---

### B. Agentes de IA, Chatbots, RAG e Auditoria de LLM
> **Quando usar:** chatbots com IA, redução de alucinações, extração de dados com LLM, bases de conhecimento (RAG) ou avaliação de agentes.

```text
Quando agentes de IA começam a alucinar em produção, a raiz costuma estar em três pontos: contexto mal recortado na base, falta de trava antes de responder ou conflito de fila nos webhooks.

Para o diagnóstico inicial (remoto e sob NDA), reviso os fluxos atuais e monto uma bateria automatizada de testes (evals) em cima de falhas reais.

Com esses números na mão, entrego o relatório escrito de correções e o plano de rollout em ondas (time interno, grupo controlado e base total).

Para eu calcular as horas exatas dessa auditoria hoje mesmo:
1. Os agentes dividem a mesma base de dados ou rodam com regras isoladas?
2. Vocês já têm logs salvos das conversas em que ocorreram as falhas?

Me respondendo esses dois pontos aqui no chat, já te passo a estimativa de horas e iniciamos sem precisar de reunião.
```

---

### C. Tratamento de Dados, PDFs, Planilhas e SQL
> **Quando usar:** limpeza/cruzamento de planilhas grandes, extração de PDFs/notas para Excel/CSV/SQL, automação de relatórios.

```text
Arquivos [PDFs / planilhas] despadronizados costumam travar a operação porque cada nova rodada exige limpeza manual antes de ir para o relatório final.

Consigo criar um script automatizado em [Python / SQL] que limpa, padroniza e gera a base final em [Excel / CSV / SQL] pronta para uso, reutilizável sempre que chegarem novos arquivos.

Para eu estimar o prazo exato hoje mesmo:
1. O layout dos arquivos de entrada segue sempre o mesmo padrão ou muda por fornecedor?
2. O arquivo final precisa sair em Excel/CSV ou gravado direto em banco SQL?

Me respondendo esses dois pontos aqui no chat, já confirmo o prazo (muitas vezes em até 24h) e seguimos sem precisar de reunião.
```

---

### D. "Tiro Curto" (Escopo Pequeno / Bug / Alteração Rápida — R$ 250 a R$ 500)
> **Quando usar:** projetos pequenos e claros para fechar rápido e conquistar avaliações 5 estrelas.

```text
Esse ajuste é bem direto e consigo entregar testado [em até 24h / no mesmo dia] assim que tiver acesso ao ambiente ou arquivo atual.

Faço a correção pontual focada exatamente no fluxo que está falhando, valido com casos reais para não quebrar o restante e te devolvo um resumo claro do que foi ajustado.

Para eu começar imediatamente:
1. O código ou planilha atual já está acessível (GitHub, Drive ou anexo)?
2. Há algum prazo limite específico para essa correção estar no ar?

Me confirmando aqui no chat, já alinho tudo por texto e inicio na sequência.
```

---

## 2. Mensagens Prontas para o Chat (Após o Cliente Responder)

### E. Cliente respondeu às perguntas → Pedir amostra/acesso e fechar
```text
Perfeito, ficou bem claro. Com esse cenário consigo estruturar tudo de forma enxuta e entregar testado em [X dias / 24h].

Você consegue me mandar uma amostra pequena (5 linhas ou 1 arquivo de exemplo com dados fictícios) aqui pelo chat? Assim valido 100% antes de fecharmos na plataforma.
```

### F. Cliente pediu call/reunião → Filtrar mantendo cordialidade
```text
Para agilizar e manter tudo registrado sem ruído de escopo, trabalho de forma 100% assíncrona por texto ou áudio curto aqui no chat do Workana.

Se puder me mandar os requisitos ou uma amostra por aqui mesmo, já analiso na sequência e te devolvo a estimativa exata.
```

### G. Entrega Final → Pedir validação e avaliação 5 estrelas
```text
Entrega concluída e testada conforme combinamos. Segue [o arquivo / repositório / instruções de uso] com o resumo do que foi feito e o passo rápido para você validar.

Fico por aqui se precisar de qualquer ajuste dentro do escopo. Se estiver tudo certo nos seus testes, agradeço muito se puder finalizar o projeto e deixar sua avaliação no Workana.
```
