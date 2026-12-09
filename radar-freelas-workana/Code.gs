const CONFIG = {
  LABEL_ENTRADA: 'Freelas-Radar',
  LABEL_PROCESSADO: 'Freelas-Processado',
  GROQ_MODEL: 'llama-3.3-70b-versatile',
  MAX_THREADS_POR_EXECUCAO: 10,
  MAX_CHARS_EMAIL: 12000
};

function getSecrets_() {
  const props = PropertiesService.getScriptProperties();
  const groqKey = props.getProperty('GROQ_API_KEY');
  const tgToken = props.getProperty('TELEGRAM_TOKEN');
  const chatId = props.getProperty('CHAT_ID');

  if (!groqKey || !tgToken || !chatId) {
    throw new Error(
      'Configure GROQ_API_KEY, TELEGRAM_TOKEN e CHAT_ID em Configurações do Projeto > Propriedades do script.'
    );
  }
  return { groqKey, tgToken, chatId };
}

function processarRadarFreelas() {
  const secrets = getSecrets_();
  const labelEntrada = GmailApp.getUserLabelByName(CONFIG.LABEL_ENTRADA);
  const labelProcessado =
    GmailApp.getUserLabelByName(CONFIG.LABEL_PROCESSADO) ||
    GmailApp.createLabel(CONFIG.LABEL_PROCESSADO);

  if (!labelEntrada) {
    console.warn(`Label "${CONFIG.LABEL_ENTRADA}" não encontrada.`);
    return;
  }

  const threads = labelEntrada.getThreads(0, CONFIG.MAX_THREADS_POR_EXECUCAO);
  const cache = CacheService.getScriptCache();

  threads.forEach(thread => {
    const labels = thread.getLabels().map(l => l.getName());
    if (labels.includes(CONFIG.LABEL_PROCESSADO)) return;

    const mensagens = thread.getMessages();
    const ultimaMensagem = mensagens[mensagens.length - 1];
    const assunto = ultimaMensagem.getSubject() || '';
    const conteudo = extrairTextoComLinks_(ultimaMensagem).substring(0, CONFIG.MAX_CHARS_EMAIL);

    if (!conteudo.trim()) {
      thread.addLabel(labelProcessado);
      thread.removeLabel(labelEntrada);
      return;
    }

    const analise = analisarVagasComGroq_(assunto, conteudo, secrets.groqKey);

    // Se a API falhar, mantém a thread na fila para tentar novamente no próximo ciclo
    if (!analise) {
      console.error(`Falha ao analisar thread "${assunto}". Mantida na fila.`);
      return;
    }

    const vagasAprovadas = Array.isArray(analise.vagas) ? analise.vagas : [];
    let tudoEnviado = true;

    vagasAprovadas.forEach(vaga => {
      const chaveDedup = Utilities.base64Encode(
        Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, (vaga.link || vaga.titulo || '').trim())
      );

      if (cache.get(chaveDedup)) return; // Evita duplicatas em janela de 6h

      const msg = formatarMensagemTelegram_(vaga);
      const enviou = enviarTelegram_(msg, secrets.tgToken, secrets.chatId);

      if (enviou) {
        cache.put(chaveDedup, '1', 21600);
      } else {
        tudoEnviado = false;
      }
      Utilities.sleep(500);
    });

    if (tudoEnviado) {
      thread.addLabel(labelProcessado);
      thread.removeLabel(labelEntrada);
    }

    Utilities.sleep(1000);
  });
}

function extrairTextoComLinks_(mensagem) {
  const html = mensagem.getBody();
  if (!html) return mensagem.getPlainBody() || '';

  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, ' $2 ($1) ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function analisarVagasComGroq_(assunto, corpo, apiKey) {
  const systemPrompt = `Você é um Engenheiro de Triagem de Demandas Freelancer (foco Workana).
Analise o e-mail abaixo, que pode conter UMA ou VÁRIAS vagas.

CRITÉRIOS DE APROVAÇÃO (apenas vagas que atendam a TODOS):
- Idioma da vaga: estritamente Português ou Inglês.
- 100% assíncrona, escopo fechado e resolvíveis com Python, SQL, Google Apps Script, APIs/Webhooks, Excel/Tratamento de Dados ou LLMs/RAG.
- Baixo esforço operacional (entrega rápida e previsível).
- Orçamento >= R$ 250 ou >= $50 (ou não informado, desde que o escopo seja compatível).

REGRA DE NEGATIVA:
- Se o cliente escrever "sem reunião", "não precisa de call" ou "tudo por texto", é POSITIVO.
- Exclua imediatamente qualquer vaga escrita em Espanhol.
- Exclua se exigir reuniões frequentes, web scraping pesado em sites protegidos, sistema web/app completo, manutenção mensal contínua, tráfego pago, design ou edição de vídeo.

RETORNE ESTRITAMENTE UM JSON VÁLIDO neste formato:
{
  "vagas": [
    {
      "titulo": "Nome do projeto",
      "link": "URL do projeto se houver no texto, senão ''",
      "score": 8,
      "como_resolver": "Resumo técnico em 1 linha",
      "proposta": "Proposta em prosa direta (130-180 palavras, parágrafos de no máximo 3 linhas, zero travessões, zero listas com títulos em negrito e zero clichês de IA): comece atacando a causa técnica do problema do cliente, explique em 2 parágrafos curtos como entrega testado, faça exatamente 2 perguntas numeradas curtas (Sim/Não ou escolha simples) e feche com CTA ativo para alinhar por texto sem reunião."
    }
  ]
}
Se nenhuma vaga se encaixar, retorne {"vagas": []}.`;

  const payload = {
    model: CONFIG.GROQ_MODEL,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Assunto: ${assunto}\n\nConteúdo:\n${corpo}` }
    ],
    temperature: 0.2
  };

  try {
    const response = UrlFetchApp.fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + apiKey },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    if (response.getResponseCode() !== 200) {
      console.error(`Groq HTTP ${response.getResponseCode()}: ${response.getContentText()}`);
      return null;
    }

    const json = JSON.parse(response.getContentText());
    const content = json.choices?.[0]?.message?.content;
    return content ? JSON.parse(content) : null;
  } catch (err) {
    console.error('Erro na chamada/parse do Groq:', err);
    return null;
  }
}

function formatarMensagemTelegram_(vaga) {
  const texto = [
    `🎯 *${vaga.titulo || 'Vaga sem título'}*`,
    `📊 Score: ${vaga.score ?? '-'}/10`,
    vaga.link ? `🔗 ${vaga.link}` : null,
    ``,
    `⚙️ *Como resolver:* ${vaga.como_resolver || '-'}`,
    ``,
    `📝 *Proposta:*`,
    vaga.proposta || '-'
  ]
    .filter(line => line !== null)
    .join('\n');

  return texto.substring(0, 4000);
}

function enviarTelegram_(mensagem, token, chatId) {
  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  try {
    const response = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        chat_id: chatId,
        text: mensagem,
        disable_web_page_preview: true
      }),
      muteHttpExceptions: true
    });

    if (response.getResponseCode() !== 200) {
      console.error(`Telegram HTTP ${response.getResponseCode()}: ${response.getContentText()}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Erro ao enviar Telegram:', err);
    return false;
  }
}
