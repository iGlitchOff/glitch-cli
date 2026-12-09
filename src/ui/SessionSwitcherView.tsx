import React from 'react';
import { Box, Text } from 'ink';
import type { GlitchSettings } from '../config/settings.js';
import { isOfficialOpenAiUrl } from '../commands/session-mode.js';

export const SESSION_CHOICES = [
  { id: 'gemini', label: 'Gemini', detail: 'Google Vertex AI' },
  { id: 'dot', label: 'ChatGPT DOT', detail: 'Tu Dot por Slack privado' },
  { id: 'chatgpt', label: 'ChatGPT', detail: 'API de OpenAI' },
  { id: 'api', label: 'API', detail: 'Proveedor compatible personalizado' },
] as const;
export type SessionChoice = typeof SESSION_CHOICES[number]['id'];

export function currentSessionChoice(settings: GlitchSettings, dot: boolean): SessionChoice {
  if (dot) return 'dot';
  if (settings.provider !== 'custom') return 'gemini';
  return isOfficialOpenAiUrl(settings.custom?.baseUrl) ? 'chatgpt' : 'api';
}

export function ProviderStrip({ current, columns }: { current: SessionChoice; columns: number }) {
  const active = SESSION_CHOICES.find(item => item.id === current)!;
  const compact = columns < 72;
  return (
    <Box flexDirection="row" columnGap={2} paddingX={1} flexShrink={0}>
      <Text bold color="cyan">{compact ? active.label : 'Sesión / ' + active.label}</Text>
      {!compact && <Text color="gray" dimColor>{active.detail}</Text>}
      <Text wrap="truncate-end" color="gray">{'/switch · cambiar'}</Text>
    </Box>
  );
}

export function SessionPicker({ index, current, rows }: { index: number; current: SessionChoice; rows: number }) {
  const window = Math.min(SESSION_CHOICES.length, Math.max(1, rows - 5));
  const start = Math.min(index, SESSION_CHOICES.length - window);
  return (
    <Box flexDirection="column" borderStyle="round" borderColor="cyan" paddingX={1} flexShrink={0}>
      <Text bold color="cyan">Cambiar sesión</Text>
      {SESSION_CHOICES.slice(start, start + window).map((item, i) => (
        <Text key={item.id} wrap="truncate-end" color={i + start === index ? 'cyan' : 'white'} bold={i + start === index}>
          {(i + start === index ? '› ' : '  ') + item.label + (current === item.id ? ' (actual)' : '') + '  ·  ' + item.detail}
        </Text>
      ))}
      <Text wrap="truncate-end" dimColor>↑ ↓ mover · Enter elegir · Esc volver</Text>
    </Box>
  );
}
