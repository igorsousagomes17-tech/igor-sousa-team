-- 057 (31/12/2026): "treinos no mês" do painel com a MESMA conta do ranking que a aluna vê:
-- 1 por dia, horário de Brasília, só treino que vale (antes somava registro repetido e treino de menos de 10 min).
create or replace view v_alunas_status with (security_invoker = true) as
select p.id, p.nome, p.whatsapp, p.ativa, p.pontos, p.dias_semana,
       max(s.finalizada_em) as ultimo_treino,
       coalesce((extract(day from (now() - max(s.finalizada_em))))::integer, 999) as dias_sem_treinar,
       count(distinct (s.finalizada_em at time zone 'America/Sao_Paulo')::date) filter (
         where (s.finalizada_em at time zone 'America/Sao_Paulo') >= date_trunc('month', now() at time zone 'America/Sao_Paulo')
           and coalesce(s.exercicios_feitos, 0) > 0 and fn_pontos_treino(s.exercicios_feitos, s.exercicios_total, s.duracao_s) > 0) as treinos_mes,
       p.plano
from profiles p left join sessoes s on s.aluna_id = p.id and s.finalizada_em is not null
where p.role = 'aluna' group by p.id;
revoke all on v_alunas_status from anon;
