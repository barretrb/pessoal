// Edge Function pública para receber briefings da página de serviços produtizados,
// gravar no Supabase (freela_leads + freela_lead_events) e notificar o Telegram.

const ALLOWED_SERVICES = new Set([
  "raio-x-assincrono",
  "automacao-rotina",
  "relatorio-automatico",
  "relatorio-mais-painel",
  "agente-ia-fluxo",
]);

function buildCorsHeaders(origin: string | null): Record<string, string> {
  const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN") || "*";
  const resolvedOrigin =
    allowedOrigin === "*" ? "*" : origin === allowedOrigin ? origin : allowedOrigin;

  return {
    "Access-Control-Allow-Origin": resolvedOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Content-Type": "application/json; charset=utf-8",
  };
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, maxLen);
}

async function notifyTelegram(lead: {
  id: string;
  cliente_nome: string;
  cliente_contato: string;
  service_slug: string | null;
  ferramentas_atuais: string;
  descricao: string;
}): Promise<boolean> {
  const token = Deno.env.get("TELEGRAM_TOKEN");
  const chatId = Deno.env.get("CHAT_ID");
  if (!token || !chatId) return false;

  const pacote = lead.service_slug || "não informado";
  const ferramentas = lead.ferramentas_atuais || "não informadas";
  const text = [
    "🚨 NOVO BRIEFING DA LANDING PAGE",
    `• Pacote: ${pacote}`,
    `• Cliente: ${lead.cliente_nome}`,
    `• Contato: ${lead.cliente_contato}`,
    `• Ferramentas: ${ferramentas}`,
    `• Gargalo: ${lead.descricao}`,
    `• ID: ${lead.id}`,
  ].join("\n");

  const resp = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
    }),
  });

  return resp.ok;
}

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req.headers.get("origin"));

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ ok: false, error: "Method not allowed" }, 405, corsHeaders);
  }

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ ok: false, error: "JSON inválido" }, 400, corsHeaders);
  }

  // Honeypot anti-spam: bots que preenchem campo oculto recebem 200 silencioso
  if (typeof payload.website === "string" && payload.website.trim().length > 0) {
    return jsonResponse({ ok: true }, 200, corsHeaders);
  }

  const cliente_nome = cleanText(payload.cliente_nome, 120);
  const cliente_contato = cleanText(payload.cliente_contato, 120);
  const service_slug_raw = cleanText(payload.service_slug, 80);
  const ferramentas_atuais = cleanText(payload.ferramentas_atuais, 300);
  const descricao = cleanText(payload.descricao, 2000);

  if (cliente_nome.length < 2) {
    return jsonResponse({ ok: false, error: "Informe seu nome." }, 400, corsHeaders);
  }
  if (cliente_contato.length < 5) {
    return jsonResponse(
      { ok: false, error: "Informe um WhatsApp ou e-mail válido." },
      400,
      corsHeaders,
    );
  }
  if (descricao.length < 15) {
    return jsonResponse(
      { ok: false, error: "Descreva brevemente o gargalo (mínimo 15 caracteres)." },
      400,
      corsHeaders,
    );
  }
  if (service_slug_raw && !ALLOWED_SERVICES.has(service_slug_raw)) {
    return jsonResponse({ ok: false, error: "Pacote selecionado inválido." }, 400, corsHeaders);
  }

  const service_slug = service_slug_raw || null;
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    console.error("SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY ausentes");
    return jsonResponse({ ok: false, error: "Erro de configuração do servidor." }, 500, corsHeaders);
  }

  const titulo = service_slug
    ? `[Landing] ${service_slug} - ${cliente_nome}`
    : `[Landing] Briefing - ${cliente_nome}`;

  const insertLeadResp = await fetch(`${supabaseUrl}/rest/v1/freela_leads`, {
    method: "POST",
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      origem: "landing_page",
      tipo_evento: "briefing_landing",
      titulo,
      descricao,
      service_slug,
      cliente_nome,
      cliente_contato,
      ferramentas_atuais: ferramentas_atuais || null,
      status: "novo",
      metadata: {
        user_agent: req.headers.get("user-agent") || null,
      },
    }),
  });

  if (!insertLeadResp.ok) {
    const errBody = await insertLeadResp.text();
    console.error("Erro ao inserir lead no Supabase:", insertLeadResp.status, errBody);
    return jsonResponse({ ok: false, error: "Falha ao registrar solicitação." }, 500, corsHeaders);
  }

  const inserted = await insertLeadResp.json();
  const leadId: string | undefined = Array.isArray(inserted) ? inserted[0]?.id : inserted?.id;

  if (!leadId) {
    return jsonResponse({ ok: false, error: "Lead criado sem ID retornado." }, 500, corsHeaders);
  }

  let telegramOk = false;
  try {
    telegramOk = await notifyTelegram({
      id: leadId,
      cliente_nome,
      cliente_contato,
      service_slug,
      ferramentas_atuais,
      descricao,
    });
  } catch (err) {
    console.error("Falha ao notificar Telegram:", err);
  }

  // Registra evento de auditoria sem bloquear a resposta ao cliente
  try {
    await fetch(`${supabaseUrl}/rest/v1/freela_lead_events`, {
      method: "POST",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        lead_id: leadId,
        tipo: "criado",
        detalhes: {
          origem: "landing_page",
          telegram_notificado: telegramOk,
        },
      }),
    });
  } catch (err) {
    console.error("Falha ao registrar evento do lead:", err);
  }

  return jsonResponse({ ok: true, id: leadId }, 201, corsHeaders);
});
