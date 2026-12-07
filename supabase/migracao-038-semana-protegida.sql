-- Migração 038 (06/12/2026, crítico semanal APROVADO pelo Igor às 20h30). Pode rodar mais de uma vez.
-- Semana protegida: a aluna toca no 🔥 e protege a semana (viagem, doença); a sequência de semanas não zera.
-- Guarda as semanas no formato do app ("2026-49"). A própria aluna grava (é coluna dela, não é protegida pelo gatilho).
alter table profiles add column if not exists semanas_protegidas text[] not null default '{}';
select column_name, data_type, column_default from information_schema.columns where table_name = 'profiles' and column_name = 'semanas_protegidas';
