-- 055 (31/12/2026): alguém do desafio grátis marcou gravidez ou dor no peito → aviso no celular do Igor.
-- Entra na fila (a função "avisos" manda em até 5 min; das 22h às 7h espera até as 7h). 1 aviso por pessoa. O texto não diz qual é o problema.
create or replace function fn_saude_trava(p_saude text[], p_gest text) returns boolean
language sql immutable as $$
  select coalesce(array_to_string(p_saude, '|') ~* 'dor no peito|desmai', false) or coalesce(p_gest, 'nao') not in ('nao', '');
$$;
create or replace function fn_avisa_saude_desafio() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.desafio_ini is null or coalesce(new.ativa, false) or new.role = 'admin' or new.desafio_ok_em is not null
     or not fn_saude_trava(new.saude, new.gestacao) or fn_saude_trava(old.saude, old.gestacao) then return new; end if;
  begin
    insert into avisos_fila (chave, aluna_id, titulo, corpo, url, em)
    select 'saude:' || new.id || ':' || a.id, a.id, '⚠️ Treino travado no desafio',
           split_part(coalesce(nullif(trim(new.nome), ''), 'Alguém'), ' ', 1) || ' marcou um cuidado de saúde. Chama no WhatsApp e libera no painel.', './#admin', fn_hora_boa(now())
    from profiles a where a.role = 'admin' on conflict (chave) do nothing;
  exception when others then null; end;
  return new;
end $$;
revoke all on function fn_avisa_saude_desafio() from public, anon, authenticated;
drop trigger if exists trg_avisa_saude_desafio on profiles;
create trigger trg_avisa_saude_desafio after update of saude, gestacao on profiles for each row execute function fn_avisa_saude_desafio();

-- Aviso de teste: só o Igor, só pra ele mesmo
create or replace function fn_aviso_teste() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'só o Igor'; end if;
  insert into avisos_fila (chave, aluna_id, titulo, corpo, url)
  values ('teste:' || auth.uid() || ':' || extract(epoch from now())::bigint, auth.uid(), 'Avisos ligados ✓', 'É assim que eu te aviso quando alguém precisar de você.', './#admin')
  on conflict (chave) do nothing;
end $$;
revoke all on function fn_aviso_teste() from public, anon;
grant execute on function fn_aviso_teste() to authenticated;
notify pgrst, 'reload schema';
