-- Migração 033: planilha de corrida passa pelo Igor antes de chegar na aluna (29/11/2026)
-- A aluna monta a planilha no app → fica "aguardando" → o Igor recebe o aviso, confere e aprova (ou pede pra refazer).
-- Só depois de aprovada a planilha aparece pra ela. Os avisos saem pela função "push" (acao 'corrida' e no cron de 10 min).
create table if not exists planos_corrida (
  id uuid primary key default gen_random_uuid(),
  aluna_id uuid not null references profiles(id) on delete cascade,
  cfg jsonb not null,                       -- a configuração que gera a planilha (meta, dias, longão, ritmo, datas)
  resumo text,                              -- ex.: "21k · 14 semanas · 3x/semana" (pro aviso e pra lista do Igor)
  status text not null default 'aguardando' check (status in ('aguardando', 'aprovado', 'refazer', 'cancelado')),
  nota_igor text,                           -- recado do Igor (quando pede pra refazer ou junto com a aprovação)
  criado_em timestamptz not null default now(),
  decidido_em timestamptz,
  avisado_igor_em timestamptz,              -- aviso "posso subir?" já saiu
  avisada_aluna_em timestamptz              -- aviso "sua planilha chegou" já saiu
);
create index if not exists planos_corrida_aluna on planos_corrida (aluna_id, criado_em desc);
create index if not exists planos_corrida_fila on planos_corrida (status) where status = 'aguardando';

alter table planos_corrida enable row level security;
drop policy if exists "corrida: aluna lê as suas" on planos_corrida;
create policy "corrida: aluna lê as suas" on planos_corrida for select using (aluna_id = auth.uid() or is_admin());
drop policy if exists "corrida: aluna pede" on planos_corrida;
create policy "corrida: aluna pede" on planos_corrida for insert with check (aluna_id = auth.uid() and status = 'aguardando');
drop policy if exists "corrida: aluna cancela a dela" on planos_corrida;
create policy "corrida: aluna cancela a dela" on planos_corrida for update using (aluna_id = auth.uid() and status = 'aguardando') with check (aluna_id = auth.uid() and status = 'cancelado');
drop policy if exists "corrida: Igor decide" on planos_corrida;
create policy "corrida: Igor decide" on planos_corrida for update using (is_admin()) with check (is_admin());

-- Pedido novo cancela o anterior que ainda estava esperando (fica só 1 na fila por aluna)
create or replace function fn_corrida_um_por_vez() returns trigger language plpgsql security definer as $$
begin
  update planos_corrida set status = 'cancelado' where aluna_id = new.aluna_id and status = 'aguardando' and id <> new.id;
  return new;
end $$;
drop trigger if exists tg_corrida_um_por_vez on planos_corrida;
create trigger tg_corrida_um_por_vez after insert on planos_corrida for each row execute function fn_corrida_um_por_vez();
