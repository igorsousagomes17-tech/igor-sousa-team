-- Migração 040 (09/12/2026): no Desafio de Natal, o treino presencial com o Igor (botão "🤝 Treino presencial", com foto)
-- também vale como o treino do dia. Antes não contava porque ele é gravado sem exercícios (é feito na academia com o Igor).
-- Só troca a função que confere as metas; não mexe em nenhum dado. Pode rodar de novo.
create or replace function fn_natal_conferir(p_aluna uuid) returns void
language plpgsql security definer set search_path = public as $$
declare d date;
begin
  for d in select generate_series('2026-12-10'::date, least('2026-12-24'::date, fn_natal_hoje()), '1 day')::date loop
    -- treino do app que vale (mesma régua do ranking: completo e 10+ min)
    if exists (select 1 from sessoes s where s.aluna_id = p_aluna and s.finalizada_em is not null
        and (s.finalizada_em at time zone 'America/Sao_Paulo')::date = d
        and (s.titulo = 'Treino com o Igor'  -- treino presencial com o Igor (registrado com foto) vale o treino do dia
             or (fn_pontos_treino(s.exercicios_feitos, s.exercicios_total, s.duracao_s) > 0
                 and coalesce(s.exercicios_feitos, 0) > 0))) then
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
