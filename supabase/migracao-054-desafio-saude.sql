-- 054 (31/12/2026): desafio grátis com cuidado de saúde marcado só treina depois do ok do Igor.
-- Só o Igor muda desafio_ok_em (o gatilho segura se vier da própria pessoa). Seguro rodar mais de uma vez.
alter table profiles add column if not exists desafio_ok_em timestamptz;
create or replace function fn_protege_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() and pg_trigger_depth() < 2 then
    new.role := old.role; new.plano := old.plano; new.ativa := old.ativa;
    new.pontos := old.pontos; new.cod_indicacao := old.cod_indicacao;
    new.indicada_por := old.indicada_por; new.aguardando := old.aguardando;
    new.planilha_auto := old.planilha_auto;
    new.nutri_kcal := old.nutri_kcal; new.nutri_em := old.nutri_em;
    new.desafio_ok_em := old.desafio_ok_em;
  end if;
  return new;
end $$;
notify pgrst, 'reload schema';
