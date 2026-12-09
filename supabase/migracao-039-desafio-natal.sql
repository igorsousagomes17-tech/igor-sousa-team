-- Migração 039 (09/12/2026): DESAFIO DE NATAL, pedido do Igor. Rodar inteiro no SQL Editor. Pode rodar de novo.
-- 15 dias, de 10/12 a 24/12. Só pra alunas do time (ativas). A aluna entra tocando em "Quero participar".
-- Todo dia: treino do app (conta sozinho), meta de água do app e pelo menos 20 min de cardio.
-- Tarefa surpresa umas 3 vezes por semana; a do dia 24 vale em dobro.
-- Cada meta cumprida = +1 ponto do desafio (fica no pontos_log com motivo natal_*, ref = dia). Só soma, nunca tira.
-- Completa o desafio quem bate as 3 metas nos 15 dias → camiseta do time. Quem faz mais pontos leva o prêmio maior.
begin;

create table if not exists natal_inscritas (
  aluna_id uuid primary key references profiles(id) on delete cascade,
  tamanho text check (tamanho in ('PP','P','M','G','GG')),
  inscrita_em timestamptz not null default now()
);
alter table natal_inscritas enable row level security;
drop policy if exists "natal: a sua" on natal_inscritas;
create policy "natal: a sua" on natal_inscritas for select using (aluna_id = auth.uid() or is_admin());

create table if not exists natal_metas (
  aluna_id uuid not null references profiles(id) on delete cascade,
  dia date not null,
  tipo text not null check (tipo in ('treino','agua','cardio','missao')),
  feito_em timestamptz not null default now(),
  primary key (aluna_id, dia, tipo)
);
alter table natal_metas enable row level security;
drop policy if exists "natal metas: a sua" on natal_metas;
create policy "natal metas: a sua" on natal_metas for select using (aluna_id = auth.uid() or is_admin());

-- Tarefas surpresa (dia → texto). A do dia 24 vale 2 pontos.
create table if not exists natal_missoes (dia date primary key, texto text not null, pontos int not null default 1);
alter table natal_missoes enable row level security;
drop policy if exists "natal missoes: ler" on natal_missoes;
create policy "natal missoes: ler" on natal_missoes for select using (auth.uid() is not null);
insert into natal_missoes (dia, texto, pontos) values
  ('2026-12-11', 'Proteína em todas as refeições de hoje (carne, frango, ovo, peixe, iogurte...).', 1),
  ('2026-12-13', '10 minutos de mobilidade (tem o programa Mobilidade nos extras do app).', 1),
  ('2026-12-15', 'Dormir pelo menos 7 horas hoje à noite.', 1),
  ('2026-12-17', 'Um dia inteiro sem refrigerante e sem doce.', 1),
  ('2026-12-19', 'Tira uma foto de progresso (fica só com você) e compara com a do começo do mês.', 1),
  ('2026-12-21', 'Manda um recado de incentivo pra sua dupla do mês ou pra uma amiga do time.', 1),
  ('2026-12-24', 'Missão de Natal: treina antes da ceia. Vale ponto em dobro! 🎄', 2)
on conflict (dia) do update set texto = excluded.texto, pontos = excluded.pontos;

create or replace function fn_natal_hoje() returns date language sql stable as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

-- Grava a meta do dia (sem duplicar) e o ponto dela
create or replace function fn_natal_gravar(p_aluna uuid, p_dia date, p_tipo text, p_pts int) returns boolean
language plpgsql security definer set search_path = public as $$
declare k int;
begin
  insert into natal_metas (aluna_id, dia, tipo) values (p_aluna, p_dia, p_tipo) on conflict do nothing;
  get diagnostics k = row_count;
  if k > 0 then
    insert into pontos_log (aluna_id, motivo, pontos, ref) values (p_aluna, 'natal_' || p_tipo, p_pts, p_dia::text) on conflict (aluna_id, motivo, ref) do nothing;
  end if;
  return k > 0;
end $$;
revoke all on function fn_natal_gravar(uuid, date, text, int) from public, anon, authenticated;

-- Confere no banco o treino e o cardio dos dias do desafio (até hoje) e grava o que faltou
create or replace function fn_natal_conferir(p_aluna uuid) returns void
language plpgsql security definer set search_path = public as $$
declare d date;
begin
  for d in select generate_series('2026-12-10'::date, least('2026-12-24'::date, fn_natal_hoje()), '1 day')::date loop
    -- treino do app que vale (mesma régua do ranking: completo e 10+ min)
    if exists (select 1 from sessoes s where s.aluna_id = p_aluna and s.finalizada_em is not null
        and (s.finalizada_em at time zone 'America/Sao_Paulo')::date = d
        and fn_pontos_treino(s.exercicios_feitos, s.exercicios_total, s.duracao_s) > 0
        and coalesce(s.exercicios_feitos, 0) > 0) then
      perform fn_natal_gravar(p_aluna, d, 'treino', 1);
    end if;
    -- cardio: registrado no desafio + corrida/spinning/HIIT/Hyrox feitos no app, somando 20+ min no dia
    if coalesce((select sum(c.minutos) from cardio c where c.aluna_id = p_aluna and c.data = d), 0)
       + coalesce((select sum(s.duracao_s) / 60 from sessoes s where s.aluna_id = p_aluna and s.finalizada_em is not null
           and (s.finalizada_em at time zone 'America/Sao_Paulo')::date = d
           and s.titulo ~* '(corrida|spin|hiit|hyrox|cardio|esteira|bike)'), 0) >= 20 then
      perform fn_natal_gravar(p_aluna, d, 'cardio', 1);
    end if;
  end loop;
end $$;
revoke all on function fn_natal_conferir(uuid) from public, anon, authenticated;

-- Entrar no desafio (só aluna ativa do time) e escolher o tamanho da camiseta
create or replace function fn_natal_inscrever(p_tamanho text default null) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and (ativa or role = 'admin')) then return json_build_object('erro', 'so_time'); end if;
  insert into natal_inscritas (aluna_id, tamanho) values (auth.uid(), nullif(p_tamanho, ''))
    on conflict (aluna_id) do update set tamanho = coalesce(nullif(p_tamanho, ''), natal_inscritas.tamanho);
  return fn_natal_status();
end $$;

-- A aluna marca o que só ela sabe: água batida (o app confere a meta no celular), cardio feito fora do app, tarefa surpresa
create or replace function fn_natal_marcar(p_tipo text, p_minutos int default null, p_cardio text default null) returns json
language plpgsql security definer set search_path = public as $$
declare h date := fn_natal_hoje(); m record;
begin
  if not exists (select 1 from natal_inscritas where aluna_id = auth.uid()) then return json_build_object('erro', 'nao_inscrita'); end if;
  if h < '2026-12-10' or h > '2026-12-24' then return json_build_object('erro', 'fora_do_periodo'); end if;
  if p_tipo = 'agua' then perform fn_natal_gravar(auth.uid(), h, 'agua', 1);
  elsif p_tipo = 'cardio' then
    if coalesce(p_minutos, 0) between 1 and 300 then
      insert into cardio (aluna_id, data, tipo, minutos) values (auth.uid(), h, coalesce(nullif(p_cardio, ''), 'outro'), p_minutos);
    end if;
  elsif p_tipo = 'missao' then
    select * into m from natal_missoes where dia = h;
    if found then perform fn_natal_gravar(auth.uid(), h, 'missao', m.pontos); end if;
  end if;
  return fn_natal_status();
end $$;

-- Tudo que a tela do desafio precisa
create or replace function fn_natal_status() returns json
language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid(); h date := fn_natal_hoje(); r json;
begin
  if not exists (select 1 from natal_inscritas where aluna_id = eu) then
    return json_build_object('inscrita', false, 'hoje', h, 'inscritas', (select count(*) from natal_inscritas i join profiles p on p.id = i.aluna_id where p.role = 'aluna'));
  end if;
  perform fn_natal_conferir(eu);
  select json_build_object(
    'inscrita', true, 'hoje', h, 'inicio', '2026-12-10', 'fim', '2026-12-24',
    'tamanho', (select tamanho from natal_inscritas where aluna_id = eu),
    'dias', (select coalesce(json_agg(json_build_object('dia', g.d,
        'treino', exists (select 1 from natal_metas x where x.aluna_id = eu and x.dia = g.d and x.tipo = 'treino'),
        'agua', exists (select 1 from natal_metas x where x.aluna_id = eu and x.dia = g.d and x.tipo = 'agua'),
        'cardio', exists (select 1 from natal_metas x where x.aluna_id = eu and x.dia = g.d and x.tipo = 'cardio'),
        'missao', exists (select 1 from natal_metas x where x.aluna_id = eu and x.dia = g.d and x.tipo = 'missao'),
        'tem_missao', exists (select 1 from natal_missoes mm where mm.dia = g.d)) order by g.d), '[]'::json)
      from (select x::date as d from generate_series('2026-12-10'::date, '2026-12-24'::date, '1 day') x) g),
    'cardio_hoje', coalesce((select sum(minutos) from cardio where aluna_id = eu and data = h), 0)
       + coalesce((select sum(s.duracao_s) / 60 from sessoes s where s.aluna_id = eu and s.finalizada_em is not null
           and (s.finalizada_em at time zone 'America/Sao_Paulo')::date = h and s.titulo ~* '(corrida|spin|hiit|hyrox|cardio|esteira|bike)'), 0),
    'missao_hoje', (select json_build_object('texto', texto, 'pontos', pontos) from natal_missoes where dia = h),
    'pontos', coalesce((select sum(pontos) from pontos_log where aluna_id = eu and motivo like 'natal\_%'), 0),
    'ranking', (select coalesce(json_agg(z order by z.pts desc, z.nome), '[]'::json) from (
        select coalesce(nullif(split_part(trim(coalesce(p.nome, '')), ' ', 1), ''), 'Aluna') ||
          case when split_part(trim(coalesce(p.nome, '')), ' ', 2) <> '' then ' ' || upper(left(split_part(trim(p.nome), ' ', 2), 1)) || '.' else '' end as nome,
          coalesce((select sum(pl.pontos) from pontos_log pl where pl.aluna_id = i.aluna_id and pl.motivo like 'natal\_%'), 0) as pts,
          i.aluna_id = eu as eu
        from natal_inscritas i join profiles p on p.id = i.aluna_id where p.role = 'aluna' or i.aluna_id = eu
        order by pts desc limit 50) z),
    'inscritas', (select count(*) from natal_inscritas i join profiles p on p.id = i.aluna_id where p.role = 'aluna')
  ) into r;
  return r;
end $$;

revoke all on function fn_natal_status() from public, anon;
revoke all on function fn_natal_inscrever(text) from public, anon;
revoke all on function fn_natal_marcar(text, int, text) from public, anon;
grant execute on function fn_natal_status() to authenticated;
grant execute on function fn_natal_inscrever(text) to authenticated;
grant execute on function fn_natal_marcar(text, int, text) to authenticated;

-- Painel do Igor: quem entrou, tamanho da camiseta, pontos e dias com as 3 metas
create or replace function fn_natal_painel() returns json
language sql stable security definer set search_path = public as $$
  select case when not is_admin() then null else coalesce(json_agg(z order by z.pontos desc, z.nome), '[]'::json) end from (
    select p.nome, i.tamanho, i.inscrita_em,
      coalesce((select sum(pl.pontos) from pontos_log pl where pl.aluna_id = i.aluna_id and pl.motivo like 'natal\_%'), 0) as pontos,
      (select count(*) from (select dia from natal_metas m where m.aluna_id = i.aluna_id and m.tipo in ('treino','agua','cardio')
         group by dia having count(*) = 3) q) as dias_completos
    from natal_inscritas i join profiles p on p.id = i.aluna_id) z
$$;
revoke all on function fn_natal_painel() from public, anon;
grant execute on function fn_natal_painel() to authenticated;

commit;

select (select count(*) from natal_missoes) as missoes, (select count(*) from natal_inscritas) as inscritas;
