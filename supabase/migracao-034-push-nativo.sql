-- Migração 034: avisos no app das lojas (29/11/2026)
-- O app de iPhone e de Android recebe aviso pela Apple (APNs) e pelo Google (FCM). Cada celular guarda aqui o seu
-- "endereço" de aviso; a função "push" manda pra esses endereços junto com os do navegador (push_inscricoes).
create table if not exists push_nativo (
  token text primary key,
  aluna_id uuid not null references profiles(id) on delete cascade,
  plataforma text not null check (plataforma in ('ios', 'android')),
  atualizado_em timestamptz not null default now()
);
create index if not exists push_nativo_aluna on push_nativo (aluna_id);
alter table push_nativo enable row level security; -- sem política: só a função push (service role) lê e grava
select 'ok' as status;
