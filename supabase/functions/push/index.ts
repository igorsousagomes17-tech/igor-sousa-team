// Edge Function "push": avisos no celular mesmo com o app fechado (Android e iPhone com o app na tela inicial).
// - GET                     → chave pública VAPID (gera e guarda no banco na 1ª vez; ninguém precisa copiar chave)
// - POST {acao:'inscrever'} → guarda a inscrição do celular da aluna logada
// - POST {acao:'cron'} + cabeçalho x-cron → roda os lembretes (chamado pelo pg_cron a cada 10 min, migração 011)
// Lembrete hoje: treino iniciado há 1h30 e não finalizado → "Terminou o treino?" (1 vez por treino, até 8h depois).
// - POST {acao:'descanso', id, em, titulo, corpo} → alarme do fim do descanso (espera e manda; migração 016)
// - POST {acao:'cancelar_descanso', id}            → ela pulou o descanso: não manda
// - POST {acao:'inscrever_nativo', token, plataforma} → app das lojas (migração 034): guarda o endereço de aviso do celular
//   Segredos: APNS_KEY (conteúdo do .p8 de avisos da Apple) e APNS_KEY_ID; FCM_SERVICE_ACCOUNT (JSON da conta de serviço do Firebase)
// - POST {acao:'corrida', id} → planilha de corrida (migração 033): pedido novo avisa o Igor; aprovada/refazer avisa a aluna. O cron repete o que faltou.
// Deploy: painel do Supabase › Edge Functions › push (Verify JWT desligado: a função confere sozinha).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import webpush from 'npm:web-push@3.6.7';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL')!, anon = Deno.env.get('SUPABASE_ANON_KEY')!, service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const db = createClient(url, service);

  // Chaves VAPID guardadas no banco (tabela sem acesso pelo app)
  const ler = async (k: string) => (await db.from('config_privada').select('valor').eq('chave', k).maybeSingle()).data?.valor as string | undefined;
  let pub = await ler('vapid_publica'), priv = await ler('vapid_privada');
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys(); pub = k.publicKey; priv = k.privateKey;
    await db.from('config_privada').upsert([{ chave: 'vapid_publica', valor: pub }, { chave: 'vapid_privada', valor: priv }]);
  }
  webpush.setVapidDetails('mailto:igorsousagomes17@gmail.com', pub, priv);
  if (req.method === 'GET') return json({ chave: pub });

  let body: any = {}; try { body = await req.json(); } catch { /* vazio */ }


  // ---- Avisos no app das lojas: Apple (APNs) e Google (FCM v1) ----
  const b64u = (b: ArrayBuffer | Uint8Array | string) => { const u = typeof b === 'string' ? new TextEncoder().encode(b) : new Uint8Array(b as ArrayBuffer); let x = ''; u.forEach(c => x += String.fromCharCode(c)); return btoa(x).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const pemDer = (pem: string) => Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));
  let apnsJwt: string | null = null, fcmTok: { t: string, p: string } | null = null;
  const jwtApns = async () => {
    if (apnsJwt) return apnsJwt;
    const p8 = Deno.env.get('APNS_KEY'), kid = Deno.env.get('APNS_KEY_ID'); if (!p8 || !kid) return null;
    const k = await crypto.subtle.importKey('pkcs8', pemDer(p8), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const dado = b64u(JSON.stringify({ alg: 'ES256', kid })) + '.' + b64u(JSON.stringify({ iss: 'A9M38XZN7L', iat: Math.floor(Date.now() / 1000) }));
    const ass = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, new TextEncoder().encode(dado));
    return (apnsJwt = dado + '.' + b64u(ass));
  };
  const tokFcm = async () => {
    if (fcmTok) return fcmTok;
    const sa = Deno.env.get('FCM_SERVICE_ACCOUNT'); if (!sa) return null;
    const c = JSON.parse(sa), agora = Math.floor(Date.now() / 1000);
    const k = await crypto.subtle.importKey('pkcs8', pemDer(c.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    const dado = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64u(JSON.stringify({ iss: c.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: agora, exp: agora + 3600 }));
    const jwt = dado + '.' + b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, new TextEncoder().encode(dado)));
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
    if (!r.ok) { console.error('fcm token', r.status, await r.text()); return null; }
    return (fcmTok = { t: (await r.json()).access_token, p: c.project_id });
  };
  const mandaNativo = async (pessoa: string, msg: Record<string, string>) => {
    let n = 0; const { data: toks } = await db.from('push_nativo').select('token,plataforma').eq('aluna_id', pessoa);
    for (const x of toks || []) {
      try {
        if (x.plataforma === 'ios') {
          const jwt = await jwtApns(); if (!jwt) continue;
          const r = await fetch('https://api.push.apple.com/3/device/' + x.token, { method: 'POST', headers: { authorization: 'bearer ' + jwt, 'apns-topic': 'br.com.igorsousa.team', 'apns-push-type': 'alert', 'apns-priority': '10' },
            body: JSON.stringify({ aps: { alert: { title: msg.title, body: msg.body }, sound: 'default' }, url: msg.url || '' }) });
          if (r.ok) n++; else { const e = await r.text(); if (r.status === 410 || /BadDeviceToken|Unregistered/.test(e)) await db.from('push_nativo').delete().eq('token', x.token); else console.error('apns', r.status, e); }
        } else {
          const f = await tokFcm(); if (!f) continue;
          const r = await fetch(`https://fcm.googleapis.com/v1/projects/${f.p}/messages:send`, { method: 'POST', headers: { authorization: 'Bearer ' + f.t, 'content-type': 'application/json' },
            body: JSON.stringify({ message: { token: x.token, notification: { title: msg.title, body: msg.body }, data: { url: msg.url || '' }, android: { priority: 'high' } } }) });
          if (r.ok) n++; else { const e = await r.text(); if (r.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(e)) await db.from('push_nativo').delete().eq('token', x.token); else console.error('fcm', r.status, e); }
        }
      } catch (e) { console.error('nativo', e); }
    }
    return n;
  };

  if (body.acao === 'inscrever_nativo') {
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: { user } } = await createClient(url, anon, { global: { headers: { Authorization: `Bearer ${jwt}` } } }).auth.getUser();
    if (!user) return json({ erro: 'nao_autenticado' }, 401);
    const tok = String(body.token || ''), plat = body.plataforma === 'ios' ? 'ios' : body.plataforma === 'android' ? 'android' : null;
    if (!tok || tok.length > 4096 || !plat) return json({ erro: 'token_invalido' }, 400);
    const { error } = await db.from('push_nativo').upsert({ token: tok, aluna_id: user.id, plataforma: plat, atualizado_em: new Date().toISOString() }, { onConflict: 'token' });
    return error ? json({ erro: error.message }, 500) : json({ ok: true });
  }

  if (body.acao === 'inscrever') {
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: { user } } = await createClient(url, anon, { global: { headers: { Authorization: `Bearer ${jwt}` } } }).auth.getUser();
    if (!user) return json({ erro: 'nao_autenticado' }, 401);
    const s = body.sub || {};
    if (!s.endpoint || !s.keys?.p256dh || !s.keys?.auth) return json({ erro: 'inscricao_invalida' }, 400);
    const { error } = await db.from('push_inscricoes').upsert({ endpoint: s.endpoint, aluna_id: user.id, p256dh: s.keys.p256dh, auth: s.keys.auth, atualizado_em: new Date().toISOString() }, { onConflict: 'endpoint' });
    return error ? json({ erro: error.message }, 500) : json({ ok: true });
  }

  const usuario = async () => { const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', ''); return (await createClient(url, anon, { global: { headers: { Authorization: `Bearer ${jwt}` } } }).auth.getUser()).data.user; };
  const dorme = (ms: number) => new Promise(r => setTimeout(r, ms));
  // Espera o fim do descanso e manda. A função vive até ~150 s por chamada: descanso maior, ela se chama de novo.
  const esperarEEnviar = async (id: string) => {
    for (;;) {
      const { data: a } = await db.from('avisos_descanso').select('*').eq('id', id).maybeSingle();
      if (!a || a.cancelado || a.enviado_em) return;
      const falta = new Date(a.em).getTime() - Date.now();
      if (falta > 120000) { await dorme(100000); await fetch(url + '/functions/v1/push', { method: 'POST', headers: { 'content-type': 'application/json', 'x-cron': (await ler('cron')) || '' }, body: JSON.stringify({ acao: 'continuar_descanso', id }) }).catch(() => {}); return; }
      if (falta > 0) { await dorme(Math.min(falta, 20000)); continue; } // acorda a cada 20 s pra ver se foi cancelado
      if (falta < -60000) return; // passou do ponto (função atrasou): melhor não apitar fora de hora
      const { data: marcou } = await db.from('avisos_descanso').update({ enviado_em: new Date().toISOString() }).eq('id', id).is('enviado_em', null).eq('cancelado', false).select('id');
      if (!marcou?.length) return;
      const msg = { title: a.titulo || 'Descanso acabou! 💪', body: a.corpo || 'Bora a próxima série.', url: './#sessao', tag: 'descanso', alarme: true };
      const { data: subs } = await db.from('push_inscricoes').select('endpoint,p256dh,auth').eq('aluna_id', a.aluna_id);
      for (const sub of subs || []) {
        try { await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(msg), { TTL: 60, urgency: 'high' }); }
        catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await db.from('push_inscricoes').delete().eq('endpoint', sub.endpoint); }
      }
      return;
    }
  };
  const segundoPlano = (p: Promise<unknown>) => { try { (globalThis as any).EdgeRuntime?.waitUntil ? (globalThis as any).EdgeRuntime.waitUntil(p) : p; } catch { /* */ } };

  if (body.acao === 'descanso') {
    const user = await usuario(); if (!user) return json({ erro: 'nao_autenticado' }, 401);
    const em = Number(body.em), id = String(body.id || '').slice(0, 80);
    if (!id || !(em > Date.now() - 5000) || em - Date.now() > 15 * 60000) return json({ erro: 'tempo_invalido' }, 400);
    const { error } = await db.from('avisos_descanso').upsert({ id, aluna_id: user.id, em: new Date(em).toISOString(), titulo: String(body.titulo || '').slice(0, 80) || null, corpo: String(body.corpo || '').slice(0, 160) || null, cancelado: false, enviado_em: null });
    if (error) return json({ erro: error.message }, 500);
    segundoPlano(esperarEEnviar(id));
    return json({ ok: true });
  }
  if (body.acao === 'cancelar_descanso') {
    const user = await usuario(); if (!user) return json({ erro: 'nao_autenticado' }, 401);
    await db.from('avisos_descanso').update({ cancelado: true }).eq('id', String(body.id || '')).eq('aluna_id', user.id);
    return json({ ok: true });
  }
  if (body.acao === 'continuar_descanso') {
    const segredo = await ler('cron'); if (!segredo || req.headers.get('x-cron') !== segredo) return json({ erro: 'proibido' }, 403);
    segundoPlano(esperarEEnviar(String(body.id || '')));
    return json({ ok: true });
  }

  // Manda o aviso pra todos os celulares de uma pessoa (apaga inscrição vencida)
  const manda = async (pessoa: string, msg: Record<string, string>) => {
    let n = 0; const { data: subs } = await db.from('push_inscricoes').select('endpoint,p256dh,auth').eq('aluna_id', pessoa);
    for (const sub of subs || []) {
      try { await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(msg), { TTL: 86400 }); n++; }
      catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await db.from('push_inscricoes').delete().eq('endpoint', sub.endpoint); }
    }
    return n + await mandaNativo(pessoa, msg);
  };
  // Planilha de corrida: "posso subir?" pro Igor e "chegou" pra aluna. Marca antes de mandar: nunca vai 2x.
  const avisaCorrida = async (p: any) => {
    const { data: al } = await db.from('profiles').select('nome').eq('id', p.aluna_id).maybeSingle();
    const nome = String(al?.nome || 'Aluna').trim().split(' ')[0];
    if (p.status === 'aguardando' && !p.avisado_igor_em) {
      await db.from('planos_corrida').update({ avisado_igor_em: new Date().toISOString() }).eq('id', p.id);
      const { data: igor } = await db.from('profiles').select('id').eq('role', 'admin');
      let n = 0; for (const a of igor || []) n += await manda(a.id, /^🚨/.test(p.resumo || '')
        ? { title: `🚨 URGENTE: ${nome} marcou um alerta de saúde`, body: `Não montei a planilha dela. Fala com ela antes: ${String(p.resumo).replace(/^🚨 URGENTE · /, '')}`, url: './#admin', tag: 'corrida-' + p.id }
        : { title: `🏃 Planilha de corrida da ${nome}`, body: `Organizei a planilha dela${p.resumo ? ' (' + p.resumo + ')' : ''}. Posso subir? Toca pra conferir.`, url: './#admin', tag: 'corrida-' + p.id });
      return n;
    }
    if ((p.status === 'aprovado' || p.status === 'refazer') && !p.avisada_aluna_em) {
      await db.from('planos_corrida').update({ avisada_aluna_em: new Date().toISOString() }).eq('id', p.id);
      return await manda(p.aluna_id, p.status === 'aprovado'
        ? { title: `Sua planilha de corrida chegou, ${nome}! 🏃‍♀️`, body: 'O Igor conferiu e liberou. Toca pra ver a sua semana.', url: './#corrida', tag: 'corrida-ok' }
        : { title: 'O Igor deixou um recado na sua planilha', body: 'Ele pediu um ajuste antes de liberar. Toca pra ver.', url: './#corrida', tag: 'corrida-ok' });
    }
    return 0;
  };

  if (body.acao === 'corrida') {
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: { user } } = await createClient(url, anon, { global: { headers: { Authorization: `Bearer ${jwt}` } } }).auth.getUser();
    if (!user) return json({ erro: 'nao_autenticado' }, 401);
    const { data: p } = await db.from('planos_corrida').select('*').eq('id', String(body.id || '')).maybeSingle();
    if (!p) return json({ erro: 'nao_achei' }, 404);
    const { data: eu } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle();
    if (p.aluna_id !== user.id && eu?.role !== 'admin') return json({ erro: 'proibido' }, 403);
    return json({ ok: true, enviados: await avisaCorrida(p) });
  }

  if (body.acao === 'cron') {
    const segredo = await ler('cron');
    if (!segredo || req.headers.get('x-cron') !== segredo) return json({ erro: 'proibido' }, 403);
    const agora = Date.now();
    const { data: abertas } = await db.from('sessoes').select('id,aluna_id,titulo,iniciada_em,profiles!inner(nome,ativa)')
      .is('finalizada_em', null).is('lembrete_aberto_em', null)
      .lt('iniciada_em', new Date(agora - 90 * 60000).toISOString()).gt('iniciada_em', new Date(agora - 8 * 3600000).toISOString()).limit(200);
    let enviados = 0;
    for (const s of abertas || []) {
      await db.from('sessoes').update({ lembrete_aberto_em: new Date().toISOString() }).eq('id', s.id); // marca antes: nunca manda 2x
      if (!(s as any).profiles?.ativa) continue;
      const nome = String((s as any).profiles?.nome || '').trim().split(' ')[0];
      const treino = /^Treino [A-Z]$/.test(s.titulo || '') ? `seu ${s.titulo}` : 'seu treino';
      const msg = { title: `Terminou o treino${nome ? ', ' + nome : ''}? 💪`, body: `${treino[0].toUpperCase() + treino.slice(1)} ainda tá aberto. Já terminou? Toca aqui pra registrar o que você fez.`, url: './#sessao', tag: 'treino-aberto' };
      enviados += await manda(s.aluna_id, msg); // navegador + app das lojas
    }
    // Planilhas de corrida cujo aviso não saiu na hora (sem sinal, app fechou)
    const { data: pend } = await db.from('planos_corrida').select('*').or('and(status.eq.aguardando,avisado_igor_em.is.null),and(status.in.(aprovado,refazer),avisada_aluna_em.is.null)').gt('criado_em', new Date(agora - 7 * 86400000).toISOString()).limit(50);
    for (const p of pend || []) enviados += await avisaCorrida(p);
    // "Seu mês" (30/11): 2 dias antes do treino virar, às 10h (de Brasília) — o cron roda a cada 10 min, então só a 1ª rodada das 10h manda (sem coluna nova)
    const sp = new Date(agora - 3 * 3600000);
    if (sp.getUTCHours() === 10 && sp.getUTCMinutes() < 10) {
      const alvo = new Date(sp.getTime() + 2 * 86400000).toISOString().slice(0, 10);
      const { data: vencem } = await db.from('planos').select('aluna_id,profiles!inner(nome,ativa)').eq('fim', alvo).limit(500);
      const ja = new Set<string>();
      for (const v of vencem || []) {
        if (ja.has(v.aluna_id) || !(v as any).profiles?.ativa) continue; ja.add(v.aluna_id);
        const nome = String((v as any).profiles?.nome || '').trim().split(' ')[0];
        enviados += await manda(v.aluna_id, { title: `Seu mês tá fechando${nome ? ', ' + nome : ''} 📊`, body: 'Vem ver quantos treinos você fez, as cargas que subiram e o que vem no próximo bloco.', url: './#seumes', tag: 'seu-mes' });
      }
    }
    return json({ ok: true, abertas: (abertas || []).length, enviados });
  }
  return json({ erro: 'acao' }, 400);
});
