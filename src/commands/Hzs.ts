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
import { ApplicationCommandOptionType, MessageFlags, PermissionFlagsBits } from "discord.js";
import { Command } from "../classes/Command";
import { Source } from "../classes/Source";
import { ArgumentParseType, CommandType } from "../typings/enums";
import { compiler } from '../features/hzscript/compiler';
import { ExecutionQueue } from '../features/hzscript/ExecutionQueue';
import { ExecutionError, ExecutionErrorCode, ExecutionWorker } from "@hizollo/hzscript";
import constant from "@root/constant.json";

export default class Hzs extends Command<[string | null, string | null]> {
  constructor() {
    super({
      type: CommandType.Utility, 
      name: 'hzs', 
      description: '執行 HiZollo Script 程式', 
      extraDescription: 
        'HiZollo Script 是由 HiZollo 開發團隊設計的一種簡易程式語言。\n' +
        '有關其語法說明可以參考[這份文件](https://github.com/HiZollo/HiZollo-Script-Compiler/blob/main/docs/syntax.md)。\n' +
        '有關可以接入的額外模組，可以參考[這裡](https://github.com/HiZollo/HiZollo-Script-StdLib/tree/main/docs)的文件。目前可以使用的模組有其中的 \`Math\`、\`io\`、\`time\`。\n\n' +
        '程式執行時間限制為 3 秒，輸出最多 1000 個字元。如果是在 HiZollo 官方伺服器執行，時間限制為 15 秒，輸出最多 50000 個字元。\n\n' +
        '環境變數的格式是 `名稱=值`，多個變數以空格分隔，值不能包含空格。`TZ` 可以設定 `time` 模組的時區，例如 `TZ=Asia/Taipei`；其他變數在程式中的名稱會加上 `HZS_` 前綴。',
      options: [{ 
        type: ApplicationCommandOptionType.String, 
        name: '僅編譯',
        description: '是否僅編譯而不執行。會輸出編譯後的 JavaScript。',
        required: false,
        choices: [{ name: '是', value: '是' }]
      }, { 
        type: ApplicationCommandOptionType.String, 
        name: '環境變數',
        description: '執行程式時的環境變數，格式為 名稱=值，以空格分隔',
        required: false
      }], 
      argumentParseMethod: {
        type: ArgumentParseType.Custom, 
        // 訊息指令可以只給環境變數，所以用等號區分兩個參數
        func: rawArgs => {
          const tokens = rawArgs.split(/\s+/);
          return [tokens.find(t => !t.includes('=')) ?? '', tokens.filter(t => t.includes('=')).join(' ')];
        }
      }, 
      permissions: {
        bot: [PermissionFlagsBits.AttachFiles]
      }
    });
  }

  private userExecutingHzs = new Set<string>()

  // 每個 shard 各有一份。官方伺服器的時間限制較長，所以分開排隊，避免卡住其他伺服器
  private queue = new ExecutionQueue(1, 5);
  private mainGuildQueue = new ExecutionQueue(2, 4);

  public async execute(source: Source, [compileOnly, rawEnv]: [string | null, string | null]): Promise<void> {
    const env = this.parseEnv(rawEnv ?? '');
    if (!env) {
      await source.defer({ flags: MessageFlags.Ephemeral })
      await source.update({ content: '環境變數的格式不正確，應為 `名稱=值`，多個變數以空格分隔，且名稱只能使用英文字母、數字和底線，不能以數字開頭' })
      return
    }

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

      const isMainGuild = source.guild.id === constant.mainGuild.id;
      const isDevGuild = source.guild.id === constant.devGuild.id;
      const timeLimit = isDevGuild ? 60e3 : isMainGuild ? 15e3 : 3e3;

      // 開發伺服器不需要排隊
      const queue = isDevGuild ? null : isMainGuild ? this.mainGuildQueue : this.queue;
      if (queue?.isFull) {
        message.reply('目前有太多程式正在排隊，請稍後再試');
        return;
      }
      if (queue?.isBusy) message.reply(`排隊中，前面還有 ${queue.size} 個程式`);

      const stdoutLimit = isMainGuild || isDevGuild ? 50000 : 1000;
      const stderrLimit = 500;
      try {
        const ew = new ExecutionWorker(result.build.full);
        const run = () => ew.execute({
          maxExecutionTime: timeLimit,
          env,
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
        const executeResult = await (queue ? queue.run(run) : run());

        let output = executeResult.stdout
        if (executeResult.stderr) {
          if (output.length > 0 && !output.endsWith('\n')) {
            output += '\n';
          }
          output += executeResult.stderr;
        }

        const notices: string[] = [];

        if (executeResult.outputLimitExceeded.stdout) notices.push(`[stdout 已截斷，僅顯示最後 ${stdoutLimit} 個字元${isMainGuild || isDevGuild ? '' : '，在 HiZollo 官方伺服器執行可以顯示更多'}]`);
        if (executeResult.outputLimitExceeded.stderr) notices.push(`[stderr 已截斷，僅顯示最前 ${stderrLimit} 個字元]`);

        if (notices.length > 0) {
          if (output.length > 0 && !output.endsWith('\n')) {
            output += '\n';
          }

          output += notices.join('\n');
        }

        const summary = `執行結束，退出代碼 ${executeResult.exitCode}，用時 ${executeResult.executionTime}ms`;
        const content = this.wrapInCodeBlock(`${output}\n\n${summary}\n`);
        // 超過 Discord 的訊息上限時改用檔案
        message.reply(content.length > 2000 ? {
          content: summary,
          files: [{ attachment: Buffer.from(output), name: 'output.txt' }]
        } : {
          content,
          allowedMentions: { parse: [] }
        });
      } catch (err: unknown) {
        if (err instanceof ExecutionError) {
          switch (err.code) {
            case ExecutionErrorCode.WORKER_ERROR:
              message.reply('你的程式在執行過程中出現了錯誤')
              return;
            case ExecutionErrorCode.EXCEED_RUNTIME_LIMIT:
              message.reply(`你的程式超過了運行時間限制（${timeLimit / 1e3} 秒），請調整你的程式或分段執行`)
              if (!isMainGuild && !isDevGuild) {
                source.channel.send('如果你需要更多時間，在 HiZollo 官方伺服器中執行的 HiZollo Script 可以獲得五倍執行時間')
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

  /**
   * 解析使用者給的環境變數，格式不正確時回傳 null
   *
   * 除了 TZ 以外都必須加上前綴，否則 NODE_OPTIONS 之類的變數可以解除沙箱的限制
   */
  private parseEnv(raw: string): Record<string, string> | null {
    const env: Record<string, string> = {};
    for (const pair of raw.split(/\s+/).filter(Boolean)) {
      const match = pair.match(/^([A-Za-z_]\w*)=(.*)$/);
      if (!match) return null;
      const [, name, value] = match;
      env[name === 'TZ' ? name : `HZS_${name}`] = value;
    }
    return env;
  }

  private extractContent(content: string): string {
    const match = content.match(/^```[^\r\n]*\r?\n([\s\S]*?)\r?\n```$/);
    return match ? match[1] : content;
  }

  private wrapInCodeBlock(content: string): string {
    return `\`\`\`\n${content}\n\`\`\``;
  }

}
