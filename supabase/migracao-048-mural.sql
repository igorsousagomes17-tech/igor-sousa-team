-- Mural do time (Igor, 21/12): as alunas postam que treinaram (frase + foto opcional), reagem com 👏 💪 🔥
-- e deixam comentário curto de incentivo. Só pro time (quem está no desafio grátis não vê).
-- O Igor fixa post dele no topo, apaga qualquer post/comentário e libera post denunciado.
-- +10 pontos por postar, 1 vez por dia.

create table if not exists posts_time (
  id uuid primary key default gen_random_uuid(),
  aluna_id uuid not null references profiles(id) on delete cascade,
  texto text check (texto is null or length(texto) <= 300),
  foto text,
  fixado boolean not null default false,
  removido boolean not null default false,
  denunciado boolean not null default false,
  criado_em timestamptz not null default now(),
  check (coalesce(length(trim(texto)), 0) > 0 or foto is not null)
);
create index if not exists posts_time_data on posts_time (criado_em desc) where not removido;
create table if not exists reacoes_time (
  post_id uuid not null references posts_time(id) on delete cascade,
  aluna_id uuid not null references profiles(id) on delete cascade,
  emoji text not null check (emoji in ('👏', '💪', '🔥')),
  criado_em timestamptz not null default now(),
  primary key (post_id, aluna_id, emoji)
);
create table if not exists comentarios_time (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts_time(id) on delete cascade,
  aluna_id uuid not null references profiles(id) on delete cascade,
  texto text not null check (length(texto) between 1 and 150),
  removido boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists comentarios_time_post on comentarios_time (post_id, criado_em);
alter table posts_time enable row level security;
alter table reacoes_time enable row level security;
alter table comentarios_time enable row level security; -- tudo pelas funções abaixo

-- Quem é do time: aluna ativa (não a do desafio grátis) ou o Igor
create or replace function fn_do_time(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = p and (role = 'admin' or (ativa and desafio_ini is null)));
$$;

create or replace function fn_nome_curto(p_nome text) returns text
language sql immutable as $$
  select coalesce(nullif(split_part(trim(coalesce(p_nome, '')), ' ', 1), ''), 'Aluna') ||
    case when split_part(trim(coalesce(p_nome, '')), ' ', 2) <> '' then ' ' || upper(left(split_part(trim(p_nome), ' ', 2), 1)) || '.' else '' end;
$$;

-- Fotos do mural: bucket privado; quem é do time vê, cada uma sobe só na pasta dela
insert into storage.buckets (id, name, public) values ('mural', 'mural', false) on conflict (id) do nothing;
drop policy if exists "mural: time vê" on storage.objects;
create policy "mural: time vê" on storage.objects for select to authenticated using (bucket_id = 'mural' and fn_do_time(auth.uid()));
drop policy if exists "mural: sobe na sua pasta" on storage.objects;
create policy "mural: sobe na sua pasta" on storage.objects for insert to authenticated with check (bucket_id = 'mural' and (storage.foldername(name))[1] = auth.uid()::text and fn_do_time(auth.uid()));

-- Lista do mural (30 por vez; p_antes pagina pra trás). Fixado primeiro.
create or replace function fn_mural(p_antes timestamptz default null) returns json
language plpgsql stable security definer set search_path = public as $$
declare eu uuid := auth.uid(); adm boolean := is_admin();
begin
  if not fn_do_time(eu) then return json_build_object('erro', 'so_time'); end if;
  return json_build_object('posts', coalesce((select json_agg(x order by x.fixado desc, x.criado_em desc) from (
    select p.id, p.texto, p.foto, p.fixado, p.denunciado, p.criado_em, p.aluna_id = eu as meu, pr.role = 'admin' as do_igor,
      case when pr.role = 'admin' then 'Igor Sousa' else fn_nome_curto(pr.nome) end as autor,
      (select coalesce(json_object_agg(e, n), '{}'::json) from (select emoji e, count(*) n from reacoes_time where post_id = p.id group by emoji) r) as reacoes,
      (select coalesce(json_agg(emoji), '[]'::json) from reacoes_time where post_id = p.id and aluna_id = eu) as minhas,
      (select count(*) from comentarios_time c where c.post_id = p.id and not c.removido) as n_coment,
      (select coalesce(json_agg(json_build_object('id', c.id, 'texto', c.texto, 'autor', case when cp.role = 'admin' then 'Igor' else fn_nome_curto(cp.nome) end, 'meu', c.aluna_id = eu) order by c.criado_em), '[]'::json)
         from (select * from comentarios_time c where c.post_id = p.id and not c.removido order by c.criado_em desc limit 20) c join profiles cp on cp.id = c.aluna_id) as comentarios
    from posts_time p join profiles pr on pr.id = p.aluna_id
    where not p.removido and (not p.denunciado or adm or p.aluna_id = eu)
      and (p_antes is null or p.criado_em < p_antes)
      and (p.fixado or p.criado_em > now() - interval '60 days')
    order by p.fixado desc, p.criado_em desc limit 30) x), '[]'::json),
    'admin', adm);
end $$;

create or replace function fn_mural_postar(p_texto text, p_foto text) returns json
language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid(); txt text := nullif(left(trim(coalesce(p_texto, '')), 300), ''); hoje text := to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD'); novo posts_time; pts int := 0; n int;
begin
  if not fn_do_time(eu) then return json_build_object('erro', 'so_time'); end if;
  if txt is null and p_foto is null then return json_build_object('erro', 'vazio'); end if;
  if p_foto is not null and p_foto not like eu::text || '/%' then return json_build_object('erro', 'foto'); end if;
  if (select count(*) from posts_time where aluna_id = eu and criado_em > now() - interval '1 day') >= 5 then return json_build_object('erro', 'limite'); end if;
  insert into posts_time (aluna_id, texto, foto) values (eu, txt, p_foto) returning * into novo;
  if not is_admin() then
    insert into pontos_log (aluna_id, motivo, pontos, ref) values (eu, 'mural', 10, hoje) on conflict do nothing;
    get diagnostics n = row_count; if n > 0 then pts := 10; end if;
  end if;
  return json_build_object('ok', true, 'id', novo.id, 'pontos', pts);
end $$;

create or replace function fn_mural_reagir(p_post uuid, p_emoji text) returns json
language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid(); n int;
begin
  if not fn_do_time(eu) or p_emoji not in ('👏', '💪', '🔥') then return json_build_object('erro', 'nao'); end if;
  if not exists (select 1 from posts_time where id = p_post and not removido) then return json_build_object('erro', 'nao_achei'); end if;
  delete from reacoes_time where post_id = p_post and aluna_id = eu and emoji = p_emoji; get diagnostics n = row_count;
  if n = 0 then insert into reacoes_time (post_id, aluna_id, emoji) values (p_post, eu, p_emoji); end if;
  return json_build_object('ok', true, 'marcou', n = 0);
end $$;

create or replace function fn_mural_comentar(p_post uuid, p_texto text) returns json
language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid(); txt text := left(trim(coalesce(p_texto, '')), 150); novo comentarios_time;
begin
  if not fn_do_time(eu) then return json_build_object('erro', 'so_time'); end if;
  if txt = '' then return json_build_object('erro', 'vazio'); end if;
  if not exists (select 1 from posts_time where id = p_post and not removido) then return json_build_object('erro', 'nao_achei'); end if;
  if (select count(*) from comentarios_time where aluna_id = eu and criado_em > now() - interval '1 hour') >= 30 then return json_build_object('erro', 'limite'); end if;
  insert into comentarios_time (post_id, aluna_id, texto) values (p_post, eu, txt) returning * into novo;
  return json_build_object('ok', true, 'id', novo.id);
end $$;

-- Apagar: a dona apaga o post/comentário dela; o Igor apaga qualquer um
create or replace function fn_mural_apagar(p_post uuid, p_comentario uuid default null) returns json
language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid(); n int;
begin
  if p_comentario is not null then
    update comentarios_time set removido = true where id = p_comentario and (aluna_id = eu or is_admin());
  else
    update posts_time set removido = true where id = p_post and (aluna_id = eu or is_admin());
  end if;
  get diagnostics n = row_count; return json_build_object('ok', n > 0);
end $$;

-- Denunciar: o post some pro time até o Igor olhar
create or replace function fn_mural_denunciar(p_post uuid) returns json
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not fn_do_time(auth.uid()) then return json_build_object('erro', 'so_time'); end if;
  update posts_time set denunciado = true where id = p_post and not removido and aluna_id <> auth.uid(); get diagnostics n = row_count;
  return json_build_object('ok', n > 0);
end $$;

-- Igor: fixar/desafixar, liberar post denunciado
create or replace function fn_mural_moderar(p_post uuid, p_acao text) returns json
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_admin() then return json_build_object('erro', 'so_admin'); end if;
  if p_acao = 'fixar' then update posts_time set fixado = false where fixado; update posts_time set fixado = true where id = p_post;
  elsif p_acao = 'desafixar' then update posts_time set fixado = false where id = p_post;
  elsif p_acao = 'liberar' then update posts_time set denunciado = false where id = p_post;
  else return json_build_object('erro', 'acao'); end if;
  get diagnostics n = row_count; return json_build_object('ok', n > 0);
end $$;

-- Aviso no Início: quem reagiu/comentou nos posts dela desde a última vez que ela olhou
create or replace function fn_mural_avisos(p_desde timestamptz) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(a order by a.em desc), '[]'::json) from (
    select r.criado_em em, fn_nome_curto(pr.nome) nome, r.emoji, null::text texto, r.post_id from reacoes_time r join posts_time p on p.id = r.post_id join profiles pr on pr.id = r.aluna_id
      where p.aluna_id = auth.uid() and r.aluna_id <> auth.uid() and r.criado_em > coalesce(p_desde, now() - interval '3 days')
    union all
    select c.criado_em, fn_nome_curto(pr.nome), null, c.texto, c.post_id from comentarios_time c join posts_time p on p.id = c.post_id join profiles pr on pr.id = c.aluna_id
      where p.aluna_id = auth.uid() and c.aluna_id <> auth.uid() and not c.removido and c.criado_em > coalesce(p_desde, now() - interval '3 days')
    order by 1 desc limit 20) a;
$$;

do $$ declare f text; begin
  foreach f in array array['fn_mural(timestamptz)', 'fn_mural_postar(text,text)', 'fn_mural_reagir(uuid,text)', 'fn_mural_comentar(uuid,text)', 'fn_mural_apagar(uuid,uuid)', 'fn_mural_denunciar(uuid)', 'fn_mural_moderar(uuid,text)', 'fn_mural_avisos(timestamptz)', 'fn_do_time(uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
