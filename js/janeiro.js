// Virada 2026 → 2027 (31/12/2026, aprovado pelo Igor): "Seu 2026 com o Igor" e o Dia da Desistência.
// Dia da Desistência: 2ª sexta de janeiro, o dia em que mais gente larga o treino (Strava, 2018). Em 2027: 08/01.
// Só soma: treino de 20 min ou mais no dia 8 vale 2 dias na dupla (banco, migração 053); treinou de 8 a 14/01 leva o selo.
import { t, tp, num, dec, dataLocal } from './i18n.js';
import { esc } from './ui.js';
export const DIA = '2027-01-08', SELO_FIM = '2027-01-14';
const FAIXA_INI = '2027-01-04', ANO_INI = '2026-12-31', ANO_FIM = '2027-01-10';
export const anoNoAr = hoje => hoje >= ANO_INI && hoje <= ANO_FIM;
export const faixaNoAr = hoje => hoje >= FAIXA_INI && hoje <= SELO_FIM;
export const ehDia = hoje => hoje === DIA;
export const contaSelo = (dia, seg, pts) => dia >= DIA && dia <= SELO_FIM && (seg || 0) >= 1200 && pts > 0;
export function cardFaixa(hoje, temSelo) {
  if (!faixaNoAr(hoje) || (temSelo && hoje > DIA)) return '';
  const falta = Math.round((new Date(DIA + 'T12:00') - new Date(hoje + 'T12:00')) / 86400000);
  const tit = temSelo ? t('Você treinou no dia 8 🏅') : falta > 0 ? tp(falta, 'Falta {n} dia pro Dia da Desistência', 'Faltam {n} dias pro Dia da Desistência') : falta === 0 ? t('É hoje: o Dia da Desistência') : t('Ainda dá pra levar o selo');
  const txt = temSelo ? t('O selo já está no seu Perfil e o dia contou em dobro na sua dupla.')
    : falta > 0 ? t('A 2ª sexta de janeiro ficou conhecida como o dia em que mais gente larga o treino. O time passa junto: nesse dia, treino de 20 min ou mais vale 2 dias na dupla e o selo "Passei do dia 8".')
    : falta === 0 ? t('Muita gente larga o treino hoje. Você não. 20 min já valem 2 dias na dupla e o selo "Passei do dia 8".')
    : t('Um treino de 20 min ou mais até dia 14 e o selo "Passei do dia 8" é seu.');
  return `<div class="card" id="faixaDia" style="border:1px solid var(--accent)"><b style="font-size:1rem">💪 ${tit}</b><p class="muted">${txt}</p></div>`;
}
export const pillSelo = () => `<span class="pill on" id="selo8" style="white-space:nowrap">🏅 ${t('Passei do dia 8')}</span>`;
// Mensagem do Igor na virada (31/12 a 02/01): entra no lugar do card "Seu 2026", com o link dentro (quem treinou 3x ou mais)
export const anoNovoNoAr = hoje => hoje >= '2026-12-31' && hoje <= '2027-01-02';
export const cardAnoNovo = (nome, hoje, comAno) => { const antes = hoje < '2027-01-01'; return `<div class="card" id="anoNovo" style="border:1px solid var(--accent)"><div class="row" style="gap:12px;align-items:flex-start"><img src="icons/igor_s.jpg" alt="Igor" width="56" height="56" style="width:56px;height:56px;border-radius:50%;object-fit:cover;object-position:50% 12%;flex-shrink:0"><div style="flex:1;min-width:0"><b style="font-size:1.0625rem">${antes ? t('Feliz ano novo, {n}! 🎆', { n: nome }) : t('Feliz 2027, {n}! 🎆', { n: nome })}</b><p style="margin:4px 0 0">${antes ? t('Obrigado por estar comigo em 2026. Aproveita a virada com quem você ama, que em 2027 a gente continua junto.') : t('Começa o ano no seu ritmo, sem pressa. Seu treino tá aqui te esperando, e eu tô junto com você.')}</p><p class="muted small" style="margin:4px 0 0">Igor 🧡</p></div></div>${comAno ? `<button class="btn ghost sm mt" id="anoCard" data-go="ano" style="width:100%">✨ ${t('ver meu 2026')}</button>` : ''}</div>`; };
export const cardAno = () => `<button class="card" id="anoCard" data-go="ano" style="width:100%;text-align:left;color:var(--fg);border:1px solid var(--accent)"><b style="font-size:1.0625rem">✨ ${t('Seu 2026 com o Igor')}</b><p class="muted">${t('Seus treinos, as cargas que mais subiram e uma arte pronta pro story.')}</p><p class="small mt" style="color:var(--accent-t)">${t('ver meu 2026')} ›</p></button>`;
// Junta tudo do ano. "completo" vem do app (mesma régua do desafio). Cargas: 1º treino com o exercício × o último.
export function contaAno(sessoes, series, completo, isoWeek) {
  const da = sessoes.filter(x => x.finalizada_em && new Date(x.finalizada_em).getFullYear() === 2026 && completo(x)), meses = {}, dias = {}, sem = new Set();
  da.forEach(x => { const d = new Date(x.finalizada_em); meses[d.getMonth()] = (meses[d.getMonth()] || 0) + 1; dias[d.getDay()] = (dias[d.getDay()] || 0) + 1; sem.add(isoWeek(d)); });
  const maior = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0] || null, por = {};
  [...series].sort((a, b) => String(a.data).localeCompare(String(b.data))).forEach(r => { if (!(+r.kg > 0) || /reconhecimento$/i.test(r.nome)) return; const l = por[r.nome] || (por[r.nome] = []), u = l[l.length - 1]; if (u?.s === r.sessao) u.kg = Math.max(u.kg, +r.kg); else l.push({ s: r.sessao, kg: +r.kg }); });
  const subiu = Object.entries(por).filter(([, l]) => l.length > 1).map(([nome, l]) => ({ nome, de: l[0].kg, para: l[l.length - 1].kg })).filter(x => x.para > x.de && x.para <= x.de * 4).sort((a, b) => (b.para / b.de) - (a.para / a.de)); // mais de 4x é erro de digitação
  const ini = da.length ? da.reduce((a, x) => x.finalizada_em < a ? x.finalizada_em : a, da[0].finalizada_em) : null, m = maior(meses), d = maior(dias);
  return { treinos: da.length, minutos: Math.round(da.reduce((a, x) => a + (x.duracao_s || 0), 0) / 60), semanas: sem.size, mes: m && { i: +m[0], n: m[1] }, dia: d && { i: +d[0], n: d[1] }, subiu, ini };
}
export const nomeMes = i => dataLocal(new Date(2026, i, 15), { month: 'long' });
export const nomeDia = i => dataLocal(new Date(2026, 10, 1 + i), { weekday: 'long' }); // 01/11/2026 é domingo
export function telaAno(r, nome) {
  const frase = r.treinos >= 30 ? t('Que ano. Você treinou de verdade.') : r.treinos >= 12 ? t('Você construiu o hábito. Agora é seguir.') : t('Você começou, e começar é o mais difícil.');
  return `<div class="view fx"><div class="topbar"><button class="back" data-go="home">‹ ${t('Início')}</button><span class="pill">2026</span></div>
  <div><p class="muted">${t('Seu 2026 com o Igor')}</p><h1>${t('Olha o que você fez, {n}', { n: esc(nome) })}</h1><p class="muted" style="margin-top:8px">${frase}</p></div>
  <div class="card hero" style="color:#1a0d00"><div class="row" style="gap:18px;align-items:flex-end;flex-wrap:wrap"><div><div class="logo" style="font-size:3.25rem;color:#1a0d00;line-height:1">${r.treinos}</div><b>${tp(r.treinos, 'treino completo', 'treinos completos')}</b></div><div><div class="logo" style="font-size:2rem;color:#1a0d00;line-height:1">${num(r.minutos)}</div><b>${t('minutos treinando')}</b></div><div><div class="logo" style="font-size:2rem;color:#1a0d00;line-height:1">${r.semanas}</div><b>${tp(r.semanas, 'semana com treino', 'semanas com treino')}</b></div></div></div>
  ${r.subiu.length ? `<div class="card"><b>💪 ${t('O que mais subiu')}</b>${r.subiu.slice(0, 5).map(x => `<div class="row between" style="font-size:0.9375rem;padding-top:8px;gap:8px"><span>${esc(x.nome)}</span><b style="color:var(--accent-t);white-space:nowrap">${dec(x.de)} → ${dec(x.para)} kg</b></div>`).join('')}</div>` : ''}
  ${r.mes ? `<div class="card"><p>📅 ${t('Mês mais forte: {m}', { m: `<b>${nomeMes(r.mes.i)}</b>` })} · ${tp(r.mes.n, '{n} treino', '{n} treinos')}</p><p class="mt">❤️ ${t('Seu dia de treino: {d}', { d: `<b>${nomeDia(r.dia.i)}</b>` })}</p></div>` : ''}
  <p class="muted small">${t('Conta os treinos feitos no app, desde {d}.', { d: dataLocal(r.ini, { day: 'numeric', month: 'long' }) })}</p>
  <button class="btn" id="shAno">${t('Postar no story')}</button><p class="muted center small">${t('Marca o Igor no story 😉')}</p></div>`;
}
