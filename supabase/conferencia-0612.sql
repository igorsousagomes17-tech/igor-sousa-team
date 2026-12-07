-- Conferência 06/12 (SÓ LÊ, não muda nada): as migrações 027, 028 e 029 rodaram? O bônus de novembro caiu?
select
  exists (select 1 from pg_proc where proname = 'fn_bonus_ranking') as "027 bônus do ranking rodou",
  exists (select 1 from pg_proc where proname = 'fn_sessao_finalizada' and prosrc like '%ja_pontuou%') as "028 pontos 1 vez por dia rodou",
  exists (select 1 from pg_proc where proname = 'fn_treino_vale') as "029 regra dos 10 min rodou",
  (select count(*) from pontos_log where motivo = 'ranking' and ref = '2026-11') as "bônus de novembro pagos",
  exists (select 1 from pg_extension where extname = 'pg_cron') as "pg_cron ligado";
