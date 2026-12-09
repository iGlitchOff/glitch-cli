export type TuiSessionTarget = 'dot' | 'gemini' | 'api' | 'chatgpt' | 'list';
export const SWITCH_MENU = 'ChatGPT: /switch chatgpt  •  ChatGPT DOT: /switch dot  •  Gemini: /switch gemini';

export function parseTuiSessionCommand(raw: string): TuiSessionTarget | undefined {
  const cmd = raw.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
  if (/^\/(?:switch|sesion|session)$/.test(cmd)) return 'list';
  if (/^\/(?:switch|sesion|session|modelo|model) (?:dot|chatgpt[- ]dot)$/.test(cmd)) return 'dot';
  if (/^\/(?:switch|sesion|session) (?:gemini|vertex)$/.test(cmd)) return 'gemini';
  if (/^\/(?:switch|sesion|session) (?:chatgpt|openai)$/.test(cmd)) return 'chatgpt';
  if (/^\/(?:switch|sesion|session) (?:api|custom)$/.test(cmd)) return 'api';
}

export function isOfficialOpenAiUrl(raw?: string): boolean {
  try {
    const u = new URL(raw ?? '');
    return u.origin === 'https://api.openai.com' && !u.username && !u.password && !u.search && !u.hash &&
      /^\/(?:v1(?:\/(?:responses|chat\/completions))?\/?)?$/.test(u.pathname);
  } catch { return false; }
}
