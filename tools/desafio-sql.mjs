// Gera o trecho SQL do programa do desafio grátis (desafio21) a partir de js/desafio.js. Uso: node tools/desafio-sql.mjs
const { DESAFIO_TREINOS } = await import('../js/desafio.js');
const q = s => "'" + String(s).replace(/'/g, "''") + "'";
let out = `insert into programas (slug,titulo,subtitulo,capa_url,ordem,ativo) values ('desafio21','Desafio 21 dias','grátis · em casa e na academia','icons/casa_s.jpg',99,false)\n  on conflict (slug) do update set titulo=excluded.titulo, subtitulo=excluded.subtitulo, ativo=false;\ndelete from programa_treinos where programa_id=(select id from programas where slug='desafio21');\n`;
DESAFIO_TREINOS.forEach((t, i) => { out += `insert into programa_treinos (programa_id,nome,duracao_min,ordem,exercicios) values ((select id from programas where slug='desafio21'),${q(t.nome)},${t.duracao_min},${i + 1},${q(JSON.stringify(t.exercicios))}::jsonb);\n`; });
process.stdout.write(out);
