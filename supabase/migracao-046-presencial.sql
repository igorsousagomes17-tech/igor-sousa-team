-- Migração 046 (Igor, 21/12): controle de aulas dos alunos presenciais no painel (aba "Presencial").
-- Só tabelas novas: não encosta em treinos, pontos nem perfis das alunas. Só o Igor (is_admin) lê e escreve. Pode rodar mais de uma vez.
-- Contagem: dada = 1 · desmarcou em cima da hora = 1 (cobra inteira) · avisou antes = 0,5 · o Igor desmarcou (feriado etc.) = 0
create table if not exists presencial_alunos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 1 and 80),
  whatsapp text,
  tipo text not null default 'mensal' check (tipo in ('mensal','por_aula')), -- por_aula: cobra as aulas do mês no mês seguinte
  aulas_mes int check (aulas_mes between 1 and 60),
  valor numeric(9,2) check (valor >= 0), -- mensalidade, ou valor de cada aula quando tipo = por_aula
  inicio date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create table if not exists presencial_horarios (
  aluno_id uuid not null references presencial_alunos(id) on delete cascade,
  dow int not null check (dow between 0 and 6), -- 0 = domingo
  hora time not null,
  primary key (aluno_id, dow, hora)
);
create table if not exists presencial_aulas (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references presencial_alunos(id) on delete restrict,
  dia date not null,
  hora time not null,
  status text not null default 'marcada' check (status in ('marcada','dada','desmarcou','avisou','igor','cancelada')),
  encaixe_de uuid references presencial_aulas(id), -- aula desmarcada que abriu a vaga
  treino text check (length(treino) <= 2000),
  agenda_ok boolean not null default false, -- já está igual na agenda do Google?
  atualizado_em timestamptz not null default clock_timestamp(),
  unique (aluno_id, dia, hora)
);
create index if not exists presencial_aulas_dia on presencial_aulas (dia);
create index if not exists presencial_aulas_agenda on presencial_aulas (dia) where not agenda_ok;
create table if not exists presencial_pagamentos (
  aluno_id uuid not null references presencial_alunos(id) on delete restrict,
  mes date not null check (extract(day from mes) = 1),
  valor numeric(9,2) not null,
  pago_em date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  primary key (aluno_id, mes)
);

do $$ declare t text; begin
  foreach t in array array['presencial_alunos','presencial_horarios','presencial_aulas','presencial_pagamentos'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('drop policy if exists "presencial: só o Igor" on %I', t);
    execute format('create policy "presencial: só o Igor" on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

-- Mudou algo que aparece na agenda (saiu, voltou ou trocou de horário): marca pra sincronizar de novo
create or replace function fn_presencial_toca() returns trigger language plpgsql set search_path = public as $$
begin
  if (new.status in ('marcada','dada')) is distinct from (old.status in ('marcada','dada')) or new.dia <> old.dia or new.hora <> old.hora then new.agenda_ok := false; end if;
  if new.agenda_ok = old.agenda_ok or not new.agenda_ok then new.atualizado_em := clock_timestamp(); end if;
  return new;
end $$;
drop trigger if exists presencial_toca on presencial_aulas;
create trigger presencial_toca before update on presencial_aulas for each row execute function fn_presencial_toca();

-- Cria as aulas das próximas 5 semanas a partir dos horários fixos. Nunca mexe em aula já marcada como dada/desmarcada.
create or replace function fn_presencial_gerar() returns int language plpgsql set search_path = public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; n int;
begin
  insert into presencial_aulas (aluno_id, dia, hora)
  select a.id, d::date, h.hora from presencial_alunos a join presencial_horarios h on h.aluno_id = a.id
    join generate_series(hoje, hoje + 35, interval '1 day') d on extract(dow from d)::int = h.dow
  where a.ativo and d::date >= a.inicio
  on conflict (aluno_id, dia, hora) do update set status = 'marcada', encaixe_de = null where presencial_aulas.status = 'cancelada';
  get diagnostics n = row_count; return n;
end $$;

-- Salva o aluno e os horários de uma vez. Horário que saiu: só as aulas futuras ainda não marcadas são canceladas (o histórico fica).
create or replace function fn_presencial_salvar(p jsonb) returns uuid language plpgsql set search_path = public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; i uuid := nullif(p->>'id','')::uuid;
begin
  if not is_admin() then raise exception 'sem permissão'; end if;
  if i is null then
    insert into presencial_alunos (nome) values (trim(p->>'nome')) returning id into i;
  end if;
  update presencial_alunos set nome = trim(p->>'nome'), whatsapp = nullif(p->>'whatsapp',''), tipo = coalesce(p->>'tipo','mensal'),
    aulas_mes = nullif(p->>'aulas_mes','')::int, valor = nullif(p->>'valor','')::numeric, inicio = coalesce(nullif(p->>'inicio','')::date, inicio),
    ativo = coalesce((p->>'ativo')::boolean, true) where id = i;
  if not found then raise exception 'aluno não encontrado'; end if;
  delete from presencial_horarios where aluno_id = i;
  insert into presencial_horarios (aluno_id, dow, hora) select distinct i, (x->>'dow')::int, (x->>'hora')::time from jsonb_array_elements(coalesce(p->'horarios','[]')) x;
  update presencial_aulas a set status = 'cancelada' from presencial_alunos al
    where al.id = i and a.aluno_id = i and a.dia >= hoje and a.status = 'marcada'
      and (not al.ativo or (a.encaixe_de is null and (a.dia < al.inicio or not exists (select 1 from presencial_horarios h where h.aluno_id = i and h.dow = extract(dow from a.dia)::int and h.hora = a.hora))));
  update presencial_aulas set agenda_ok = false where aluno_id = i and dia >= hoje and status = 'marcada'; -- nome pode ter mudado
  perform fn_presencial_gerar();
  return i;
end $$;

-- Encaixa um aluno na vaga que abriu (mesmo dia e hora da aula desmarcada)
create or replace function fn_presencial_encaixar(p_vaga uuid, p_aluno uuid) returns uuid language plpgsql set search_path = public as $$
declare v presencial_aulas; r uuid;
begin
  if not is_admin() then raise exception 'sem permissão'; end if;
  select * into v from presencial_aulas where id = p_vaga for update;
  if not found or v.status not in ('desmarcou','avisou','igor') then raise exception 'essa vaga não está mais aberta'; end if;
  if v.aluno_id = p_aluno then raise exception 'foi esse aluno que desmarcou'; end if;
  if exists (select 1 from presencial_aulas where encaixe_de = p_vaga and status in ('marcada','dada')) then raise exception 'essa vaga já foi preenchida'; end if;
  insert into presencial_aulas (aluno_id, dia, hora, encaixe_de) values (p_aluno, v.dia, v.hora, p_vaga)
  on conflict (aluno_id, dia, hora) do update set status = 'marcada', encaixe_de = excluded.encaixe_de where presencial_aulas.status = 'cancelada'
  returning id into r;
  if r is null then raise exception 'esse aluno já tem aula nesse horário'; end if;
  return r;
end $$;
revoke all on function fn_presencial_gerar(), fn_presencial_salvar(jsonb), fn_presencial_encaixar(uuid, uuid) from public, anon;
grant execute on function fn_presencial_gerar(), fn_presencial_salvar(jsonb), fn_presencial_encaixar(uuid, uuid) to authenticated;
notify pgrst, 'reload schema';
