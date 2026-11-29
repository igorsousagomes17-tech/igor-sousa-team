-- Migração 031 (29/11): plano de planilha (R$ 29,90) entregue sozinho.
-- O Igor marca na Biblioteca de treinos qual modelo é a "Planilha 3x/4x/5x/6x" (academia ou casa).
-- A aluna com planilha_auto = true, depois de mandar a anamnese, recebe na hora o modelo que bate com
-- os dias e o local que ela marcou. Quando o treino dela vence, ganha de novo o modelo atual (que o Igor
-- atualiza todo mês). Quem não tem planilha_auto (consultoria individual) continua 100% na mão do Igor.
begin;

alter table modelos_treino add column if not exists planilha_dias smallint check (planilha_dias between 2 and 6);
alter table modelos_treino add column if not exists planilha_local text not null default 'academia' check (planilha_local in ('academia', 'casa'));
create unique index if not exists modelos_planilha_unica on modelos_treino (planilha_dias, planilha_local) where planilha_dias is not null;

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

-- Entrega a planilha pra quem chamou (a própria aluna, pelo app). Devolve o que aconteceu:
-- 'nao_e_planilha' | 'falta_anamnese' | 'tem_treino' | 'sem_modelo' | 'entregue'
create or replace function public.entregar_planilha() returns text
language plpgsql security definer set search_path to 'public' as $function$
declare
  eu profiles%rowtype; m modelos_treino%rowtype;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_ini date; v_fim date; v_mes date; pid uuid; tid uuid; t jsonb; e jsonb; i int; j int; loc text;
begin
  select * into eu from profiles where id = auth.uid();
  if not found or not eu.planilha_auto or not coalesce(eu.ativa, false) or coalesce(eu.aguardando, false) then return 'nao_e_planilha'; end if;
  if eu.anamnese_em is null then return 'falta_anamnese'; end if;
  -- Já tem treino valendo (de qualquer planilha dela): não mexe
  if exists (select 1 from planos p where p.aluna_id = eu.id and p.mes <= date_trunc('month', v_hoje)::date and (p.fim is null or p.fim >= v_hoje)) then return 'tem_treino'; end if;

  loc := case when eu.local_treino = 'casa' then 'casa' else 'academia' end;
  -- Mesmo local; dias iguais primeiro, depois o mais perto (empate: o de menos dias, mais fácil de cumprir)
  select * into m from modelos_treino where planilha_dias is not null and planilha_local = loc
    order by abs(planilha_dias - coalesce(eu.dias_semana, 4)), planilha_dias limit 1;
  if not found then
    select * into m from modelos_treino where planilha_dias is not null and planilha_local = 'academia'
      order by abs(planilha_dias - coalesce(eu.dias_semana, 4)), planilha_dias limit 1;
  end if;
  if not found then return 'sem_modelo'; end if;

  -- Vale a partir de hoje; termina no domingo depois de 4 semanas (regra do Igor: término no fim de semana)
  v_ini := v_hoje; v_fim := v_ini + 28; v_fim := v_fim + ((7 - extract(dow from v_fim)::int) % 7);
  v_mes := date_trunc('month', v_ini)::date;
  insert into planos (aluna_id, mes, slot, titulo, inicio, fim, visto_em)
    values (eu.id, v_mes, 1, null, v_ini, v_fim, null)
    on conflict (aluna_id, mes, slot) do update set inicio = excluded.inicio, fim = excluded.fim, titulo = null, visto_em = null
    returning id into pid;
  delete from treinos where plano_id = pid;
  i := 0;
  for t in select * from jsonb_array_elements(m.treinos) loop
    insert into treinos (plano_id, letra, nome, duracao_min, ordem)
      values (pid, coalesce(t->>'letra', chr(65 + i)), coalesce(t->>'nome', 'Treino ' || chr(65 + i)), coalesce((t->>'duracao_min')::int, 40), i)
      returning id into tid;
    j := 0;
    for e in select * from jsonb_array_elements(coalesce(t->'exercicios', '[]'::jsonb)) loop
      j := j + 1;
      insert into exercicios (treino_id, ordem, nome, series, reps, descanso_s, video_url, dica, alternativa, biset_com)
        values (tid, j, e->>'nome', coalesce((e->>'series')::int, 3), coalesce(e->>'reps', '12'), coalesce((e->>'descanso_s')::int, 60),
                nullif(e->>'video_url', ''), nullif(e->>'dica', ''), nullif(e->>'alternativa', ''), (e->>'biset_com')::int);
    end loop;
    i := i + 1;
  end loop;
  return 'entregue';
end $function$;
revoke all on function public.entregar_planilha() from public;
grant execute on function public.entregar_planilha() to authenticated;
commit;

select count(*) filter (where planilha_dias is not null) as modelos_marcados, count(*) as modelos from modelos_treino;
