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
import { ApplicationCommandOptionType, MessageFlags } from "discord.js";
import { Command } from "../classes/Command";
import { Source } from "../classes/Source";
import { CommandType } from "../typings/enums";
import { compiler } from '../features/hzscript/compiler';
import { ExecutionError, ExecutionErrorCode, ExecutionWorker } from "@hizollo/hzscript";
import constant from "@root/constant.json";

export default class Hzs extends Command<[string | null]> {
  constructor() {
    super({
      type: CommandType.Utility, 
      name: 'hzs', 
      description: '執行 HiZollo Script 程式', 
      extraDescription: 
        'HiZollo Script 是由 HiZollo 開發團隊設計的一種簡易程式語言。\n' +
        '有關其語法說明可以參考[這份文件](https://github.com/HiZollo/HiZollo-Script-Compiler/blob/main/docs/syntax.md)。\n' +
        '有關可以接入的額外模組，可以參考[這裡](https://github.com/HiZollo/HiZollo-Script-StdLib/tree/main/docs)的文件。目前可以使用的模組有其中的 \`Math\`、\`io\`、\`time\`。\n\n' +
        '程式執行時間限制為三秒鐘。如果是在 HiZollo 官方伺服器執行，時間限制為一分鐘。',
      options: [{ 
        type: ApplicationCommandOptionType.String, 
        name: '僅編譯',
        description: '是否僅編譯而不執行。會輸出編譯後的 JavaScript。',
        required: false,
        choices: [{ name: '是', value: '是' }]
      }], 
    });
  }

  private userExecutingHzs = new Set<string>()

  public async execute(source: Source, [compileOnly]: [string | null]): Promise<void> {
    if (this.userExecutingHzs.has(source.user.id)) {
      await source.defer({ flags: MessageFlags.Ephemeral })
      await source.update({ content: '你現在有 HiZollo Script 程式正在等待輸入或執行中，請稍後再試一次' })
      return
    }

    try {
      this.userExecutingHzs.add(source.user.id)
      await source.defer();
      await source.update('請輸入你的 HiZollo Script 原始碼')

      const collected = await source.channel.awaitMessages({
        filter: m => m.author.id === source.user.id,
        max: 1,
        time: 60e3,
        errors: ['time']
      }).catch(() => null)

      const message = collected?.first?.()
      if (!message) {
        source.editReply('輸入超時，請重新執行指令')
        return;
      }

      const code = this.extractContent(message.content)
      const result = compiler.compile(code);

      if (result.errorCount > 0) {
        // Discord 的訊息上限是 2000 字元，預留空間給結尾的文字
        const errorLimit = 1800;
        let errorText = result.errorMessages.textify;
        if (errorText.length > errorLimit) errorText = `${errorText.slice(0, errorLimit)}\n[錯誤訊息已截斷，僅顯示最前 ${errorLimit} 個字元]`;

        message.reply({
          content: this.wrapInCodeBlock(`${errorText}\n\n編譯結束，錯誤數量：${result.errorCount}`),
          allowedMentions: { parse: [] }
        });
        return;
      }

      
      if (compileOnly) {
        message.reply({
          files: [{ attachment: Buffer.from(result.build.full), name: 'out.js' }]
        });
        return;
      }

      const isMainGuildOrDevGuild = source.guild.id === constant.mainGuild.id || source.guild.id === constant.devGuild.id;
      const stdoutLimit = 1000;
      const stderrLimit = 500;
      try {
        const ew = new ExecutionWorker(result.build.full);
        const timeLimit = isMainGuildOrDevGuild ? 60e3 : 3e3;
        const executeResult = await ew.execute({
          maxExecutionTime: timeLimit,
          resourceLimits: {
            maxOldGenerationSizeMb: 32,
            maxYoungGenerationSizeMb: 6,
            stackSizeMb: 2,
          },
          stdout: {
            maxOutputSize: stdoutLimit,
            onLimit: 'roll'
          },
          stderr: {
            maxOutputSize: stderrLimit,
            onLimit: 'stop'
          }
        });

        let output = executeResult.stdout
        if (executeResult.stderr) {
          if (output.length > 0 && !output.endsWith('\n')) {
            output += '\n';
          }
          output += executeResult.stderr;
        }

        const notices: string[] = [];

        if (executeResult.outputLimitExceeded.stdout) notices.push(`[stdout 已截斷，僅顯示最後 ${stdoutLimit} 個字元]`);
        if (executeResult.outputLimitExceeded.stderr) notices.push(`[stderr 已截斷，僅顯示最前 ${stderrLimit} 個字元]`);

        if (notices.length > 0) {
          if (output.length > 0 && !output.endsWith('\n')) {
            output += '\n';
          }

          output += notices.join('\n');
        }

        message.reply({
          content: this.wrapInCodeBlock(`${output}\n\n執行結束，退出代碼 ${executeResult.exitCode}，用時 ${executeResult.executionTime}ms\n`),
          allowedMentions: { parse: [] }
        });
      } catch (err: unknown) {
        if (err instanceof ExecutionError) {
          switch (err.code) {
            case ExecutionErrorCode.WORKER_ERROR:
              message.reply('你的程式在執行過程中出現了錯誤')
              return;
            case ExecutionErrorCode.EXCEED_RUNTIME_LIMIT:
              if (!isMainGuildOrDevGuild) {
                message.reply('你的程式超過了運行時間限制（三秒鐘），請調整你的程式或分段執行')
                source.channel.send('如果你需要更多時間，在 HiZollo 官方伺服器中執行的 HiZollo Script 可以獲得二十倍執行時間')
              } else {
                message.reply('你的程式超過了運行時間限制（一分鐘），請調整你的程式或分段執行')
              }
              return;
            case ExecutionErrorCode.EXCEED_MEMORY_LIMIT:
              message.reply('你的程式使用的資源超過了設定的上限，請調整你的程式後重試');
              return;
            // 這兩條目前理論上不會執行到，但先放著
            case ExecutionErrorCode.EXCEED_STDOUT_LIMIT:
            case ExecutionErrorCode.EXCEED_STDERR_LIMIT:
              message.reply('你的程式輸出的字符超過了設定上限');
              return;

          }
        }
        message.reply('出現未知錯誤，如果這持續發生，請聯繫 HiZollo 開發者')
        throw err;
      }

    } finally {
      this.userExecutingHzs.delete(source.user.id)
    }

  }

  private extractContent(content: string): string {
    const match = content.match(/^```[^\r\n]*\r?\n([\s\S]*?)\r?\n```$/);
    return match ? match[1] : content;
  }

  private wrapInCodeBlock(content: string): string {
    return `\`\`\`\n${content}\n\`\`\``;
  }

}
