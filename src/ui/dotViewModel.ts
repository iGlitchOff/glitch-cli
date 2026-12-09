export type DotRole = 'user' | 'dot' | 'notice' | 'error';
export type DotPhase = 'idle' | 'sending' | 'waiting' | 'answered' | 'stopped' | 'failed';
export type DotEntry = { id: number; role: DotRole; text: string };
export type DotRow = { key: string; role: DotRole; text: string; label: boolean };

export const DOT_STATUS: Record<DotPhase, string> = {
  idle: 'Listo para escribir',
  sending: 'Conectando con Slack',
  waiting: 'Enviado · esperando al Dot',
  answered: 'Respuesta recibida',
  stopped: 'Dejaste de esperar',
  failed: 'La consulta no se completó',
};

export function dotTranscriptRows(entries: readonly DotEntry[], width: number): DotRow[] {
  // Conservador con caracteres anchos: la línea nunca se corta entre pares sustitutos.
  const capacity = Math.max(1, width);
  return entries.flatMap(entry => {
    let index = 0;
    return entry.text.replace(/\r\n?/g, '\n').split('\n').flatMap(line => {
      const fragments: string[] = [];
      let row = '', cells = 0;
      for (const char of line.replace(/\t/g, '  ').replace(/[\x00-\x1f\x7f-\x9f]/g, '')) {
        const cp = char.codePointAt(0)!;
        const size = /\p{Mark}/u.test(char) || cp === 0x200d ? 0 : cp >= 0x1100 ? 2 : 1;
        if (row && cells + size > capacity) {
          fragments.push(row);
          row = '';
          cells = 0;
        }
        row += char;
        cells += size;
      }
      fragments.push(row);
      return fragments.map(text => {
        const i = index++;
        return { key: entry.id + ':' + i, role: entry.role, text, label: i === 0 };
      });
    });
  });
}

export function dotViewport<T>(lines: readonly T[], height: number, back: number) {
  const size = Math.max(1, height);
  const maxBack = Math.max(0, lines.length - size);
  const offset = Math.min(maxBack, Math.max(0, back));
  const end = lines.length - offset;
  return { visible: lines.slice(Math.max(0, end - size), end), offset, maxBack };
}

export function moveChoice(index: number, delta: number, count: number): number {
  return count > 0 ? ((index + delta) % count + count) % count : 0;
}
