-- Puxar do relógio (Igor, 10/12): a aluna escolhe o treino do dia que está no relógio (Apple Saúde, Health Connect
-- ou Garmin) e ele entra como cardio no app. Conta no cardio de 20 min do Desafio de Natal, inclusive o de ontem.
-- origem_id (id do treino no relógio) impede contar duas vezes o mesmo treino.

alter table cardio add column if not exists origem_id text;
alter table cardio add column if not exists origem text;   -- apple | android | garmin | null (digitado)
create unique index if not exists cardio_origem_unica on cardio (aluna_id, origem_id) where origem_id is not null;

-- p_itens: [{ id, tipo, inicio (ISO), seg, km, kcal, origem }]. Só aceita treinos dos últimos 3 dias.
create or replace function fn_cardio_importar(p_itens json) returns json
language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid(); it json; ini timestamptz; mins int; novos int := 0; n int;
begin
  if eu is null then return json_build_object('erro', 'sem_login'); end if;
  for it in select * from json_array_elements(coalesce(p_itens, '[]'::json)) loop
    begin ini := (it->>'inicio')::timestamptz; exception when others then continue; end;
    mins := round(coalesce((it->>'seg')::numeric, 0) / 60);
    if ini is null or ini < now() - interval '3 days' or ini > now() + interval '1 hour' or mins < 1 or mins > 300
       or coalesce(it->>'id', '') = '' then continue; end if;
    insert into cardio (aluna_id, data, tipo, minutos, km, kcal, origem_id, origem)
    values (eu, (ini at time zone 'America/Sao_Paulo')::date, left(coalesce(nullif(it->>'tipo', ''), 'outro'), 30), mins,
            nullif((it->>'km')::numeric, 0), nullif(round(coalesce((it->>'kcal')::numeric, 0))::int, 0),
            left(it->>'id', 120), left(nullif(it->>'origem', ''), 20))
    on conflict (aluna_id, origem_id) where origem_id is not null do nothing;
    get diagnostics n = row_count; novos := novos + n;
  end loop;
  return json_build_object('novos', novos,
    'ja', (select coalesce(json_agg(origem_id), '[]'::json) from cardio where aluna_id = eu and origem_id is not null and data >= (now() at time zone 'America/Sao_Paulo')::date - 3),
    'natal', case when exists (select 1 from natal_inscritas where aluna_id = eu) then fn_natal_status() else null end);
end $$;
revoke all on function fn_cardio_importar(json) from public, anon;
grant execute on function fn_cardio_importar(json) to authenticated;

-- Quais treinos do relógio ela já puxou (pra lista mostrar "✓ no app")
create or replace function fn_cardio_puxados() returns json
language sql security definer set search_path = public as $$
  select coalesce(json_agg(origem_id), '[]'::json) from cardio
  where aluna_id = auth.uid() and origem_id is not null and data >= (now() at time zone 'America/Sao_Paulo')::date - 3;
$$;
revoke all on function fn_cardio_puxados() from public, anon;
grant execute on function fn_cardio_puxados() to authenticated;

select 'cardio_relogio' as ok, (select count(*) from information_schema.columns where table_name = 'cardio' and column_name in ('origem_id','origem')) as colunas;
