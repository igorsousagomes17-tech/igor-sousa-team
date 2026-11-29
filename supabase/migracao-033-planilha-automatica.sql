-- Migração 033 (29/11): plano de planilha (R$ 29,90) entregue sozinho.
-- O Igor (ou a tarefa agendada do último sábado do mês) marca na Biblioteca de treinos as planilhas: academia 6x/5x/4x/3x, Full Body 3x e Em casa (4 treinos).
-- A aluna com planilha_auto = true, depois de mandar a anamnese, recebe na hora o modelo que bate com
-- os dias e o local que ela marcou. Quando o treino dela vence, ganha de novo o modelo atual (que o Igor
-- atualiza todo mês). Quem não tem planilha_auto (consultoria individual) continua 100% na mão do Igor.
begin;

alter table modelos_treino add column if not exists planilha_dias smallint check (planilha_dias between 2 and 6);
alter table modelos_treino add column if not exists planilha_local text not null default 'academia' check (planilha_local in ('academia', 'casa'));
alter table modelos_treino add column if not exists planilha_tipo text not null default 'normal' check (planilha_tipo in ('normal', 'fullbody'));
drop index if exists modelos_planilha_unica;
create unique index if not exists modelos_planilha_unica on modelos_treino (planilha_dias, planilha_local, planilha_tipo) where planilha_dias is not null;

alter table profiles add column if not exists planilha_auto boolean not null default false;

-- A aluna não pode ligar a planilha automática sozinha (entra na lista de campos que só o Igor/servidor mudam)
create or replace function public.fn_protege_perfil() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
begin
  if auth.uid() is not null and not is_admin() and pg_trigger_depth() < 2 then
    new.role := old.role; new.plano := old.plano; new.ativa := old.ativa;
    new.pontos := old.pontos; new.cod_indicacao := old.cod_indicacao;
    new.indicada_por := old.indicada_por; new.aguardando := old.aguardando;
    new.planilha_auto := old.planilha_auto;
  end if;
  return new;
end $function$;

-- Copia um modelo da biblioteca pra planilha (slot) da aluna. Uso interno do entregar_planilha.
create or replace function public._poe_modelo(p_aluna uuid, p_slot int, p_titulo text, p_modelo uuid, p_ini date, p_fim date)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare m modelos_treino%rowtype; v_pid uuid; v_tid uuid; t jsonb; e jsonb; i int := 0; j int;
begin
  select * into m from modelos_treino where id = p_modelo;
  insert into planos (aluna_id, mes, slot, titulo, obs, inicio, fim, visto_em)
    values (p_aluna, date_trunc('month', p_ini)::date, p_slot, p_titulo, nullif(m.descricao, ''), p_ini, p_fim, null)
    on conflict (aluna_id, mes, slot) do update set titulo = excluded.titulo, obs = excluded.obs, inicio = excluded.inicio, fim = excluded.fim, visto_em = null
    returning id into v_pid;
  delete from treinos where plano_id = v_pid;
  for t in select * from jsonb_array_elements(m.treinos) loop
    insert into treinos (plano_id, letra, nome, duracao_min, ordem)
      values (v_pid, coalesce(t->>'letra', chr(65 + i)), coalesce(t->>'nome', 'Treino ' || chr(65 + i)), coalesce((t->>'duracao_min')::int, 50), i)
      returning id into v_tid;
    j := 0;
    for e in select * from jsonb_array_elements(coalesce(t->'exercicios', '[]'::jsonb)) loop
      j := j + 1;
      insert into exercicios (treino_id, ordem, nome, series, reps, descanso_s, video_url, dica, alternativa, biset_com)
        values (v_tid, j, e->>'nome', coalesce((e->>'series')::int, 3), coalesce(e->>'reps', '12'), coalesce((e->>'descanso_s')::int, 60),
                nullif(e->>'video_url', ''), nullif(e->>'dica', ''), nullif(e->>'alternativa', ''), (e->>'biset_com')::int);
    end loop;
    i := i + 1;
  end loop;
end $function$;
revoke all on function public._poe_modelo(uuid, int, text, uuid, date, date) from public, authenticated;

-- Entrega as planilhas pra quem chamou (a própria aluna, pelo app). Devolve o que aconteceu:
-- 'nao_e_planilha' | 'falta_anamnese' | 'tem_treino' | 'sem_modelo' | 'entregue'
-- Planilha 1 = a principal pelos dias dela (academia 6x/5x/4x/3x; quem treina em casa recebe a de casa).
-- Planilha 2 = Full Body 3x pra quem treina 2 ou 3 dias. Planilha 3 = Em casa (4 treinos) como opção extra.
-- Vence no último domingo do mês (as planilhas do mês seguinte sobem no último fim de semana); quem entra a menos de 3 dias disso já vai até o do mês seguinte.
create or replace function public.entregar_planilha() returns text
language plpgsql security definer set search_path to 'public' as $function$
declare
  eu profiles%rowtype; v_main uuid; v_fb uuid; v_casa uuid;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date; v_fim date; v_ult date; v_dias int;
begin
  select * into eu from profiles where id = auth.uid();
  if not found or not eu.planilha_auto or not coalesce(eu.ativa, false) or coalesce(eu.aguardando, false) then return 'nao_e_planilha'; end if;
  if eu.anamnese_em is null then return 'falta_anamnese'; end if;
  if exists (select 1 from planos p where p.aluna_id = eu.id and p.mes <= date_trunc('month', v_hoje)::date and (p.fim is null or p.fim >= v_hoje)) then return 'tem_treino'; end if;

  v_dias := coalesce(eu.dias_semana, 4);
  select id into v_casa from modelos_treino where planilha_dias is not null and planilha_local = 'casa' order by planilha_tipo = 'normal' desc, abs(planilha_dias - v_dias) limit 1;
  select id into v_fb from modelos_treino where planilha_dias is not null and planilha_local = 'academia' and planilha_tipo = 'fullbody' order by abs(planilha_dias - v_dias) limit 1;
  if eu.local_treino = 'casa' and v_casa is not null then v_main := v_casa; v_casa := null;
  else
    select id into v_main from modelos_treino where planilha_dias is not null and planilha_local = 'academia' and planilha_tipo = 'normal'
      order by abs(planilha_dias - v_dias), planilha_dias limit 1;
  end if;
  if v_main is null then v_main := coalesce(v_fb, v_casa); if v_main = v_fb then v_fb := null; else v_casa := null; end if; end if;
  if v_main is null then return 'sem_modelo'; end if;
  if v_dias > 3 or eu.local_treino = 'casa' then v_fb := null; end if; -- Full Body é de academia, pra quem treina 2-3x

  -- último domingo do mês de hoje; se já passou, o do mês seguinte
  v_ult := (date_trunc('month', v_hoje) + interval '1 month - 1 day')::date;
  v_fim := v_ult - (extract(dow from v_ult)::int);
  if v_fim < v_hoje + 3 then -- comprou no último fim de semana: já entra no ciclo do mês seguinte
    v_ult := (date_trunc('month', v_hoje) + interval '2 month - 1 day')::date;
    v_fim := v_ult - (extract(dow from v_ult)::int);
  end if;

  perform _poe_modelo(eu.id, 1, case when v_main = v_fb then 'Full Body' when exists (select 1 from modelos_treino where id = v_main and planilha_local = 'casa') then 'Em casa' else 'Academia' end, v_main, v_hoje, v_fim);
  if v_fb is not null and v_fb <> v_main then perform _poe_modelo(eu.id, 2, 'Full Body', v_fb, v_hoje, v_fim); end if;
  if v_casa is not null and v_casa <> v_main then perform _poe_modelo(eu.id, 3, 'Em casa', v_casa, v_hoje, v_fim); end if;
  return 'entregue';
end $function$;
revoke all on function public.entregar_planilha() from public;
grant execute on function public.entregar_planilha() to authenticated;
commit;

select count(*) filter (where planilha_dias is not null) as modelos_marcados, count(*) as modelos from modelos_treino;
