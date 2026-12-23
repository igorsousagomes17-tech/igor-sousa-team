-- 050 (23/12/2026; era 049, renomeada pra não bater com a 049-gestao, fechamento do Desafio de Natal): o painel do Igor confere o treino e o cardio de TODAS as inscritas
-- antes de montar a lista. Antes, o treino/cardio do dia só virava meta quando a própria aluna abria o app
-- (em 23/12 havia 3 treinos feitos ainda sem meta), então o resultado final podia sair incompleto pra quem não abriu depois do dia 24.
-- Só troca a função do painel; não apaga nada. Pode rodar de novo.
begin;
drop function if exists fn_natal_painel();
create or replace function fn_natal_painel() returns json
language plpgsql security definer set search_path = public as $$
declare a uuid; r json;
begin
  if not is_admin() then return null; end if;
  for a in select aluna_id from natal_inscritas loop perform fn_natal_conferir(a); end loop;
  select coalesce(json_agg(z order by z.pontos desc, z.nome), '[]'::json) into r from (
    select p.nome, i.tamanho, i.inscrita_em,
      coalesce((select sum(pl.pontos) from pontos_log pl where pl.aluna_id = i.aluna_id and pl.motivo like 'natal\_%'), 0) as pontos,
      (select count(*) from (select dia from natal_metas m where m.aluna_id = i.aluna_id and m.tipo in ('treino','agua','cardio')
         group by dia having count(*) = 3) q) as dias_completos
    from natal_inscritas i join profiles p on p.id = i.aluna_id) z;
  return r;
end $$;
revoke all on function fn_natal_painel() from public, anon;
grant execute on function fn_natal_painel() to authenticated;
commit;
select 'ok' as status;
