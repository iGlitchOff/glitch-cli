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
});
