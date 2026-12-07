-- Migração 037 (06/12/2026, crítico semanal APROVADO pelo Igor: "faça tudo"). Rodar inteiro no SQL Editor. Pode rodar de novo.
-- 1) Troca no meio do exercício: a série guarda de qual exercício prescrito ela veio (trocado_de), pro histórico ficar junto.
-- 2) Desafio grátis de 21 dias: profiles.desafio_ini + programa escondido "desafio21" (6 treinos, em casa e academia).
--    A conta do desafio nasce pausada pro time (ativa = false): não aparece no ranking nem vê o time. O Igor libera no painel.
-- 3) Dupla do mês: cada aluna ganha uma parceira no mês; quando as DUAS chegam em 12 dias de treino, as duas ganham +40.
--    Só soma, nunca tira ponto. Forma as duplas de dezembro no fim desta migração; depois o pg_cron forma e paga todo dia 1º.
-- 4) Conta do revisor das lojas: "Leg Press 45 pés mais fechados" vira "Leg Press 45" (regra do Igor de 24/11).
begin;

-- 1) troca no meio do exercício
alter table series add column if not exists trocado_de text;

-- 2) desafio grátis
alter table profiles add column if not exists desafio_ini date;
insert into programas (slug,titulo,subtitulo,capa_url,ordem,ativo) values ('desafio21','Desafio 21 dias','grátis · em casa e na academia','icons/casa_s.jpg',99,false)
  on conflict (slug) do update set titulo=excluded.titulo, subtitulo=excluded.subtitulo, ativo=false;
delete from programa_treinos where programa_id=(select id from programas where slug='desafio21');
insert into programa_treinos (programa_id,nome,duracao_min,ordem,exercicios) values ((select id from programas where slug='desafio21'),'Em casa · Pernas e glúteo',30,1,'[{"nome":"Ativação de glúteos deitado com pernas flexionadas","series":2,"reps":"20","descanso_s":30,"dica":"Aperta o glúteo em cima 1s"},{"nome":"Agachamento livre (peso do corpo)","series":4,"reps":"15","descanso_s":40,"dica":"Desce como se fosse sentar numa cadeira"},{"nome":"Elevação de quadril no chão","series":4,"reps":"15","descanso_s":40,"dica":"Segura 2s em cima"},{"nome":"Passada","series":3,"reps":"10 cada perna","descanso_s":40,"dica":"Sem peso: passo grande, joelho de trás quase no chão"},{"nome":"Caminhada Lateral com Mini Band","series":3,"reps":"15 passos cada lado","descanso_s":30,"dica":"Sem mini band? Faz sem, devagar"},{"nome":"Prancha","series":3,"reps":"30s","descanso_s":30}]'::jsonb);
insert into programa_treinos (programa_id,nome,duracao_min,ordem,exercicios) values ((select id from programas where slug='desafio21'),'Em casa · Superior e abdômen',25,2,'[{"nome":"Dead Bug","series":3,"reps":"10 cada lado","descanso_s":20,"dica":"Lombar colada no chão"},{"nome":"Abdominal Infra Solo","series":3,"reps":"15","descanso_s":20},{"nome":"Flexão de Braços","series":4,"reps":"8-12","descanso_s":45,"dica":"Pode apoiar os joelhos no chão"},{"nome":"Polichinelo","series":3,"reps":"40s","descanso_s":20},{"nome":"Prancha com Toque no Ombro","series":3,"reps":"10 cada lado","descanso_s":30}]'::jsonb);
insert into programa_treinos (programa_id,nome,duracao_min,ordem,exercicios) values ((select id from programas where slug='desafio21'),'Em casa · Corpo todo',30,3,'[{"nome":"Agachamento livre (peso do corpo)","series":3,"reps":"20","descanso_s":30},{"nome":"Flexão de Braços","series":3,"reps":"10","descanso_s":40},{"nome":"Elevação de quadril no chão","series":3,"reps":"20","descanso_s":30},{"nome":"Mountain climber","series":3,"reps":"30s","descanso_s":30},{"nome":"Skipping","series":3,"reps":"30s","descanso_s":30,"dica":"30s forte, respira e vai de novo"}]'::jsonb);
insert into programa_treinos (programa_id,nome,duracao_min,ordem,exercicios) values ((select id from programas where slug='desafio21'),'Academia · Pernas',45,4,'[{"nome":"Caminhada Lateral com Mini Band","series":2,"reps":"15 passos cada lado","descanso_s":30,"dica":"Ativação: tensão no elástico o tempo todo"},{"nome":"Agachamento goblet","series":4,"reps":"12","descanso_s":60,"dica":"Desce controlando"},{"nome":"Leg Press 45","series":4,"reps":"12/10/10/8","descanso_s":90,"dica":"Sobe um pouco a carga a cada série"},{"nome":"Elevação de Quadril","series":4,"reps":"12","descanso_s":60,"dica":"Segura 2s em cima"},{"nome":"Cadeira extensora","series":3,"reps":"12","descanso_s":45},{"nome":"Mesa flexora","series":3,"reps":"12","descanso_s":45}]'::jsonb);
insert into programa_treinos (programa_id,nome,duracao_min,ordem,exercicios) values ((select id from programas where slug='desafio21'),'Academia · Superior',40,5,'[{"nome":"Dead Bug","series":3,"reps":"10 cada lado","descanso_s":20},{"nome":"Abdominal Infra Solo","series":3,"reps":"15","descanso_s":20},{"nome":"Puxada Pronada","series":4,"reps":"12","descanso_s":60,"dica":"Puxa com o cotovelo, peito pra cima"},{"nome":"Supino inclinado maquina","series":3,"reps":"12","descanso_s":60},{"nome":"Remada curvada com halter","series":3,"reps":"12","descanso_s":60},{"nome":"Elevação lateral","series":3,"reps":"12","descanso_s":45},{"nome":"Tríceps polia barra reta","series":3,"reps":"12","descanso_s":45}]'::jsonb);
insert into programa_treinos (programa_id,nome,duracao_min,ordem,exercicios) values ((select id from programas where slug='desafio21'),'Academia · Corpo todo',45,6,'[{"nome":"Agachamento goblet","series":3,"reps":"12","descanso_s":60},{"nome":"Puxada Pronada","series":3,"reps":"12","descanso_s":60},{"nome":"Levantamento terra Sumo","series":3,"reps":"10","descanso_s":75,"dica":"2s na descida, coluna neutra"},{"nome":"Supino inclinado maquina","series":3,"reps":"12","descanso_s":60},{"nome":"Elevação de Quadril","series":3,"reps":"12","descanso_s":60},{"nome":"HIIT (opcional)","series":1,"reps":"até 10 min","descanso_s":0,"dica":"Bike, esteira ou escada: 20s forte / 40s leve"}]'::jsonb);

-- 3) dupla do mês
create table if not exists duplas (
  mes date not null,
  aluna_id uuid not null references profiles(id) on delete cascade,
  parceira_id uuid not null references profiles(id) on delete cascade,
  criada_em timestamptz not null default now(),
  primary key (mes, aluna_id)
);
alter table duplas enable row level security;
drop policy if exists "duplas: admin" on duplas;
create policy "duplas: admin" on duplas for all using (is_admin()) with check (is_admin());

-- Dias com treino que pontua no mês (mesma régua do ranking da 029: 10+ min, completo ou pela metade)
create or replace function fn_dias_treino_mes(p_aluna uuid, p_mes date) returns int
language sql stable security definer set search_path = public as $$
  select count(distinct (s.finalizada_em at time zone 'America/Sao_Paulo')::date)::int
  from sessoes s
  where s.aluna_id = p_aluna and s.finalizada_em is not null and coalesce(s.exercicios_feitos, 0) > 0
    and fn_pontos_treino(s.exercicios_feitos, s.exercicios_total, s.duracao_s) > 0
    and (s.finalizada_em at time zone 'America/Sao_Paulo')::date >= date_trunc('month', p_mes)::date
    and (s.finalizada_em at time zone 'America/Sao_Paulo')::date < (date_trunc('month', p_mes) + interval '1 month')::date
$$;
revoke all on function fn_dias_treino_mes(uuid, date) from public, anon, authenticated;

-- Forma as duplas do mês (sorteio entre as alunas ativas do time). Número ímpar: a que sobra entra com uma parceira já sorteada.
create or replace function fn_formar_duplas(p_mes date default null) returns int
language plpgsql security definer set search_path = public as $$
declare m date := date_trunc('month', coalesce(p_mes, (now() at time zone 'America/Sao_Paulo')::date))::date; ids uuid[]; n int; i int := 1; k int := 0;
begin
  if exists (select 1 from duplas where mes = m) then return 0; end if;
  select array_agg(id order by random()) into ids from profiles where role = 'aluna' and ativa and comunidade and desafio_ini is null;
  n := coalesce(array_length(ids, 1), 0); if n < 2 then return 0; end if;
  while i + 1 <= n loop
    insert into duplas (mes, aluna_id, parceira_id) values (m, ids[i], ids[i + 1]), (m, ids[i + 1], ids[i]);
    i := i + 2; k := k + 1;
  end loop;
  if i = n then insert into duplas (mes, aluna_id, parceira_id) values (m, ids[n], ids[1]); end if;
  return k;
end $$;
revoke all on function fn_formar_duplas(date) from public, anon, authenticated;

-- A dupla dela neste mês (pro card do Início): nome curto da parceira, dias das duas e a meta. Sem dupla: null.
create or replace function fn_minha_dupla() returns json
language sql stable security definer set search_path = public as $$
  with m as (select date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date as mes)
  select json_build_object(
    'parceira', coalesce(nullif(split_part(trim(coalesce(p.nome, '')), ' ', 1), ''), 'Aluna') ||
      case when split_part(trim(coalesce(p.nome, '')), ' ', 2) <> '' then ' ' || upper(left(split_part(trim(p.nome), ' ', 2), 1)) || '.' else '' end,
    'eu', fn_dias_treino_mes(auth.uid(), m.mes),
    'ela', fn_dias_treino_mes(d.parceira_id, m.mes),
    'meta', 12, 'bonus', 40)
  from m join duplas d on d.mes = m.mes and d.aluna_id = auth.uid() join profiles p on p.id = d.parceira_id
$$;
revoke all on function fn_minha_dupla() from public, anon;
grant execute on function fn_minha_dupla() to authenticated;

-- Paga a dupla do mês que acabou: +40 pra cada uma quando as duas bateram 12 dias. Não paga duas vezes (ref = mês).
create or replace function fn_bonus_dupla(p_mes date default null) returns int
language plpgsql security definer set search_path = public as $$
declare m date := coalesce(p_mes, (date_trunc('month', now() at time zone 'America/Sao_Paulo') - interval '1 month')::date); k int;
begin
  m := date_trunc('month', m)::date;
  insert into pontos_log (aluna_id, motivo, pontos, ref)
  select d.aluna_id, 'dupla', 40, to_char(m, 'YYYY-MM') from duplas d
  where d.mes = m and fn_dias_treino_mes(d.aluna_id, m) >= 12 and fn_dias_treino_mes(d.parceira_id, m) >= 12
  on conflict (aluna_id, motivo, ref) do nothing;
  get diagnostics k = row_count; return k;
end $$;
revoke all on function fn_bonus_dupla(date) from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.unschedule('dupla-mes') where exists (select 1 from cron.job where jobname = 'dupla-mes');
select cron.schedule('dupla-mes', '10 3 1 * *', $$ select fn_bonus_dupla(); select fn_formar_duplas(); $$);

-- 4) conta do revisor
update exercicios e set nome = 'Leg Press 45'
from treinos t join planos p on p.id = t.plano_id
where e.treino_id = t.id and e.nome ilike 'leg press 45 p%s mais fechados'
  and p.aluna_id = (select id from auth.users where email = 'revisao@igorsousa.com.br');

commit;

-- duplas de dezembro (não refaz se já existirem)
select fn_formar_duplas() as duplas_formadas;
select (select count(*) from duplas where mes = date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date) as alunas_com_dupla,
       (select count(*) from programa_treinos where programa_id = (select id from programas where slug = 'desafio21')) as treinos_do_desafio;
