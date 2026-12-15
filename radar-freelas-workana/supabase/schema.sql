-- Schema do Radar de Freelas & Serviços Produtizados (Supabase / Postgres)
-- Execute no SQL Editor do Supabase.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 1. Catálogo de Serviços Produtizados (exibido na landing page)
create table if not exists public.freela_services (
  slug text primary key,
  titulo text not null,
  categoria text not null check (categoria in ('diagnostico', 'automacao', 'dados_relatorio', 'ia_fluxo')),
  subtitulo text not null,
  preco_min_brl numeric(12,2) not null check (preco_min_brl >= 0),
  preco_max_brl numeric(12,2) not null check (preco_max_brl >= preco_min_brl),
  prazo_dias_uteis smallint not null check (prazo_dias_uteis > 0),
  escopo_incluso jsonb not null default '[]'::jsonb,
  escopo_excluso jsonb not null default '[]'::jsonb,
  ativo boolean not null default true,
  ordem smallint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Seed inicial alinhado ao modelo produtizado (preço fixo, zero jargão técnico)
insert into public.freela_services (
  slug,
  titulo,
  categoria,
  subtitulo,
  preco_min_brl,
  preco_max_brl,
  prazo_dias_uteis,
  escopo_incluso,
  escopo_excluso,
  ativo,
  ordem
)
values
  (
    'raio-x-assincrono',
    'Raio-X Assíncrono (Diagnóstico)',
    'diagnostico',
    'Auditoria rápida de rotina manual, planilha travando ou bot com erro, com plano escrito de correção.',
    350.00,
    350.00,
    2,
    '["Análise assíncrona de 1 rotina, planilha ou fluxo de bot", "Plano escrito passo a passo do que corrigir ou automatizar", "Entrega em até 2 dias úteis", "100% abatido se fechar qualquer pacote em até 7 dias"]'::jsonb,
    '["Implementação de código ou ajustes em produção", "Reuniões de alinhamento por vídeo"]'::jsonb,
    true,
    1
  ),
  (
    'automacao-rotina',
    'Automação de 1 Rotina',
    'automacao',
    'Seus dados trafegam sozinhos entre planilha, CRM, formulário, e-mail ou WhatsApp sem copiar e colar.',
    890.00,
    890.00,
    3,
    '["1 origem conectada a 1 destino (até 5 regras ou campos)", "Trava contra envios duplicados e validação básica de dados", "Registro simples de execução para acompanhar se rodou", "Vídeo demonstrando funcionando antes da parcela final"]'::jsonb,
    '["Criação de telas ou sistema web completo", "Múltiplas integrações paralelas no mesmo pacote", "Custos de APIs pagas ou servidores externos do cliente"]'::jsonb,
    true,
    2
  ),
  (
    'relatorio-automatico',
    'Relatório Automático no WhatsApp ou E-mail',
    'dados_relatorio',
    'Receba o fechamento diário ou semanal de vendas e financeiro pronto no celular, sem montar planilha.',
    890.00,
    890.00,
    3,
    '["Extração automática de 1 fonte (Sheets, ERP, CRM ou banco SQL)", "Disparo diário ou semanal formatado no WhatsApp ou e-mail", "Até 6 indicadores principais de negócio", "Vídeo demonstrando o disparo real antes da parcela final"]'::jsonb,
    '["Painel visual interativo (disponível no combo + Painel)", "Limpeza pesada de planilhas desorganizadas (taxa fixa de R$ 490 se necessário)", "Custos de API oficial do WhatsApp ou ferramentas pagas"]'::jsonb,
    true,
    3
  ),
  (
    'relatorio-mais-painel',
    'Relatório Automático + Painel de Indicadores',
    'dados_relatorio',
    'Combo com resumo automático no WhatsApp/e-mail mais painel visual limpo para acompanhar os números.',
    1390.00,
    1390.00,
    4,
    '["Tudo do pacote Relatório Automático", "1 painel visual limpo com até 6 indicadores em base estruturada", "Entrega do arquivo/acesso editável ao cliente", "1 rodada de ajustes assíncronos após a entrega"]'::jsonb,
    '["Integrações com ERPs legados sem API ou sem acesso de leitura", "Limpeza pesada de base desorganizada (taxa fixa à parte de R$ 490)", "Manutenção mensal contínua"]'::jsonb,
    true,
    4
  ),
  (
    'agente-ia-fluxo',
    'Fluxo ou Correção de Agente IA / Chatbot',
    'ia_fluxo',
    'Seu atendimento ou extração com IA respondendo certo, sem inventar preço ou informação errada.',
    1890.00,
    1890.00,
    5,
    '["1 fluxo de atendimento ou extração com IA (ou correção de bot existente)", "Base de conhecimento com até 20 documentos", "Bateria de testes em casos reais antes da entrega", "Vídeo demonstrando o agente respondendo antes da parcela final"]'::jsonb,
    '["Produto SaaS completo ou múltiplos agentes paralelos", "Custos de consumo de LLM ou API oficial do WhatsApp", "Suporte contínuo mensal após entrega (opcional à parte)"]'::jsonb,
    true,
    5
  )
on conflict (slug) do update set
  titulo = excluded.titulo,
  categoria = excluded.categoria,
  subtitulo = excluded.subtitulo,
  preco_min_brl = excluded.preco_min_brl,
  preco_max_brl = excluded.preco_max_brl,
  prazo_dias_uteis = excluded.prazo_dias_uteis,
  escopo_incluso = excluded.escopo_incluso,
  escopo_excluso = excluded.escopo_excluso,
  ativo = excluded.ativo,
  ordem = excluded.ordem;

-- 2. Funil Unificado de Leads e Vagas (Workana, 99Freelas, Landing Page, etc.)
create table if not exists public.freela_leads (
  id uuid primary key default gen_random_uuid(),
  origem text not null check (origem in ('workana', '99freelas', 'upwork', 'fiverr', 'landing_page', 'indicacao', 'outro')),
  tipo_evento text not null default 'nova_vaga' check (tipo_evento in ('nova_vaga', 'retorno_cliente', 'briefing_landing')),
  titulo text not null,
  descricao text,
  url_origem text,
  service_slug text references public.freela_services(slug) on delete set null,
  cliente_nome text,
  cliente_contato text,
  ferramentas_atuais text,
  valor_estimado_brl numeric(12,2) check (valor_estimado_brl is null or valor_estimado_brl >= 0),
  valor_proposto_brl numeric(12,2) check (valor_proposto_brl is null or valor_proposto_brl >= 0),
  moeda text not null default 'BRL' check (moeda in ('BRL', 'USD', 'EUR')),
  score_ia smallint check (score_ia is null or score_ia between 0 and 100),
  motivo_ia text,
  status text not null default 'novo' check (status in ('novo', 'aprovado_tg', 'proposta_enviada', 'em_negociacao', 'fechado', 'perdido', 'descartado')),
  enviado_em timestamptz,
  followup_enviado_em timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Histórico de Eventos do Lead (auditoria e timeline)
create table if not exists public.freela_lead_events (
  id bigint generated always as identity primary key,
  lead_id uuid not null references public.freela_leads(id) on delete cascade,
  tipo text not null,
  detalhes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Triggers de updated_at
drop trigger if exists trg_freela_services_updated_at on public.freela_services;
create trigger trg_freela_services_updated_at
  before update on public.freela_services
  for each row
  execute function public.set_updated_at();

drop trigger if exists trg_freela_leads_updated_at on public.freela_leads;
create trigger trg_freela_leads_updated_at
  before update on public.freela_leads
  for each row
  execute function public.set_updated_at();

-- Índices para deduplicação, fila e follow-up
create unique index if not exists idx_freela_leads_origem_url_unique
  on public.freela_leads (origem, url_origem)
  where url_origem is not null;

create index if not exists idx_freela_leads_status_created
  on public.freela_leads (status, created_at desc);

create index if not exists idx_freela_leads_followup_pendente
  on public.freela_leads (enviado_em)
  where status = 'proposta_enviada' and followup_enviado_em is null;

create index if not exists idx_freela_lead_events_lead_created
  on public.freela_lead_events (lead_id, created_at desc);

-- Segurança (RLS): catálogo público apenas leitura; leads e eventos restritos a service_role
alter table public.freela_services enable row level security;
alter table public.freela_leads enable row level security;
alter table public.freela_lead_events enable row level security;

drop policy if exists "freela_services_public_read" on public.freela_services;
create policy "freela_services_public_read"
  on public.freela_services
  for select
  to anon, authenticated
  using (ativo = true);

-- Views analíticas e operacionais (security_invoker + acesso restrito)
create or replace view public.vw_freela_funil_por_origem
with (security_invoker = true)
as
select
  origem,
  count(*)::int as total_leads,
  count(*) filter (where status in ('proposta_enviada', 'em_negociacao', 'fechado', 'perdido'))::int as propostas_enviadas,
  count(*) filter (where status = 'fechado')::int as fechados,
  coalesce(sum(valor_proposto_brl) filter (where status = 'fechado'), 0)::numeric(12,2) as receita_fechada_brl,
  case
    when count(*) filter (where status in ('proposta_enviada', 'em_negociacao', 'fechado', 'perdido')) = 0 then 0::numeric(5,2)
    else round(
      (count(*) filter (where status = 'fechado')::numeric * 100.0) /
      count(*) filter (where status in ('proposta_enviada', 'em_negociacao', 'fechado', 'perdido')),
      2
    )
  end as taxa_conversao_pct
from public.freela_leads
group by origem
order by receita_fechada_brl desc, total_leads desc;

create or replace view public.vw_freela_followups_pendentes
with (security_invoker = true)
as
select
  id,
  origem,
  titulo,
  cliente_nome,
  cliente_contato,
  url_origem,
  valor_proposto_brl,
  coalesce(enviado_em, created_at) as enviado_em
from public.freela_leads
where status = 'proposta_enviada'
  and followup_enviado_em is null
  and coalesce(enviado_em, created_at) <= now() - interval '48 hours'
order by coalesce(enviado_em, created_at) asc;

revoke all on public.vw_freela_funil_por_origem from anon, authenticated;
revoke all on public.vw_freela_followups_pendentes from anon, authenticated;
