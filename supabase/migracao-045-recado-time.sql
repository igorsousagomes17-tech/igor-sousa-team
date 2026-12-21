-- Recado pra dupla / amiga do time (21/12, Pollyana): a tarefa surpresa de hoje pedia um recado pra dupla,
-- mas o app não tinha onde mandar. Agora a aluna escolhe a dupla (ou outra amiga do time), escreve e manda.
-- A amiga vê no Início. Mandar o recado já marca a tarefa surpresa do dia quando ela é a do recado.

create table if not exists recados_time (
  id uuid primary key default gen_random_uuid(),
  de uuid not null references profiles(id) on delete cascade,
  para uuid not null references profiles(id) on delete cascade,
  texto text not null check (length(texto) between 1 and 500),
  criado_em timestamptz not null default now(),
  lido_em timestamptz
);
create index if not exists recados_time_para on recados_time (para, lido_em);
alter table recados_time enable row level security; -- só pelas funções abaixo

-- Quem ela pode escolher: a dupla do mês primeiro, depois as alunas ativas do time (só primeiro nome + inicial)
create or replace function fn_time_amigas() returns json
language sql stable security definer set search_path = public as $$
  with dupla as (select d.parceira_id from duplas d where d.aluna_id = auth.uid() and d.mes = date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date)
  select coalesce(json_agg(json_build_object('id', p.id, 'nome',
      coalesce(nullif(split_part(trim(coalesce(p.nome, '')), ' ', 1), ''), 'Aluna') ||
      case when split_part(trim(coalesce(p.nome, '')), ' ', 2) <> '' then ' ' || upper(left(split_part(trim(p.nome), ' ', 2), 1)) || '.' else '' end,
      'dupla', p.id in (select parceira_id from dupla))
    order by (p.id in (select parceira_id from dupla)) desc, p.nome), '[]'::json)
  from profiles p
  where p.ativa and coalesce(p.role, 'aluna') <> 'admin' and p.id <> auth.uid() and p.desafio_ini is null;
$$;
revoke all on function fn_time_amigas() from public, anon;
grant execute on function fn_time_amigas() to authenticated;

create or replace function fn_recado_enviar(p_para uuid, p_texto text) returns json
language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid(); txt text := left(trim(coalesce(p_texto, '')), 500); hoje date := (now() at time zone 'America/Sao_Paulo')::date; m natal_missoes; marcou boolean := false;
begin
  if eu is null then return json_build_object('erro', 'sem_login'); end if;
  if txt = '' then return json_build_object('erro', 'vazio'); end if;
  if p_para is null or p_para = eu or not exists (select 1 from profiles where id = p_para and ativa and coalesce(role, 'aluna') <> 'admin') then return json_build_object('erro', 'destino'); end if;
  if (select count(*) from recados_time where de = eu and criado_em > now() - interval '1 day') >= 20 then return json_build_object('erro', 'limite'); end if;
  insert into recados_time (de, para, texto) values (eu, p_para, txt);
  select * into m from natal_missoes where dia = hoje and texto ilike '%recado%';
  if found and exists (select 1 from natal_inscritas where aluna_id = eu) then perform fn_natal_gravar(eu, hoje, 'missao', m.pontos); marcou := true; end if;
  return json_build_object('ok', true, 'missao', marcou);
end $$;
revoke all on function fn_recado_enviar(uuid, text) from public, anon;
grant execute on function fn_recado_enviar(uuid, text) to authenticated;

-- Recados que chegaram pra mim e ainda não li
create or replace function fn_recados_meus() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', r.id, 'texto', r.texto, 'em', r.criado_em,
    'de', coalesce(nullif(split_part(trim(coalesce(p.nome, '')), ' ', 1), ''), 'Uma amiga')) order by r.criado_em desc), '[]'::json)
  from (select * from recados_time where para = auth.uid() and lido_em is null order by criado_em desc limit 10) r join profiles p on p.id = r.de;
$$;
revoke all on function fn_recados_meus() from public, anon;
grant execute on function fn_recados_meus() to authenticated;

create or replace function fn_recado_lido(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update recados_time set lido_em = now() where id = p_id and para = auth.uid() and lido_em is null;
$$;
revoke all on function fn_recado_lido(uuid) from public, anon;
grant execute on function fn_recado_lido(uuid) to authenticated;
