import { ActionRowBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, MessageFlags, TextDisplayBuilder } from 'discord.js';
import { LightsUp } from '@hizollo/games';
import { DjsGameWrapper, DjsTopLevelComponent } from './DjsGameWrapper';
import gameString from '../../features/info/gameString';
import format from '../../features/utils/format';
import { DjsLightsUpOptions, DjsMoveOutcome, LightsUpStrings } from '../../typings/game';

export class DjsLightsUp extends DjsGameWrapper<LightsUp, LightsUpStrings> {
  private answered: boolean = false;

  constructor({ players, boardSize = 5, allowJackpot = true, ...options }: DjsLightsUpOptions) {
    super(options, new LightsUp({ players, boardSize, allowJackpot }), gameString.lightsUp);
  }

  protected applyInput(input: string): DjsMoveOutcome | null {
    const [row, col] = input.split('_').map(Number);
    return this.game.toggle(row, col).error ? null : {};
  }

  protected controls(): ButtonBuilder[] {
    return [
      new ButtonBuilder()
        .setCustomId('HZG_CTRL_answer')
        .setLabel(this.strings.controller.answer)
        .setStyle(ButtonStyle.Success),
      ...super.controls()
    ];
  }

  protected async onControl(interaction: ButtonInteraction, action: string): Promise<void> {
    if (action !== 'answer' || !this.game.isTurnOf(interaction.user.id)) {
      await interaction.deferUpdate().catch(() => {});
      return;
    }

    this.answered = true;
    await interaction.reply({
      components: [new TextDisplayBuilder().setContent(format(this.strings.currentAnswer, { answer: this.answerContent() }))],
      flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    }).catch(() => {});
  }

  protected endContent(): string {
    const messages = this.strings.endMessages;
    const result = this.game.result;
    if (result?.kind === "win") {
      if (this.game.gotJackpot) {
        return messages.jackpot;
      }
      return format(this.answered ? messages.win : messages.unansweredWin, { player: `<@${result.winners[0].id}>` });
    }
    return super.endContent();
  }

  protected renderBody(): DjsTopLevelComponent[] {
    const rows: DjsTopLevelComponent[] = [];
    for (let i = 0; i < this.game.boardSize; i++) {
      const row = new ActionRowBuilder<ButtonBuilder>();
      for (let j = 0; j < this.game.boardSize; j++) {
        row.addComponents(new ButtonBuilder()
          .setCustomId(`HZG_PLAY_${i}_${j}`)
          .setLabel('\u200b')
          .setStyle(this.game.board[i][j] ? ButtonStyle.Primary : ButtonStyle.Secondary)
          .setDisabled(this.game.phase !== "ongoing")
        );
      }
      rows.push(row);
    }
    return rows;
  }

  private answerContent(): string {
    let content = '';
    for (let i = 0; i < this.game.boardSize; i++) {
      for (let j = 0; j < this.game.boardSize; j++) {
        content += this.strings.answerSymbols[this.game.answer[i][j] ? 1 : 0];
      }
      content += '\n';
    }
    return content;
  }
}
