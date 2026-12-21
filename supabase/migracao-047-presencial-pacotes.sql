-- Migração 047 (Igor, 21/12): presencial cobra por pacote, não por mês. Pacote de 12, 8 ou 4 aulas pago antes de começar
-- (cobra de novo quando acaba), ou por aula, pago depois ("fez tantas aulas, cobro aquelas"). Só acrescenta; pode rodar mais de uma vez.
-- Saldo = aulas pagas − aulas contadas. Pacote: saldo zerou, hora de cobrar. Por aula: saldo negativo = quanto falta pagar.
-- Em presencial_alunos, tipo 'mensal' = pacote e aulas_mes = aulas do pacote. presencial_pagamentos (046) deixou de ser usada.
create table if not exists presencial_recebimentos (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references presencial_alunos(id) on delete restrict,
  aulas numeric(5,1) not null check (aulas <> 0), -- negativo só em acerto de saldo
  valor numeric(9,2) not null default 0 check (valor >= 0),
  acerto boolean not null default false, -- acerto de saldo: não é dinheiro que entrou
  pago_em date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  criado_em timestamptz not null default now(),
  check (acerto or aulas > 0), check (not acerto or valor = 0)
);
create index if not exists presencial_recebimentos_aluno on presencial_recebimentos (aluno_id);
create index if not exists presencial_recebimentos_dia on presencial_recebimentos (pago_em);
alter table presencial_recebimentos enable row level security;
revoke all on presencial_recebimentos from anon;
grant select, insert, update, delete on presencial_recebimentos to authenticated;
drop policy if exists "presencial: só o Igor" on presencial_recebimentos;
create policy "presencial: só o Igor" on presencial_recebimentos for all to authenticated using (is_admin()) with check (is_admin());

create or replace function fn_presencial_saldos() returns table (aluno_id uuid, pagas numeric, feitas numeric)
language sql stable set search_path = public as $$
  select a.id, coalesce((select sum(r.aulas) from presencial_recebimentos r where r.aluno_id = a.id), 0),
    coalesce((select sum(case x.status when 'dada' then 1 when 'desmarcou' then 1 when 'avisou' then 0.5 else 0 end) from presencial_aulas x where x.aluno_id = a.id), 0)
  from presencial_alunos a;
$$;
revoke all on function fn_presencial_saldos() from public, anon;
grant execute on function fn_presencial_saldos() to authenticated;
notify pgrst, 'reload schema';
