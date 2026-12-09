// Edge Function "aviso-geral": o Igor manda um aviso no celular de todas as alunas ativas de uma vez
// (comunicado do desafio, novidade do app). Só o admin pode chamar. Função separada da "push" de propósito:
// subir esta não mexe em nada do que as alunas estão usando.
// POST { titulo, corpo, url?, teste? }  → teste:true só conta quantos celulares recebem, sem mandar.
// Deploy: painel do Supabase › Edge Functions › aviso-geral (Verify JWT desligado: a função confere sozinha).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import webpush from 'npm:web-push@3.6.7';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL')!, anon = Deno.env.get('SUPABASE_ANON_KEY')!, service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const db = createClient(url, service);

  // Só o Igor (admin)
  const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
  const { data: { user } } = await createClient(url, anon, { global: { headers: { Authorization: `Bearer ${jwt}` } } }).auth.getUser();
  if (!user) return json({ erro: 'nao_autenticado' }, 401);
  const { data: eu } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (eu?.role !== 'admin') return json({ erro: 'proibido' }, 403);

  let body: any = {}; try { body = await req.json(); } catch { /* vazio */ }
  const titulo = String(body.titulo || '').slice(0, 80), corpo = String(body.corpo || '').slice(0, 200);
  if (!titulo || !corpo) return json({ erro: 'falta_texto' }, 400);
  const msg: Record<string, string> = { title: titulo, body: corpo, url: String(body.url || './'), tag: 'aviso-geral' };

  // Quem recebe: alunas ativas (e o próprio Igor, pra ver como chegou)
  const { data: pessoas } = await db.from('profiles').select('id').or('ativa.eq.true,role.eq.admin');
  const ids = (pessoas || []).map(p => p.id);
  const { data: subs } = await db.from('push_inscricoes').select('endpoint,p256dh,auth,aluna_id').in('aluna_id', ids);
  const { data: toks } = await db.from('push_nativo').select('token,plataforma,aluna_id').in('aluna_id', ids);
  const alcance = new Set([...(subs || []).map(s => s.aluna_id), ...(toks || []).map(t => t.aluna_id)]).size;
  if (body.teste) return json({ teste: true, alunas_ativas: ids.length, alunas_com_aviso_ligado: alcance, celulares: (subs || []).length + (toks || []).length });

  const ler = async (k: string) => (await db.from('config_privada').select('valor').eq('chave', k).maybeSingle()).data?.valor as string | undefined;
  const pub = await ler('vapid_publica'), priv = await ler('vapid_privada');
  let web = 0, nat = 0, falhas = 0;
  if (pub && priv) {
    webpush.setVapidDetails('mailto:igorsousagomes17@gmail.com', pub, priv);
    for (const sub of subs || []) {
      try { await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(msg), { TTL: 86400 }); web++; }
      catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await db.from('push_inscricoes').delete().eq('endpoint', sub.endpoint); else falhas++; }
    }
  }

  // App das lojas: Apple (APNs) e Google (FCM v1), igual à função "push"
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
  for (const x of toks || []) {
    try {
      if (x.plataforma === 'ios') {
        const j = await jwtApns(); if (!j) { falhas++; continue; }
        const r = await fetch('https://api.push.apple.com/3/device/' + x.token, { method: 'POST', headers: { authorization: 'bearer ' + j, 'apns-topic': 'br.com.igorsousa.team', 'apns-push-type': 'alert', 'apns-priority': '10' },
          body: JSON.stringify({ aps: { alert: { title: msg.title, body: msg.body }, sound: 'default' }, url: msg.url }) });
        if (r.ok) nat++; else { const e = await r.text(); if (r.status === 410 || /BadDeviceToken|Unregistered/.test(e)) await db.from('push_nativo').delete().eq('token', x.token); else { falhas++; console.error('apns', r.status, e); } }
      } else {
        const f = await tokFcm(); if (!f) { falhas++; continue; }
        const r = await fetch(`https://fcm.googleapis.com/v1/projects/${f.p}/messages:send`, { method: 'POST', headers: { authorization: 'Bearer ' + f.t, 'content-type': 'application/json' },
          body: JSON.stringify({ message: { token: x.token, notification: { title: msg.title, body: msg.body }, data: { url: msg.url }, android: { priority: 'high' } } }) });
        if (r.ok) nat++; else { const e = await r.text(); if (r.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(e)) await db.from('push_nativo').delete().eq('token', x.token); else { falhas++; console.error('fcm', r.status, e); } }
      }
    } catch (e) { falhas++; console.error('nativo', e); }
  }
  return json({ ok: true, alunas_com_aviso_ligado: alcance, enviados_navegador: web, enviados_app_lojas: nat, falhas });
});
