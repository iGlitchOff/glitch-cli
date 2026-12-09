import { expect, it, vi } from 'vitest';
import { askDotOnSlack } from '../commands/dot-slack.js';

const env = { GLITCH_DOT_SLACK_TOKEN: 'xoxp-test', GLITCH_DOT_SLACK_DM: 'D123',
  GLITCH_DOT_SLACK_USER: 'U987', GLITCH_DOT_SLACK_OWNER: 'U123', GLITCH_DOT_SLACK_TEAM: 'T123' };
const ts = '1234567890.123456';
const json = (data: object) => Response.json({ok: true, ...data});
it('envía una sola vez como el dueño y solo lee respuestas del Dot en el hilo correspondiente', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(json({user_id: 'U123', team_id: 'T123'}))
    .mockResolvedValueOnce(json({channel: {id: 'D123', is_im: true, user: 'U987'}}))
    .mockResolvedValueOnce(json({channel: 'D123', ts}))
    .mockResolvedValueOnce(json({messages: [
      {user: 'U123', thread_ts: ts, ts: 'b', text: 'del dueño'},
      {user: 'U987', thread_ts: 'otro', ts: 'a', text: 'otro hilo'},
      {user: 'U987', thread_ts: ts, ts: 'c', text: 'Listo'},
    ]}));
  expect(await askDotOnSlack('hola', { env, request, pause: async () => undefined })).toBe('Listo');
  expect(request.mock.calls.map(([u]) => u.pathname)).toEqual(['/api/auth.test', '/api/conversations.info', '/api/chat.postMessage', '/api/conversations.replies']);
  expect(JSON.parse(request.mock.calls[2][1].body)).toMatchObject({channel: 'D123', mrkdwn: true, unfurl_links: false, text: expect.stringContaining('<@U987> hola')});
});
it('no envía si el destino no es el DM privado del Dot', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(json({user_id: 'U123', team_id: 'T123'}))
    .mockResolvedValueOnce(json({channel: {id: 'D123', is_im: true, user: 'U999'}}));
  await expect(askDotOnSlack('hola', { env, request })).rejects.toThrow('DM privado');
  expect(request).toHaveBeenCalledTimes(2);
});
it('no reenvía después de un timeout en el POST', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(json({user_id: 'U123', team_id: 'T123'}))
    .mockResolvedValueOnce(json({channel: {id: 'D123', is_im: true, user: 'U987'}}))
    .mockRejectedValueOnce(new Error('network error'));
  await expect(askDotOnSlack('hola', { env, request })).rejects.toThrow('Envío incierto');
  expect(request).toHaveBeenCalledTimes(3);
});
