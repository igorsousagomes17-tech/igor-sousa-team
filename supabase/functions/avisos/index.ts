// Edge Function "avisos": tudo que o Igor manda pro celular das alunas (23/12).
// 1) avisos escritos por ele (tabela avisos: na hora, agendado, repetindo) 2) fila automática (resposta, recado, treino novo).
// Separada da "push" de propósito: subir esta não mexe no alarme do descanso.
// POST { acao: 'cron' } com o segredo x-cron (a cada 5 min) · POST { acao: 'enviar' } pelo Igor logado (não espera os 5 min)
// POST { acao: 'alcance' } pelo Igor: quais alunas têm aviso ligado.
// Deploy: Edge Functions › avisos, com Verify JWT desligado (a função confere sozinha).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import webpush from 'npm:web-push@3.6.7';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'content-type': 'application/json' } });

// Próxima vez de um aviso que repete: dias da semana + hora de Brasília (sem horário de verão: UTC-3)
export function proxima(dias: number[], hora: string, agora = Date.now()): string | null {
  const [h, m] = hora.split(':').map(Number);
  for (let i = 0; i <= 7; i++) {
    const sp = new Date(agora - 3 * 3600000 + i * 86400000);
    if (!dias.includes(sp.getUTCDay())) continue;
    const t = Date.UTC(sp.getUTCFullYear(), sp.getUTCMonth(), sp.getUTCDate(), h + 3, m);
    if (t > agora) return new Date(t).toISOString();
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL')!, anon = Deno.env.get('SUPABASE_ANON_KEY')!, service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const db = createClient(url, service);
  let body: any = {}; try { body = await req.json(); } catch { /* vazio */ }
  const ler = async (k: string) => (await db.from('config_privada').select('valor').eq('chave', k).maybeSingle()).data?.valor as string | undefined;
  if (body.acao === 'cron') {
    const segredo = await ler('cron');
    if (!segredo || req.headers.get('x-cron') !== segredo) return json({ erro: 'proibido' }, 403);
  } else {
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: { user } } = await createClient(url, anon, { global: { headers: { Authorization: `Bearer ${jwt}` } } }).auth.getUser();
    if (!user) return json({ erro: 'nao_autenticado' }, 401);
    const { data: eu } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle();
    if (eu?.role !== 'admin') return json({ erro: 'proibido' }, 403);
  }
  const { data: at } = await db.from('profiles').select('id').eq('role', 'aluna').eq('ativa', true).limit(2000);
  const ativas = new Set((at || []).map(p => p.id as string));
  // 31/12: aviso com destinatário certo também pode ser pro Igor (treino do desafio travado). "Todas" continua só as alunas ativas.
  const { data: adm } = await db.from('profiles').select('id').eq('role', 'admin').limit(20);
  const podem = new Set([...ativas, ...(adm || []).map(p => p.id as string)]);
  const [{ data: subs }, { data: toks }] = await Promise.all([
    db.from('push_inscricoes').select('endpoint,p256dh,auth,aluna_id').limit(5000), db.from('push_nativo').select('token,plataforma,aluna_id').limit(5000)]);
  if (body.acao === 'alcance') return json({ ids: [...new Set([...(subs || []), ...(toks || [])].map(x => x.aluna_id))].filter(i => ativas.has(i)) });
  if (!['cron', 'enviar'].includes(body.acao)) return json({ erro: 'acao' }, 400);

  const pub = await ler('vapid_publica'), priv = await ler('vapid_privada');
  if (pub && priv) webpush.setVapidDetails('mailto:igorsousagomes17@gmail.com', pub, priv);
  const b64u = (b: ArrayBuffer | Uint8Array | string) => { const u = typeof b === 'string' ? new TextEncoder().encode(b) : new Uint8Array(b as ArrayBuffer); let x = ''; u.forEach(c => x += String.fromCharCode(c)); return btoa(x).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const pemDer = (pem: string) => Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));
  let apnsJwt: string | null = null, fcmTok: { t: string, p: string } | null = null;
  const jwtApns = async () => {
    if (apnsJwt) return apnsJwt;
    const p8 = Deno.env.get('APNS_KEY'), kid = Deno.env.get('APNS_KEY_ID'); if (!p8 || !kid) return null;
    const k = await crypto.subtle.importKey('pkcs8', pemDer(p8), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const dado = b64u(JSON.stringify({ alg: 'ES256', kid })) + '.' + b64u(JSON.stringify({ iss: 'A9M38XZN7L', iat: Math.floor(Date.now() / 1000) }));
    return (apnsJwt = dado + '.' + b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, new TextEncoder().encode(dado))));
  };
  const tokFcm = async () => {
    if (fcmTok) return fcmTok;
    const sa = Deno.env.get('FCM_SERVICE_ACCOUNT'); if (!sa) return null;
    const c = JSON.parse(sa), agora = Math.floor(Date.now() / 1000);
    const k = await crypto.subtle.importKey('pkcs8', pemDer(c.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    const dado = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64u(JSON.stringify({ iss: c.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: agora, exp: agora + 3600 }));
    const jwt2 = dado + '.' + b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, new TextEncoder().encode(dado)));
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt2 }) });
    if (!r.ok) { console.error('fcm token', r.status, await r.text()); return null; }
    return (fcmTok = { t: (await r.json()).access_token, p: c.project_id });
  };
  // Um celular. true = saiu. Endereço vencido é apagado.
  const web = async (s: any, msg: Record<string, string>) => {
    if (!pub || !priv) return false;
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), { TTL: 86400 }); return true; }
    catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await db.from('push_inscricoes').delete().eq('endpoint', s.endpoint); else console.error('web', e?.statusCode); return false; }
  };
  const nativo = async (x: any, msg: Record<string, string>) => {
    try {
      if (x.plataforma === 'ios') {
        const j = await jwtApns(); if (!j) return false;
        const r = await fetch('https://api.push.apple.com/3/device/' + x.token, { method: 'POST', headers: { authorization: 'bearer ' + j, 'apns-topic': 'br.com.igorsousa.team', 'apns-push-type': 'alert', 'apns-priority': '10' },
          body: JSON.stringify({ aps: { alert: { title: msg.title, body: msg.body }, sound: 'default' }, url: msg.url }) });
        if (r.ok) return true; const e = await r.text(); if (r.status === 410 || /BadDeviceToken|Unregistered/.test(e)) await db.from('push_nativo').delete().eq('token', x.token); else console.error('apns', r.status, e); return false;
      }
      const f = await tokFcm(); if (!f) return false;
      const r = await fetch(`https://fcm.googleapis.com/v1/projects/${f.p}/messages:send`, { method: 'POST', headers: { authorization: 'Bearer ' + f.t, 'content-type': 'application/json' },
        body: JSON.stringify({ message: { token: x.token, notification: { title: msg.title, body: msg.body }, data: { url: msg.url }, android: { priority: 'high' } } }) });
      if (r.ok) return true; const e = await r.text(); if (r.status === 404 || /UNREGISTERED/.test(e)) await db.from('push_nativo').delete().eq('token', x.token); else console.error('fcm', r.status, e); return false;
    } catch (e) { console.error('nativo', e); return false; }
  };
  // Manda pra um conjunto de alunas (null = todas as ativas), 10 celulares por vez. Devolve quantas ALUNAS receberam.
  const manda = async (para: string[] | null, msg: Record<string, string>) => {
    const quem = para ? new Set(para.filter(i => podem.has(i))) : ativas, chegou = new Set<string>();
    const fila = [...(subs || []).filter(s => quem.has(s.aluna_id)).map(s => async () => { if (await web(s, msg)) chegou.add(s.aluna_id); }),
      ...(toks || []).filter(t => quem.has(t.aluna_id)).map(t => async () => { if (await nativo(t, msg)) chegou.add(t.aluna_id); })];
    for (let i = 0; i < fila.length; i += 10) await Promise.all(fila.slice(i, i + 10).map(f => f()));
    return chegou.size;
  };

  await jwtApns().catch(() => null); await tokFcm().catch(() => null); // gera as chaves uma vez, antes dos envios em paralelo
  const agora = new Date().toISOString(); let enviados = 0; const resultado: Record<string, number> = {};
  const { data: av } = await db.from('avisos').select('*').lte('proximo_em', agora).order('proximo_em').limit(20);
  for (const a of av || []) {
    // Marca ANTES de mandar e só se ninguém marcou no meio: cron e botão juntos não mandam 2x
    const prox = a.dias?.length && a.hora ? proxima(a.dias, a.hora) : null;
    const { data: meu } = await db.from('avisos').update({ proximo_em: prox, ultimo_em: agora }).eq('id', a.id).eq('proximo_em', a.proximo_em).select('id');
    if (!meu?.length) continue;
    const n = await manda(a.para, { title: a.titulo, body: a.corpo, url: './#home', tag: 'aviso-' + a.id });
    await db.from('avisos').update({ alcance: n }).eq('id', a.id); resultado[a.id] = n; enviados += n;
  }
  const { data: fila } = await db.from('avisos_fila').select('*').is('enviado_em', null).lte('em', agora).order('em').limit(60);
  for (const f of fila || []) {
    const { data: meu } = await db.from('avisos_fila').update({ enviado_em: agora }).eq('chave', f.chave).is('enviado_em', null).select('chave');
    if (!meu?.length) continue;
    if (Date.now() - new Date(f.em).getTime() > 12 * 3600000) continue; // ficou preso muito tempo: não manda notícia velha
    enviados += await manda(f.aluna_id ? [f.aluna_id] : null, { title: f.titulo, body: f.corpo, url: f.url, tag: f.chave.split(':')[0] });
  }
  return json({ ok: true, enviados, resultado });
});
