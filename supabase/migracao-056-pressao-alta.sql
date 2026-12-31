-- 056 (31/12/2026): pressão alta sem controle também trava o desafio e avisa o Igor (pergunta separada da lesão).
create or replace function fn_saude_trava(p_saude text[], p_gest text) returns boolean
language sql immutable as $$
  select coalesce(array_to_string(p_saude, '|') ~* 'dor no peito|desmai|press[aã]o alta sem controle', false) or coalesce(p_gest, 'nao') not in ('nao', '');
$$;
