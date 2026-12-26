-- 049 (26/12/2026, rodada das críticas): 
-- 1) "Responder" um recado: o app precisa saber QUEM mandou (antes vinha só o primeiro nome e a resposta ia pra dupla).
-- 2) Denunciar post: não deixa denunciar post do Igor (um toque sumia com o post fixado dele pro time todo).
-- Seguro rodar mais de uma vez.
create or replace function fn_recados_meus() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', r.id, 'texto', r.texto, 'em', r.criado_em, 'de_id', r.de,
    'de', coalesce(nullif(split_part(trim(coalesce(p.nome, '')), ' ', 1), ''), 'Uma amiga')) order by r.criado_em desc), '[]'::json)
  from (select * from recados_time where para = auth.uid() and lido_em is null order by criado_em desc limit 10) r join profiles p on p.id = r.de;
$$;
revoke all on function fn_recados_meus() from public, anon;
grant execute on function fn_recados_meus() to authenticated;

create or replace function fn_mural_denunciar(p_post uuid) returns json
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not fn_do_time(auth.uid()) then return json_build_object('erro', 'so_time'); end if;
  update posts_time pt set denunciado = true where pt.id = p_post and not pt.removido and pt.aluna_id <> auth.uid()
    and not exists (select 1 from profiles pr where pr.id = pt.aluna_id and pr.role = 'admin');
  get diagnostics n = row_count;
  return json_build_object('ok', n > 0);
end $$;
revoke all on function fn_mural_denunciar(uuid) from public, anon;
grant execute on function fn_mural_denunciar(uuid) to authenticated;
notify pgrst, 'reload schema';
