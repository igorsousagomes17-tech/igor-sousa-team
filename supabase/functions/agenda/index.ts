// Edge Function "agenda": leva as aulas presenciais do Igor pra agenda do Google (migração 046). Só o admin chama.
// Segredos: GOOGLE_SA_EMAIL e GOOGLE_SA_KEY (conta de serviço, chave privada PEM) e GOOGLE_CALENDAR_ID.
// A agenda precisa estar compartilhada com o e-mail da conta de serviço ("fazer alterações nos eventos").
// Cada aula tem sempre o mesmo id de evento, então repetir a sincronização nunca duplica. Mexe só nos eventos que ela criou.
// POST {} → {configurado, feitos, pendentes, falhas}. Verify JWT DESLIGADO: a função confere o login sozinha.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'content-type': 'application/json' } });
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const txt = (o: unknown) => b64(new TextEncoder().encode(JSON.stringify(o)));

async function tokenGoogle(email: string, pem: string) {
  const der = Uint8Array.from(atob(pem.replace(/\\n/g, '').replace(/-----[^-]+-----/g, '').replace(/\s/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const n = Math.floor(Date.now() / 1000);
  const corpo = `${txt({ alg: 'RS256', typ: 'JWT' })}.${txt({ iss: email, scope: 'https://www.googleapis.com/auth/calendar.events', aud: 'https://oauth2.googleapis.com/token', iat: n, exp: n + 3600 })}`;
  const ass = b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(corpo))));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${corpo}.${ass}` }) });
  const j = await r.json(); if (!j.access_token) throw new Error('login do Google recusado'); return j.access_token as string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'metodo' }, 405);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: { user } } = await db.auth.getUser((req.headers.get('authorization') || '').replace(/^Bearer /i, ''));
  if (!user) return json({ erro: 'login' }, 401);
  const { data: eu } = await db.from('profiles').select('role').eq('id', user.id).single();
  if (eu?.role !== 'admin') return json({ erro: 'permissao' }, 403);

  const email = Deno.env.get('GOOGLE_SA_EMAIL'), pem = Deno.env.get('GOOGLE_SA_KEY'), cal = Deno.env.get('GOOGLE_CALENDAR_ID');
  if (!email || !pem || !cal) return json({ configurado: false });
  try {
    const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
    const { data: fila, error } = await db.from('presencial_aulas').select('id,dia,hora,status,encaixe_de,atualizado_em,presencial_alunos(nome)').eq('agenda_ok', false).gte('dia', hoje).order('dia').order('hora').limit(60);
    if (error) throw error;
    let feitos = 0, falhas = 0;
    if (fila?.length) {
      const h = { authorization: `Bearer ${await tokenGoogle(email, pem)}`, 'content-type': 'application/json' };
      const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cal)}/events`;
      // deno-lint-ignore no-explicit-any
      const um = async (a: any) => {
        const id = 'aula' + a.id.replace(/-/g, '');
        let ok: boolean;
        if (['marcada', 'dada'].includes(a.status)) {
          const ini = `${a.dia}T${a.hora}`, f = new Date(`${ini}Z`); f.setUTCHours(f.getUTCHours() + 1);
          const ev = { id, status: 'confirmed', summary: `${a.presencial_alunos?.nome || 'Aluno'} · aula${a.encaixe_de ? ' (encaixe)' : ''}`,
            start: { dateTime: ini, timeZone: 'America/Sao_Paulo' }, end: { dateTime: f.toISOString().slice(0, 19), timeZone: 'America/Sao_Paulo' }, reminders: { useDefault: false } };
          let r = await fetch(`${base}/${id}`, { method: 'PUT', headers: h, body: JSON.stringify(ev) });
          if (r.status === 404) r = await fetch(base, { method: 'POST', headers: h, body: JSON.stringify(ev) });
          ok = r.ok;
        } else { const r = await fetch(`${base}/${id}`, { method: 'DELETE', headers: h }); ok = r.ok || r.status === 404 || r.status === 410; }
        // só marca como pronta se a aula não mudou enquanto a agenda respondia
        if (ok) { await db.from('presencial_aulas').update({ agenda_ok: true }).eq('id', a.id).eq('atualizado_em', a.atualizado_em); feitos++; } else falhas++;
      };
      for (let i = 0; i < fila.length; i += 5) await Promise.all(fila.slice(i, i + 5).map(um));
    }
    const { count } = await db.from('presencial_aulas').select('id', { count: 'exact', head: true }).eq('agenda_ok', false).gte('dia', hoje);
    return json({ configurado: true, feitos, falhas, pendentes: count || 0 });
  } catch (e) { console.error('agenda', (e as Error).message); return json({ configurado: true, erro: 'agenda' }, 502); }
});
