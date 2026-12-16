const CONFIG = {
  LABEL_ENTRADA: 'Freelas-Radar',
  LABEL_PROCESSADO: 'Freelas-Processado',
  GROQ_MODEL: 'llama-3.3-70b-versatile',
  MAX_THREADS_POR_EXECUCAO: 10,
  MAX_CHARS_EMAIL: 12000,
  MAX_QUEUE_ITEMS: 15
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
  return {
    groqKey,
    tgToken,
    chatId,
    queueSecret: props.getProperty('QUEUE_SECRET') || '',
    webappUrl: props.getProperty('WEBAPP_URL') || ''
  };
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
    const remetente = ultimaMensagem.getFrom() || '';
    const conteudo = extrairTextoComLinks_(ultimaMensagem).substring(0, CONFIG.MAX_CHARS_EMAIL);

    if (!conteudo.trim()) {
      thread.addLabel(labelProcessado);
      thread.removeLabel(labelEntrada);
      return;
    }

    const origem = detectarOrigem_(remetente, assunto, conteudo);
    const analise = analisarEmailFreelaComGroq_(assunto, conteudo, origem, secrets.groqKey);

    // Se a API falhar, mantém na fila para tentar novamente no próximo ciclo
    if (!analise) {
      console.error(`Falha ao analisar thread "${assunto}". Mantida na fila.`);
      return;
    }

    let tudoEnviado = true;

    if (analise.categoria === 'interacao_cliente' && analise.interacao) {
      const info = analise.interacao;
      const chaveDedup = md5_(`interacao_${info.link || info.projeto || assunto}`);
      if (!cache.get(chaveDedup)) {
        const item = salvarItemFila_({
          id: chaveDedup.substring(0, 12),
          origem: origem.key,
          tipo: 'interacao_cliente',
          titulo: info.projeto || assunto,
          link: info.link || '',
          resumo: info.resumo || '',
          proposta: info.sugestao_resposta || '',
          status: 'fila_pc'
        });
        const msg = formatarMensagemInteracao_(info, origem);
        const enviou = enviarTelegram_(msg, secrets.tgToken, secrets.chatId, montarBotaoFila_(item, secrets));
        if (enviou) {
          cache.put(chaveDedup, '1', 21600);
        } else {
          tudoEnviado = false;
        }
      }
    } else if (analise.categoria === 'vagas' && Array.isArray(analise.vagas)) {
      analise.vagas.forEach(vaga => {
        const chaveDedup = md5_(`vaga_${vaga.link || vaga.titulo || ''}`);
        if (cache.get(chaveDedup)) return;

        const item = salvarItemFila_({
          id: chaveDedup.substring(0, 12),
          origem: origem.key,
          tipo: 'vaga',
          titulo: vaga.titulo || 'Vaga sem título',
          link: vaga.link || '',
          score: vaga.score ?? null,
          resumo: vaga.como_resolver || '',
          proposta: vaga.proposta || '',
          status: 'aguardando_clique'
        });

        const msg = formatarMensagemTelegram_(vaga, origem);
        const enviou = enviarTelegram_(msg, secrets.tgToken, secrets.chatId, montarBotaoFila_(item, secrets));
        if (enviou) {
          cache.put(chaveDedup, '1', 21600);
        } else {
          tudoEnviado = false;
        }
        Utilities.sleep(500);
      });
    }

    if (tudoEnviado) {
      thread.addLabel(labelProcessado);
      thread.removeLabel(labelEntrada);
    }

    Utilities.sleep(1000);
  });
}

function doGet(e) {
  const params = (e && e.parameter) ? e.parameter : {};
  const secrets = getSecrets_();

  if (!secrets.queueSecret || params.token !== secrets.queueSecret) {
    return jsonResponse_({ ok: false, error: 'unauthorized' });
  }

  const action = params.action || 'ping';

  if (action === 'ping') {
    const ids = lerIdsFila_();
    return jsonResponse_({ ok: true, status: 'online', tracked: ids.length });
  }

  if (action === 'enqueue') {
    const item = enfileirarParaPc_(params.id, params.url, params.titulo);
    return htmlConfirmacao_(item);
  }

  if (action === 'pull') {
    const items = listarItensPorStatus_('fila_pc');
    return jsonResponse_({ ok: true, items: items });
  }

  if (action === 'ack') {
    const updated = atualizarStatusItem_(params.id, 'processado_pc');
    return jsonResponse_({ ok: Boolean(updated), id: params.id || '' });
  }

  return jsonResponse_({ ok: false, error: 'unknown_action' });
}

function montarBotaoFila_(item, secrets) {
  if (!secrets.webappUrl || !secrets.queueSecret || !item || !item.id) return null;
  const label = item.tipo === 'interacao_cliente' ? '🖥️ Preparar resposta no PC' : '🖥️ Preparar no PC';
  const url = `${secrets.webappUrl}?action=enqueue&token=${encodeURIComponent(secrets.queueSecret)}&id=${encodeURIComponent(item.id)}`;
  return {
    inline_keyboard: [[{ text: label, url: url }]]
  };
}

function salvarItemFila_(item) {
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const props = PropertiesService.getScriptProperties();
    const ids = lerIdsFila_();
    const record = Object.assign({ createdAt: new Date().toISOString() }, item);
    props.setProperty(`ITEM_${record.id}`, JSON.stringify(record));

    if (!ids.includes(record.id)) {
      ids.push(record.id);
      while (ids.length > CONFIG.MAX_QUEUE_ITEMS) {
        const oldId = ids.shift();
        props.deleteProperty(`ITEM_${oldId}`);
      }
      props.setProperty('QUEUE_IDS', JSON.stringify(ids));
    }
    return record;
  } finally {
    lock.releaseLock();
  }
}

function enfileirarParaPc_(id, url, titulo) {
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const props = PropertiesService.getScriptProperties();
    if (id) {
      const raw = props.getProperty(`ITEM_${id}`);
      if (raw) {
        const item = JSON.parse(raw);
        item.status = 'fila_pc';
        item.queuedAt = new Date().toISOString();
        props.setProperty(`ITEM_${id}`, JSON.stringify(item));
        return item;
      }
    }
    if (url) {
      const newId = md5_(`manual_${url}`).substring(0, 12);
      const item = {
        id: newId,
        tipo: 'vaga',
        titulo: titulo || 'Vaga enviada manualmente',
        link: url,
        status: 'fila_pc',
        queuedAt: new Date().toISOString()
      };
      const ids = lerIdsFila_();
      props.setProperty(`ITEM_${newId}`, JSON.stringify(item));
      if (!ids.includes(newId)) {
        ids.push(newId);
        while (ids.length > CONFIG.MAX_QUEUE_ITEMS) {
          const oldId = ids.shift();
          props.deleteProperty(`ITEM_${oldId}`);
        }
        props.setProperty('QUEUE_IDS', JSON.stringify(ids));
      }
      return item;
    }
    return null;
  } finally {
    lock.releaseLock();
  }
}

function listarItensPorStatus_(statusAlvo) {
  const props = PropertiesService.getScriptProperties();
  const ids = lerIdsFila_();
  const result = [];
  ids.forEach(id => {
    const raw = props.getProperty(`ITEM_${id}`);
    if (!raw) return;
    try {
      const item = JSON.parse(raw);
      if (item.status === statusAlvo) result.push(item);
    } catch (err) {
      console.error(`Erro ao ler ITEM_${id}:`, err);
    }
  });
  return result;
}

function atualizarStatusItem_(id, novoStatus) {
  if (!id) return null;
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const props = PropertiesService.getScriptProperties();
    const raw = props.getProperty(`ITEM_${id}`);
    if (!raw) return null;
    const item = JSON.parse(raw);
    item.status = novoStatus;
    item.updatedAt = new Date().toISOString();
    props.setProperty(`ITEM_${id}`, JSON.stringify(item));
    return item;
  } finally {
    lock.releaseLock();
  }
}

function lerIdsFila_() {
  const raw = PropertiesService.getScriptProperties().getProperty('QUEUE_IDS');
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
}

function md5_(texto) {
  return Utilities.base64Encode(
    Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(texto || '').trim())
  ).replace(/[^a-zA-Z0-9]/g, '');
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function htmlConfirmacao_(item) {
  const titulo = item ? item.titulo : 'Item não encontrado';
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fila PC</title></head>
  <body style="font-family:sans-serif;background:#0f172a;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px;">
    <div style="max-width:420px;background:#1e293b;border:1px solid #334155;border-radius:12px;padding:24px;text-align:center;">
      <div style="font-size:32px;margin-bottom:8px;">🖥️</div>
      <h2 style="margin:0 0 8px 0;font-size:18px;">Enviado para a fila do PC</h2>
      <p style="margin:0;color:#cbd5e1;font-size:14px;">${String(titulo).replace(/</g, '&lt;')}</p>
      <p style="margin:14px 0 0 0;color:#94a3b8;font-size:12px;">Na próxima ronda do Antigravity, o formulário será auditado e pré-preenchido automaticamente.</p>
    </div>
  </body></html>`;
  return HtmlService.createHtmlOutput(html);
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

function detectarOrigem_(remetente, assunto, conteudo) {
  const texto = `${remetente || ''} ${assunto || ''} ${conteudo || ''}`.toLowerCase();
  if (texto.includes('99freelas')) {
    return { key: '99freelas', label: '99Freelas' };
  }
  if (texto.includes('workana')) {
    return { key: 'workana', label: 'Workana' };
  }
  return { key: 'outro', label: 'Freela' };
}

function analisarEmailWorkanaComGroq_(assunto, corpo, apiKey) {
  return analisarEmailFreelaComGroq_(assunto, corpo, { key: 'workana', label: 'Workana' }, apiKey);
}

function analisarEmailFreelaComGroq_(assunto, corpo, origem, apiKey) {
  const nomeOrigem = (origem && origem.label) ? origem.label : 'Workana / 99Freelas';
  const systemPrompt = `Você é um Engenheiro de Triagem de Demandas Freelancer (plataformas Workana e 99Freelas).
Este e-mail veio da plataforma: ${nomeOrigem}.
Analise o e-mail abaixo e classifique em UMA destas categorias:

1. "interacao_cliente": SEMPRE priorize esta categoria quando o e-mail for uma resposta/mensagem de cliente sobre proposta enviada, convite direto para projeto, proposta aceita, pedido de alteração ou depósito de garantia/pagamento (escrow) no Workana ou no 99Freelas. NUNCA descarte por idioma ou orçamento.
2. "vagas": Quando o e-mail contiver UMA ou VÁRIAS oportunidades de novos projetos.
   CRITÉRIOS DE APROVAÇÃO para "vagas" (apenas vagas que atendam a TODOS):
   - Idioma da vaga: estritamente Português ou Inglês.
   - 100% assíncrona, escopo fechado e resolvíveis com Python, SQL, Google Apps Script, APIs/Webhooks, Excel/Tratamento de Dados ou LLMs/RAG.
   - Baixo esforço operacional (entrega rápida e previsível).
   - Orçamento >= R$ 250 ou >= $50 (ou não informado, desde que o escopo seja compatível).
   REGRA DE NEGATIVA para "vagas":
   - Se o cliente escrever "sem reunião", "não precisa de call" ou "tudo por texto", é POSITIVO.
   - Exclua imediatamente qualquer vaga escrita em Espanhol.
   - Exclua se exigir reuniões frequentes, web scraping pesado em sites protegidos, sistema web/app completo, manutenção mensal contínua, tráfego pago, design ou edição de vídeo.
3. "ignorar": Newsletters genéricas, avisos de sistema sem ação ou e-mails onde nenhuma vaga se encaixou.

RETORNE ESTRITAMENTE UM JSON VÁLIDO neste formato:
{
  "categoria": "interacao_cliente" | "vagas" | "ignorar",
  "interacao": {
    "tipo": "mensagem" | "convite" | "aceite" | "escrow",
    "projeto": "Nome do projeto",
    "link": "URL direta do chat/projeto se houver, senão ''",
    "resumo": "O que o cliente escreveu ou pediu em até 2 linhas",
    "sugestao_resposta": "Resposta curta e direta em prosa sem travessões para o chat da plataforma"
  },
  "vagas": [
    {
      "titulo": "Nome do projeto",
      "link": "URL do projeto se houver no texto, senão ''",
      "score": 8,
      "como_resolver": "Resumo técnico em 1 linha",
      "proposta": "Proposta em prosa direta (130-180 palavras, parágrafos de no máximo 3 linhas, zero travessões, zero listas com títulos em negrito e zero clichês de IA): comece atacando a causa técnica do problema do cliente, explique em 2 parágrafos curtos como entrega testado, faça exatamente 2 perguntas numeradas curtas (Sim/Não ou escolha simples) e feche com CTA ativo para alinhar por texto sem reunião."
    }
  ]
}`;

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

function formatarMensagemInteracao_(info, origem) {
  const nomeOrigem = (origem && origem.label) ? origem.label.toUpperCase() : 'PLATAFORMA';
  const texto = [
    `🚨 *RETORNO DE CLIENTE (${nomeOrigem})*`,
    `📌 *Projeto:* ${info.projeto || 'Sem título'}`,
    info.tipo ? `🏷️ Tipo: ${info.tipo}` : null,
    info.link ? `🔗 ${info.link}` : null,
    ``,
    `💬 *Resumo:* ${info.resumo || '-'}`,
    ``,
    `📝 *Sugestão de resposta:*`,
    info.sugestao_resposta || '-'
  ]
    .filter(line => line !== null)
    .join('\n');

  return texto.substring(0, 4000);
}

function formatarMensagemTelegram_(vaga, origem) {
  const tagOrigem = (origem && origem.label) ? `[${origem.label}] ` : '';
  const texto = [
    `🎯 *${tagOrigem}${vaga.titulo || 'Vaga sem título'}*`,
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

function enviarTelegram_(mensagem, token, chatId, replyMarkup) {
  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const body = {
    chat_id: chatId,
    text: mensagem,
    disable_web_page_preview: true
  };
  if (replyMarkup) {
    body.reply_markup = replyMarkup;
  }

  try {
    const response = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(body),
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
