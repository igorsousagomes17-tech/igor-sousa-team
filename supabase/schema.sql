-- Igor Sousa Team · v1 schema
-- Rodar no SQL Editor do Supabase (uma vez).

create extension if not exists pgcrypto;

-- PERFIS ---------------------------------------------------------------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'aluna' check (role in ('aluna','admin')),
  nome text not null,
  whatsapp text,
  nascimento date,
  sexo text check (sexo in ('F','M','outro')),
  objetivo text,
  dias_semana int default 4,
  local_treino text default 'academia',
  limitacoes text,
  peso_kg numeric,
  altura_m numeric,
  tempo_treino_min int,
  experiencia text,
  foco text[],
  incomoda text,
  saude text[],
  gestacao text default 'nao',
  sono_estresse int,
  nutri text,
  desistiu text,
  atividade text default 'leve',        -- sedentaria | leve | moderada | alta (fora do treino)
  plano text not null default 'basico' check (plano in ('basico','personalizado')),
  anamnese_em timestamptz,
  ativa boolean not null default true,
  pontos int not null default 0,
  cod_indicacao text unique default encode(gen_random_bytes(4),'hex'),
  indicada_por uuid references profiles(id),
  created_at timestamptz default now()
);

-- TREINOS (template mensal por aluna) ----------------------------------
create table if not exists planos (
  id uuid primary key default gen_random_uuid(),
  aluna_id uuid not null references profiles(id) on delete cascade,
  mes date not null,               -- 1º dia do mês
  titulo text default 'Treino mensal',
  obs text,
  created_at timestamptz default now(),
  slot smallint not null default 1 check (slot between 1 and 3), -- até 3 planilhas por aluna (027)
  unique (aluna_id, mes, slot)
);

create table if not exists treinos (
  id uuid primary key default gen_random_uuid(),
  plano_id uuid not null references planos(id) on delete cascade,
  letra text not null,             -- A, B, C, D
  nome text not null,              -- "Inferior · glúteo e quadríceps"
  duracao_min int default 40,
  ordem int default 0
);

create table if not exists exercicios (
  id uuid primary key default gen_random_uuid(),
  treino_id uuid not null references treinos(id) on delete cascade,
  ordem int not null,
  nome text not null,
  series int not null default 3,
  reps text not null default '12',  -- "12", "10 cada", "30s"
  descanso_s int not null default 60,
  video_url text,                   -- YouTube não listado / arquivo
  dica text,
  alternativa text,                 -- exercício equivalente aprovado
  biset_com int                     -- ordem do exercício pareado
);

-- PROGRAMAS EXTRAS (pra todas) ----------------------------------------
create table if not exists programas (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  titulo text not null,
  subtitulo text,
  capa_url text,
  ativo boolean default true,
  ordem int default 0
);
create table if not exists programa_treinos (
  id uuid primary key default gen_random_uuid(),
  programa_id uuid references programas(id) on delete cascade,
  nome text not null,
  duracao_min int,
  ordem int default 0,
  exercicios jsonb not null default '[]'   -- [{nome,series,reps,descanso_s,video_url}]
);

-- SESSÕES (treino executado) ------------------------------------------
create table if not exists sessoes (
  id uuid primary key default gen_random_uuid(),
  aluna_id uuid not null references profiles(id) on delete cascade,
  treino_id uuid references treinos(id) on delete set null,
  programa_treino_id uuid references programa_treinos(id) on delete set null,
  titulo text,
  iniciada_em timestamptz default now(),
  finalizada_em timestamptz,
  duracao_s int,
  exercicios_feitos int default 0,
  exercicios_total int default 0,
  esforco int check (esforco between 0 and 10),
  nota int check (nota between 0 and 10),
  comentario text,
  resposta_igor text,
  respondida_em timestamptz
);

create table if not exists series (
  id uuid primary key default gen_random_uuid(),
  sessao_id uuid not null references sessoes(id) on delete cascade,
  exercicio_id uuid references exercicios(id) on delete set null,
  exercicio_nome text,
  n int not null,
  kg numeric,
  reps int,
  feita boolean default true
);

-- CARDIO MANUAL (corrida, caminhada, bike...) ----------------------------
create table if not exists cardio (
  id uuid primary key default gen_random_uuid(),
  aluna_id uuid not null references profiles(id) on delete cascade,
  data date not null default current_date,
  tipo text not null,          -- corrida | caminhada | bike | eliptico | outro
  minutos int not null,
  km numeric,
  kcal int,
  created_at timestamptz default now()
);

-- PONTOS / EVOLUÇÃO / RECADOS -------------------------------------------
create table if not exists pontos_log (
  id uuid primary key default gen_random_uuid(),
  aluna_id uuid not null references profiles(id) on delete cascade,
  motivo text not null,     -- treino, semana, desafio, story, checkin, evolucao, indicacao, renovacao
  pontos int not null,
  ref text,                 -- id da sessão etc. (evita duplicar)
  created_at timestamptz default now(),
  unique (aluna_id, motivo, ref)
);

create table if not exists evolucao (
  id uuid primary key default gen_random_uuid(),
  aluna_id uuid not null references profiles(id) on delete cascade,
  data date not null default current_date,
  peso_kg numeric,
  cintura_cm numeric,
  quadril_cm numeric,
  foto_path text,           -- frente: storage evolucao/<aluna_id>/<data>-frente.jpg
  foto_lado text,
  foto_costas text,
  unique (aluna_id, data)
);

create table if not exists recados (
  id uuid primary key default gen_random_uuid(),
  texto text,
  midia_url text,
  publicado_em timestamptz default now(),
  ativo boolean default true
);

create table if not exists desafios (
  id uuid primary key default gen_random_uuid(),
  mes date not null unique,
  titulo text not null,
  meta_treinos int not null default 16,
  pontos_bonus int not null default 200
);

-- PONTOS: trigger que soma no perfil -----------------------------------
create or replace function fn_soma_pontos() returns trigger language plpgsql security definer as $$
begin
  update profiles set pontos = pontos + new.pontos where id = new.aluna_id;
  return new;
end $$;
drop trigger if exists trg_soma_pontos on pontos_log;
create trigger trg_soma_pontos after insert on pontos_log for each row execute function fn_soma_pontos();

-- Ao finalizar sessão: +50 pts (uma vez por sessão) + bônus semana (4 treinos na semana ISO)
create or replace function fn_sessao_finalizada() returns trigger language plpgsql security definer as $$
declare semana_count int; meta int;
begin
  if new.finalizada_em is not null and (old.finalizada_em is null) then
    insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'treino',50,new.id::text) on conflict do nothing;
    select coalesce(dias_semana,4) into meta from profiles where id=new.aluna_id;
    select count(*) into semana_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null
        and date_trunc('week',finalizada_em)=date_trunc('week',new.finalizada_em);
    if semana_count = meta then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'semana',100,to_char(new.finalizada_em,'IYYY-IW')) on conflict do nothing;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_sessao_finalizada on sessoes;
create trigger trg_sessao_finalizada after update on sessoes for each row execute function fn_sessao_finalizada();

-- VIEWS ÚTEIS ------------------------------------------------------------
create or replace view v_alunas_status as
select p.id, p.nome, p.whatsapp, p.ativa, p.pontos, p.dias_semana,
       max(s.finalizada_em) as ultimo_treino,
       coalesce(extract(day from now() - max(s.finalizada_em))::int, 999) as dias_sem_treinar,
       count(s.id) filter (where s.finalizada_em >= date_trunc('month',now())) as treinos_mes
from profiles p left join sessoes s on s.aluna_id=p.id and s.finalizada_em is not null
where p.role='aluna'
group by p.id;

-- RLS --------------------------------------------------------------------
alter table profiles enable row level security;
alter table planos enable row level security;
alter table treinos enable row level security;
alter table exercicios enable row level security;
alter table programas enable row level security;
alter table programa_treinos enable row level security;
alter table sessoes enable row level security;
alter table series enable row level security;
alter table pontos_log enable row level security;
alter table evolucao enable row level security;
alter table recados enable row level security;
alter table desafios enable row level security;

create or replace function is_admin() returns boolean language sql stable as $$
  select exists(select 1 from profiles where id=auth.uid() and role='admin')
$$;

-- cardio
alter table cardio enable row level security;
create policy "cardio: aluna" on cardio for all using (aluna_id=auth.uid() or is_admin()) with check (aluna_id=auth.uid() or is_admin());

-- profiles
create policy "perfil: ler o próprio ou admin" on profiles for select using (id=auth.uid() or is_admin());
create policy "perfil: editar o próprio" on profiles for update using (id=auth.uid() or is_admin()) with check (id=auth.uid() or is_admin());
create policy "perfil: admin insere" on profiles for insert with check (is_admin() or id=auth.uid());

-- planos/treinos/exercicios: aluna lê os seus; admin tudo
create policy "planos: aluna lê" on planos for select using (aluna_id=auth.uid() or is_admin());
create policy "planos: admin escreve" on planos for all using (is_admin()) with check (is_admin());
create policy "treinos: aluna lê" on treinos for select using (exists(select 1 from planos p where p.id=plano_id and (p.aluna_id=auth.uid() or is_admin())));
create policy "treinos: admin escreve" on treinos for all using (is_admin()) with check (is_admin());
create policy "exercicios: aluna lê" on exercicios for select using (exists(select 1 from treinos t join planos p on p.id=t.plano_id where t.id=treino_id and (p.aluna_id=auth.uid() or is_admin())));
create policy "exercicios: admin escreve" on exercicios for all using (is_admin()) with check (is_admin());

-- programas: todas leem; admin escreve
create policy "programas: todas leem" on programas for select using (auth.uid() is not null);
create policy "programas: admin" on programas for all using (is_admin()) with check (is_admin());
create policy "programa_treinos: todas leem" on programa_treinos for select using (auth.uid() is not null);
create policy "programa_treinos: admin" on programa_treinos for all using (is_admin()) with check (is_admin());

-- sessoes/series: aluna cria/lê/edita as suas; admin lê e responde
create policy "sessoes: aluna" on sessoes for all using (aluna_id=auth.uid() or is_admin()) with check (aluna_id=auth.uid() or is_admin());
create policy "series: aluna" on series for all using (exists(select 1 from sessoes s where s.id=sessao_id and (s.aluna_id=auth.uid() or is_admin()))) with check (exists(select 1 from sessoes s where s.id=sessao_id and (s.aluna_id=auth.uid() or is_admin())));

-- pontos: aluna lê os seus e pode registrar story/checkin; admin tudo
create policy "pontos: ler" on pontos_log for select using (aluna_id=auth.uid() or is_admin());
create policy "pontos: aluna registra story/checkin" on pontos_log for insert with check ((aluna_id=auth.uid() and motivo in ('story','checkin','evolucao')) or is_admin());

create policy "evolucao: aluna" on evolucao for all using (aluna_id=auth.uid() or is_admin()) with check (aluna_id=auth.uid() or is_admin());
create policy "recados: todas leem" on recados for select using (auth.uid() is not null);
create policy "recados: admin" on recados for all using (is_admin()) with check (is_admin());
create policy "desafios: todas leem" on desafios for select using (auth.uid() is not null);
create policy "desafios: admin" on desafios for all using (is_admin()) with check (is_admin());

-- STORAGE: bucket privado "evolucao" (criar no painel) com policy por pasta = aluna_id
insert into storage.buckets (id,name,public) values ('evolucao','evolucao',false) on conflict do nothing;
create policy "evolucao: dona" on storage.objects for all using (bucket_id='evolucao' and (split_part(name,'/',1)=auth.uid()::text or is_admin()));

-- SEED: programas extras
insert into programas (slug,titulo,subtitulo,capa_url,ordem) values
 ('corrida','Fortalecimento pra corrida','8 treinos · 25 min','icons/corrida_s.jpg',1),
 ('abdomen','Abdômen 10 min','6 treinos','icons/abdomen_s.jpg',2),
 ('mobilidade','Mobilidade','5 rotinas · 8 min','icons/mobilidade_s.jpg',3),
 ('casa','Treino em casa','4 treinos · sem aparelho','icons/casa_s.jpg',4)
on conflict (slug) do nothing;

insert into desafios (mes,titulo,meta_treinos,pontos_bonus) values (date_trunc('month',now())::date,'Desafio do mês',16,200) on conflict do nothing;

-- E-mail de uma aluna (admin) pra montar a mensagem de acesso
create or replace function email_de(uid uuid) returns text language sql security definer stable as $$
  select case when is_admin() then (select email from auth.users where id=uid) else null end
$$;

-- Depois de rodar tudo: tornar o Igor admin (troque o e-mail)
-- update profiles set role='admin' where id=(select id from auth.users where email='igorsousagomes17@gmail.com');
-- 1) Troca de senha obrigatória no 1º acesso
alter table profiles add column if not exists senha_trocada boolean not null default false;
update profiles set senha_trocada = true where role = 'admin';

-- 2) Aluna só edita os próprios dados pessoais: role, plano, ativa, pontos e código de indicação
--    só mudam pelo Igor (admin), pelo servidor (service role) ou pelos gatilhos de pontos.
create or replace function fn_protege_perfil() returns trigger language plpgsql security definer as $$
begin
  if auth.uid() is not null and not is_admin() and pg_trigger_depth() < 2 then
    new.role := old.role; new.plano := old.plano; new.ativa := old.ativa;
    new.pontos := old.pontos; new.cod_indicacao := old.cod_indicacao;
  end if;
  return new;
end $$;
drop trigger if exists trg_protege_perfil on profiles;
create trigger trg_protege_perfil before update on profiles for each row execute function fn_protege_perfil();
select count(*) filter (where senha_trocada) as ja_trocaram, count(*) as total from profiles;
-- Treino só vale pontos/metas se tiver pelo menos 1 exercício concluído.
create or replace function fn_sessao_finalizada() returns trigger language plpgsql security definer as $$
declare semana_count int; meta int;
begin
  if new.finalizada_em is not null and (old.finalizada_em is null) and coalesce(new.exercicios_feitos,0) > 0 then
    insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'treino',50,new.id::text) on conflict do nothing;
    select coalesce(dias_semana,4) into meta from profiles where id=new.aluna_id;
    select count(*) into semana_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null and coalesce(exercicios_feitos,0) > 0
        and date_trunc('week',finalizada_em)=date_trunc('week',new.finalizada_em);
    if semana_count = meta then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'semana',100,to_char(new.finalizada_em,'IYYY-IW')) on conflict do nothing;
    end if;
  end if;
  return new;
end $$;
select 'ok' as status;

-- Migração 004 (23/10): painel do Igor mostra o selo "Personalizado" na lista de alunas.
-- Só acrescenta a coluna plano no fim da view (não mexe em dado nenhum).
create or replace view v_alunas_status with (security_invoker = true) as
select p.id, p.nome, p.whatsapp, p.ativa, p.pontos, p.dias_semana,
       max(s.finalizada_em) as ultimo_treino,
       coalesce(extract(day from now() - max(s.finalizada_em))::int, 999) as dias_sem_treinar,
       count(s.id) filter (where s.finalizada_em >= date_trunc('month',now())) as treinos_mes,
       p.plano
from profiles p left join sessoes s on s.aluna_id=p.id and s.finalizada_em is not null
where p.role='aluna'
group by p.id;
select 'ok' as status;
-- Migração 005 (23/10): Assistente IA (tira-dúvidas) — guarda as conversas.
-- A aluna só lê as próprias mensagens; o Igor (admin) lê todas. Quem grava é a função do servidor.
create table if not exists assistente_msgs (
  id uuid primary key default gen_random_uuid(),
  aluna_id uuid not null references profiles(id) on delete cascade,
  papel text not null check (papel in ('user','assistant')),
  texto text not null,
  created_at timestamptz not null default now()
);
create index if not exists assistente_msgs_aluna_data on assistente_msgs (aluna_id, created_at desc);
alter table assistente_msgs enable row level security;
drop policy if exists "assistente: ler as próprias ou admin" on assistente_msgs;
create policy "assistente: ler as próprias ou admin" on assistente_msgs for select using (aluna_id = auth.uid() or is_admin());
select 'ok' as status;

-- ===== migracao-006-desafio-do-mes.sql (2026-10-24) =====
-- Migração 006 (rodada 24/10): os +200 pts do Desafio do mês entram de verdade.
-- O app mostrava "Batido! +200 pts", mas nenhum código dava os pontos. Agora o gatilho do fim do treino
-- dá o bônus uma vez por mês (ref = 'AAAA-MM'), contando os treinos no fuso de São Paulo.
-- Até rodar esta migração, o app só mostra "Batido! 🎉" (sem prometer pontos).
create or replace function fn_sessao_finalizada() returns trigger language plpgsql security definer as $$
declare semana_count int; meta int; mes_count int; d record; mes_ini date;
begin
  if new.finalizada_em is not null and (old.finalizada_em is null) and coalesce(new.exercicios_feitos,0) > 0 then
    insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'treino',50,new.id::text) on conflict do nothing;
    select coalesce(dias_semana,4) into meta from profiles where id=new.aluna_id;
    select count(*) into semana_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null and coalesce(exercicios_feitos,0) > 0
        and date_trunc('week',finalizada_em)=date_trunc('week',new.finalizada_em);
    if semana_count = meta then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'semana',100,to_char(new.finalizada_em,'IYYY-IW')) on conflict do nothing;
    end if;
    -- desafio do mês
    mes_ini := date_trunc('month', new.finalizada_em at time zone 'America/Sao_Paulo')::date;
    select * into d from desafios where mes = mes_ini;
    select count(*) into mes_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null and coalesce(exercicios_feitos,0) > 0
        and date_trunc('month', finalizada_em at time zone 'America/Sao_Paulo')::date = mes_ini;
    if mes_count >= coalesce(d.meta_treinos,16) then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'desafio',coalesce(d.pontos_bonus,200),to_char(mes_ini,'YYYY-MM')) on conflict do nothing;
    end if;
  end if;
  return new;
end $$;
select 'ok' as status;

-- ===== migracao-007-semana-no-fuso.sql =====
-- Migração 007 (rodada 25/10): bônus da semana (+100) no fuso de São Paulo.
-- Antes a semana era contada em horário de Londres: treino no domingo depois das 21h caía na semana seguinte
-- e os +100 não entravam (o app mostrava "Semana fechada 💪"). O mês já tinha sido corrigido na 006.
create or replace function fn_sessao_finalizada() returns trigger language plpgsql security definer as $$
declare semana_count int; meta int; mes_count int; d record; mes_ini date; sem_ini date;
begin
  if new.finalizada_em is not null and (old.finalizada_em is null) and coalesce(new.exercicios_feitos,0) > 0 then
    insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'treino',50,new.id::text) on conflict do nothing;
    select coalesce(dias_semana,4) into meta from profiles where id=new.aluna_id;
    sem_ini := date_trunc('week', new.finalizada_em at time zone 'America/Sao_Paulo')::date;
    select count(*) into semana_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null and coalesce(exercicios_feitos,0) > 0
        and date_trunc('week', finalizada_em at time zone 'America/Sao_Paulo')::date = sem_ini;
    if semana_count >= meta then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'semana',100,to_char(sem_ini,'IYYY-IW')) on conflict do nothing;
    end if;
    -- desafio do mês
    mes_ini := date_trunc('month', new.finalizada_em at time zone 'America/Sao_Paulo')::date;
    select * into d from desafios where mes = mes_ini;
    select count(*) into mes_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null and coalesce(exercicios_feitos,0) > 0
        and date_trunc('month', finalizada_em at time zone 'America/Sao_Paulo')::date = mes_ini;
    if mes_count >= coalesce(d.meta_treinos,16) then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'desafio',coalesce(d.pontos_bonus,200),to_char(mes_ini,'YYYY-MM')) on conflict do nothing;
    end if;
  end if;
  return new;
end $$;
select 'ok' as status;

-- ===== migracao-008-pontos-protegidos.sql =====
-- Migração 008 (rodada 26/10): a aluna não consegue se dar pontos pelo console do navegador.
-- Antes a regra só olhava o motivo ('story', 'checkin', 'evolucao'): dava pra inserir pontos = 5000, ou o mesmo
-- story várias vezes com ref vazio (ref nulo não bloqueia repetido). Agora ela só registra exatamente:
--   story    = 30 pts, 1 por dia (ref = o dia, até 7 dias pra trás: treino que subiu depois sem sinal)
--   evolucao = 80 pts, 1 por mês (ref = o mês atual ou o anterior)
-- Treino, semana e desafio continuam vindo só dos gatilhos do banco. O Igor (admin) segue podendo tudo.
drop policy if exists "pontos: aluna registra story/checkin" on pontos_log;
create policy "pontos: aluna registra story/checkin" on pontos_log for insert with check (
  is_admin() or (
    aluna_id = auth.uid() and ref is not null and (
      (motivo = 'story' and pontos = 30 and ref ~ '^\d{4}-\d{2}-\d{2}$'
        and ref::date between (now() at time zone 'America/Sao_Paulo')::date - 7 and (now() at time zone 'America/Sao_Paulo')::date + 1)
      or (motivo = 'evolucao' and pontos = 80 and ref ~ '^\d{4}-\d{2}$'
        and ref in (to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM'), to_char((now() at time zone 'America/Sao_Paulo') - interval '1 month', 'YYYY-MM')))
    )
  )
);
select 'ok' as status;

-- Migração 009 (25/10): "O time" (comunidade) no app.
-- Cada aluna pode sair do ranking (Perfil › Aparecer no time). Por padrão aparece.
-- Só aluna ATIVA (ou o Igor) recebe os dados. Devolve só primeiro nome + inicial do sobrenome;
-- nunca carga, peso, foto ou e-mail. Ranking conta DIAS com treino (3 treinos no mesmo dia = 1).
-- O feed só mostra títulos conhecidos (Treino A-Z, Cardio 20 min ou o nome do programa extra), nunca texto livre.
alter table profiles add column if not exists comunidade boolean not null default true;

create or replace function fn_comunidade() returns json
language sql stable security definer set search_path = public as $$
  with tz as (select (now() at time zone 'America/Sao_Paulo') as agora),
  ativas as (
    select id,
      coalesce(nullif(split_part(trim(coalesce(nome, '')), ' ', 1), ''), 'Aluna') ||
      case when split_part(trim(coalesce(nome, '')), ' ', 2) <> '' then ' ' || upper(left(split_part(trim(nome), ' ', 2), 1)) || '.' else '' end as nome
    from profiles where role = 'aluna' and ativa and comunidade
  ),
  feitas as (
    select s.aluna_id, s.finalizada_em, (s.finalizada_em at time zone 'America/Sao_Paulo')::date as dia,
      case when s.titulo ~ '^Treino [A-Z]$' or s.titulo = 'Cardio 20 min' then s.titulo
           else coalesce((select p.titulo from programas p where s.titulo = p.titulo or s.titulo like p.titulo || ' ·%' limit 1), 'um treino') end as titulo
    from sessoes s join ativas a on a.id = s.aluna_id
    where s.finalizada_em is not null and coalesce(s.exercicios_feitos, 0) > 0
  ),
  mes as (select f.* from feitas f, tz where f.dia >= date_trunc('month', tz.agora)::date),
  rk as (
    select a.id, a.nome, count(distinct m.dia) as n from mes m join ativas a on a.id = m.aluna_id group by a.id, a.nome
  ),
  rk2 as (select *, rank() over (order by n desc) as pos from rk)
  select case when exists (select 1 from profiles where id = auth.uid() and (ativa or role = 'admin')) then
    json_build_object(
      'hoje', (select count(distinct aluna_id) from feitas, tz where dia = tz.agora::date),
      'mes', (select count(*) from mes),
      'time', (select count(*) from ativas),
      'ativas_mes', (select count(*) from rk),
      'feed', coalesce((select json_agg(x) from (
          select a.nome, f.titulo, f.finalizada_em from feitas f join ativas a on a.id = f.aluna_id, tz
          where f.dia = tz.agora::date order by f.finalizada_em desc limit 30) x), '[]'::json),
      'ranking', coalesce((select json_agg(x) from (
          select nome, n, (id = auth.uid()) as eu from rk2 order by n desc, nome limit 10) x), '[]'::json),
      'minha', (select json_build_object('pos', pos, 'n', n) from rk2 where id = auth.uid())
    ) else null end
$$;
revoke all on function fn_comunidade() from public, anon;
grant execute on function fn_comunidade() to authenticated;
select 'ok' as status;

-- Migração 010 (25/10): segurança do cadastro.
-- Antes, qualquer conta logada podia inserir o próprio perfil com role='admin' (a regra aceitava id=auth.uid()).
-- Os perfis são criados só pelo servidor (funções criar-aluna e kiwify-webhook, com a chave de serviço),
-- então só o Igor (admin) precisa inserir pelo app.
drop policy if exists "perfil: admin insere" on profiles;
create policy "perfil: admin insere" on profiles for insert with check (is_admin());
select 'ok' as status;

-- ===== migracao-011-so-treino-completo-pontua.sql =====
-- Migração 011 (decisão do Igor, 26/10): só treino COMPLETO pontua.
-- +50 do treino, contagem da semana (+100) e do desafio do mês só valem quando a aluna fez todos os exercícios
-- obrigatórios (o HIIT/cardio "opcional" não precisa). O app manda exercicios_feitos = exercícios completos e
-- exercicios_total = exercícios obrigatórios. Treinos finalizados antes de 26/10/2026 seguem a regra antiga
-- (1 exercício com série já contava), pra ninguém perder o que já tinha na semana/mês.
-- Substitui a função da migração 007 (mantém o fuso de São Paulo).
create or replace function fn_treino_completo(feitos int, total int, quando timestamptz) returns boolean language sql immutable as $$
  select case when quando < '2026-10-26 00:00:00-03' then coalesce(feitos,0) > 0
              else coalesce(total,0) = 0 or coalesce(feitos,0) >= total end
$$;
create or replace function fn_sessao_finalizada() returns trigger language plpgsql security definer as $$
declare semana_count int; meta int; mes_count int; d record; mes_ini date; sem_ini date;
begin
  if new.finalizada_em is not null and (old.finalizada_em is null) and fn_treino_completo(new.exercicios_feitos, new.exercicios_total, new.finalizada_em) then
    insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'treino',50,new.id::text) on conflict do nothing;
    select coalesce(dias_semana,4) into meta from profiles where id=new.aluna_id;
    sem_ini := date_trunc('week', new.finalizada_em at time zone 'America/Sao_Paulo')::date;
    select count(*) into semana_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null and fn_treino_completo(exercicios_feitos, exercicios_total, finalizada_em)
        and date_trunc('week', finalizada_em at time zone 'America/Sao_Paulo')::date = sem_ini;
    if semana_count >= meta then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'semana',100,to_char(sem_ini,'IYYY-IW')) on conflict do nothing;
    end if;
    mes_ini := date_trunc('month', new.finalizada_em at time zone 'America/Sao_Paulo')::date;
    select * into d from desafios where mes = mes_ini;
    select count(*) into mes_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null and fn_treino_completo(exercicios_feitos, exercicios_total, finalizada_em)
        and date_trunc('month', finalizada_em at time zone 'America/Sao_Paulo')::date = mes_ini;
    if mes_count >= coalesce(d.meta_treinos,16) then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'desafio',coalesce(d.pontos_bonus,200),to_char(mes_ini,'YYYY-MM')) on conflict do nothing;
    end if;
  end if;
  return new;
end $$;
select 'ok' as status;

-- Migração 011 (26/10): avisos no celular com o app fechado (Web Push).
-- 1º uso: "Terminou o treino?" quando o treino fica aberto 1h30 sem finalizar.
-- Nada de chave pra copiar: a função "push" gera as chaves e guarda em config_privada (sem acesso pelo app).
create extension if not exists pg_net;
create extension if not exists pg_cron;

create table if not exists config_privada (chave text primary key, valor text not null);
alter table config_privada enable row level security; -- sem políticas: só a função (chave de serviço) lê
insert into config_privada (chave, valor) values ('cron', replace(gen_random_uuid()::text, '-', '')) on conflict (chave) do nothing;

create table if not exists push_inscricoes (
  endpoint text primary key,
  aluna_id uuid not null references profiles(id) on delete cascade,
  p256dh text not null, auth text not null,
  atualizado_em timestamptz default now()
);
alter table push_inscricoes enable row level security;
drop policy if exists "push: a aluna vê e apaga as suas" on push_inscricoes;
create policy "push: a aluna vê e apaga as suas" on push_inscricoes for select using (aluna_id = auth.uid() or is_admin());
drop policy if exists "push: apagar as suas" on push_inscricoes;
create policy "push: apagar as suas" on push_inscricoes for delete using (aluna_id = auth.uid());

alter table sessoes add column if not exists lembrete_aberto_em timestamptz;

-- A cada 10 min o banco chama a função push (que confere o segredo do cabeçalho)
select cron.unschedule('lembretes-push') where exists (select 1 from cron.job where jobname = 'lembretes-push');
select cron.schedule('lembretes-push', '*/10 * * * *', $$
  select net.http_post(
    url := 'https://wwajmwrtobowmheadssv.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron', (select valor from config_privada where chave = 'cron')),
    body := '{"acao":"cron"}'::jsonb)
$$);
select 'ok' as status;

-- 021 · Biblioteca de exercícios: foto ou vídeo enviado direto pelo Igor (além do link do YouTube)
-- Bucket público (as alunas só leem pelo link do exercício); só o admin envia, troca ou apaga.
insert into storage.buckets (id, name, public, file_size_limit)
values ('exercicios-midia', 'exercicios-midia', true, 52428800)
on conflict (id) do update set public = true, file_size_limit = 52428800;
drop policy if exists "midia exercicios: admin envia" on storage.objects;
create policy "midia exercicios: admin envia" on storage.objects for insert with check (bucket_id = 'exercicios-midia' and is_admin());
drop policy if exists "midia exercicios: admin troca" on storage.objects;
create policy "midia exercicios: admin troca" on storage.objects for update using (bucket_id = 'exercicios-midia' and is_admin());
drop policy if exists "midia exercicios: admin apaga" on storage.objects;
create policy "midia exercicios: admin apaga" on storage.objects for delete using (bucket_id = 'exercicios-midia' and is_admin());


-- ============ Migração 029 (28/11, aprovada pelo Igor): treino com menos de 10 min não pontua nem conta; ranking só com dia que pontua.
-- Depende das migrações 022 e 027 (rodar antes). Mesmo texto de supabase/migracao-029-ranking-so-treino-que-conta.sql.
-- Migração 029 (28/11/2026, APROVADA pelo Igor: "sim"). Rodar inteiro no SQL Editor do Supabase. Pode rodar de novo.
-- Regra nova: treino de musculação (2+ exercícios) com MENOS DE 10 MIN não pontua e não conta na meta da semana,
-- no desafio do mês nem no ranking — mesmo que todas as séries tenham sido marcadas (antes 27 s "completo" = +50 e ranking).
-- Ranking do mês: só conta o dia com treino que pontua (completo com 10+ min, ou pela metade com 10+ min).
-- Presencial com o Igor (1 h), cardio/spinning/corrida (1 "exercício", regras próprias) não mudam.
-- Funciona tanto se a migração 028 (1 treino pontua por dia) já rodou quanto se não rodou: mantém a que estiver valendo.
-- Depende da 027 (ranking). Só vale daqui pra frente pros pontos; contagens do mês passam a ignorar treino curto.
begin;

create or replace function fn_treino_vale(feitos int, total int, quando timestamptz, dur_s int) returns boolean language sql immutable as $$
  select fn_treino_completo(feitos, total, quando) and not (coalesce(total, 0) > 1 and coalesce(dur_s, 600) < 600)
$$;

create or replace function fn_pontos_treino(feitos int, total int, dur_s int) returns int language sql immutable as $$
  select case when coalesce(total,0) > 1 and coalesce(dur_s,600) < 600 then 0
              when coalesce(total,0) = 0 or coalesce(feitos,0) >= total then 50
              when coalesce(feitos,0) <= 0 or coalesce(dur_s,0) < 600 then 0
              else greatest(10, (round(50.0 * feitos / total / 5) * 5)::int) end
$$;

-- Gatilho dos pontos: se a 028 já está valendo (tem "ja_pontuou"), usa a versão dela; senão a da 022. As duas com a regra dos 10 min.
do $do$
begin
  if exists (select 1 from pg_proc where proname = 'fn_sessao_finalizada' and prosrc like '%ja_pontuou%') then
    execute $x$
create or replace function fn_sessao_finalizada() returns trigger language plpgsql security definer as $f$
declare semana_count int; meta int; mes_count int; d record; mes_ini date; sem_ini date; pts int; dia date; ja_pontuou boolean;
begin
  if new.finalizada_em is not null and (old.finalizada_em is null) then
    if fn_treino_vale(new.exercicios_feitos, new.exercicios_total, new.finalizada_em, new.duracao_s) then pts := 50;
    else pts := fn_pontos_treino(new.exercicios_feitos, new.exercicios_total, new.duracao_s); end if;
    dia := (new.finalizada_em at time zone 'America/Sao_Paulo')::date;
    select exists (
      select 1 from pontos_log pl join sessoes s on s.id::text = pl.ref
       where pl.aluna_id = new.aluna_id and pl.motivo = 'treino' and s.id <> new.id
         and (s.finalizada_em at time zone 'America/Sao_Paulo')::date = dia
    ) into ja_pontuou;
    if pts > 0 and not ja_pontuou then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'treino',pts,new.id::text) on conflict do nothing;
    end if;
  end if;
  if new.finalizada_em is not null and (old.finalizada_em is null) and fn_treino_vale(new.exercicios_feitos, new.exercicios_total, new.finalizada_em, new.duracao_s) then
    select coalesce(dias_semana,4) into meta from profiles where id=new.aluna_id;
    sem_ini := date_trunc('week', new.finalizada_em at time zone 'America/Sao_Paulo')::date;
    select count(distinct (finalizada_em at time zone 'America/Sao_Paulo')::date) into semana_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null and fn_treino_vale(exercicios_feitos, exercicios_total, finalizada_em, duracao_s)
        and date_trunc('week', finalizada_em at time zone 'America/Sao_Paulo')::date = sem_ini;
    if semana_count >= meta then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'semana',100,to_char(sem_ini,'IYYY-IW')) on conflict do nothing;
    end if;
    mes_ini := date_trunc('month', new.finalizada_em at time zone 'America/Sao_Paulo')::date;
    select * into d from desafios where mes = mes_ini;
    select count(distinct (finalizada_em at time zone 'America/Sao_Paulo')::date) into mes_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null and fn_treino_vale(exercicios_feitos, exercicios_total, finalizada_em, duracao_s)
        and date_trunc('month', finalizada_em at time zone 'America/Sao_Paulo')::date = mes_ini;
    if mes_count >= coalesce(d.meta_treinos,16) then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'desafio',coalesce(d.pontos_bonus,200),to_char(mes_ini,'YYYY-MM')) on conflict do nothing;
    end if;
  end if;
  return new;
end $f$;
    $x$;
  else
    execute $x$
create or replace function fn_sessao_finalizada() returns trigger language plpgsql security definer as $f$
declare semana_count int; meta int; mes_count int; d record; mes_ini date; sem_ini date; pts int;
begin
  if new.finalizada_em is not null and (old.finalizada_em is null) then
    if fn_treino_vale(new.exercicios_feitos, new.exercicios_total, new.finalizada_em, new.duracao_s) then pts := 50;
    else pts := fn_pontos_treino(new.exercicios_feitos, new.exercicios_total, new.duracao_s); end if;
    if pts > 0 then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'treino',pts,new.id::text) on conflict do nothing;
    end if;
  end if;
  if new.finalizada_em is not null and (old.finalizada_em is null) and fn_treino_vale(new.exercicios_feitos, new.exercicios_total, new.finalizada_em, new.duracao_s) then
    select coalesce(dias_semana,4) into meta from profiles where id=new.aluna_id;
    sem_ini := date_trunc('week', new.finalizada_em at time zone 'America/Sao_Paulo')::date;
    select count(*) into semana_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null and fn_treino_vale(exercicios_feitos, exercicios_total, finalizada_em, duracao_s)
        and date_trunc('week', finalizada_em at time zone 'America/Sao_Paulo')::date = sem_ini;
    if semana_count >= meta then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'semana',100,to_char(sem_ini,'IYYY-IW')) on conflict do nothing;
    end if;
    mes_ini := date_trunc('month', new.finalizada_em at time zone 'America/Sao_Paulo')::date;
    select * into d from desafios where mes = mes_ini;
    select count(*) into mes_count from sessoes
      where aluna_id=new.aluna_id and finalizada_em is not null and fn_treino_vale(exercicios_feitos, exercicios_total, finalizada_em, duracao_s)
        and date_trunc('month', finalizada_em at time zone 'America/Sao_Paulo')::date = mes_ini;
    if mes_count >= coalesce(d.meta_treinos,16) then
      insert into pontos_log(aluna_id,motivo,pontos,ref) values (new.aluna_id,'desafio',coalesce(d.pontos_bonus,200),to_char(mes_ini,'YYYY-MM')) on conflict do nothing;
    end if;
  end if;
  return new;
end $f$;
    $x$;
  end if;
end $do$;

create or replace function fn_ranking_mes(p_mes date) returns table (aluna_id uuid, nome text, n bigint, chegou timestamptz, pos bigint)
language sql stable security definer set search_path = public as $$
  with ativas as (
    select id,
      coalesce(nullif(split_part(trim(coalesce(nome, '')), ' ', 1), ''), 'Aluna') ||
      case when split_part(trim(coalesce(nome, '')), ' ', 2) <> '' then ' ' || upper(left(split_part(trim(nome), ' ', 2), 1)) || '.' else '' end as nome
    from profiles where role = 'aluna' and ativa and comunidade
  ),
  dias as (
    select s.aluna_id, (s.finalizada_em at time zone 'America/Sao_Paulo')::date as dia, min(s.finalizada_em) as primeiro
    from sessoes s join ativas a on a.id = s.aluna_id
    where s.finalizada_em is not null and coalesce(s.exercicios_feitos, 0) > 0
      and (fn_treino_vale(s.exercicios_feitos, s.exercicios_total, s.finalizada_em, s.duracao_s) or coalesce(s.duracao_s, 0) >= 600)
      and (s.finalizada_em at time zone 'America/Sao_Paulo')::date >= date_trunc('month', p_mes)::date
      and (s.finalizada_em at time zone 'America/Sao_Paulo')::date < (date_trunc('month', p_mes) + interval '1 month')::date
    group by 1, 2
  ),
  rk as (select d.aluna_id, count(*) as n, max(d.primeiro) as chegou from dias d group by d.aluna_id)
  select rk.aluna_id, a.nome, rk.n, rk.chegou, row_number() over (order by rk.n desc, rk.chegou asc, a.nome) as pos
  from rk join ativas a on a.id = rk.aluna_id
$$;
revoke all on function fn_ranking_mes(date) from public, anon, authenticated;
commit;
select 'ok' as status;

-- ===== migracao-044-natal-sem-sinal.sql (12/12) =====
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

-- Migração 046 (Igor, 21/12): controle de aulas dos alunos presenciais no painel (aba "Presencial").
-- Só tabelas novas: não encosta em treinos, pontos nem perfis das alunas. Só o Igor (is_admin) lê e escreve. Pode rodar mais de uma vez.
-- Contagem: dada = 1 · desmarcou em cima da hora = 1 (cobra inteira) · avisou antes = 0,5 · o Igor desmarcou (feriado etc.) = 0
create table if not exists presencial_alunos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 1 and 80),
  whatsapp text,
  tipo text not null default 'mensal' check (tipo in ('mensal','por_aula')), -- por_aula: cobra as aulas do mês no mês seguinte
  aulas_mes int check (aulas_mes between 1 and 60),
  valor numeric(9,2) check (valor >= 0), -- mensalidade, ou valor de cada aula quando tipo = por_aula
  inicio date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create table if not exists presencial_horarios (
  aluno_id uuid not null references presencial_alunos(id) on delete cascade,
  dow int not null check (dow between 0 and 6), -- 0 = domingo
  hora time not null,
  primary key (aluno_id, dow, hora)
);
create table if not exists presencial_aulas (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references presencial_alunos(id) on delete restrict,
  dia date not null,
  hora time not null,
  status text not null default 'marcada' check (status in ('marcada','dada','desmarcou','avisou','igor','cancelada')),
  encaixe_de uuid references presencial_aulas(id), -- aula desmarcada que abriu a vaga
  treino text check (length(treino) <= 2000),
  agenda_ok boolean not null default false, -- já está igual na agenda do Google?
  atualizado_em timestamptz not null default clock_timestamp(),
  unique (aluno_id, dia, hora)
);
create index if not exists presencial_aulas_dia on presencial_aulas (dia);
create index if not exists presencial_aulas_agenda on presencial_aulas (dia) where not agenda_ok;
create table if not exists presencial_pagamentos (
  aluno_id uuid not null references presencial_alunos(id) on delete restrict,
  mes date not null check (extract(day from mes) = 1),
  valor numeric(9,2) not null,
  pago_em date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  primary key (aluno_id, mes)
);

do $$ declare t text; begin
  foreach t in array array['presencial_alunos','presencial_horarios','presencial_aulas','presencial_pagamentos'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('drop policy if exists "presencial: só o Igor" on %I', t);
    execute format('create policy "presencial: só o Igor" on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

-- Mudou algo que aparece na agenda (saiu, voltou ou trocou de horário): marca pra sincronizar de novo
create or replace function fn_presencial_toca() returns trigger language plpgsql set search_path = public as $$
begin
  if (new.status in ('marcada','dada')) is distinct from (old.status in ('marcada','dada')) or new.dia <> old.dia or new.hora <> old.hora then new.agenda_ok := false; end if;
  if new.agenda_ok = old.agenda_ok or not new.agenda_ok then new.atualizado_em := clock_timestamp(); end if;
  return new;
end $$;
drop trigger if exists presencial_toca on presencial_aulas;
create trigger presencial_toca before update on presencial_aulas for each row execute function fn_presencial_toca();

-- Cria as aulas das próximas 5 semanas a partir dos horários fixos. Nunca mexe em aula já marcada como dada/desmarcada.
create or replace function fn_presencial_gerar() returns int language plpgsql set search_path = public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; n int;
begin
  insert into presencial_aulas (aluno_id, dia, hora)
  select a.id, d::date, h.hora from presencial_alunos a join presencial_horarios h on h.aluno_id = a.id
    join generate_series(hoje, hoje + 35, interval '1 day') d on extract(dow from d)::int = h.dow
  where a.ativo and d::date >= a.inicio
  on conflict (aluno_id, dia, hora) do update set status = 'marcada', encaixe_de = null where presencial_aulas.status = 'cancelada';
  get diagnostics n = row_count; return n;
end $$;

-- Salva o aluno e os horários de uma vez. Horário que saiu: só as aulas futuras ainda não marcadas são canceladas (o histórico fica).
create or replace function fn_presencial_salvar(p jsonb) returns uuid language plpgsql set search_path = public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; i uuid := nullif(p->>'id','')::uuid;
begin
  if not is_admin() then raise exception 'sem permissão'; end if;
  if i is null then
    insert into presencial_alunos (nome) values (trim(p->>'nome')) returning id into i;
  end if;
  update presencial_alunos set nome = trim(p->>'nome'), whatsapp = nullif(p->>'whatsapp',''), tipo = coalesce(p->>'tipo','mensal'),
    aulas_mes = nullif(p->>'aulas_mes','')::int, valor = nullif(p->>'valor','')::numeric, inicio = coalesce(nullif(p->>'inicio','')::date, inicio),
    ativo = coalesce((p->>'ativo')::boolean, true) where id = i;
  if not found then raise exception 'aluno não encontrado'; end if;
  delete from presencial_horarios where aluno_id = i;
  insert into presencial_horarios (aluno_id, dow, hora) select distinct i, (x->>'dow')::int, (x->>'hora')::time from jsonb_array_elements(coalesce(p->'horarios','[]')) x;
  update presencial_aulas a set status = 'cancelada' from presencial_alunos al
    where al.id = i and a.aluno_id = i and a.dia >= hoje and a.status = 'marcada'
      and (not al.ativo or (a.encaixe_de is null and (a.dia < al.inicio or not exists (select 1 from presencial_horarios h where h.aluno_id = i and h.dow = extract(dow from a.dia)::int and h.hora = a.hora))));
  update presencial_aulas set agenda_ok = false where aluno_id = i and dia >= hoje and status = 'marcada'; -- nome pode ter mudado
  perform fn_presencial_gerar();
  return i;
end $$;

-- Encaixa um aluno na vaga que abriu (mesmo dia e hora da aula desmarcada)
create or replace function fn_presencial_encaixar(p_vaga uuid, p_aluno uuid) returns uuid language plpgsql set search_path = public as $$
declare v presencial_aulas; r uuid;
begin
  if not is_admin() then raise exception 'sem permissão'; end if;
  select * into v from presencial_aulas where id = p_vaga for update;
  if not found or v.status not in ('desmarcou','avisou','igor') then raise exception 'essa vaga não está mais aberta'; end if;
  if v.aluno_id = p_aluno then raise exception 'foi esse aluno que desmarcou'; end if;
  if exists (select 1 from presencial_aulas where encaixe_de = p_vaga and status in ('marcada','dada')) then raise exception 'essa vaga já foi preenchida'; end if;
  insert into presencial_aulas (aluno_id, dia, hora, encaixe_de) values (p_aluno, v.dia, v.hora, p_vaga)
  on conflict (aluno_id, dia, hora) do update set status = 'marcada', encaixe_de = excluded.encaixe_de where presencial_aulas.status = 'cancelada'
  returning id into r;
  if r is null then raise exception 'esse aluno já tem aula nesse horário'; end if;
  return r;
end $$;
revoke all on function fn_presencial_gerar(), fn_presencial_salvar(jsonb), fn_presencial_encaixar(uuid, uuid) from public, anon;
grant execute on function fn_presencial_gerar(), fn_presencial_salvar(jsonb), fn_presencial_encaixar(uuid, uuid) to authenticated;
notify pgrst, 'reload schema';

-- Migração 047 (Igor, 21/12): presencial cobra por pacote, não por mês. Pacote de 12, 8 ou 4 aulas pago antes de começar
-- (cobra de novo quando acaba), ou por aula, pago depois ("fez tantas aulas, cobro aquelas"). Só acrescenta; pode rodar mais de uma vez.
-- Saldo = aulas pagas − aulas contadas. Pacote: saldo zerou, hora de cobrar. Por aula: saldo negativo = quanto falta pagar.
-- Em presencial_alunos, tipo 'mensal' = pacote e aulas_mes = aulas do pacote. presencial_pagamentos (046) deixou de ser usada.
create table if not exists presencial_recebimentos (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references presencial_alunos(id) on delete restrict,
  aulas numeric(5,1) not null check (aulas <> 0), -- negativo só em acerto de saldo
  valor numeric(9,2) not null default 0 check (valor >= 0),
  acerto boolean not null default false, -- acerto de saldo: não é dinheiro que entrou
  pago_em date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  criado_em timestamptz not null default now(),
  check (acerto or aulas > 0), check (not acerto or valor = 0)
);
create index if not exists presencial_recebimentos_aluno on presencial_recebimentos (aluno_id);
create index if not exists presencial_recebimentos_dia on presencial_recebimentos (pago_em);
alter table presencial_recebimentos enable row level security;
revoke all on presencial_recebimentos from anon;
grant select, insert, update, delete on presencial_recebimentos to authenticated;
drop policy if exists "presencial: só o Igor" on presencial_recebimentos;
create policy "presencial: só o Igor" on presencial_recebimentos for all to authenticated using (is_admin()) with check (is_admin());

create or replace function fn_presencial_saldos() returns table (aluno_id uuid, pagas numeric, feitas numeric)
language sql stable set search_path = public as $$
  select a.id, coalesce((select sum(r.aulas) from presencial_recebimentos r where r.aluno_id = a.id), 0),
    coalesce((select sum(case x.status when 'dada' then 1 when 'desmarcou' then 1 when 'avisou' then 0.5 else 0 end) from presencial_aulas x where x.aluno_id = a.id), 0)
  from presencial_alunos a;
$$;
revoke all on function fn_presencial_saldos() from public, anon;
grant execute on function fn_presencial_saldos() to authenticated;
notify pgrst, 'reload schema';
