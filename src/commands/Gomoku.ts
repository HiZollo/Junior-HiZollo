/*
 * 
 * Copyright 2022 HiZollo Dev Team <https://github.com/hizollo>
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

import { DjsGomoku } from "../classes/djsgames";
import { ApplicationCommandOptionType, GuildMember, PermissionFlagsBits } from "discord.js";
import { Command } from "../classes/Command";
import { Source } from "../classes/Source";
import { CommandOptionType, CommandType } from "../typings/enums";
import gameString from "../features/info/gameString";

const { symbols } = gameString.gomoku;

export default class Gomoku extends Command<[GuildMember]> {
  constructor() {
    super({ 
      type: CommandType.MultiPlayerGame, 
      name: 'gomoku', 
      description: '開啟一場 13 路五子棋遊戲', 
      extraDescription:
        `**遊戲規則：**\n`+
        `遊戲中的兩位玩家會輪流下棋，使用指令者為先手（${symbols[0]}），對手為後手（${symbols[1]}）\n`+
        `第一個將自己的五顆棋子連成一直線（直、橫、對角線都可以）的玩家獲勝\n`+
        `當你決定好你的落子位置時，你要先往上對應英文，再往左對應數字，並在頻道輸入該格子的對應編號來下棋，如 \`a3\` 或 \`g12\`\n`+
        `注意當其中一名玩家閒置超過 2 分鐘時，就會被移出遊戲，並由對手獲勝`,
      aliases: ['gmk'], 
      options: [{
        type: ApplicationCommandOptionType.User, 
        parseAs: CommandOptionType.Member, 
        name: '對手', 
        description: '指定你的對手', 
        required: true
      }], 
      permissions: {
        bot: [PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.SendMessages, PermissionFlagsBits.UseExternalEmojis, PermissionFlagsBits.ViewChannel]
      },
    });
  }

  public async execute(source: Source, [opponent]: [GuildMember]): Promise<void> {
    const playerOptions = [source.user, opponent.user]
      .map(({ username, id, bot }) => ({ username, id, bot }))
      .filter((user, i, arr) => i === arr.findIndex(u => u.id === user.id));
    
    if (playerOptions.length <= 1) {
      await source.defer({ ephemeral: true });
      await source.update(`請指定這個伺服器中的另外一名使用者作為對手`);
      return;
    }
    if (playerOptions.find(u => u.id === source.client.user?.id)) {
      await source.defer({ ephemeral: true });
      await source.update(`我還不會五子棋，也許你可以找伺服器上的其他人玩`);
      return;
    }
    if (playerOptions.some(u => u.bot && u.id !== source.client.user?.id)) {
      await source.defer({ ephemeral: true });
      await source.update(`我都不會五子棋了，你覺得其他機器人會嗎`);
      return;
    }

    const game = new DjsGomoku({
      players: playerOptions, 
      boardSize: 13, 
      source: source.source, 
      idleTimeMs: 120e3
    });

    await game.play();
  }
}
