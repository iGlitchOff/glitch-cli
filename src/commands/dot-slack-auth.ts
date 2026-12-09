import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ps1 = fileURLToPath(new URL('../../dot-slack-setup.ps1', import.meta.url));
const executable = () => path.join(process.env['SystemRoot'] || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const args = ['-NoLogo', '-NoProfile', '-File', ps1];

export async function runSlackSetup(): Promise<void> {
  if (process.platform !== 'win32' || !process.stdin.isTTY) throw new Error('Ejecuta la configuración en una terminal interactiva de Windows.');
  await new Promise<void>((resolve, reject) => {
    const p = spawn(executable(), args, { stdio: 'inherit', shell: false });
    p.once('error', () => reject(new Error('No pude iniciar la configuración local.')));
    p.once('close', code => code === 0 ? resolve() : reject(new Error('No se completó la autorización de Slack.')));
  });
}

export async function readSlackCredential(): Promise<string> {
  if (process.platform !== 'win32') return '';
  try {
    const { stdout } = await promisify(execFile)(executable(), [...args, '-ReadToken'], { windowsHide: true, timeout: 7000, shell: false });
    return stdout.trim();
  } catch { return ''; }
}
