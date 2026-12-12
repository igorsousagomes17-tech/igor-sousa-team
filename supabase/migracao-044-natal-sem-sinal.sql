-- 044 (12/12/2026, rodada das críticas): Desafio de Natal marcado sem sinal.
-- A aluna registra cardio / tarefa surpresa / água sem internet: o app guarda e envia quando o sinal volta.
-- Esta função recebe o DIA em que ela fez (aceita só hoje ou ontem, dentro de 10–24/12) e um código do registro (p_ref)
-- pra que um reenvio no 4G ruim não some os minutos duas vezes. Sem esta migração o app usa a função antiga (conta no dia em que chegou).
begin;
create or replace function fn_natal_marcar_dia(p_tipo text, p_minutos int default null, p_cardio text default null, p_dia date default null, p_ref text default null) returns json
language plpgsql security definer set search_path = public as $$
declare h date := fn_natal_hoje(); d date; m record;
begin
  if not exists (select 1 from natal_inscritas where aluna_id = auth.uid()) then return json_build_object('erro', 'nao_inscrita'); end if;
  d := case when p_dia is not null and p_dia between h - 1 and h then p_dia else h end;
  if d < '2026-12-10' or d > '2026-12-24' then return json_build_object('erro', 'fora_do_periodo'); end if;
  if p_tipo = 'agua' then perform fn_natal_gravar(auth.uid(), d, 'agua', 1);
  elsif p_tipo = 'cardio' then
    if coalesce(p_minutos, 0) between 1 and 300 then
      insert into cardio (aluna_id, data, tipo, minutos, origem_id, origem)
        values (auth.uid(), d, coalesce(nullif(p_cardio, ''), 'outro'), p_minutos, nullif(p_ref, ''), case when nullif(p_ref, '') is null then null else 'app' end)
        on conflict do nothing;
      perform fn_natal_conferir(auth.uid());
    end if;
  elsif p_tipo = 'missao' then
    select * into m from natal_missoes where dia = d;
    if found then perform fn_natal_gravar(auth.uid(), d, 'missao', m.pontos); end if;
  end if;
  return fn_natal_status();
end $$;
grant execute on function fn_natal_marcar_dia(text, int, text, date, text) to authenticated;
commit;
select 'ok' as status;
