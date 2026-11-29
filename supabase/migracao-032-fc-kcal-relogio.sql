-- Migração 032: batimento e gasto do relógio no treino de musculação (29/11/2026)
-- A aluna treina com o relógio (Garmin, Apple Watch ou Android/Health Connect). Ao finalizar, o app guarda no treino
-- a FC média, a FC máxima e as kcal que o relógio mediu naquele horário. O Garmin chega pelo servidor (função garmin);
-- Apple e Android são lidos no próprio celular e salvos pelo app.
-- Dados do Garmin NÃO vão pro tira-dúvidas (contrato da Garmin): a função assistente só lê colunas listadas, e estas não estão lá.
alter table sessoes add column if not exists fc_media integer;
alter table sessoes add column if not exists fc_max integer;
alter table sessoes add column if not exists kcal_relogio integer;
alter table sessoes add column if not exists relogio text;          -- 'garmin' | 'apple' | 'android'
alter table garmin_atividades add column if not exists fc_max integer;
alter table garmin_atividades add column if not exists sessao_id uuid; -- treino do app que essa atividade completou
select 'ok' as status;
