import React from 'react';
import { renderToString } from 'ink';
import { expect, it } from 'vitest';
import { DotView } from '../ui/DotView.js';
import { dotTranscriptRows, dotViewport, moveChoice } from '../ui/dotViewModel.js';
import { ProviderStrip, SessionPicker } from '../ui/SessionSwitcherView.js';
import { matchTuiCommands } from '../ui/tuiCommands.js';

it('distingue roles, conserva saltos y permite volver al final', () => {
  const lines = dotTranscriptRows([
    { id: 1, role: 'user', text: '🙂🙂 reinicio\nsí' },
    { id: 2, role: 'dot', text: 'Una\nrespuesta' },
  ], 5);
  expect(lines.filter(row => row.label).map(row => row.role)).toEqual(['user', 'dot']);
  expect(lines[0]?.text.trim()).toBe('🙂🙂');
  expect(dotViewport(lines, 2, 0).visible.map(row => row.text).join('')).toBe('respuesta');
  expect(dotViewport(lines, 2, 100).visible[0]).toBe(lines[0]);
});

it('solo sugiere comandos admitidos en Dot y completa el selector', () => {
  expect(matchTuiCommands('/', true).map(item => item.cmd)).toEqual(['/switch', '/new', '/version', '/help', '/exit']);
  expect(matchTuiCommands('/sesión ch', true).map(item => item.cmd)).toEqual(['/switch chatgpt']);
  expect(matchTuiCommands('/modelo', false)[0]?.cmd).toBe('/model');
  expect(moveChoice(0, -1, 4)).toBe(3);
  expect(moveChoice(3, 1, 4)).toBe(0);
});

it('un terminal angosto muestra la entrega y la selección actual', () => {
  const rendered = renderToString(
    <DotView rows={13} columns={45} phase="waiting" back={0}
      entries={[{ id: 1, role: 'user', text: 'Hola' }]}
      input={{inputText:'', inputCursor:0,maxInputBoxLines:2, ctrlCPending:false,matchingSlash:[],suggestionIdx:0}} />,
    { columns: 45 },
  );
  expect(rendered).toContain('ChatGPT DOT');
  expect(rendered).toContain('Enviado');
  expect(rendered).toContain('Hola');
  expect(rendered.split('\n').length).toBeLessThanOrEqual(13);
  const picker = renderToString(<SessionPicker index={1} current="dot" rows={9} />, {columns: 45});
  expect(picker).toContain('ChatGPT DOT (actual)');
  expect(renderToString(<ProviderStrip current="chatgpt" columns={85} />, {columns: 85})).toContain('API de OpenAI');
});
