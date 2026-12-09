import { useEffect, useRef, useState } from 'react';
import { askDotOnSlack } from '../commands/dot-slack.js';
import type { DotEntry, DotPhase, DotRole } from './dotViewModel.js';

export function useDotConversation() {
  const [entries, setEntries] = useState<DotEntry[]>([]);
  const [phase, setPhase] = useState<DotPhase>('idle');
  const [back, setBack] = useState(0);
  const request = useRef<AbortController | null>(null);
  const counter = useRef(0);
  useEffect(() => () => request.current?.abort(), []);

  function add(text: string, role: DotRole = 'notice') {
    const id = ++counter.current;
    setEntries(prev => [...prev.slice(-99), { id, role, text }]);
  }

  function send(prompt: string) {
    if (request.current) return;
    const ctrl = new AbortController();
    request.current = ctrl;
    setPhase('sending');
    setBack(0);
    add(prompt, 'user');
    const active = () => !ctrl.signal.aborted && request.current === ctrl;
    void askDotOnSlack(prompt, { signal: ctrl.signal, onSent: () => { if (active()) setPhase('waiting'); } })
      .then(answer => { if (active()) { add(answer, 'dot'); setPhase('answered'); } })
      .catch(err => { if (active()) { add(err instanceof Error ? err.message : String(err), 'error'); setPhase('failed'); } })
      .finally(() => { if (request.current === ctrl) request.current = null; });
  }

  function stop() {
    if (!request.current) return false;
    const active = request.current;
    request.current = null;
    active.abort();
    setPhase('stopped');
    setBack(0);
    add('Se detuvo la espera. Si Slack recibió el mensaje, seguirá en el canal.');
    return true;
  }

  function clear() {
    if (request.current) {
      add('Pulsa Esc para detener la espera antes de limpiar la vista.');
      setBack(0);
      return;
    }
    setEntries([]);
    setBack(0);
    setPhase('idle');
  }

  return { entries, phase, back, setBack, add, send, stop, clear, isPending: () => request.current !== null };
}
