import { expect, it, vi } from 'vitest';
import { isOfficialOpenAiUrl, parseTuiSessionCommand } from '../commands/session-mode.js';
import { askDotOnSlack } from '../commands/dot-slack.js';

it('separa Dot, Gemini y API y no interpreta mensajes normales como cambios', () => {
  expect(parseTuiSessionCommand('/sesión DOT')).toBe('dot');
  expect(parseTuiSessionCommand('/switch ChatGPT DOT')).toBe('dot');
  expect(parseTuiSessionCommand('/switch ChatGPT')).toBe('chatgpt');
  expect(parseTuiSessionCommand('/switch Gemini')).toBe('gemini');
  expect(isOfficialOpenAiUrl('https://api.openai.com/v1/responses')).toBe(true);
  expect(isOfficialOpenAiUrl('https://api.openai.com.evil.test/v1')).toBe(false);
  expect(parseTuiSessionCommand('/modelo dot')).toBe('dot');
  expect(parseTuiSessionCommand('/sesion gemini')).toBe('gemini');
  expect(parseTuiSessionCommand('/sesion api')).toBe('api');
  expect(parseTuiSessionCommand('sesion dot')).toBeUndefined();
  expect(parseTuiSessionCommand('/modelo gemini-4-argon')).toBeUndefined();
});

const env = { GLITCH_DOT_SLACK_TOKEN: 'xoxp-test', GLITCH_DOT_SLACK_DM: 'C123',
  GLITCH_DOT_SLACK_USER: 'U987', GLITCH_DOT_SLACK_OWNER: 'U123', GLITCH_DOT_SLACK_TEAM: 'T123' };
const json = (data: object) => Response.json({ok: true, ...data});
it('bloquea terceros en el canal privado antes de transmitir el prompt', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(json({user_id: 'U123', team_id: 'T123'}))
    .mockResolvedValueOnce(json({channel: {id:'C123', is_private:true, is_member:true}}))
    .mockResolvedValueOnce(json({members: ['U123','U987','U999']}));
  await expect(askDotOnSlack('mensaje privado', {env, request})).rejects.toThrow('solo puede contenerte');
  expect(request.mock.calls.map(([u]) => u.pathname)).toEqual(['/api/auth.test', '/api/conversations.info', '/api/conversations.members']);
});
it('manda al Dot y devuelve la respuesta de su hilo en el canal privado', async () => {
  const ts = '1234567890.123456';
  const request = vi.fn()
    .mockResolvedValueOnce(json({user_id: 'U123', team_id: 'T123'}))
    .mockResolvedValueOnce(json({channel: {id:'C123', is_private:true, is_member:true}}))
    .mockResolvedValueOnce(json({members: ['U123','U987']}))
    .mockResolvedValueOnce(json({channel:'C123',ts}))
    .mockResolvedValueOnce(json({messages: [{user:'U987', thread_ts:ts, ts:'x', text:'pong'}]}));
  expect(await askDotOnSlack('hola <@U999>', {env, request, pause: async () => {}})).toBe('pong');
  expect(JSON.parse(request.mock.calls[3][1].body).text).toContain('<@U987> hola &lt;@U999&gt;');
});
