import { runSlackSetup } from './dot-slack-auth.js';
import { askDotOnSlack } from './dot-slack.js';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const DOT_HELP = 'glitch dot [--url] — abre tu Dot real de ChatGPT. Con glitch dot ask "mensaje" usa el canal privado del Dot en Slack (configura con glitch dot slack-setup).';

export function validateDotUrl(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length > 4096) throw new Error('Falta un enlace válido del Dot.');
  const u = new URL(raw);
  if (u.origin !== 'https://chatgpt.com' || u.pathname !== '/dots' || u.username || u.password || u.hash) {
    throw new Error('Solo se acepta un enlace de https://chatgpt.com/dots de tu cuenta.');
  }
  const queryKeys = [...u.searchParams.keys()];
  const id = u.searchParams.get('id');
  if (new Set(queryKeys).size !== queryKeys.length ||
      queryKeys.some((k) => k !== 'id' && k !== 'message_id') ||
      !id || !/^[a-zA-Z0-9_~.-]{1,200}$/.test(id) ||
      (u.searchParams.has('message_id') && !/^[a-zA-Z0-9_~.-]{1,200}$/.test(u.searchParams.get('message_id') ?? ''))) {
    throw new Error('El enlace debe apuntar a tu Dot, no a una página genérica.');
  }
  return u.toString();
}

export async function openDotInDefaultBrowser(url: string): Promise<void> {
  const bin = process.platform === 'win32'
    ? path.join(process.env['SystemRoot'] || 'C:\\Windows', 'explorer.exe')
    : process.platform === 'darwin' ? '/usr/bin/open' : 'xdg-open';
  await new Promise<void>((resolve, reject) => {
    const proc = spawn(bin, [url], { detached: true, stdio: 'ignore', shell: false });
    proc.once('error', reject);
    proc.once('spawn', () => { proc.unref(); resolve(); });
  });
}

export async function runDotCommand(
  args: readonly string[],
  deps: { readUri?: () => Promise<unknown>; open?: (url: string) => Promise<void>; log?: (x: string) => void } = {},
): Promise<void> {
  const log = deps.log ?? console.log;
  if (args.length === 1 && args[0] === 'slack-setup') { await runSlackSetup(); return; }
  if (args[0] === 'ask') {
    const prompt = args.slice(1).join(' ').trim();
    if (!prompt) throw new Error('Uso: glitch dot ask "tu mensaje"');
    log(await askDotOnSlack(prompt, { onSent: () => log('Enviado al DM de Slack. Esperando respuesta…') }));
    return;
  }
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
    log(DOT_HELP);
    return;
  }
  if (args.length > 1 || (args.length === 1 && args[0] !== '--url')) {
    throw new Error(DOT_HELP);
  }
  const raw = await (deps.readUri ?? (async () => {
    const cfg = path.join(os.homedir(), '.glitch', 'dot-link.json');
    try { return (JSON.parse(await readFile(cfg, 'utf8')) as { url?: unknown }).url; }
    catch { throw new Error('Falta el enlace de tu Dot en la configuración local de GlitchCLI.'); }
  }))();
  const url = validateDotUrl(raw);
  if (args[0] === '--url') { log(url); return; }
  await (deps.open ?? openDotInDefaultBrowser)(url);
  log('Enlace enviado al navegador. Tu historial y permisos siguen en ChatGPT.');
}
