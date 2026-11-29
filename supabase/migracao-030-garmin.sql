-- Migração 030 (29/11/2026): ligação com o relógio Garmin (Garmin Connect Developer Program, OAuth2 PKCE).
-- A aluna conecta a conta Garmin uma vez; o app manda o treino de corrida pro relógio (Training API)
-- e recebe as corridas feitas (Activity API, push da Garmin direto na função "garmin").
-- Tabelas sem política: só a função "garmin" (chave de serviço) lê e grava. Os tokens nunca chegam ao celular.
-- Regra do contrato da Garmin: esses dados não vão pro tira-dúvidas (IA) e não são usados pra treinar IA.

create table if not exists garmin_conexoes (
  aluna_id uuid primary key references profiles(id) on delete cascade,
  garmin_user_id text unique,
  access_token text not null, refresh_token text not null, expira_em timestamptz not null,
  permissoes text[] default '{}', criado_em timestamptz default now()
);
alter table garmin_conexoes enable row level security;

-- Estado de uso único do login (guarda o code_verifier do PKCE); some sozinho em 1 hora
create table if not exists garmin_estados (
  estado text primary key, aluna_id uuid not null references profiles(id) on delete cascade,
  verificador text not null, criado_em timestamptz default now()
);
alter table garmin_estados enable row level security;

-- Corridas recebidas da Garmin (só atividades de corrida); apagadas ao desconectar ou excluir a conta
create table if not exists garmin_atividades (
  aluna_id uuid not null references profiles(id) on delete cascade,
  summary_id text not null, tipo text, nome text, inicio timestamptz, seg integer, metros real,
  kcal integer, fc integer, aparelho text, criado_em timestamptz default now(),
  primary key (aluna_id, summary_id)
);
alter table garmin_atividades enable row level security;
create index if not exists garmin_atividades_inicio on garmin_atividades (aluna_id, inicio desc);

select cron.unschedule('limpa-garmin-estados') where exists (select 1 from cron.job where jobname = 'limpa-garmin-estados');
select cron.schedule('limpa-garmin-estados', '37 * * * *', $$ delete from garmin_estados where criado_em < now() - interval '1 hour' $$);

select 'ok' as status;
