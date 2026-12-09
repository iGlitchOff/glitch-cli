import { runSlackSetup } from './dot-slack-auth.js';
import { askDotOnSlack } from './dot-slack.js';
import { spawn } from 'node:child_process';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

export const DOT_HELP = [
  'glitch dot [--url]: abre o muestra el enlace web guardado.',
  'glitch dot set-id "ID": cambia el Dot del enlace web.',
  'glitch dot set-url "ENLACE": guarda el Dot del enlace, sin anclar un mensaje anterior.',
  'glitch dot ask "mensaje": habla con el Dot por Slack (configura con glitch dot slack-setup).',
].join('\n');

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

async function saveDotUrl(file: string, url: string): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  const temp = file + '.' + randomUUID() + '.tmp';
  await writeFile(temp, JSON.stringify({ url }) + '\n', { encoding: 'utf8', flag: 'wx', mode: 0o600 });
  try { await rename(temp, file); }
  finally { await rm(temp, { force: true }); }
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
  deps: { configPath?: string; readUri?: () => Promise<unknown>; open?: (url: string) => Promise<void>; log?: (x: string) => void } = {},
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
  const cfg = deps.configPath ?? path.join(os.homedir(), '.glitch', 'dot-link.json');
  if (args[0] === 'set-id' || args[0] === 'set-url') {
    const value = args[1]?.trim();
    if (args.length !== 2 || !value) throw new Error(DOT_HELP);
    const input = new URL('https://chatgpt.com/dots');
    input.searchParams.set('id', value);
    const target = new URL(validateDotUrl(args[0] === 'set-id' ? input.toString() : value));
    target.searchParams.delete('message_id');
    await saveDotUrl(cfg, target.toString());
    log('Enlace del Dot actualizado. Usa glitch dot para abrirlo o glitch dot --url para comprobarlo.');
    return;
  }
  if (args.length > 1 || (args.length === 1 && args[0] !== '--url')) {
    throw new Error(DOT_HELP);
  }
  const raw = await (deps.readUri ?? (async () => {
    try { return (JSON.parse(await readFile(cfg, 'utf8')) as { url?: unknown }).url; }
    catch { throw new Error('Falta el enlace de tu Dot. Usa glitch dot set-id o glitch dot set-url.'); }
  }))();
  const url = validateDotUrl(raw);
  if (args[0] === '--url') { log(url); return; }
  await (deps.open ?? openDotInDefaultBrowser)(url);
  log('Enlace enviado al navegador. Tu historial y permisos siguen en ChatGPT.');
}
