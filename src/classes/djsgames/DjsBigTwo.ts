import {
  ActionRowBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, CollectedMessageInteraction, InteractionCollector,
  MessageFlags, StringSelectMenuBuilder, TextDisplayBuilder
} from 'discord.js';
import { BigTwo, BigTwoTrick, ReadonlyPlayer } from '@hizollo/games';
import { DjsGameWrapper, DjsTopLevelComponent } from './DjsGameWrapper';
import gameString from '../../features/info/gameString';
import format from '../../features/utils/format';
import removeMd from '../../features/utils/removeMd';
import { BigTwoStrings, DjsBigTwoOptions, DjsMoveOutcome } from '../../typings/game';


export class DjsBigTwo extends DjsGameWrapper<BigTwo, BigTwoStrings> {
  private readonly handPrefix: string;
  private handCollector: InteractionCollector<CollectedMessageInteraction> | null = null;

  // 每位玩家選擇的牌組
  private readonly selections = new Map<string, number[]>();

  constructor({ players, ...options }: DjsBigTwoOptions) {
    super(options, new BigTwo({ players }), gameString.bigTwo);
    this.handPrefix = `HZG_HAND_${this.source.id}_`;
  }

  // 出牌的操作都是在控制面板上，所以主訊息不會收到任何出牌請求
  protected applyInput(): DjsMoveOutcome | null {
    return null;
  }

  protected controls(): ButtonBuilder[] {
    return [
      ...super.controls(),
      new ButtonBuilder()
        .setCustomId('HZG_CTRL_cards')
        .setLabel(this.strings.controller.cards)
        .setStyle(ButtonStyle.Secondary)
    ];
  }

  protected async onControl(interaction: ButtonInteraction, action: string): Promise<void> {
    const index = this.livePlayerIndex(interaction.user.id);
    if (action !== 'cards' || index < 0) {
      await interaction.deferUpdate().catch(() => {});
      return;
    }

    this.listenToHands();
    await interaction.reply({
      ...this.renderHand(index),
      flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    }).catch(() => {});
  }

  protected onFinish(): void {
    this.handCollector?.stop('gameEnded');
  }

  protected skipIdleTurn(player: ReadonlyPlayer): DjsMoveOutcome {
    this.game.pass();
    return { notice: format(this.strings.previous.idle, { player: removeMd(player.username) }) };
  }

  protected renderBody(): DjsTopLevelComponent[] {
    const { hbar } = this.strings;
    const ongoing = this.game.phase === "ongoing";
    const lines = [hbar];

    if (ongoing) {
      lines.push(format(this.strings.nowPlayer, { player: `<@${this.game.players.current.id}>` }), hbar);
    }
    lines.push(format(this.strings.cardsOnTable, { cards: this.cardsToString(this.game.currentCards) }), hbar);

    // 遊戲結束時公開所有玩家的手牌
    lines.push(...this.game.players.list.map((player, i) => {
      const line = ongoing
        ? format(this.strings.cardsLeft, { player: removeMd(player.username), number: this.game.cards[i].length })
        : format(this.strings.openCards, { player: removeMd(player.username), cards: this.cardsToString(this.game.cards[i]) });
      return player.alive ? line : `~~${line}~~`;
    }), hbar);

    return [new TextDisplayBuilder().setContent(lines.join('\n'))];
  }


  private listenToHands(): void {
    if (this.handCollector) return;

    const collector = this.channel.createMessageComponentCollector({
      filter: i => i.customId.startsWith(this.handPrefix)
    });
    collector.on('collect', i => void this.onHand(i));

    this.handCollector = collector;
  }

  private async onHand(interaction: CollectedMessageInteraction): Promise<void> {
    const index = this.livePlayerIndex(interaction.user.id);
    if (this.game.phase !== "ongoing" || index < 0) {
      await interaction.deferUpdate().catch(() => {});
      return;
    }

    const player = this.game.players.list[index];
    const action = interaction.customId.slice(this.handPrefix.length);
    let status: string | undefined;

    if (action === 'select' && interaction.isStringSelectMenu()) {
      status = this.select(player, interaction.values.map(Number));
    }
    else if (action === 'play') {
      status = this.playSelected(player);
    }
    else if (action === 'pass') {
      status = this.pass(player);
    }

    await interaction.update(this.renderHand(index, status)).catch(() => {});
  }

  /**
   * 玩家選擇卡片時呼叫，但只有合法的選牌才會被記錄
   * @returns 顯示在控制面板上的資訊
   */
  private select(player: ReadonlyPlayer, cards: number[]): string | undefined {
    cards.sort((a, b) => a - b);
    if (this.game.cardsToTrick(cards)) {
      this.selections.set(`${player.id}`, cards);
      return undefined;
    }

    this.selections.delete(`${player.id}`);
    return format(this.strings.player.invalid, { cards: this.cardsToString(cards) });
  }

  /**
   * 打出玩家指定的牌組
   * @returns 顯示在控制面板上的資訊
   */
  private playSelected(player: ReadonlyPlayer): string {
    const { player: strings } = this.strings;
    const cards = this.selections.get(`${player.id}`) ?? [];

    if (!this.game.isTurnOf(player.id)) {
      return strings.notYourTurn;
    }
    if (!cards.length) {
      return strings.noSelection;
    }

    const result = this.game.play(cards);
    if (result.error) {
      return format(strings.invalid, { cards: this.cardsToString(cards) });
    }

    this.selections.delete(`${player.id}`);
    const trick = this.trickToString(result.trick);

    // 因為這個遊戲的出牌邏輯是自己實作的，所以需要自己呼叫 afterChange 更新畫面
    this.afterChange(format(this.strings.previous.play, { player: removeMd(player.username), trick }), true);

    return format(strings.played, { cards: this.cardsToString(cards), trick });
  }

  /**
   * 跳過本回合
   * @returns 顯示在控制面板上的資訊
   */
  private pass(player: ReadonlyPlayer): string {
    const { player: strings } = this.strings;
    if (!this.game.isTurnOf(player.id)) {
      return strings.notYourTurn;
    }

    this.game.pass();

    // 因為這個遊戲的出牌邏輯是自己實作的，所以需要自己呼叫 afterChange 更新畫面
    this.afterChange(format(this.strings.previous.pass, { player: removeMd(player.username) }), true);

    return strings.passed;
  }

  /**
   * 渲染玩家的控制面板
   * @param status 遊戲的最新動態
   */
  private renderHand(index: number, status?: string): { components: DjsTopLevelComponent[] } {
    const { player: strings } = this.strings;
    const player = this.game.players.list[index];
    const hand = this.game.cards[index];
    const selected = this.selections.get(`${player.id}`) ?? [];

    const lines = [format(strings.cards, { cards: this.cardsToString(hand) })];
    if (selected.length) {
      lines.push(format(strings.selected, {
        cards: this.cardsToString(selected),
        trick: this.trickToString(this.game.cardsToTrick(selected))
      }));
    }
    if (status) {
      lines.push(status);
    }

    const components: DjsTopLevelComponent[] = [new TextDisplayBuilder().setContent(lines.join('\n'))];

    if (hand.length) {
      const menu = new StringSelectMenuBuilder()
        .setCustomId(`${this.handPrefix}select`)
        .setPlaceholder(strings.menu)
        .setMinValues(1)
        .setMaxValues(Math.min(5, hand.length))
        .setOptions(hand.map(card => ({ label: this.cardLabel(card), value: `${card}`, default: selected.includes(card) })));
      components.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu));
    }

    components.push(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${this.handPrefix}play`)
          .setLabel(strings.play)
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`${this.handPrefix}pass`)
          .setLabel(strings.pass)
          .setStyle(ButtonStyle.Danger)
    ));

    return { components };
  }

  private livePlayerIndex(playerId: string): number {
    const index = this.game.players.getIndex(playerId);
    return index >= 0 && this.game.players.list[index].alive ? index : -1;
  }

  private cardLabel(card: number): string {
    return this.cardToString(card);
  }

  private cardToString(card: number): string {
    return `${this.strings.ranks[card >> 2]}${this.strings.suits[card & 3]}`;
  }

  private cardsToString(cards: number[]): string {
    return cards.map(c => this.cardToString(c)).join(' ');
  }

  private trickToString(trick: BigTwoTrick | null): string {
    const { tricks, ranks } = this.strings;
    if (!trick) {
      return tricks.none;
    }

    const [type, card] = trick;
    return type === "single"
      ? format(tricks.single, { card: this.cardToString(card) })
      : format(tricks[type], { rank: ranks[card >> 2] });
  }
}
