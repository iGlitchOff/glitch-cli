import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { readSlackCredential } from './dot-slack-auth.js';
import { setTimeout as delay } from 'node:timers/promises';

type Slack = Record<string, unknown>;
type Options = { env?: NodeJS.ProcessEnv; request?: typeof fetch; pause?: (ms: number) => Promise<void>; polls?: number; signal?: AbortSignal; onSent?: (id: string) => void };

type SlackRoute = { channel?: string; dot?: string; owner?: string; team?: string };
async function readSlackConfig(): Promise<SlackRoute> {
  try {
    const data = JSON.parse(await readFile(path.join(homedir(), '.glitch', 'dot-slack.json'), 'utf8')) as Record<string, unknown>;
    return { channel: String(data.channel ?? ''), dot: String(data.dot ?? ''), owner: String(data.owner ?? ''), team: String(data.team ?? '') };
  } catch { return {}; }
}

export async function askDotOnSlack(prompt: string, options: Options = {}): Promise<string> {
  const env = options.env ?? process.env;
  const token = env['GLITCH_DOT_SLACK_TOKEN'] ?? (options.env ? '' : await readSlackCredential());
  const local = options.env ? {} : await readSlackConfig();
  const dm = env['GLITCH_DOT_SLACK_DM'] ?? local.channel ?? '';
  const dot = env['GLITCH_DOT_SLACK_USER'] ?? local.dot ?? '';
  const owner = env['GLITCH_DOT_SLACK_OWNER'] ?? local.owner ?? '';
  const team = env['GLITCH_DOT_SLACK_TEAM'] ?? local.team ?? '';
  if (!/^xoxp-[A-Za-z0-9-]+$/.test(token) || !/^[DCG][A-Z0-9]+$/.test(dm) ||
      !/^[UW][A-Z0-9]+$/.test(dot) || !/^[UW][A-Z0-9]+$/.test(owner) ||
      !/^T[A-Z0-9]+$/.test(team) || dot === owner) {
    throw new Error('Falta configurar el DM privado de tu Dot y una autorización de usuario de Slack.');
  }
  if (!prompt.trim() || prompt.length > 3500) throw new Error('Escribe un mensaje de 1 a 3500 caracteres.');

  const request = options.request ?? fetch;
  async function api(method: string, args: Record<string, unknown> = {}, post = false): Promise<Slack> {
    const u = new URL('https://slack.com/api/' + method);
    if (!post) for (const [key, value] of Object.entries(args)) u.searchParams.set(key, String(value));
    let r: Response;
    try {
      r = await request(u, { method: post ? 'POST' : 'GET', redirect: 'error', signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
        headers: { Authorization: 'Bearer ' + token, ...(post ? { 'Content-Type': 'application/json; charset=utf-8' } : {}) },
        ...(post ? { body: JSON.stringify(args) } : {}) });
    } catch {
      throw new Error(post ? 'Envío incierto: revisa el DM antes de reenviar.' : 'No pude consultar Slack.');
    }
    if (r.status === 429) return { throttled: Math.max(1, Math.min(60, Number(r.headers.get('Retry-After')) || 10)) };
    if (!r.ok) throw new Error(post ? 'Slack no confirmó el envío: revisa el DM.' : 'Slack no respondió correctamente.');
    let result: Slack;
    try { result = await r.json() as Slack; }
    catch { throw new Error(post ? 'Slack no confirmó el envío: revisa el DM.' : 'Respuesta inválida de Slack.'); }
    if (!result?.ok) {
      const code = typeof result?.error === 'string' && /^[a-z_]{1,50}$/.test(result.error) ? result.error : 'unknown';
      if (code === 'missing_scope') {
        const needed = method === 'conversations.replies' ? 'groups:history' : method === 'chat.postMessage' ? 'chat:write' : 'groups:read';
        const scope = dm.startsWith('D') ? needed.replace('groups:', 'im:') : needed;
        throw new Error('La app de Slack necesita ' + scope + ' en User Token Scopes. Reinstálala en tu workspace y ejecuta glitch dot slack-setup.');
      }
      throw new Error('Slack: ' + code);
    }
    return result;
  }

  const auth = await api('auth.test');
  if (auth.user_id !== owner || auth.team_id !== team) throw new Error('La autorización no es del dueño o del espacio de Slack configurado.');
  const info = (await api('conversations.info', { channel: dm })).channel as Slack | undefined;
  if (dm.startsWith('D')) {
    if (info?.id !== dm || info.is_im !== true || info.user !== dot) throw new Error('El destino no es el DM privado del Dot configurado.');
  } else {
    if (info?.id !== dm || info.is_private !== true || info.is_shared === true || info.is_ext_shared === true || info.is_member !== true) {
      throw new Error('El destino no es el canal privado del Dot configurado.');
    }
    const membership = await api('conversations.members', { channel: dm, limit: 100 });
    const members = membership.members;
    const page = membership.response_metadata as Slack | undefined;
    if (!Array.isArray(members) || members.length !== 2 || !members.includes(dot) || !members.includes(owner) || page?.next_cursor) {
      throw new Error('El canal privado solo puede contenerte a ti y al Dot. No se envió nada.');
    }
  }
  const safeText = prompt.trim().replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
  const sent = await api('chat.postMessage', { channel: dm, text: '<@' + dot + '> ' + safeText + '\n\nRespóndeme en el hilo de este mensaje.', mrkdwn: true, unfurl_links: false, unfurl_media: false }, true);
  if (sent.throttled) throw new Error('Slack limitó el envío. No se reintentó.');
  const ts = sent.ts;
  if (sent.channel !== dm || typeof ts !== 'string' || !/^\d{9,}\.\d+$/.test(ts)) throw new Error('Slack no confirmó el envío: revisa el DM.');
  options.onSent?.(ts);
  const pause = options.pause ?? (ms => delay(ms, undefined, { signal: options.signal }));
  for (let i = 0, waitMs = 6500; i < (options.polls ?? 28); i++) {
    await pause(waitMs);
    const result = await api('conversations.replies', { channel: dm, ts, limit: 15 });
    if (typeof result.throttled === 'number') { waitMs = result.throttled * 1000; continue; }
    waitMs = 6500;
    const messages = Array.isArray(result.messages) ? result.messages as Slack[] : [];
    const answer = messages
      .filter(m => m.user === dot && m.ts !== ts && m.thread_ts === ts && typeof m.text === 'string')
      .map(m => (m.text as string).replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, '').trim())
      .filter(Boolean);
    if (answer.length) return answer.join('\n\n');
  }
  throw new Error('El mensaje se envió, pero no llegó una respuesta del Dot en el hilo. Revisa su DM; no se reenvió.');
}
