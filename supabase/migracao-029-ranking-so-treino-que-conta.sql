-- Migração 029 (28/11/2026, APROVADA pelo Igor: "sim"). Rodar inteiro no SQL Editor do Supabase. Pode rodar de novo.
-- Regra nova: treino de musculação (2+ exercícios) com MENOS DE 10 MIN não pontua e não conta na meta da semana,
-- no desafio do mês nem no ranking — mesmo que todas as séries tenham sido marcadas (antes 27 s "completo" = +50 e ranking).
-- Ranking do mês: só conta o dia com treino que pontua (completo com 10+ min, ou pela metade com 10+ min).
-- Presencial com o Igor (1 h), cardio/spinning/corrida (1 "exercício", regras próprias) não mudam.
-- Funciona tanto se a migração 028 (1 treino pontua por dia) já rodou quanto se não rodou: mantém a que estiver valendo.
-- Depende da 027 (ranking). Só vale daqui pra frente pros pontos; contagens do mês passam a ignorar treino curto.
begin;

create or replace function fn_treino_vale(feitos int, total int, quando timestamptz, dur_s int) returns boolean language sql immutable as $$
  select fn_treino_completo(feitos, total, quando) and not (coalesce(total, 0) > 1 and coalesce(dur_s, 600) < 600)
$$;

create or replace function fn_pontos_treino(feitos int, total int, dur_s int) returns int language sql immutable as $$
  select case when coalesce(total,0) > 1 and coalesce(dur_s,600) < 600 then 0
              when coalesce(total,0) = 0 or coalesce(feitos,0) >= total then 50
              when coalesce(feitos,0) <= 0 or coalesce(dur_s,0) < 600 then 0
              else greatest(10, (round(50.0 * feitos / total / 5) * 5)::int) end
$$;

-- Gatilho dos pontos: se a 028 já está valendo (tem "ja_pontuou"), usa a versão dela; senão a da 022. As duas com a regra dos 10 min.
do $do$
begin
  if exists (select 1 from pg_proc where proname = 'fn_sessao_finalizada' and prosrc like '%ja_pontuou%') then
    execute $x$
create or replace function fn_sessao_finalizada() returns trigger language plpgsql security definer as $f$
declare semana_count int; meta int; mes_count int; d record; mes_ini date; sem_ini date; pts int; dia date; ja_pontuou boolean;
begin
  if new.finalizada_em is not null and (old.finalizada_em is null) then
    if fn_treino_vale(new.exercicios_feitos, new.exercicios_total, new.finalizada_em, new.duracao_s) then pts := 50;
    else pts := fn_pontos_treino(new.exercicios_feitos, new.exercicios_total, new.duracao_s); end if;
    dia := (new.finalizada_em at time zone 'America/Sao_Paulo')::date;
    select exists (
      select 1 from pontos_log pl join sessoes s on s.id::text = pl.ref
       where pl.aluna_id = new.aluna_id and pl.motivo = 'treino' and s.id <> new.id
         and (s.finalizada_em at time zone 'America/Sao_Paulo')::date = dia
    ) into ja_pontuou;
    if pts > 0 and not ja_pontuou then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'treino',pts,new.id::text) on conflict do nothing;
    end if;
  end if;
  if new.finalizada_em is not null and (old.finalizada_em is null) and fn_treino_vale(new.exercicios_feitos, new.exercicios_total, new.finalizada_em, new.duracao_s) then
    select coalesce(dias_semana,4) into meta from profiles where id=new.aluna_id;
    sem_ini := date_trunc('week', new.finalizada_em at time zone 'America/Sao_Paulo')::date;
    select count(distinct (finalizada_em at time zone 'America/Sao_Paulo')::date) into semana_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null and fn_treino_vale(exercicios_feitos, exercicios_total, finalizada_em, duracao_s)
        and date_trunc('week', finalizada_em at time zone 'America/Sao_Paulo')::date = sem_ini;
    if semana_count >= meta then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'semana',100,to_char(sem_ini,'IYYY-IW')) on conflict do nothing;
    end if;
    mes_ini := date_trunc('month', new.finalizada_em at time zone 'America/Sao_Paulo')::date;
    select * into d from desafios where mes = mes_ini;
    select count(distinct (finalizada_em at time zone 'America/Sao_Paulo')::date) into mes_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null and fn_treino_vale(exercicios_feitos, exercicios_total, finalizada_em, duracao_s)
        and date_trunc('month', finalizada_em at time zone 'America/Sao_Paulo')::date = mes_ini;
    if mes_count >= coalesce(d.meta_treinos,16) then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'desafio',coalesce(d.pontos_bonus,200),to_char(mes_ini,'YYYY-MM')) on conflict do nothing;
    end if;
  end if;
  return new;
end $f$;
    $x$;
  else
    execute $x$
create or replace function fn_sessao_finalizada() returns trigger language plpgsql security definer as $f$
declare semana_count int; meta int; mes_count int; d record; mes_ini date; sem_ini date; pts int;
begin
  if new.finalizada_em is not null and (old.finalizada_em is null) then
    if fn_treino_vale(new.exercicios_feitos, new.exercicios_total, new.finalizada_em, new.duracao_s) then pts := 50;
    else pts := fn_pontos_treino(new.exercicios_feitos, new.exercicios_total, new.duracao_s); end if;
    if pts > 0 then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'treino',pts,new.id::text) on conflict do nothing;
    end if;
  end if;
  if new.finalizada_em is not null and (old.finalizada_em is null) and fn_treino_vale(new.exercicios_feitos, new.exercicios_total, new.finalizada_em, new.duracao_s) then
    select coalesce(dias_semana,4) into meta from profiles where id=new.aluna_id;
    sem_ini := date_trunc('week', new.finalizada_em at time zone 'America/Sao_Paulo')::date;
    select count(*) into semana_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null and fn_treino_vale(exercicios_feitos, exercicios_total, finalizada_em, duracao_s)
        and date_trunc('week', finalizada_em at time zone 'America/Sao_Paulo')::date = sem_ini;
    if semana_count >= meta then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'semana',100,to_char(sem_ini,'IYYY-IW')) on conflict do nothing;
    end if;
    mes_ini := date_trunc('month', new.finalizada_em at time zone 'America/Sao_Paulo')::date;
    select * into d from desafios where mes = mes_ini;
    select count(*) into mes_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null and fn_treino_vale(exercicios_feitos, exercicios_total, finalizada_em, duracao_s)
        and date_trunc('month', finalizada_em at time zone 'America/Sao_Paulo')::date = mes_ini;
    if mes_count >= coalesce(d.meta_treinos,16) then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'desafio',coalesce(d.pontos_bonus,200),to_char(mes_ini,'YYYY-MM')) on conflict do nothing;
    end if;
  end if;
  return new;
end $f$;
    $x$;
  end if;
end $do$;

create or replace function fn_ranking_mes(p_mes date) returns table (aluna_id uuid, nome text, n bigint, chegou timestamptz, pos bigint)
language sql stable security definer set search_path = public as $$
  with ativas as (
    select id,
      coalesce(nullif(split_part(trim(coalesce(nome, '')), ' ', 1), ''), 'Aluna') ||
      case when split_part(trim(coalesce(nome, '')), ' ', 2) <> '' then ' ' || upper(left(split_part(trim(nome), ' ', 2), 1)) || '.' else '' end as nome
    from profiles where role = 'aluna' and ativa and comunidade
  ),
  dias as (
    select s.aluna_id, (s.finalizada_em at time zone 'America/Sao_Paulo')::date as dia, min(s.finalizada_em) as primeiro
    from sessoes s join ativas a on a.id = s.aluna_id
    where s.finalizada_em is not null and coalesce(s.exercicios_feitos, 0) > 0
      and (fn_treino_vale(s.exercicios_feitos, s.exercicios_total, s.finalizada_em, s.duracao_s) or coalesce(s.duracao_s, 0) >= 600)
      and (s.finalizada_em at time zone 'America/Sao_Paulo')::date >= date_trunc('month', p_mes)::date
      and (s.finalizada_em at time zone 'America/Sao_Paulo')::date < (date_trunc('month', p_mes) + interval '1 month')::date
    group by 1, 2
  ),
  rk as (select d.aluna_id, count(*) as n, max(d.primeiro) as chegou from dias d group by d.aluna_id)
  select rk.aluna_id, a.nome, rk.n, rk.chegou, row_number() over (order by rk.n desc, rk.chegou asc, a.nome) as pos
  from rk join ativas a on a.id = rk.aluna_id
$$;
revoke all on function fn_ranking_mes(date) from public, anon, authenticated;
commit;
select 'ok' as status;
