-- Migração 042 (10/12/2026): pontos de indicação automáticos. Pode rodar de novo.
-- A amiga se cadastra pelo link (ou digita o código) → fica gravado quem indicou (indicada_por).
-- Quando o Igor libera ela como aluna do time (ativa = true, fora do desafio grátis), quem indicou ganha +300, uma vez só por amiga.
create or replace function fn_indicacao_paga() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.ativa and new.indicada_por is not null and new.indicada_por <> new.id and new.desafio_ini is null
     and (tg_op = 'INSERT' or not coalesce(old.ativa, false) or old.indicada_por is distinct from new.indicada_por) then
    insert into pontos_log (aluna_id, motivo, pontos, ref) values (new.indicada_por, 'indicacao', 300, new.id::text)
    on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists trg_indicacao_paga on profiles;
create trigger trg_indicacao_paga after insert or update of ativa, indicada_por, desafio_ini on profiles
  for each row execute function fn_indicacao_paga();
select 'ok' as indicacao_automatica;
