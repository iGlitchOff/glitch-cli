import { matchSlashCommands, type SlashCommandEntry } from '../commands/slashRegistry.js';
import { SESSION_CHOICES } from './SessionSwitcherView.js';

const DOT_COMMANDS = new Set(['/switch', '/help', '/new', '/exit', '/version']);

export function matchTuiCommands(input: string, dotMode: boolean): SlashCommandEntry[] {
  const raw = input.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const match = /^\/(?:switch|session|sesion)\s+([a-z-]*)$/.exec(raw);
  if (match) return SESSION_CHOICES.filter(choice => choice.id.startsWith(match[1]!)).map(choice => ({
    cmd: '/switch ' + choice.id, displayCmd: '/switch ' + choice.id, aliases: [],
    desc: choice.detail,
  }));
  const list = matchSlashCommands(raw);
  return dotMode ? list.filter(entry => DOT_COMMANDS.has(entry.cmd)) : list;
}
