-- Migração 052 (crítico 27/12/2026, aprovado pelo Igor): meta do mês em degraus.
-- Na metade da meta do mês (8 de 16) a aluna já ganha +100 ("meio caminho"). O bônus cheio de 16 continua igual (+200).
-- Só soma: ninguém perde nada. Vale para os meses em que desafios.meio_bonus > 0 (janeiro/2027 já entra ligado).
-- O app só mostra o degrau quando esta coluna existe e é maior que 0, então sem rodar esta migração nada muda pra aluna.
-- Rodar inteiro no SQL Editor. Pode rodar de novo sem problema.

begin;

alter table desafios add column if not exists meio_bonus int not null default 0;

-- Janeiro/2027: desafio do mês com o degrau ligado (cria a linha se ainda não existir)
insert into desafios (mes, titulo, meta_treinos, pontos_bonus, meio_bonus)
values ('2027-01-01', 'Desafio do mês', 16, 200, 100)
on conflict (mes) do update set meio_bonus = excluded.meio_bonus;

-- Paga o "meio caminho" quando o treino que conta é finalizado. Trigger separado: não mexe no fn_sessao_finalizada.
create or replace function fn_desafio_meio() returns trigger
language plpgsql security definer set search_path = public as $$
declare d record; mes_ini date; n int;
begin
  if new.finalizada_em is null or old.finalizada_em is not null then return new; end if;
  if not fn_treino_vale(new.exercicios_feitos, new.exercicios_total, new.finalizada_em, new.duracao_s) then return new; end if;
  mes_ini := date_trunc('month', new.finalizada_em at time zone 'America/Sao_Paulo')::date;
  select * into d from desafios where mes = mes_ini;
  if d is null or coalesce(d.meio_bonus, 0) <= 0 then return new; end if;
  select count(distinct (finalizada_em at time zone 'America/Sao_Paulo')::date) into n from sessoes
    where aluna_id = new.aluna_id and finalizada_em is not null
      and fn_treino_vale(exercicios_feitos, exercicios_total, finalizada_em, duracao_s)
      and date_trunc('month', finalizada_em at time zone 'America/Sao_Paulo')::date = mes_ini;
  if n >= ceil(coalesce(d.meta_treinos, 16) / 2.0) then
    insert into pontos_log (aluna_id, motivo, pontos, ref)
    values (new.aluna_id, 'desafio_meio', d.meio_bonus, to_char(mes_ini, 'YYYY-MM'))
    on conflict (aluna_id, motivo, ref) do nothing;
  end if;
  return new;
end $$;

drop trigger if exists trg_desafio_meio on sessoes;
create trigger trg_desafio_meio after update of finalizada_em on sessoes
  for each row execute function fn_desafio_meio();

commit;

-- Conferência: tem que mostrar janeiro com meio_bonus = 100
select mes, meta_treinos, pontos_bonus, meio_bonus from desafios where mes >= '2026-12-01' order by mes;
