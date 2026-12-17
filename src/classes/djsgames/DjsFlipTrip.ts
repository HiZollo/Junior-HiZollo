import { ActionRowBuilder, ButtonBuilder, ButtonStyle, TextDisplayBuilder } from 'discord.js';
import { FlipTrip } from '@hizollo/games';
import { DjsGameWrapper, DjsTopLevelComponent } from './DjsGameWrapper';
import gameString from '../../features/info/gameString';
import format from '../../features/utils/format';
import { DjsFlipTripOptions, DjsMoveOutcome, FlipTripStrings } from '../../typings/game';

const MAX_BUTTON_PER_ROW = 5;

export class DjsFlipTrip extends DjsGameWrapper<FlipTrip, FlipTripStrings> {
  constructor({ players, boardSize, ...options }: DjsFlipTripOptions) {
    super(options, new FlipTrip({ players, boardSize }), gameString.flipTrip);
  }

  protected applyInput(input: string): DjsMoveOutcome | null {
    if (!/^\d+$/.test(input)) return null;
    return this.game.flip(+input).error ? null : {};
  }

  protected endContent(): string {
    const messages = this.strings.endMessages;
    const result = this.game.result;
    switch (result?.kind) {
      case "win":
        return format(messages.win, { player: `<@${result.winners[0].id}>`, size: this.game.boardSize });
      case "lose":
        return format(messages.lose, {
          player: `<@${this.game.players.list[0].id}>`,
          state: this.pieces(),
          perm: this.game.appearedStates.filter(state => !state).length
        });
      default:
        return super.endContent();
    }
  }

  protected renderBody(): DjsTopLevelComponent[] {
    const components: DjsTopLevelComponent[] = [
      new TextDisplayBuilder().setContent(this.numbers() + '\n' + this.pieces())
    ];

    if (this.game.phase !== "ongoing") {
      return components;
    }

    const size = this.game.boardSize;
    for (let start = 0; start < size; start += MAX_BUTTON_PER_ROW) {
      const row = new ActionRowBuilder<ButtonBuilder>();
      for (let i = start; i < Math.min(start + MAX_BUTTON_PER_ROW, size); i++) {
        row.addComponents(new ButtonBuilder()
          .setCustomId(`HZG_PLAY_${size - 1 - i}`)
          .setLabel(`${size - i}`)
          .setStyle(ButtonStyle.Primary)
        );
      }
      components.push(row);
    }

    return components;
  }

  private numbers(): string {
    let result = '';
    for (let i = this.game.boardSize - 1; i >= 0; i--) {
      result += this.strings.numbers[i];
    }
    return result;
  }

  private pieces(): string {
    let result = '';
    for (let i = this.game.boardSize - 1; i >= 0; i--) {
      result += this.strings.pieces[(this.game.state & (1 << i)) ? 1 : 0];
    }
    return result;
  }
}
