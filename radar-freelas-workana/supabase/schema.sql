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
  categoria text not null check (categoria in ('automacao', 'ia_rag', 'dados_sql')),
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

-- Seed inicial alinhado ao benchmark de precificação BR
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
    'automacao-express',
    'Automação & Integração Express',
    'automacao',
    'Conexão assíncrona entre planilhas, APIs, webhooks, CRMs e rotinas Python/Apps Script.',
    790.00,
    1490.00,
    3,
    '["1 fluxo principal (origem -> tratamento -> destino)", "Tratamento de formato e trava contra duplicidade", "Log simples de execução em planilha ou webhook", "Entrega testada e documentada em até 3 dias úteis"]'::jsonb,
    '["Desenvolvimento de interface web ou painel completo", "Múltiplos fluxos paralelos no mesmo pacote", "Custos de APIs pagas ou servidores externos do cliente"]'::jsonb,
    true,
    1
  ),
  (
    'auditoria-agente-ia',
    'Diagnóstico & Blindagem de Agente IA / RAG',
    'ia_rag',
    'Redução de alucinações, ajuste de contexto RAG, evals automatizados e correção de webhooks.',
    1490.00,
    2490.00,
    5,
    '["Auditoria assíncrona dos prompts, fluxos e base RAG", "Bateria de testes automatizados (evals) em falhas reais", "Ajustes de recorte de contexto e travas de resposta", "Relatório escrito com plano de rollout em ondas"]'::jsonb,
    '["Criação de produto SaaS completo do zero", "Suporte contínuo mensal após entrega (contratado à parte)", "Custos de tokens LLM ou API oficial do WhatsApp"]'::jsonb,
    true,
    2
  ),
  (
    'painel-sql-dados',
    'Painel de Dados & SQL Sob Medida',
    'dados_sql',
    'Consolidação de fontes, modelagem limpa, queries SQL otimizadas e dashboard pronto.',
    990.00,
    1890.00,
    4,
    '["Conexão de até 2 fontes de dados (SQL, Sheets ou CSV)", "Limpeza, modelagem e queries SQL otimizadas", "1 painel executivo limpo com métricas principais", "Entrega do arquivo/queries editáveis ao cliente"]'::jsonb,
    '["Integrações complexas com ERPs legados sem API/acesso", "Governança corporativa multi-área ou RLS avançado", "Manutenção mensal contínua de dados"]'::jsonb,
    true,
    3
  )
on conflict (slug) do nothing;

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
