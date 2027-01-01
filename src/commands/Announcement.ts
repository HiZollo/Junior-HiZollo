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

import { EmbedBuilder, PermissionFlagsBits } from "discord.js";
import { bot, websiteLinks } from "@root/constant.json";
import { Command } from "../classes/Command";
import { Source } from "../classes/Source";
import recentUpdate from "../features/info/recentUpdate";
import { CommandType } from "../typings/enums";

export default class Announcement extends Command<[]> {
  constructor() {
    super({ 
      type: CommandType.Information, 
      name: 'announcement', 
      description: '顯示我的官方公告以及更新日誌', 
      aliases: ['ann'], 
      permissions: {
        bot: [PermissionFlagsBits.EmbedLinks]
      }
    });
  }

  private static Update = recentUpdate.trimEnd()

  public async execute(source: Source): Promise<void> {
    await source.defer();
    const announcement = new EmbedBuilder().applyHiZolloSettings(source.member, 'HiZollo 開發團隊公告')
      .addFields({
        name: '📢 重要公告', 
        value: 
          `我們把網站上的使用教學全部填滿了，你可以到[這裡](${websiteLinks.tutorials} "使用教學")看看有沒有什麼你不知道的 HiZollo 用法\n\n`+
          `HiZollo Script 正式上線！可以使用 \`hzs\` 指令查看，也可以看看[使用教學](${websiteLinks.tutorials}/hzscript "HiZollo Script 教學")以及[技術文件](https://github.com/HiZollo/HiZollo-Script-Compiler/blob/main/docs/syntax.md)`
      }, {
        name: `📰 最新更新 - ${bot.version}`, 
        value: `> **${bot.releaseDate.year} 年 ${bot.releaseDate.month} 月 ${bot.releaseDate.date} 日**${Announcement.Update}`
      });
    await source.update({ embeds: [announcement] });
  }
}
