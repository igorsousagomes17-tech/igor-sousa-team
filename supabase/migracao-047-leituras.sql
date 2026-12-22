-- Leituras (Igor, 21/12): ponto por livro terminado, pra incentivar o time a ler.
-- A aluna registra "comecei" (nome + foto da capa) e depois "terminei" no mesmo livro (foto da última página).
-- O app conta os dias e dá +200 (= 4 treinos). Pra valer ponto: pelo menos 5 dias entre começar e terminar
-- e no máximo 2 livros com ponto por mês. O Igor vê tudo no painel e pode anular um livro que não valeu.

create table if not exists livros (
  id uuid primary key default gen_random_uuid(),
  aluna_id uuid not null references profiles(id) on delete cascade,
  titulo text not null check (length(titulo) between 1 and 150),
  autor text check (autor is null or length(autor) <= 100),
  foto_ini text,
  foto_fim text,
  iniciado_em date not null default (now() at time zone 'America/Sao_Paulo')::date,
  terminado_em date,
  pontos int not null default 0,
  anulado boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists livros_aluna on livros (aluna_id, iniciado_em desc);
alter table livros enable row level security;
drop policy if exists "livros: ler os seus ou admin" on livros;
create policy "livros: ler os seus ou admin" on livros for select using (aluna_id = auth.uid() or is_admin());
-- gravar só pelas funções abaixo

create or replace function fn_livro_comecar(p_titulo text, p_autor text, p_foto text) returns json
language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid(); tit text := left(trim(coalesce(p_titulo, '')), 150); novo livros;
begin
  if eu is null then return json_build_object('erro', 'sem_login'); end if;
  if tit = '' then return json_build_object('erro', 'sem_titulo'); end if;
  if (select count(*) from livros where aluna_id = eu and terminado_em is null and not anulado) >= 3 then return json_build_object('erro', 'muitos_abertos'); end if;
  if p_foto is not null and p_foto not like eu::text || '/livros/%' then return json_build_object('erro', 'foto'); end if;
  insert into livros (aluna_id, titulo, autor, foto_ini) values (eu, tit, nullif(left(trim(coalesce(p_autor, '')), 100), ''), p_foto) returning * into novo;
  return json_build_object('ok', true, 'id', novo.id);
end $$;
revoke all on function fn_livro_comecar(text, text, text) from public, anon;
grant execute on function fn_livro_comecar(text, text, text) to authenticated;

create or replace function fn_livro_terminar(p_id uuid, p_foto text) returns json
language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid(); l livros; hoje date := (now() at time zone 'America/Sao_Paulo')::date; dias int; pts int := 0; motivo text := null; n int;
begin
  select * into l from livros where id = p_id and aluna_id = eu for update;
  if not found or l.anulado then return json_build_object('erro', 'nao_achei'); end if;
  if l.terminado_em is not null then return json_build_object('erro', 'ja_terminado'); end if;
  if p_foto is null or p_foto not like eu::text || '/livros/%' then return json_build_object('erro', 'foto'); end if;
  dias := hoje - l.iniciado_em;
  select count(*) into n from livros where aluna_id = eu and pontos > 0 and not anulado and date_trunc('month', terminado_em) = date_trunc('month', hoje);
  if dias < 5 then motivo := 'rapido';
  elsif n >= 2 then motivo := 'limite_mes';
  else pts := 200; end if;
  update livros set terminado_em = hoje, foto_fim = p_foto, pontos = pts where id = l.id;
  if pts > 0 then insert into pontos_log (aluna_id, motivo, pontos, ref) values (eu, 'livro', pts, l.id::text) on conflict do nothing; end if;
  return json_build_object('ok', true, 'dias', greatest(dias, 1), 'pontos', pts, 'sem_ponto', motivo);
end $$;
revoke all on function fn_livro_terminar(uuid, text) from public, anon;
grant execute on function fn_livro_terminar(uuid, text) to authenticated;

-- Desistiu do livro (só os que ainda não terminou; não mexe em ponto)
create or replace function fn_livro_desistir(p_id uuid) returns void
language sql security definer set search_path = public as $$
  delete from livros where id = p_id and aluna_id = auth.uid() and terminado_em is null;
$$;
revoke all on function fn_livro_desistir(uuid) from public, anon;
grant execute on function fn_livro_desistir(uuid) to authenticated;

-- Igor anula um livro que não valeu: tira os pontos com um lançamento negativo (o histórico fica)
create or replace function fn_livro_anular(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare l livros;
begin
  if not is_admin() then return json_build_object('erro', 'so_admin'); end if;
  select * into l from livros where id = p_id for update;
  if not found or l.anulado then return json_build_object('erro', 'nao_achei'); end if;
  update livros set anulado = true where id = l.id;
  if l.pontos > 0 then insert into pontos_log (aluna_id, motivo, pontos, ref) values (l.aluna_id, 'livro_anulado', -l.pontos, l.id::text) on conflict do nothing; end if;
  return json_build_object('ok', true, 'tirou', l.pontos);
end $$;
revoke all on function fn_livro_anular(uuid) from public, anon;
grant execute on function fn_livro_anular(uuid) to authenticated;
