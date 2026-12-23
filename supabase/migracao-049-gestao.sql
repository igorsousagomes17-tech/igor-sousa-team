-- Gestão das alunas (Igor, 23/12, itens 1 a 6 da comparação com o MFit):
-- avisos no celular, pagamentos, retenção, evolução de carga no painel, anotações só do Igor e aniversários.
-- Só cria coisa nova: não muda nenhuma tabela que o app das alunas usa.

-- 1) Anotações: só o Igor lê e escreve (por isso fora de profiles, que a aluna consegue ler)
create table if not exists notas_aluna (
  aluna_id uuid primary key references profiles(id) on delete cascade,
  texto text not null default '' check (length(texto) <= 4000),
  atualizado_em timestamptz not null default now()
);
alter table notas_aluna enable row level security;
drop policy if exists "notas: só admin" on notas_aluna;
create policy "notas: só admin" on notas_aluna for all using (is_admin()) with check (is_admin());

-- 2) Pagamentos: 100% Kiwify (Igor, 23/12). Quem escreve aqui é o aviso da Kiwify; nenhum dinheiro passa pelo app. Só o Igor vê.
create table if not exists assinaturas (
  aluna_id uuid primary key references profiles(id) on delete cascade,
  plano text not null default 'mensal' check (plano in ('planilha', 'mensal', 'trimestral', 'black', 'outro')), -- black = Black Friday: compra única, vale até "vence"
  valor numeric(10,2) check (valor is null or valor >= 0),
  vence date,
  status text not null default 'ativa' check (status in ('ativa', 'atrasada', 'cancelada', 'isenta')),
  atualizado_em timestamptz not null default now()
);
create table if not exists pagamentos_log (
  id uuid primary key default gen_random_uuid(),
  aluna_id uuid not null references profiles(id) on delete cascade,
  pago_em date not null default (now() at time zone 'America/Sao_Paulo')::date,
  valor numeric(10,2),
  ref text unique, -- pedido da Kiwify: o mesmo aviso repetido não conta 2x
  criado_em timestamptz not null default now()
);
create index if not exists pagamentos_log_aluna on pagamentos_log (aluna_id, pago_em desc);
alter table assinaturas enable row level security;
alter table pagamentos_log enable row level security;
drop policy if exists "assinaturas: só admin" on assinaturas;
create policy "assinaturas: só admin" on assinaturas for all using (is_admin()) with check (is_admin());
drop policy if exists "pagamentos: só admin" on pagamentos_log;
create policy "pagamentos: só admin" on pagamentos_log for all using (is_admin()) with check (is_admin());

-- 3) Retenção: por aluna ativa, último treino, parada antes do último e treinos de cada uma das 8 últimas semanas (a última = 7 dias até hoje)
create or replace function fn_retencao() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'só o Igor'; end if;
  return (select coalesce(json_agg(json_build_object('id', p.id, 'ultimo', x.ultimo, 'maior_pausa', x.pausa,
      'semanas', (select json_agg((select count(*) from sessoes s where s.aluna_id = p.id and s.finalizada_em is not null
          and s.finalizada_em > now() - make_interval(days => 7 * (n + 1)) and s.finalizada_em <= now() - make_interval(days => 7 * n)) order by n desc)
        from generate_series(0, 7) n))), '[]'::json)
    from profiles p
    left join lateral (
      select max(d) as ultimo, max(d - ant) filter (where d > now() - interval '14 days') as pausa from (
        select finalizada_em as d, lag(finalizada_em) over (order by finalizada_em) as ant from sessoes where aluna_id = p.id and finalizada_em is not null) y
    ) z on true
    cross join lateral (select z.ultimo, coalesce(extract(day from z.pausa)::int, 0) as pausa) x
    where p.role = 'aluna' and p.ativa);
end $$;
revoke all on function fn_retencao() from public, anon;
grant execute on function fn_retencao() to authenticated;

-- 4) Evolução de carga por exercício (6 meses): a maior carga de cada dia
create or replace function fn_cargas_aluna(p_aluna uuid) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'só o Igor'; end if;
  return (select coalesce(json_agg(json_build_object('nome', nome, 'dias', dias) order by ult desc, nome), '[]'::json) from (
    select nome, max(dia) as ult, json_agg(json_build_object('dia', dia, 'kg', kg, 'reps', reps) order by dia) as dias from (
      select distinct on (se.exercicio_nome, (s.finalizada_em at time zone 'America/Sao_Paulo')::date)
        se.exercicio_nome as nome, (s.finalizada_em at time zone 'America/Sao_Paulo')::date as dia, se.kg, se.reps
      from series se join sessoes s on s.id = se.sessao_id
      where s.aluna_id = p_aluna and s.finalizada_em > now() - interval '6 months' and se.kg is not null
      order by 1, 2, se.kg desc) a group by nome) b);
end $$;
revoke all on function fn_cargas_aluna(uuid) from public, anon;
grant execute on function fn_cargas_aluna(uuid) to authenticated;

-- 5) Avisos escritos pelo Igor: na hora, agendados ou repetindo em dias da semana
create table if not exists avisos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (length(titulo) between 1 and 60),
  corpo text not null check (length(corpo) between 1 and 180),
  para uuid[],                -- null = todas as ativas na hora do envio
  para_txt text not null default 'Todas',
  dias int[],                 -- 0=domingo … 6=sábado; null = uma vez só
  hora time,
  proximo_em timestamptz,     -- null = já foi (ou parado)
  ultimo_em timestamptz,
  alcance int,
  criado_em timestamptz not null default now()
);
create index if not exists avisos_prox on avisos (proximo_em) where proximo_em is not null;
alter table avisos enable row level security;
drop policy if exists "avisos: só admin" on avisos;
create policy "avisos: só admin" on avisos for all using (is_admin()) with check (is_admin());

-- 6) Avisos automáticos: resposta do Igor, recado e treino novo entram numa fila; a função "avisos" envia.
create table if not exists avisos_fila (
  chave text primary key,     -- a mesma coisa nunca avisa 2x
  aluna_id uuid references profiles(id) on delete cascade, -- null = todas
  titulo text not null, corpo text not null, url text not null default './',
  em timestamptz not null default now(),
  enviado_em timestamptz
);
create index if not exists avisos_fila_em on avisos_fila (em) where enviado_em is null;
alter table avisos_fila enable row level security; -- só os gatilhos e a função do servidor

-- Automático nunca toca de madrugada: das 22h às 7h espera até as 7h
create or replace function fn_hora_boa(p timestamptz) returns timestamptz
language sql stable as $$
  select case when l::time >= '22:00' then ((l::date + 1) + time '07:00') at time zone 'America/Sao_Paulo'
              when l::time < '07:00' then (l::date + time '07:00') at time zone 'America/Sao_Paulo' else p end
  from (select p at time zone 'America/Sao_Paulo' as l) x;
$$;

-- Se a fila falhar, o que o Igor estava salvando (resposta, recado, treino) salva do mesmo jeito.
create or replace function fn_avisa_resposta() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.resposta_igor is not null and new.resposta_igor is distinct from old.resposta_igor then
    begin
      insert into avisos_fila (chave, aluna_id, titulo, corpo, url, em)
      values ('resp:' || new.aluna_id || ':' || to_char(now(), 'YYYYMMDDHH24'), new.aluna_id, 'O Igor te respondeu 💬', 'Toca pra ver o que ele falou do seu treino.', './#home', fn_hora_boa(now()))
      on conflict (chave) do nothing;
    exception when others then null; end;
  end if;
  return new;
end $$;
drop trigger if exists trg_avisa_resposta on sessoes;
create trigger trg_avisa_resposta after update of resposta_igor on sessoes for each row execute function fn_avisa_resposta();

create or replace function fn_avisa_recado() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    insert into avisos_fila (chave, titulo, corpo, url, em)
    values ('recado:' || new.id, 'Recado do Igor 📣', left(coalesce(nullif(trim(new.texto), ''), 'Tem recado novo pra você no app.'), 170), './#home', fn_hora_boa(now())) on conflict (chave) do nothing;
  exception when others then null; end;
  return new;
end $$;
drop trigger if exists trg_avisa_recado on recados;
create trigger trg_avisa_recado after insert on recados for each row execute function fn_avisa_recado();

-- Treino novo: avisa 10 min depois de publicar (dá tempo de terminar de montar). Programado: às 7h do dia que começa.
-- Editar um treino que já está valendo não avisa de novo (só muda a chave se a data de início mudar).
create or replace function fn_avisa_treino() returns trigger
language plpgsql security definer set search_path = public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if new.inicio is null or new.inicio < hoje - 3 then return new; end if;
  if tg_op = 'UPDATE' and new.inicio is not distinct from old.inicio then return new; end if;
  begin
    if tg_op = 'UPDATE' then delete from avisos_fila where chave = 'treino:' || new.id || ':' || old.inicio and enviado_em is null; end if;
    insert into avisos_fila (chave, aluna_id, titulo, corpo, url, em)
    values ('treino:' || new.id || ':' || new.inicio, new.aluna_id, 'Treino novo no app 💪', 'O Igor liberou seu treino novo. Toca pra ver.', './#treino',
      case when new.inicio > hoje then (new.inicio + time '07:00') at time zone 'America/Sao_Paulo' else fn_hora_boa(now() + interval '10 minutes') end)
    on conflict (chave) do nothing;
  exception when others then null; end;
  return new;
end $$;
drop trigger if exists trg_avisa_treino on planos;
create trigger trg_avisa_treino after insert or update of inicio on planos for each row execute function fn_avisa_treino();

-- A cada 5 min a função "avisos" vê o que está na hora de mandar (mesmo segredo do lembretes-push)
select cron.schedule('avisos-igor', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://wwajmwrtobowmheadssv.supabase.co/functions/v1/avisos',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron', (select valor from config_privada where chave = 'cron')),
    body := '{"acao":"cron"}'::jsonb)
$$);
select 'ok' as status;
