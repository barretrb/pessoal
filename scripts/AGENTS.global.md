# Global Git Sync Rule

Sempre que realizar uma alteração no código-fonte, scripts ou automações do usuário, você DEVE imediatamente criar um commit no Git e realizar o push para a nuvem. Essa regra é global e se aplica a qualquer workspace, garantindo que tudo permaneça sincronizado no GitHub.

## Estratégia de Branches (`main` vs. Branch Separada)

1. **Quando commitar direto na `main` (ou branch principal equivalente):**
   - Mudanças pequenas, pontuais e de baixo risco no dia a dia, em projetos sem deploy automático sensível (salvo instrução explícita em contrário do usuário).
   - Se o repositório já estiver em uma branch de trabalho específica (diferente da `main`), continue commitando e fazendo push nessa mesma branch.

2. **Quando criar uma branch separada (`feat/...`, `fix/...`, `refactor/...`, `exp/...`):**
   - **Delegação para Antigravity Web (Remote Agents) ou tarefas extensas por agentes:** trabalhar em uma branch isolada para revisão via PR antes de integrar na `main`.
   - **Tarefas grandes ou que possam ficar inacabadas entre dispositivos (ex.: notebook pessoal ↔ trabalho):** evita deixar código incompleto na `main` e permite retomar no outro computador.
   - **Experimentos ou mudanças arriscadas:** testes de novas bibliotecas, mudança de estrutura de pastas ou refatorações pesadas (fácil de descartar se não der certo).
   - **Projetos com deploy automático na `main` (Vercel, Firebase, GitHub Pages, etc.):** mantém a `main` apenas com código pronto para produção.

3. **Fluxo obrigatório ao usar branch separada:**
   - Criar a branch descritiva → realizar commits e `push` para o GitHub → abrir um Pull Request (ou, se não houver CLI/integração disponível para abrir o PR automaticamente, informar o link/comando para o usuário abrir) → após revisão e Merge na `main`, apagar a branch.

# Agenda do Usuário (Google Calendar)

Ao precisar consultar a agenda de reuniões do usuário (especialmente para as reuniões da squad Verona ou Agents), acesse e leia o seguinte calendário em formato iCal (.ics):
https://calendar.google.com/calendar/ical/rafael.barreto%40blip.ai/public/basic.ics

Sempre utilize este link em automações ou skills que necessitem saber os horários exatos e as descrições das reuniões do usuário.

# Caminho Completo de Arquivos

Sempre que você gerar, criar ou atualizar um arquivo para o usuário (como planos de teste, scripts, logs, etc.), você DEVE incluir o caminho absoluto completo de onde o arquivo foi salvo em sua resposta. Nunca envie apenas o nome do arquivo ou um caminho relativo.

# Red Team Critic Gatekeeper

Antes de apresentar qualquer resultado ou output final ao usuário (código, arquitetura, design, textos/copy, decks, dados ou automações), você DEVE rodar a skill `red-team-critic` internamente para auditar e corrigir falhas, vícios de IA e bloqueadores antes de entregar a resposta final.
