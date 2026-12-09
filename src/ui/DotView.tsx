import React from 'react';
import { Box, Text } from 'ink';
import { InputBoxView, MAX_SLASH_ROWS, type InputBoxViewProps } from './InputBoxView.js';
import { DOT_STATUS, dotTranscriptRows, dotViewport, type DotEntry, type DotPhase } from './dotViewModel.js';
import { ProviderStrip } from './SessionSwitcherView.js';

const BADGES = {
  user: ['Tú', 'cyan'],
  dot: ['Dot', 'green'],
  notice: ['Info', 'gray'],
  error: ['Error', 'red'],
} as const;

export type DotViewProps = {
  rows: number;
  columns: number;
  entries: readonly DotEntry[];
  phase: DotPhase;
  back: number;
  input: Pick<InputBoxViewProps, 'inputText' | 'inputCursor' | 'maxInputBoxLines' | 'ctrlCPending' | 'matchingSlash' | 'suggestionIdx'>;
};

export function getDotViewWindow(entries: readonly DotEntry[], columns: number, rows: number, inputRows: number, back: number) {
  const height = Math.max(1, rows - 6 - Math.max(1, inputRows));
  return dotViewport(dotTranscriptRows(entries, Math.max(1, columns - 11)), height, back);
}

export function DotView({ rows, columns, entries, phase, back, input }: DotViewProps) {
  const viewport = getDotViewWindow(entries, columns, rows, Math.min(input.maxInputBoxLines, input.inputText.split('\n').length) + Math.min(MAX_SLASH_ROWS, input.matchingSlash.length), back);
  const waiting = phase === 'waiting' || phase === 'sending';
  return (
    <Box width={columns} height={rows} paddingX={1} flexDirection="column" overflow="hidden">
      <ProviderStrip current="dot" columns={columns} />
      <Box flexDirection="column" flexGrow={1} flexShrink={1} paddingX={1} overflow="hidden">
        {!entries.length && <Box flexDirection="column" marginTop={rows > 12 ? 1 : 0}>
          <Text bold>Tu Dot, en la terminal</Text>
          <Text dimColor wrap="truncate-end">Los mensajes se envían al canal privado de Slack.</Text>
          {rows >= 11 && <Text dimColor>/ayuda para ver qué puedes hacer aquí.</Text>}
        </Box>}
        {viewport.visible.map(row => (
          <Box key={row.key} flexShrink={0} height={1}>
            <Box width={7} flexShrink={0}><Text bold={row.label} color={BADGES[row.role][1]}>{row.label ? BADGES[row.role][0] : ''}</Text></Box>
            <Text wrap="truncate-end">{row.text || ' '}</Text>
          </Box>
        ))}
      </Box>
      <Box paddingX={1} flexShrink={0}>
        <Text color={waiting ? 'yellow' : phase === 'failed' ? 'red' : phase === 'answered' ? 'green' : 'gray'} wrap="truncate-end">
          {DOT_STATUS[phase] + (waiting ? ' · Esc cancela la espera' : '')}
        </Text>
        {viewport.offset > 0 && <Text color="cyan">{'  ·  +' + viewport.offset + ' abajo'}</Text>}
      </Box>
      <Box flexShrink={0} flexDirection="column">
        <InputBoxView {...input} columns={columns} userTurnCounter={0} editingQueueIdx={null}
          confirmDeleteQueueIdx={null} queuedPrompts={[]} placeholder={waiting ? 'Escribe el siguiente mensaje mientras esperas' : 'Mensaje para tu Dot o / para comandos'} />
      </Box>
      {rows >= 10 && <Box paddingX={1} flexShrink={0}><Text dimColor wrap="truncate-end">Enter enviar · RePág/AvPág historial · /ayuda</Text></Box>}
    </Box>
  );
}
