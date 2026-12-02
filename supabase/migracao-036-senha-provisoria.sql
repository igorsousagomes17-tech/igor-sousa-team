-- Migração 036 (01/12/2026): senha provisória aleatória (Igor: "não quero mais esse tipo de problema").
-- Antes a senha zerada voltava a ser o WhatsApp da aluna. Agora o app gera uma senha aleatória forte
-- (maiúscula, minúscula, número e símbolo, sem letras que confundem tipo 0/O, 1/l/I), o Igor manda pelo WhatsApp
-- e, no 1º acesso, o app obriga a aluna a criar a senha dela (senha_trocada = false).
create or replace function public.zerar_senha(uid uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  maius text := 'ABCDEFGHJKLMNPQRSTUVWXYZ'; minus text := 'abcdefghijkmnpqrstuvwxyz'; dig text := '23456789'; simb text := '#@!?';
  pecas text[] := '{}'; s text := ''; b bytea := extensions.gen_random_bytes(20); i int;
  pega text;
begin
  if not is_admin() then raise exception 'só o Igor pode zerar senha'; end if;
  if not exists (select 1 from profiles where id = uid and role <> 'admin') then raise exception 'aluna não encontrada'; end if;
  -- 2 maiúsculas, 4 minúsculas, 3 números e 1 símbolo = 10 caracteres
  for i in 0..9 loop
    pega := case when i < 2 then maius when i < 6 then minus when i < 9 then dig else simb end;
    pecas := pecas || substr(pega, (get_byte(b, i) % length(pega)) + 1, 1);
  end loop;
  -- embaralha a ordem com os outros 10 bytes aleatórios
  select string_agg(p, '' order by k) into s from (select pecas[n] as p, get_byte(b, 9 + n) as k from generate_series(1, 10) n) x;
  update auth.users set encrypted_password = extensions.crypt(s, extensions.gen_salt('bf')), updated_at = now() where id = uid;
  update profiles set senha_trocada = false where id = uid;
  return s;
end $$;
revoke all on function public.zerar_senha(uuid) from public, anon;
grant execute on function public.zerar_senha(uuid) to authenticated;
select 'ok' as status;
