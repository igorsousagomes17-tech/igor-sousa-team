// Edge Function "garmin": liga a aluna ao Garmin Connect (OAuth2 PKCE), manda a corrida do plano pro relógio
// (Training API) e recebe as corridas feitas (Activity API, push da Garmin).
// Segredos (Supabase › Edge Functions › Secrets): GARMIN_CLIENT_ID e GARMIN_CLIENT_SECRET. Opcional: APP_URL.
// - GET ?code&state                 → volta do login da Garmin: troca o código, guarda os tokens e devolve a aluna pro app
// - POST {acao:'url'}               → endereço de login da Garmin (PKCE, estado de uso único)
// - POST {acao:'status'}            → {configurado, conectado, permissoes}
// - POST {acao:'enviar', titulo, data, blocos:[{nome, seg, zona, paceRapido?, paceLento?}]} → cria o treino e agenda no dia
// - POST {acao:'corridas', desde}   → corridas recebidas da Garmin (pra mostrar ao lado do plano)
// - POST {acao:'desconectar'}       → apaga o registro na Garmin, os tokens e as corridas
// - POST sem login, com {activities|deregistrations|userPermissionsChange} → push da Garmin (responde 200 sempre)
// Contrato da Garmin: dados não vão pra IA nem são vendidos; a chave nunca sai do servidor.
// Deploy: painel do Supabase › Edge Functions › garmin (Verify JWT DESLIGADO: a função confere sozinha).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'content-type': 'application/json' } });
const TOKEN = 'https://diauth.garmin.com/di-oauth2-service/oauth/token';
const API = 'https://apis.garmin.com';
const b64url = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ehCorrida = (t: string) => /RUNNING|TREADMILL|TRACK_RUN|ULTRA_RUN|TRAIL_RUN/i.test(t || '');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL')!, anon = Deno.env.get('SUPABASE_ANON_KEY')!, service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const cid = Deno.env.get('GARMIN_CLIENT_ID'), secret = Deno.env.get('GARMIN_CLIENT_SECRET');
  const app = Deno.env.get('APP_URL') || 'https://igorsousagomes17-tech.github.io/igor-sousa-team/';
  const db = createClient(url, service);
  const aqui = url + '/functions/v1/garmin';
  const basic = 'Basic ' + btoa(`${cid}:${secret}`);

  const pedeToken = async (campos: Record<string, string>) => {
    const r = await fetch(TOKEN, { method: 'POST', headers: { Authorization: basic, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: cid!, client_secret: secret!, ...campos }) });
    if (!r.ok) throw new Error('token_' + r.status);
    return await r.json();
  };
  // Token válido da aluna (renova com folga de 10 min, como a Garmin recomenda)
  const tokenDe = async (c: any) => {
    if (new Date(c.expira_em).getTime() - Date.now() > 600_000) return c.access_token;
    const t = await pedeToken({ grant_type: 'refresh_token', refresh_token: c.refresh_token });
    await db.from('garmin_conexoes').update({ access_token: t.access_token, refresh_token: t.refresh_token || c.refresh_token, expira_em: new Date(Date.now() + (t.expires_in || 86400) * 1000).toISOString() }).eq('aluna_id', c.aluna_id);
    return t.access_token;
  };

  // 1) Volta do login da Garmin
  if (req.method === 'GET') {
    const u = new URL(req.url), code = u.searchParams.get('code'), estado = u.searchParams.get('state') || '';
    const volta = (r: string) => Response.redirect(app + '?garmin=' + r, 302);
    if (!cid || !secret || !code) return volta('negado');
    const { data: e } = await db.from('garmin_estados').delete().eq('estado', estado).select('aluna_id,verificador').maybeSingle();
    if (!e) return volta('erro');
    try {
      const t = await pedeToken({ grant_type: 'authorization_code', code, code_verifier: e.verificador, redirect_uri: aqui });
      const h = { Authorization: 'Bearer ' + t.access_token };
      const uid = (await (await fetch(API + '/partner-gateway/rest/user/id', { headers: h })).json())?.userId;
      const perm = (await (await fetch(API + '/partner-gateway/rest/user/permissions', { headers: h })).json().catch(() => ({})))?.permissions || [];
      if (uid) await db.from('garmin_conexoes').delete().eq('garmin_user_id', uid).neq('aluna_id', e.aluna_id); // mesma conta Garmin em outra aluna: fica com a última
      await db.from('garmin_conexoes').upsert({ aluna_id: e.aluna_id, garmin_user_id: uid, access_token: t.access_token, refresh_token: t.refresh_token, expira_em: new Date(Date.now() + (t.expires_in || 86400) * 1000).toISOString(), permissoes: perm });
      return volta('ok');
    } catch { return volta('erro'); }
  }

  // Treino do app que bate com a atividade do relógio: mais da metade do tempo em comum (o maior que bater)
  const casaTreino = async (aluna: string, ini: Date, seg: number) => {
    const fim = new Date(ini.getTime() + seg * 1000);
    const { data } = await db.from('sessoes').select('id,iniciada_em,finalizada_em').eq('aluna_id', aluna).not('finalizada_em', 'is', null)
      .lt('iniciada_em', new Date(fim.getTime() + 30 * 60000).toISOString()).gt('finalizada_em', new Date(ini.getTime() - 30 * 60000).toISOString()).limit(5);
    let melhor: string | null = null, mx = 0;
    for (const x of data || []) {
      const a = new Date(x.iniciada_em).getTime(), b = new Date(x.finalizada_em).getTime();
      const comum = Math.min(b, fim.getTime()) - Math.max(a, ini.getTime());
      if (comum > mx && comum >= 0.5 * Math.min(b - a, seg * 1000)) { mx = comum; melhor = x.id; }
    }
    return melhor;
  };

  let body: any = {}; try { body = await req.json(); } catch { /* vazio */ }

  // 2) Push da Garmin (sem login de aluna). Responde 200 sempre, senão a Garmin repete por 7 dias.
  if (body && (body.activities || body.deregistrations || body.userPermissionsChange || body.manuallyUpdatedActivities)) {
    const cab = req.headers.get('garmin-client-id');
    if (cab && cid && cab !== cid) return json({ ok: true });
    try {
      for (const d of body.deregistrations || []) {
        const { data: c } = await db.from('garmin_conexoes').select('aluna_id').eq('garmin_user_id', d.userId).maybeSingle();
        if (c) { await db.from('garmin_atividades').delete().eq('aluna_id', c.aluna_id); await db.from('garmin_conexoes').delete().eq('aluna_id', c.aluna_id); }
      }
      for (const p of body.userPermissionsChange || []) await db.from('garmin_conexoes').update({ permissoes: p.permissions || [] }).eq('garmin_user_id', p.userId);
      // Todas as atividades: corrida vai pro plano de corrida; o resto (musculação etc.) completa o treino do app com FC e kcal
      const lista = [...(body.activities || []), ...(body.manuallyUpdatedActivities || [])];
      for (const a of lista) {
        const { data: c } = await db.from('garmin_conexoes').select('aluna_id').eq('garmin_user_id', a.userId).maybeSingle();
        if (!c) continue;
        const ini = new Date((a.startTimeInSeconds || 0) * 1000), seg = Math.round(a.durationInSeconds || 0);
        const row: any = { aluna_id: c.aluna_id, summary_id: String(a.summaryId), tipo: a.activityType, nome: a.activityName || null,
          inicio: ini.toISOString(), seg, metros: a.distanceInMeters ?? null,
          kcal: a.activeKilocalories ?? null, fc: a.averageHeartRateInBeatsPerMinute ?? null, fc_max: a.maxHeartRateInBeatsPerMinute ?? null, aparelho: a.deviceName || null };
        if (!ehCorrida(a.activityType) && row.fc) {
          const sid = await casaTreino(c.aluna_id, ini, seg);
          if (sid) { row.sessao_id = sid; await db.from('sessoes').update({ fc_media: row.fc, fc_max: row.fc_max, kcal_relogio: row.kcal, relogio: 'garmin' }).eq('id', sid).is('relogio', null); }
        }
        await db.from('garmin_atividades').upsert(row);
      }
    } catch (e) { console.error('push garmin', e); }
    return json({ ok: true });
  }

  // 3) Pedidos da aluna (logada no app)
  const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
  const { data: { user } } = await createClient(url, anon, { global: { headers: { Authorization: `Bearer ${jwt}` } } }).auth.getUser();
  if (!user) return json({ erro: 'nao_autenticado' }, 401);

  if (body.acao === 'status') {
    const { data: c } = await db.from('garmin_conexoes').select('permissoes').eq('aluna_id', user.id).maybeSingle();
    return json({ configurado: !!(cid && secret), conectado: !!c, permissoes: c?.permissoes || [] });
  }
  if (!cid || !secret) return json({ erro: 'nao_configurado' }, 503);

  if (body.acao === 'url') {
    const verificador = b64url(crypto.getRandomValues(new Uint8Array(48)));
    const desafio = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador))));
    const estado = crypto.randomUUID();
    await db.from('garmin_estados').insert({ estado, aluna_id: user.id, verificador });
    const p = new URLSearchParams({ client_id: cid, response_type: 'code', code_challenge: desafio, code_challenge_method: 'S256', redirect_uri: aqui, state: estado });
    return json({ url: 'https://connect.garmin.com/oauth2Confirm?' + p });
  }

  // Treino de musculação acabou de ser finalizado: se a Garmin já mandou a atividade, completa agora (senão completa quando chegar)
  if (body.acao === 'treino') {
    const sid = String(body.sessao_id || ''); if (!sid) return json({ erro: 'sem_sessao' }, 400);
    const { data: s } = await db.from('sessoes').select('id,aluna_id,iniciada_em,finalizada_em,fc_media,fc_max,kcal_relogio,relogio').eq('id', sid).eq('aluna_id', user.id).maybeSingle();
    if (!s) return json({ erro: 'nao_achei' }, 404);
    if (s.relogio) return json({ ok: true, fc: s.fc_media, fc_max: s.fc_max, kcal: s.kcal_relogio, relogio: s.relogio });
    const ini = new Date(s.iniciada_em), fim = new Date(s.finalizada_em || Date.now());
    const { data: acts } = await db.from('garmin_atividades').select('summary_id,tipo,inicio,seg,kcal,fc,fc_max').eq('aluna_id', user.id).is('sessao_id', null)
      .gt('inicio', new Date(ini.getTime() - 30 * 60000).toISOString()).lt('inicio', fim.toISOString()).limit(5);
    let a: any = null;
    for (const x of acts || []) if (!ehCorrida(x.tipo) && x.fc && (await casaTreino(user.id, new Date(x.inicio), x.seg || 0)) === sid) { a = x; break; }
    if (!a) return json({ ok: true, pendente: true });
    await db.from('sessoes').update({ fc_media: a.fc, fc_max: a.fc_max, kcal_relogio: a.kcal, relogio: 'garmin' }).eq('id', sid);
    await db.from('garmin_atividades').update({ sessao_id: sid }).eq('aluna_id', user.id).eq('summary_id', a.summary_id);
    return json({ ok: true, fc: a.fc, fc_max: a.fc_max, kcal: a.kcal, relogio: 'garmin' });
  }

  if (body.acao === 'corridas') {
    const desde = body.desde ? new Date(body.desde).toISOString() : new Date(Date.now() - 30 * 86400_000).toISOString();
    const { data: todas } = await db.from('garmin_atividades').select('summary_id,tipo,nome,inicio,seg,metros,kcal,fc,aparelho').eq('aluna_id', user.id).gte('inicio', desde).order('inicio', { ascending: false }).limit(60);
    const data = (todas || []).filter((a: any) => ehCorrida(a.tipo)).slice(0, 30);
    return json({ corridas: (data || []).map((a: any) => ({ id: 'g' + a.summary_id, inicio: a.inicio, fim: new Date(new Date(a.inicio).getTime() + (a.seg || 0) * 1000).toISOString(), seg: a.seg || 0, km: a.metros ? Math.round(a.metros / 10) / 100 : 0, kcal: a.kcal || 0, fc: a.fc || 0, origem: a.aparelho || 'Garmin' })) });
  }

  // Puxar do relógio (10/12): treinos de qualquer tipo dos últimos dias (menos musculação, que já completa o treino do app)
  if (body.acao === 'atividades') {
    const desde = body.desde ? new Date(body.desde).toISOString() : new Date(Date.now() - 2 * 86400_000).toISOString();
    const { data: todas } = await db.from('garmin_atividades').select('summary_id,tipo,nome,inicio,seg,metros,kcal,fc,aparelho,sessao_id').eq('aluna_id', user.id).gte('inicio', desde).order('inicio', { ascending: false }).limit(40);
    const data = (todas || []).filter((a: any) => !a.sessao_id && !/STRENGTH|WEIGHT|YOGA|PILATES|BREATHWORK|MEDITATION/i.test(a.tipo || ''));
    return json({ atividades: data.map((a: any) => ({ id: 'g' + a.summary_id, tipo: String(a.tipo || 'OTHER'), nome: a.nome || null, inicio: a.inicio, seg: a.seg || 0, km: a.metros ? Math.round(a.metros / 10) / 100 : 0, kcal: a.kcal || 0, fc: a.fc || 0, origem: 'garmin', aparelho: a.aparelho || 'Garmin' })) });
  }

  const { data: c } = await db.from('garmin_conexoes').select('*').eq('aluna_id', user.id).maybeSingle();
  if (!c) return json({ erro: 'nao_conectado' }, 409);

  if (body.acao === 'desconectar') {
    try { const tk = await tokenDe(c); await fetch(API + '/partner-gateway/rest/user/registration', { method: 'DELETE', headers: { Authorization: 'Bearer ' + tk } }); } catch { /* segue apagando aqui */ }
    await db.from('garmin_atividades').delete().eq('aluna_id', user.id);
    await db.from('garmin_conexoes').delete().eq('aluna_id', user.id);
    return json({ ok: true });
  }

  if (body.acao === 'enviar') {
    if ((c.permissoes || []).length && !(c.permissoes || []).includes('WORKOUT_IMPORT')) return json({ erro: 'sem_permissao' }, 403);
    const blocos = Array.isArray(body.blocos) ? body.blocos.slice(0, 90) : [];
    if (!blocos.length) return json({ erro: 'sem_blocos' }, 400);
    const n = blocos.length;
    const passos = blocos.map((b: any, i: number) => {
      const nome = String(b.nome || '').slice(0, 120), z = String(b.zona || '');
      const intensidade = i === 0 && /aquec/i.test(nome) && n > 1 ? 'WARMUP' : i === n - 1 && /desaquec|caminhada final/i.test(nome) && n > 1 ? 'COOLDOWN' : ['trote', 'caminhada'].includes(z) ? 'RECOVERY' : 'ACTIVE';
      const rap = +b.paceRapido || 0, len = +b.paceLento || 0, temPace = rap > 0 && len >= rap;
      return { type: 'WorkoutStep', stepOrder: i + 1, intensity: intensidade, description: nome, durationType: 'TIME', durationValue: Math.max(10, Math.round(+b.seg || 0)),
        targetType: temPace ? 'PACE' : 'OPEN', targetValue: null, targetValueLow: temPace ? +(1000 / len).toFixed(3) : null, targetValueHigh: temPace ? +(1000 / rap).toFixed(3) : null, targetValueType: null };
    });
    const treino = { workoutName: String(body.titulo || 'Corrida').slice(0, 80), description: 'Plano de corrida · Igor Sousa Team', sport: 'RUNNING', workoutProvider: 'Igor Sousa Team', workoutSourceId: 'Igor Sousa Team', isSessionTransitionEnabled: false,
      segments: [{ segmentOrder: 1, sport: 'RUNNING', steps: passos }] };
    try {
      const tk = await tokenDe(c), h = { Authorization: 'Bearer ' + tk, 'content-type': 'application/json' };
      const r = await fetch(API + '/workoutportal/workout/v2', { method: 'POST', headers: h, body: JSON.stringify(treino) });
      if (!r.ok) { console.error('garmin workout', r.status, await r.text()); return json({ erro: r.status === 412 ? 'sem_permissao' : 'garmin_' + r.status }, 502); }
      const w = await r.json();
      const data = /^\d{4}-\d{2}-\d{2}$/.test(body.data || '') ? body.data : new Date().toISOString().slice(0, 10);
      const s = await fetch(API + '/training-api/schedule/', { method: 'POST', headers: h, body: JSON.stringify({ workoutId: w.workoutId, date: data }) });
      if (!s.ok) console.error('garmin schedule', s.status, await s.text());
      return json({ ok: true, workoutId: w.workoutId, agendado: s.ok });
    } catch (e) { console.error('garmin enviar', e); return json({ erro: 'garmin' }, 502); }
  }
  return json({ erro: 'acao_desconhecida' }, 400);
});
