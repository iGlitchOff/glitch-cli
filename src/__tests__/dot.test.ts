import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { runDotCommand, validateDotUrl } from '../commands/dot.js';

const valid = 'https://chatgpt.com/dots?id=test-dot~user&message_id=Sentinel_test';
describe('glitch dot', () => {
  it('solo abre la conversación del Dot y no un enlace arbitrario', async () => {
    const open = vi.fn().mockResolvedValue(undefined);
    await runDotCommand([], { readUri: async () => valid, open, log: vi.fn() });
    expect(open).toHaveBeenCalledWith(valid);
    for (const u of ['https://example.com/dots?id=test', 'https://chatgpt.com/dots', 'https://chatgpt.com/dots?id=x&id=y', 'https://chatgpt.com/dots?id=test&next=evil', 'https://a@chatgpt.com/dots?id=test']) {
      expect(() => validateDotUrl(u)).toThrow();
    }
  });
  it('consulta el enlace sin abrir navegador y no finge modo terminal', async () => {
    const log = vi.fn(), open = vi.fn();
    await runDotCommand(['--url'], { readUri: async () => valid, open, log });
    expect(log).toHaveBeenCalledWith(valid);
    expect(open).not.toHaveBeenCalled();
    await expect(runDotCommand(['--prompt', 'hola'], { open })).rejects.toThrow();
  });
  it('reemplaza el ID guardado sin reinstalar ni abrir el navegador', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'glitch-dot-'));
    const args = { configPath: path.join(dir, 'dot-link.json'), log: vi.fn(), open: vi.fn() };
    try {
      await runDotCommand(['set-url', valid], args);
      await runDotCommand(['--url'], args);
      expect(args.log).toHaveBeenLastCalledWith('https://chatgpt.com/dots?id=test-dot%7Euser');
      await runDotCommand(['set-id', 'otro-dot~user'], args);
      await expect(runDotCommand(['set-id', 'mal&id=otro'], args)).rejects.toThrow();
      await expect(runDotCommand(['set-url', 'https://example.com/dots?id=otro'], args)).rejects.toThrow();
      expect(args.open).not.toHaveBeenCalled();
      await runDotCommand([], args);
      expect(args.open).toHaveBeenCalledWith('https://chatgpt.com/dots?id=otro-dot%7Euser');
    } finally { await rm(dir, { force: true, recursive: true }); }
  });
});
