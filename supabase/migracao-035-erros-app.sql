-- Migração 035: registro de erros do app (30/11/2026)
-- Todo erro que acontece no celular da aluna (tela que quebra, botão que falha) fica guardado aqui, pra o Igor
-- ver no painel antes de a aluna reclamar. Guarda só a mensagem técnica, a tela e o aparelho: nada de treino ou saúde.
create table if not exists erros_app (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  aluna_id uuid references profiles(id) on delete set null default auth.uid(),
  msg text not null check (length(msg) <= 500),
  onde text check (length(onde) <= 300),   -- arquivo:linha
  tela text check (length(tela) <= 40),
  versao text check (length(versao) <= 20), -- versão do app (isteam-vN)
  aparelho text check (length(aparelho) <= 200)
);
create index if not exists erros_app_quando on erros_app (criado_em desc);
alter table erros_app enable row level security;
drop policy if exists "erros: logada registra" on erros_app;
create policy "erros: logada registra" on erros_app for insert to authenticated with check (aluna_id = auth.uid());
drop policy if exists "erros: admin lê" on erros_app;
create policy "erros: admin lê" on erros_app for select to authenticated using (public.is_admin());
drop policy if exists "erros: admin apaga" on erros_app;
create policy "erros: admin apaga" on erros_app for delete to authenticated using (public.is_admin());
select 'ok' as status;
