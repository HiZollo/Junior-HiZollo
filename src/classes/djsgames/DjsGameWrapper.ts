import {
  ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, Client, CommandInteraction, ComponentType,
  ContainerBuilder, InteractionCollector, MediaGalleryBuilder, Message, MessageActionRowComponentBuilder, MessageCollector, MessageFlags,
  SendableChannels, SeparatorBuilder, TextDisplayBuilder
} from 'discord.js';
import { Game, ReadonlyPlayer } from '@hizollo/games';
import { DjsGameFile, DjsGameWrapperOptions, DjsMoveOutcome, GameStrings } from '../../typings/game';
import fixedDigits from '../../features/utils/fixedDigits';
import format from '../../features/utils/format';
import removeMd from '../../features/utils/removeMd';

export type DjsTopLevelComponent = ActionRowBuilder<MessageActionRowComponentBuilder> | ContainerBuilder | MediaGalleryBuilder | SeparatorBuilder | TextDisplayBuilder;

type PlayerAbortReason = "idle" | "left";
type ErrorAbortReason = "allIdle" | "deleted" | "botBroken" | "renderFailed";
export type AbortReason = PlayerAbortReason | ErrorAbortReason;


export abstract class DjsGameWrapper<G extends Game = Game, S extends GameStrings = GameStrings> {
  public readonly client: Client;
  public readonly channel: SendableChannels;
  public readonly source: CommandInteraction | Message;

  public readonly idleTimeMs: number;
  public readonly botDelayMs: number;
  public readonly strings: S;

  protected readonly game: G;
  protected readonly acceptsMessages: boolean = false;

  private mainMessage: Message | null = null;
  private componentCollector: InteractionCollector<ButtonInteraction> | null = null;
  private messageCollector: MessageCollector | null = null;
  private turnTimer: NodeJS.Timeout | null = null;
  private renderQueue: Promise<void> = Promise.resolve();
  private renderPending: boolean = false;

  private notice: string | null = null;
  private abortReason: AbortReason | null = null;
  private idleStreak: number = 0;
  private resolveEnded: () => void = () => {};
  private readonly ended: Promise<void>;


  constructor({ source, idleTimeMs = 60e3, botDelayMs = 2e3 }: DjsGameWrapperOptions, game: G, strings: S) {
    if (!source.channel || !source.channel.isSendable()) {
      throw new Error("The channel of the source is invalid.");
    }

    this.client = source.client;
    this.source = source;
    this.channel = source.channel;
    this.idleTimeMs = idleTimeMs;
    this.botDelayMs = botDelayMs;
    this.game = game;
    this.strings = strings;

    this.ended = new Promise(resolve => {
      this.resolveEnded = resolve;
    });
  }

  /**
   * 唯一的對外 API，呼叫後會直接開始遊戲直到結束
   */
  public async play(): Promise<void> {
    this.game.start();
    this.mainMessage = await this.send();

    // 遊戲有可能一 start() 就直接結束，如點燈抽中大獎時
    if (this.game.phase === "ongoing") {
      this.listen(this.mainMessage);
      this.beginTurn();
      await this.ended;
    }

    await this.conclude();
  }


  /**
   * 接收玩家輸入並轉換遊戲接受的參數，交由繼承者負責實作
   * @param input 訊息內容或按鈕 custom_id 中 HZG_PLAY_ 後面接的字串
   * @param player 當前玩家
   * @returns 回傳 `null` 表示該輸入不合法，會直接忽略
   */
  protected abstract applyInput(input: string, player: ReadonlyPlayer): DjsMoveOutcome | null;

  /**
   * 把遊戲渲染成訊息內容，交由繼承者負責實作
   */
  protected abstract renderBody(): DjsTopLevelComponent[];

  /**
   * 附在主訊息上的檔案，需要時再複寫即可
   * 此函數必須是同步函數，但裡面的 data 可以非同步處理
   */
  protected renderFiles(): DjsGameFile[] {
    return [];
  }

  /**
   * 機器人的走步，交由支援機器人的遊戲負責實作
   */
  protected botMove(_bot: ReadonlyPlayer): DjsMoveOutcome | null {
    throw new Error("啊你要繼承這個函式告訴我機器人怎麼下啊");
  }

  /**
   * 所有控制按鈕（HZG_CTRL_ 開頭），繼承者如有需要可複寫
   */
  protected controls(): ButtonBuilder[] {
    return [
      new ButtonBuilder()
        .setCustomId('HZG_CTRL_leave')
        .setLabel(this.strings.controller.leave)
        .setStyle(ButtonStyle.Danger)
    ];
  }

  /**
   * 處理離開遊戲以外的控制按鈕互動，這個互動必須被延遲（defer）或回覆（reply）
   * 繼承時請謹慎使用 await，如果真的有 await 的必要，檢查若在等待期間任何遊戲狀態更新會不會導致任何錯誤
   * @param action 按鈕 custom_id 中 HZG_CTRL_ 後面接的字串
   */
  protected async onControl(interaction: ButtonInteraction, _action: string): Promise<void> {
    await interaction.deferUpdate().catch(() => {});
  }

  /**
   * 在遊戲結束時會呼叫此方法，可以用來把子類別自訂的收集器或計時器關掉
   */
  protected onFinish(): void {}

  /**
   * 真人閒置時會呼叫此函式，預設行為是將該玩家踢出遊戲
   * 如果需要執行其他行動，子類別需要覆寫此函式並回傳非 null 的值
   */
  protected skipIdleTurn(_player: ReadonlyPlayer): DjsMoveOutcome | null {
    return null;
  }

  /**
   * 遊戲結束時回傳的結束訊息
   */
  protected endContent(): string {
    const messages = this.strings.endMessages;
    const result = this.game.result;
    switch (result?.kind) {
      case "win":
        return format(messages.win, { player: result.winners.map(p => `<@${p.id}>`).join('、') });
      case "lose":
        return messages.lose ?? '';
      case "draw":
        return messages.draw ?? '';
      case "aborted":
        switch (this.abortReason) {
          case "idle":
          case "allIdle":
            return messages.idle;
          case "deleted":
            return messages.deleted;
          case "botBroken":
            return messages.botBroken ?? '';
          case "renderFailed":
            return messages.renderFailed;
          default:
            return messages.stopped;
        }
      default:
        return '';
    }
  }

  /**
   * 當任何遊戲狀態更新時，都需要呼叫這個函式
   * @param notice 顯示在最頂端的最新訊息
   * @param newTurn 是否需要重設閒置計時器
   */
  protected afterChange(notice: string | null | undefined, newTurn: boolean): void {
    this.idleStreak = 0;
    this.refresh(notice, newTurn);
  }

  /**
   * 不會重置 idleStreak 的 afterChange()
   */
  private refresh(notice: string | null | undefined, newTurn: boolean): void {
    this.notice = notice ?? null;
    this.render();

    if (this.game.phase === "ended") {
      void this.finish();
    }
    else if (newTurn) {
      this.beginTurn();
    }
  }

  /**
   * 發送遊戲的主訊息
   * @returns 主訊息本人
   */
  private async send(): Promise<Message> {
    const payload = { ...await this.getPayload(), flags: MessageFlags.IsComponentsV2 as const };

    if ('editReply' in this.source) {
      if (!this.source.deferred && !this.source.replied) {
        await this.source.deferReply();
      }
      return await this.source.editReply(payload);
    }
    return await this.channel.send(payload);
  }

  /**
   * 監聽這則訊息上的按鈕互動，如有需要則監聽所屬頻道上的訊息
   * @param message 監聽的訊息
   */
  private listen(message: Message): void {
    this.componentCollector = message.createMessageComponentCollector({
      componentType: ComponentType.Button,
      filter: i => i.customId.startsWith('HZG_')
    });

    this.componentCollector.on('collect', i => this.onButton(i));
    this.componentCollector.on('end', (_, reason) => {
      // 當訊息、頻道或伺服器直接被刪掉，discord.js 就會直接把收集器關掉
      if (reason !== 'gameEnded' && this.game.phase === "ongoing") {
        this.abort("deleted");
      }
    });

    if (this.acceptsMessages) {
      this.messageCollector = this.channel.createMessageCollector({
        filter: m => this.game.phase === "ongoing" && this.game.isTurnOf(m.author.id)
      });
      this.messageCollector.on('collect', m => this.onMessage(m));
    }
  }

  /**
   * 重置閒置計時器
   * 如果本回合輪到機器人，機器人會在 botDelayMs 毫秒後開始思考
   * 如果本回合輪到真人，則重新設定閒置計時器
   */
  private beginTurn(): void {
    this.clearTurnTimer();

    const player = this.game.players.current;
    if (player.bot) {
      this.turnTimer = setTimeout(() => {
        if (this.game.phase !== "ongoing") return;

        let outcome: DjsMoveOutcome | null = null;
        try {
          outcome = this.botMove(player);
        } catch (error) {
          this.client.logger.error(error as Error);
        }

        if (!outcome) this.abort("botBroken");
        else this.refresh(outcome.notice, true);
      }, this.botDelayMs);
    }
    else {
      // 此計時器會在下次呼叫 beginTurn 時被清除
      this.turnTimer = setTimeout(() => {
        if (this.game.phase !== "ongoing" || !this.game.isTurnOf(player.id)) return;
        
        const outcome = this.skipIdleTurn(player);
        if (!outcome) {
          this.leave(player, "idle");
          return;
        }

        this.idleStreak++;
        const liveHumans = this.game.players.list.filter(p => p.alive && !p.bot).length;
        if (this.idleStreak >= liveHumans) {
          this.notice = outcome.notice ?? null;
          this.abort("allIdle");
          return;
        }

        this.refresh(outcome.notice, true);
      }, this.idleTimeMs);
    }
  }

  private onButton(interaction: ButtonInteraction): void {
    if (this.game.phase !== "ongoing") {
      void interaction.deferUpdate().catch(() => {});
      return;
    }

    if (interaction.customId.startsWith('HZG_CTRL_')) {
      const action = interaction.customId.slice('HZG_CTRL_'.length);

      // 所有遊戲都會有離開的控制選項，因此直接統一在這裡控制
      if (action === 'leave') {
        // 此處刻意不 await 避免 this.game.phase 在這期間更新成 "ended"，導致 this.leave() 報錯
        void interaction.deferUpdate().catch(() => {});

        const player = this.findLivePlayer(interaction.user.id);
        if (player) this.leave(player, "left");
        return;
      }

      // 如果有其他控制選項就交給 onControl 處理
      void this.onControl(interaction, action);
      return;
    }

    const player = this.game.players.current;
    const outcome = this.game.isTurnOf(interaction.user.id)
      ? this.applyInput(interaction.customId.slice('HZG_PLAY_'.length), player)
      : null;

    // 此處刻意不 await 避免在這期間玩家被判閒置，但玩家的操作卻已經透過 applyInput() 生效了
    void interaction.deferUpdate().catch(() => {});
    if (outcome) {
      this.afterChange(outcome.notice, outcome.newTurn ?? true);
    }
  }

  private onMessage(message: Message): void {
    if (this.game.phase !== "ongoing" || !this.game.isTurnOf(message.author.id)) return;

    const outcome = this.applyInput(message.content, this.game.players.current);
    if (!outcome) return;

    message.delete().catch(() => {});
    this.afterChange(outcome.notice, outcome.newTurn ?? true);
  }

  private leave(player: ReadonlyPlayer, reason: PlayerAbortReason): void {
    const wasCurrent = this.game.isTurnOf(player.id);
    this.abortReason = reason;
    this.game.leave(player.id);

    const notice = reason === "idle" ? this.strings.playerIdle : this.strings.playerLeft;
    this.afterChange(format(notice, { player: removeMd(player.username) }), wasCurrent);
  }

  private abort(reason: ErrorAbortReason): void {
    if (this.game.phase !== "ended") {
      this.game.abort();
    }

    this.abortReason = reason;
    this.render();
    void this.finish();
  }

  /**
   * 關閉所有收集器並結束遊戲
   */
  private async finish(): Promise<void> {
    this.clearTurnTimer();
    this.componentCollector?.stop('gameEnded');
    this.messageCollector?.stop('gameEnded');
    this.onFinish();

    await this.renderQueue;
    this.resolveEnded();
  }

  private clearTurnTimer(): void {
    if (this.turnTimer) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }
  }

  private findLivePlayer(id: string): ReadonlyPlayer | null {
    return this.game.players.list.find(p => p.id === id && p.alive) ?? null;
  }

  /**
   * 更新主訊息的內容，更新會被排程在 renderQueue 上
   * renderQueue 上至多只會有一個渲染請求，透過 renderPending 控制
   * 當渲染正式開始時才會讀取遊戲狀態，因此主訊息一定會維持在最新的狀態
   */
  private render(): void {
    if (this.abortReason === "deleted" || this.abortReason === "renderFailed" || this.renderPending) return;

    this.renderPending = true;
    this.renderQueue = this.renderQueue.then(async () => {
      this.renderPending = false;
      if (!this.mainMessage || this.abortReason === "deleted" || this.abortReason === "renderFailed") return;

      let payload: { components: DjsTopLevelComponent[], files: AttachmentBuilder[] };
      try {
        payload = await this.getPayload();
      } catch (error) {
        this.client.logger.error(error as Error);
        if (this.game.phase === "ongoing") {
          this.abort("renderFailed");
        } else {
          this.abortReason = "renderFailed";
        }
        return;
      }

      const { components, files } = payload;
      const attachments = files.length ? { files, attachments: [] } : {};
      await this.mainMessage.edit({ components, ...attachments }).catch(() => {
        if (this.game.phase === "ongoing") {
          this.abort("deleted");
        } else {
          this.abortReason = "deleted";
        }
      });
    });
  }

  private async getPayload(): Promise<{ components: DjsTopLevelComponent[], files: AttachmentBuilder[] }> {
    const components = this.getComponents();
    const files = this.renderFiles();

    return {
      components,
      files: await Promise.all(files.map(async ({ name, data }) => new AttachmentBuilder(await data, { name })))
    };
  }

  private getComponents(): DjsTopLevelComponent[] {
    const components: DjsTopLevelComponent[] = [];

    if (this.notice) {
      const content = this.notice.split('\n').map(line => "> " + line).join('\n');
      components.push(new TextDisplayBuilder().setContent(content));
    }
    components.push(...this.renderBody());
    if (this.game.phase === "ongoing") {
      components.push(new ActionRowBuilder<ButtonBuilder>().addComponents(this.controls()));
    }

    return components;
  }

  private async conclude(): Promise<void> {
    const payload = {
      components: [new TextDisplayBuilder().setContent(this.endContent() || '\u200b'), this.renderStats()],
      flags: MessageFlags.IsComponentsV2
    } as const;

    const replied = this.mainMessage && this.abortReason !== "deleted"
      ? await this.mainMessage.reply(payload).then(() => true, () => false)
      : false;
    if (!replied) {
      await this.channel.send(payload).catch(() => {});
    }
  }

  private renderStats(): ContainerBuilder {
    const messages = this.strings.endMessages;
    const duration = this.game.duration ?? 0;
    const players = this.game.players;

    const container = new ContainerBuilder().addTextDisplayComponents(text => text.setContent(
      `### ${format(messages.gameStats.header, { game: this.strings.name })}\n` +
      format(messages.gameStats.message, { ...formatTime(duration), step: players.totalSteps })
    )).setAccentColor(0x94B4FA);

    if (players.count > 1) {
      container
        .addSeparatorComponents(separator => separator)
        .addTextDisplayComponents(text => text.setContent(
          players.list
            .map(p => `**${removeMd(p.username)}**\n${format(messages.playerStats.message, { ...formatTime(p.timeMs), step: p.steps })}`)
            .join('\n\n')
        ));
    }

    return container;
  }
}

function formatTime(ms: number): { min: number, sec: string } {
  const s = Math.round(ms / 1000);
  return {
    min: Math.floor(s / 60),
    sec: fixedDigits(s % 60, 2)
  };
}
