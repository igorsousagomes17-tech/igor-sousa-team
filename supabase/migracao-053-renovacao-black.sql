-- 053 (31/12/2026): aviso de renovação pra quem veio da Black Friday (compra única, ninguém cobra de novo).
-- 5 dias antes do fim do acesso a aluna recebe 1 aviso no celular e vê um card no Início:
-- "Renovar o trimestral por R$ 239,90" (link da Kiwify) ou "Chamar o Igor no WhatsApp".
-- Mensal e trimestral recorrentes não recebem: a Kiwify já cobra sozinha.

-- A aluna lê só o fim do acesso dela (assinaturas é só do admin)
create or replace function fn_minha_renovacao() returns table (plano text, vence date)
language sql stable security definer set search_path = public as $$
  select a.plano, a.vence from assinaturas a
  where a.aluna_id = auth.uid() and a.plano = 'black' and a.status = 'ativa' and a.vence is not null;
$$;
revoke all on function fn_minha_renovacao() from public, anon;
grant execute on function fn_minha_renovacao() to authenticated;

-- Põe na fila dos avisos (a função "avisos" manda a cada 5 min; nunca das 22h às 7h).
-- A chave tem a data do fim: 1 aviso só por período, mesmo rodando todo dia.
create or replace function fn_fila_renovacao() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into avisos_fila (chave, aluna_id, titulo, corpo, url, em)
  select 'renova:' || a.aluna_id || ':' || a.vence, a.aluna_id,
         'Seu acesso tá acabando ⏳',
         split_part(p.nome, ' ', 1) || ', seu plano vai até ' || to_char(a.vence, 'DD/MM') || '. Renova o trimestral por R$ 239,90 ou chama o Igor no WhatsApp.',
         './#home', fn_hora_boa(now())
  from assinaturas a join profiles p on p.id = a.aluna_id
  where a.plano = 'black' and a.status = 'ativa' and p.ativa and p.role = 'aluna'
    and a.vence between (now() at time zone 'America/Sao_Paulo')::date and (now() at time zone 'America/Sao_Paulo')::date + 5
  on conflict (chave) do nothing;
  get diagnostics n = row_count; return n;
end $$;
revoke all on function fn_fila_renovacao() from public, anon, authenticated;

-- Todo dia às 10h de Brasília (13h UTC)
select cron.unschedule('renovacao-black') where exists (select 1 from cron.job where jobname = 'renovacao-black');
select cron.schedule('renovacao-black', '0 13 * * *', $$ select fn_fila_renovacao(); $$);
