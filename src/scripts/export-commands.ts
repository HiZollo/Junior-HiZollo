/*
 * 
 * Copyright 2026 HiZollo Dev Team <https://github.com/hizollo>
 * 
 * This file is a part of Junior HiZollo.
 * 
 * Junior HiZollo is free software: you can redistribute it and/or 
 * modify it under the terms of the GNU General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 * 
 * Junior HiZollo is distributed in the hope that it will be useful, 
 * but WITHOUT ANY WARRANTY; without even the implied warranty of 
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with Junior HiZollo. If not, see <https://www.gnu.org/licenses/>.
 */
import path from 'node:path';
import { ApplicationCommandOptionType as DiscordOptionType } from 'discord-api-types/v10';
import constant from '@root/constant.json';
import { CommandLoader } from '../classes/CommandLoader';
import { CommandGroup } from '../classes/CommandGroup';
import { CommandHelpRenderer } from '../classes/CommandHelpRenderer';
import { Translator } from '../classes/Translator';
import { CommandOptionType, CommandType } from '../typings/enums';
import type { Command } from '../classes/Command';
import { HZCommandOptionData } from '../typings/types';

export type OptionTypeName =
  | 'unknown'
  | 'subcommand'
  | 'subcommand-group'
  | 'string'
  | 'emoji'
  | 'integer'
  | 'boolean'
  | 'user'
  | 'member'
  | 'channel'
  | 'role'
  | 'mentionable'
  | 'number'
  | 'attachment';

const CUSTOM_OPTION_TYPES: Record<CommandOptionType, OptionTypeName> = {
  [CommandOptionType.Subcommand]: 'subcommand',
  [CommandOptionType.SubcommandGroup]: 'subcommand-group',
  [CommandOptionType.String]: 'string',
  [CommandOptionType.Emoji]: 'emoji',
  [CommandOptionType.Integer]: 'integer',
  [CommandOptionType.Boolean]: 'boolean',
  [CommandOptionType.User]: 'user',
  [CommandOptionType.Member]: 'member',
  [CommandOptionType.Channel]: 'channel',
  [CommandOptionType.Role]: 'role',
  [CommandOptionType.Mentionable]: 'mentionable',
  [CommandOptionType.Number]: 'number',
  [CommandOptionType.Attachment]: 'attachment',
};

const DISCORD_OPTION_TYPES: Record<DiscordOptionType, OptionTypeName> = {
  [DiscordOptionType.Subcommand]: 'subcommand',
  [DiscordOptionType.SubcommandGroup]: 'subcommand-group',
  [DiscordOptionType.String]: 'string',
  [DiscordOptionType.Integer]: 'integer',
  [DiscordOptionType.Boolean]: 'boolean',
  [DiscordOptionType.User]: 'user',
  [DiscordOptionType.Channel]: 'channel',
  [DiscordOptionType.Role]: 'role',
  [DiscordOptionType.Mentionable]: 'mentionable',
  [DiscordOptionType.Number]: 'number',
  [DiscordOptionType.Attachment]: 'attachment',
};

function getOptionTypeName(o: HZCommandOptionData):  OptionTypeName{
  if (o.parseAs !== undefined) return CUSTOM_OPTION_TYPES[o.parseAs];
  return DISCORD_OPTION_TYPES[o.type as DiscordOptionType] ?? 'unknown';
}

const serialize = (cmd: Command): Record<string, unknown> => ({
  name: cmd.name,
  description: cmd.description,
  ...(cmd.aliases?.length ? { aliases: cmd.aliases } : {}),
  ...(cmd.options?.length ? {
    options: cmd.options.map((o) => ({
      name: o.name,
      description: o.description,
      type: getOptionTypeName(o),
      required: !!o.required,
      ...('choices' in o && o.choices?.length ? { choices: o.choices } : {}),
      ...('minValue' in o && o.minValue != null ? { minValue: o.minValue } : {}),
      ...('maxValue' in o && o.maxValue != null ? { maxValue: o.maxValue } : {}),
      ...(o.repeat ? { repeat: true } : {}),
    })),
  } : {}),
  ...(cmd instanceof CommandGroup ? {
    children: [...cmd.children.values()]
      .filter((c) => c.type !== CommandType.Developer)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(serialize),
  } : {}),
});

const cmds = CommandLoader.load(path.join(__dirname, '../commands'));
// 分類順序與可見規則都跟 help 指令一致，網站會直接照這份資料顯示
const categories = Object.values(CommandType)
  .filter((type): type is CommandType => typeof type === 'number')
  .map((type) => ({
    id: CommandType[type],
    title: Translator.getCommandTypeChinese(type),
    description: Translator.getCommandTypeChineseDescription(type),
    commands: [...cmds.values()]
      .filter((c) => c.type === type && CommandHelpRenderer.isCommandVisible(c, false))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(serialize),
  }))
  .filter((cat) => cat.commands.length > 0);

console.log(JSON.stringify({ generatedFrom: 'HiZollo/Junior-HiZollo', version: constant.bot.version, categories }));
