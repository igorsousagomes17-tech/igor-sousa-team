-- 053 (31/12/2026): Dia da Desistência (2ª sexta de janeiro, 08/01/2027).
-- Treino de 20 min ou mais nesse dia vale 2 dias na dupla de janeiro. Só soma, nunca tira. Pode rodar mais de uma vez.
create or replace function fn_dias_treino_mes(p_aluna uuid, p_mes date) returns int
language sql stable security definer set search_path = public as $$
  with d as (
    select (s.finalizada_em at time zone 'America/Sao_Paulo')::date as dia, max(coalesce(s.duracao_s, 0)) as seg
    from sessoes s
    where s.aluna_id = p_aluna and s.finalizada_em is not null and coalesce(s.exercicios_feitos, 0) > 0
      and fn_pontos_treino(s.exercicios_feitos, s.exercicios_total, s.duracao_s) > 0
      and (s.finalizada_em at time zone 'America/Sao_Paulo')::date >= date_trunc('month', p_mes)::date
      and (s.finalizada_em at time zone 'America/Sao_Paulo')::date < (date_trunc('month', p_mes) + interval '1 month')::date
    group by 1)
  select (count(*) + count(*) filter (where dia = date '2027-01-08' and seg >= 1200))::int from d
$$;
revoke all on function fn_dias_treino_mes(uuid, date) from public, anon, authenticated;
