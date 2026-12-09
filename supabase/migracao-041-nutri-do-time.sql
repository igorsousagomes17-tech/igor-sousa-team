-- Migração 041 (rodada em 10/12/2026; escrita em 09/12/2026, Igor autorizou subir a Nutri do Time). Pode rodar mais de uma vez.
-- Plano alimentar da nutri parceira (Laura Guimarães, CRN-1 28900) por faixa de calorias. O cardápio fica no app (js/nutri.js)
-- e é trocado a cada 3 meses; aqui só fica qual faixa o Igor liberou pra cada aluna.
--   nutri_kcal: null = ainda não liberado · 0 = plano individual com a Laura · 1300 / 1500 / 1700 = faixa do cardápio
-- A aluna não pode escolher a própria faixa: entra na lista de campos que só o Igor/servidor mudam (igual a 033, mais as 2 colunas novas).
begin;

alter table profiles add column if not exists nutri_kcal smallint check (nutri_kcal in (0, 1300, 1500, 1700));
alter table profiles add column if not exists nutri_em timestamptz;

create or replace function public.fn_protege_perfil() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
begin
  if auth.uid() is not null and not is_admin() and pg_trigger_depth() < 2 then
    new.role := old.role; new.plano := old.plano; new.ativa := old.ativa;
    new.pontos := old.pontos; new.cod_indicacao := old.cod_indicacao;
    new.indicada_por := old.indicada_por; new.aguardando := old.aguardando;
    new.planilha_auto := old.planilha_auto;
    new.nutri_kcal := old.nutri_kcal; new.nutri_em := old.nutri_em;
  end if;
  return new;
end $function$;

commit;

select column_name, data_type from information_schema.columns where table_name = 'profiles' and column_name in ('nutri_kcal', 'nutri_em');
